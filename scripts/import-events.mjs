import fs from "node:fs";
import crypto from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const CSV_PATH = process.argv[2] || "dataexisting_converted.csv";

function loadEnvFile(path) {
  if (!fs.existsSync(path)) return;
  const text = fs.readFileSync(path, "utf8");
  text.split(/\r?\n/).forEach((line) => {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/i);
    if (m) {
      const [, key, raw] = m;
      if (!process.env[key]) {
        const val = raw.replace(/^['"]|['"]$/g, "");
        process.env[key] = val;
      }
    }
  });
}

loadEnvFile(".env.local");
loadEnvFile(".env");

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !serviceKey) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
  process.exit(1);
}

const supabase = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });

const eventDefs = [
  { title: "IKMA Bogor 14/11/25", slug: "ikma-bogor-141125", mode: "offline", start_at: "2025-11-14", end_at: "2025-11-14", location: "Bogor" },
  { title: "Jogja 20/10/25", slug: "jogja-201025", mode: "offline", start_at: "2025-10-20", end_at: "2025-10-20", location: "Jogja" },
  { title: "Kupang 28/10/25", slug: "kupang-281025", mode: "offline", start_at: "2025-10-28", end_at: "2025-10-28", location: "Kupang" },
  { title: "Pontianak 21-22/11/25", slug: "pontianak-21221125", mode: "offline", start_at: "2025-11-21", end_at: "2025-11-22", location: "Pontianak" },
  { title: "Webinar Mandiri 4/11/25", slug: "webinar-mandiri-041125", mode: "online", start_at: "2025-11-04", end_at: "2025-11-04" },
  { title: "Webinar Mandiri 12/11/25", slug: "webinar-mandiri-121125", mode: "online", start_at: "2025-11-12", end_at: "2025-11-12" },
  { title: "Leads Webinar Mandiri 12/11/25", slug: "leads-webinar-mandiri-121125", mode: "online", start_at: "2025-11-12", end_at: "2025-11-12" },
  { title: "Webinar Mandiri 15/11/25", slug: "webinar-mandiri-151125", mode: "online", start_at: "2025-11-15", end_at: "2025-11-15" },
  { title: "Webinar 15/11/25", slug: "webinar-151125", mode: "online", start_at: "2025-11-15", end_at: "2025-11-15" },
  { title: "Webinar Smesco 17/11/25", slug: "webinar-smesco-171125", mode: "online", start_at: "2025-11-17", end_at: "2025-11-17" },
  { title: "Webinar Mada 11/11/25", slug: "webinar-mada-111125", mode: "online", start_at: "2025-11-11", end_at: "2025-11-11" },
  { title: "Webinar Mada 18/11/25", slug: "webinar-mada-181125", mode: "online", start_at: "2025-11-18", end_at: "2025-11-18" },
  { title: "Webinar Mada 19/11/25", slug: "webinar-mada-191125", mode: "online", start_at: "2025-11-19", end_at: "2025-11-19" },
];

const tokenToSlug = {
  "IKMA Bogor 14/11/25": "ikma-bogor-141125",
  "Jogja 20/10/25": "jogja-201025",
  "Kupang 28/10/25": "kupang-281025",
  "Pontianak 21-22/11/25": "pontianak-21221125",
  "Webinar Mandiri 4/11/25": "webinar-mandiri-041125",
  "Webinar Mandiri 12/11/25": "webinar-mandiri-121125",
  "Leads Webinar Mandiri 12/11/25": "leads-webinar-mandiri-121125",
  "Webinar Mandiri 15/11/25": "webinar-mandiri-151125",
  "Webinar 15/11/25": "webinar-151125",
  "Webinar Smesco 17/11/25": "webinar-smesco-171125",
  "Webinar Mada 11/11/25": "webinar-mada-111125",
  "Webinar Mada 18/11/25": "webinar-mada-181125",
  "Webinar Mada 19/11/25": "webinar-mada-191125",
  // fallback token without date
  "Webinar Mandiri": "webinar-mandiri-151125",
};

function parseCsv(text) {
  const rows = [];
  const lines = text.split(/\r?\n/).filter(Boolean);
  if (!lines.length) return rows;
  const header = parseLine(lines[0]);
  for (let i = 1; i < lines.length; i++) {
    const cols = parseLine(lines[i]);
    if (cols.length !== header.length) continue;
    const obj = {};
    for (let j = 0; j < header.length; j++) obj[header[j]] = cols[j];
    rows.push(obj);
  }
  return rows;
}

