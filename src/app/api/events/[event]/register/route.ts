import { NextRequest, NextResponse } from "next/server";
import { supabaseServerClient } from "@/lib/supabaseServer";

function isEmailValid(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

type RouteParams = Promise<{ event: string }>;

export async function POST(request: NextRequest, { params }: { params: RouteParams }) {
  try {
    const { event: eventSlug } = await params;
    const supabase = supabaseServerClient({ serviceRole: false });
    const body = await request.json();
    const email = (body?.email || "").toLowerCase().trim();
    const full_name = body?.full_name?.trim();
    const address = body?.address?.trim();
    const business_name = body?.business_name?.trim();
    const national_id = body?.national_id?.trim();
    const phone = body?.phone?.trim() || null;

    if (!isEmailValid(email)) {
      return NextResponse.json({ error: "Email tidak valid" }, { status: 400 });
    }

    // Fetch event by slug only (public registration).
    const selectFields = "id, status, start_at, end_at, quota, slug";
    const { data: event, error: eventErr } = await supabase
      .from("events")
      .select(selectFields)
      .eq("slug", eventSlug)
      .maybeSingle();
    if (eventErr) return NextResponse.json({ error: eventErr.message }, { status: 500 });

    if (!event || event.status !== "published") {
      return NextResponse.json({ error: "Event tidak tersedia" }, { status: 404 });
    }

    // Check quota
    if (event.quota !== null && event.quota !== undefined) {
      const { count: regCount } = await supabase
        .from("event_registrations")
        .select("id", { count: "exact", head: true })
        .eq("event_id", event.id);
      if ((regCount ?? 0) >= event.quota) {
        return NextResponse.json({ error: "Kuota event sudah penuh" }, { status: 400 });
      }
    }

    // Ensure no duplicate registration for same email
    const { count: existingRegCount } = await supabase
      .from("event_registrations")
      .select("id", { count: "exact", head: true })
      .eq("event_id", event.id)
      .ilike("email", email);
    if ((existingRegCount ?? 0) > 0) {
      return NextResponse.json({ error: "Email ini sudah terdaftar di event" }, { status: 400 });
    }

    // Find or create customer
    let customerGuid: string | null = null;
    const { data: existingCustomer } = await supabase
      .from("customers_current")
      .select("guid, full_name")
      .ilike("email", email)
      .maybeSingle();

    const isExisting = Boolean(existingCustomer);

    if (isExisting) {
      customerGuid = existingCustomer!.guid;
    } else {
      // For new users, enforce required fields.
      if (!full_name || !business_name || !national_id) {
        return NextResponse.json({ error: "Nama lengkap, jenis usaha, dan NIK wajib diisi" }, { status: 400 });
      }
      if (!/^[0-9]{16}$/.test(national_id)) {
        return NextResponse.json({ error: "NIK harus 16 digit angka" }, { status: 400 });
      }
      const now = new Date().toISOString();
      customerGuid = crypto.randomUUID();
      const { error: createCustErr } = await supabase.from("customers_current").insert({
        guid: customerGuid,
        email,
        full_name,
        username: null,
        referal_code: null,
        status: "active",
        is_email_verified: false,
        is_free_trial_use: false,
        created_at: now,
        updated_at: now,
        raw_payload: {},
        synced_at: now,
      });
      if (createCustErr) {
        return NextResponse.json({ error: `Gagal membuat customer: ${createCustErr.message}` }, { status: 500 });
      }
    }

    const { data: registration, error: regErr } = await supabase
      .from("event_registrations")
      .insert({
        event_id: event.id,
        customer_guid: customerGuid,
        full_name: full_name || existingCustomer?.full_name || email,
        email,
        phone,
        address: address || null,
        business_name: business_name || null,
        national_id: national_id || null,
        status: "registered",
        source: "public_form",
      })
      .select(
        "id, event_id, customer_guid, full_name, email, phone, address, business_name, national_id, status, source, registered_at"
      )
      .single();

    if (regErr) {
      return NextResponse.json({ error: regErr.message }, { status: 500 });
    }

    return NextResponse.json({ data: registration });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message ?? "Gagal registrasi event" }, { status: 500 });
  }
}
