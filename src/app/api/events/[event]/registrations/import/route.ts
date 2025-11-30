import { NextResponse } from "next/server";
import { supabaseServerClient } from "@/lib/supabaseServer";
import crypto from "node:crypto";

type RouteParams = Promise<{ event: string }>;

type ParsedRow = {
  full_name: string;
  email: string;
  phone: string | null;
  business_name: string | null;
  national_id: string | null;
};

function parseCsv(text: string): ParsedRow[] {
  const cleanText = text.replace(/^\uFEFF/, ""); // strip BOM
  const lines = cleanText.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length === 0) return [];

  // Detect delimiter: prefer semicolon if present, else comma
  const headerLine = lines[0];
  const delimiter = headerLine.includes(";") && headerLine.split(";").length >= headerLine.split(",").length ? ";" : ",";

  const header = headerLine.split(delimiter).map((h) => h.trim().toLowerCase());
  const rows: ParsedRow[] = [];

  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(delimiter).map((c) => c.trim());
    if (cols.length < header.length) continue;
    const get = (key: string) => {
      const idx = header.indexOf(key);
      return idx >= 0 ? cols[idx] : "";
    };
    const full_name = get("nama") || get("name") || "";
    const email = (get("email") || "").toLowerCase();
    const phoneRaw = get("no hp") || get("phone") || "";
    const business = get("umkm") || get("bisnis") || get("usaha") || "";
    const nik = get("nik") || get("national_id") || "";

    if (!email) continue; // skip rows without email
    rows.push({
      full_name: full_name || email,
      email,
      phone: phoneRaw ? phoneRaw.replace(/[^0-9+]/g, "") : null,
      business_name: business || null,
      national_id: nik || null,
    });
  }
  return rows;
}

async function findOrCreateCustomer(
  supabase: ReturnType<typeof supabaseServerClient>,
  email: string,
  fullName: string,
  referralCode: string | null
) {
  const { data: existing } = await supabase
    .from("customers_current")
    .select("guid, referal_code")
    .ilike("email", email)
    .maybeSingle();
  if (existing?.guid) {
    // If no referral yet and we have one from org, update softly
    if (!existing.referal_code && referralCode) {
      await supabase.from("customers_current").update({ referal_code: referralCode }).eq("guid", existing.guid);
    }
    return { guid: existing.guid, created: false };
  }

  const guid = crypto.randomUUID();
  const now = new Date().toISOString();
  const { error } = await supabase.from("customers_current").insert({
    guid,
    email,
    full_name: fullName,
    username: null,
    referal_code: referralCode,
    status: "registered",
    is_email_verified: false,
    is_free_trial_use: false,
    created_at: now,
    updated_at: now,
    raw_payload: {},
    synced_at: now,
  });
  if (error) throw new Error(error.message);
  return { guid, created: true };
}

export async function POST(req: Request, { params }: { params: RouteParams }) {
  const { event } = await params;
  const supabase = supabaseServerClient();

  try {
    // Ambil event + referral bawaan org (jika ada)
    let referralFromOrg: string | null = null;
    const { data: ev } = await supabase
      .from("events")
      .select("id, organization_id")
      .eq("id", event)
      .maybeSingle();
    if (ev?.organization_id) {
      const { data: org } = await supabase
        .from("organizations")
        .select("default_referral_code")
        .eq("id", ev.organization_id)
        .maybeSingle();
      referralFromOrg = org?.default_referral_code || null;
    }

    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "File tidak ditemukan pada form-data 'file'" }, { status: 400 });
    }
    const text = await file.text();
    const rows = parseCsv(text);
    if (!rows.length) {
      return NextResponse.json({ error: "CSV kosong atau header tidak sesuai" }, { status: 400 });
    }

    let inserted = 0;
    let skipped = 0;
    let customersCreated = 0;

    for (const row of rows) {
      try {
        const { guid, created } = await findOrCreateCustomer(supabase, row.email, row.full_name, referralFromOrg);
        if (created) customersCreated += 1;

        const payload = {
          event_id: event,
          customer_guid: guid,
          full_name: row.full_name,
          email: row.email,
          phone: row.phone,
          business_name: row.business_name,
          national_id: row.national_id,
          status: "registered",
          // schema allows: public_form | manual
          source: "manual",
          registered_at: new Date().toISOString(),
        };
        const { error } = await supabase.from("event_registrations").upsert(payload, { onConflict: "event_id,email" });
        if (error) {
          skipped += 1;
        } else {
          inserted += 1;
        }
      } catch (e) {
        skipped += 1;
      }
    }

    return NextResponse.json({ inserted, skipped, customersCreated, total: rows.length });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message ?? "Gagal mengimpor CSV" }, { status: 500 });
  }
}