function parseLine(line) {
  const result = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"' && line[i + 1] === '"') {
      current += '"';
      i++;
    } else if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === "," && !inQuotes) {
      result.push(current);
      current = "";
    } else {
      current += ch;
    }
  }
  result.push(current);
  return result.map((v) => v.trim());
}

function normalizeTokens(trainingRaw) {
  if (!trainingRaw) return [];
  return trainingRaw
    .replace(/\s+dan\s+/gi, ",")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

async function upsertEvents(defs) {
  const { error } = await supabase.from("events").upsert(
    defs.map((d) => ({
      title: d.title,
      slug: d.slug,
      mode: d.mode,
      start_at: d.start_at,
      end_at: d.end_at,
      status: "published",
      location: d.location || null,
      online_link: d.mode === "online" ? "https://example.com" : null,
    })),
    { onConflict: "slug" }
  );
  if (error) throw error;
  const { data: rows, error: err } = await supabase.from("events").select("id, slug");
  if (err) throw err;
  const map = new Map();
  (rows || []).forEach((r) => map.set(r.slug, r.id));
  return map;
}

async function findOrCreateCustomer(email, fullName) {
  const { data } = await supabase.from("customers_current").select("guid, full_name").ilike("email", email).maybeSingle();
  if (data) return { guid: data.guid, created: false };
  const now = new Date().toISOString();
  const guid = crypto.randomUUID();
  const { error } = await supabase.from("customers_current").insert({
    guid,
    email,
    full_name: fullName || email,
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
  if (error) throw error;
  return { guid, created: true };
}

async function run() {
  console.log(`Reading CSV: ${CSV_PATH}`);
  const csvText = fs.readFileSync(CSV_PATH, "utf8");
  const rows = parseCsv(csvText);
  console.log(`Rows parsed: ${rows.length}`);

  console.log("Upserting events...");
  const slugToId = await upsertEvents(eventDefs);
  console.log(`Events available: ${slugToId.size}`);

  const stats = {
    processed: 0,
    skippedNoEmail: 0,
    unknownTokens: new Set(),
    missingEvent: 0,
    regInserted: 0,
    regDuplicate: 0,
    customersCreated: 0,
  };

  for (const row of rows) {
    stats.processed += 1;
    const email = (row["Email"] || "").trim().toLowerCase();
    if (!email) {
      stats.skippedNoEmail += 1;
      continue;
    }
    const name = (row["Nama"] || "").trim() || email;
    const phoneRaw = (row["No HP"] || "").replace(/[^0-9+]/g, "");
    const business = (row["Jenis Usaha"] || "").trim() || null;
    const tokens = normalizeTokens(row["Nama Training/Sumber Data"]);
    const slugs = new Set();
    tokens.forEach((t) => {
      const slug = tokenToSlug[t] || (t.startsWith("Webinar Mandiri") ? tokenToSlug["Webinar Mandiri"] : null);
      if (slug) slugs.add(slug);
      else stats.unknownTokens.add(t);
    });
    if (!slugs.size) {
      stats.missingEvent += 1;
      continue;
    }

    let customerGuid;
    try {
      const { guid, created } = await findOrCreateCustomer(email, name);
      customerGuid = guid;
      if (created) stats.customersCreated += 1;
    } catch (e) {
      console.error("Create customer failed for", email, e.message);
      continue;
    }

    for (const slug of slugs) {
      const eventId = slugToId.get(slug);
      if (!eventId) {
        stats.missingEvent += 1;
        continue;
      }
      const payload = {
        event_id: eventId,
        customer_guid: customerGuid,
        full_name: name,
        email,
        phone: phoneRaw || null,
        business_name: business,
        status: "registered",
        source: "manual",
      };
      const { error } = await supabase.from("event_registrations").upsert(payload, { onConflict: "event_id,email" });
      if (error) {
        if (error.message && error.message.includes("duplicate")) {
          stats.regDuplicate += 1;
        } else {
          console.error("Insert reg failed for", email, "event", slug, error.message);
        }
      } else {
        stats.regInserted += 1;
      }
    }
  }

  console.log("Import done:");
  console.log(JSON.stringify({
    processed: stats.processed,
    skippedNoEmail: stats.skippedNoEmail,
    missingEvent: stats.missingEvent,
    regInserted: stats.regInserted,
    regDuplicate: stats.regDuplicate,
    customersCreated: stats.customersCreated,
    unknownTokens: Array.from(stats.unknownTokens),
  }, null, 2));
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
