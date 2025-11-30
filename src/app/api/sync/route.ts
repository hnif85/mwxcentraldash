import { NextResponse } from "next/server";
import fetch from "node-fetch";
import { supabaseServerClient } from "@/lib/supabaseServer";

type CustomerApi = {
  guid: string;
  username?: string;
  full_name?: string;
  email?: string;
  referal_code?: string;
  status?: string;
  is_email_verified?: boolean;
  is_free_trial_use?: boolean;
  created_at?: string;
  updated_at?: string;
  subscribe_list?: Array<{
    transaction_id?: string;
    product_list?: Array<{
      expired_at?: string;
      product_id?: string;
      product_name?: string;
      status?: string;
      subscribe_id: string;
    }>;
  }>;
};

const CUSTOMER_LIST_PATH = "/cms-service/customer/list";

async function fetchCustomers(apiKey: string, baseUrl: string) {
  const limit = 10000; // batch besar
  let offset = 0;
  let page = 1;
  let expectedTotal: number | null = null;
  const customers: CustomerApi[] = [];

  while (true) {
    // Fix: Gunakan hanya limit + offset (hapus parameter page yang konflik)
    const url = `${baseUrl}${CUSTOMER_LIST_PATH}?limit=${limit}&offset=${offset}`;
    console.log(`Fetching page ${page}, offset ${offset}, limit ${limit}`);
    
    const res = await fetch(url, {
      headers: { "x-api-key": apiKey },
    });
    if (!res.ok) {
      throw new Error(`Fetch customers failed: ${res.status} ${res.statusText}`);
    }
    const body: any = await res.json();
    if (body?.status !== "success") {
      throw new Error(body?.message_id || "API returned non-success");
    }
    
    const pageCustomers: CustomerApi[] = body?.data?.customers ?? [];
    const pageCount = pageCustomers.length;
    const totalData = body?.data?.total_data;
    
    // Set expectedTotal hanya sekali di awal
    if (typeof totalData === "number" && expectedTotal === null) {
      expectedTotal = totalData;
      console.log(`Expected total data: ${expectedTotal}`);
    }
    
    customers.push(...pageCustomers);
    console.log(`Fetched ${pageCount} records from page ${page}, total fetched: ${customers.length}`);

    // Break conditions:
    // 1. Jika expectedTotal tersedia dan kita sudah ambil semuanya
    // 2. Jika pageCount < limit (berarti ini page terakhir)
    if (expectedTotal && customers.length >= expectedTotal) {
      console.log(`Reached expected total: ${customers.length}/${expectedTotal}`);
      break;
    }
    
    if (pageCount < limit) {
      console.log(`Last page reached: pageCount ${pageCount} < limit ${limit}`);
      break;
    }

    // Lanjut ke halaman berikutnya
    offset += pageCount;
    page += 1;
    
    // Safeguard: maksimal 1000 halaman untuk mencegah infinite loop
    if (page > 1000) {
      console.warn(`Reached safeguard limit of 1000 pages`);
      break;
    }
  }

  if (expectedTotal && customers.length < expectedTotal) {
    throw new Error(`Fetched ${customers.length} of expected total_data ${expectedTotal}. Last page had ${customers.length % limit} records.`);
  }

  console.log(`Total fetched: ${customers.length} customers`);
  return customers;
}

export async function POST() {
  const apiKey = process.env.MWX_API_KEY;
  const baseUrl = process.env.MWX_CUSTOMER_BASE || "https://api-mwxmarket.mwxmarket.ai";
  if (!apiKey) {
    return NextResponse.json({ error: "Missing MWX_API_KEY" }, { status: 500 });
  }

  const supabase = supabaseServerClient();
  const startedAt = new Date();
  let syncJobId: string | null = null;
  const nowMs = Date.now();

  const insertSyncJob = async (payload: Record<string, any>) => {
    const { data, error } = await supabase
      .from("sync_jobs")
      .insert([{ id: crypto.randomUUID(), ...payload }])
      .select("id")
      .single();
    if (error) throw error;
    syncJobId = data.id as string;
  };

  try {
    await insertSyncJob({ started_at: startedAt.toISOString(), status: "running" });

    console.log("Starting customer sync...");
    const customers = await fetchCustomers(apiKey, baseUrl);
    const syncedAt = new Date().toISOString();

    console.log(`Processing ${customers.length} customers for database...`);

    // Dedup customer by guid to avoid ON CONFLICT issues inside single upsert
    const customerMap = new Map<string, any>();
    const duplicateGuids = [];
    
    for (let i = 0; i < customers.length; i++) {
      const c = customers[i];
      if (!c.guid) {
        console.warn(`Skipping customer at index ${i} - missing guid`);
        continue;
      }

      if (customerMap.has(c.guid)) {
        duplicateGuids.push(c.guid);
        console.warn(`Duplicate GUID found: ${c.guid} at index ${i}`);
        // Update dengan data terbaru (dari index yang lebih besar)
      }

      customerMap.set(c.guid, {
        guid: c.guid,
        username: c.username ?? null,
        full_name: c.full_name ?? null,
        email: c.email ?? null,
        referal_code: c.referal_code ?? null,
        status: c.status ?? null,
        is_email_verified: c.is_email_verified ?? false,
        is_free_trial_use: c.is_free_trial_use ?? false,
        created_at: c.created_at ? new Date(c.created_at).toISOString() : null,
        updated_at: c.updated_at ? new Date(c.updated_at).toISOString() : null,
        raw_payload: c,
        synced_at: syncedAt,
      });
    }
    
    if (duplicateGuids.length > 0) {
      console.warn(`Found ${duplicateGuids.length} duplicate GUIDs:`, duplicateGuids.slice(0, 5));
    }
    
    const customerRows = Array.from(customerMap.values());
    console.log(`Unique customers after deduplication: ${customerRows.length}`);

    // Flatten subscriptions, dedup by subscribe_id
    const subsMap = new Map<string, any>();
    const duplicateSubs = [];
    
    for (const c of customers) {
      for (const item of c.subscribe_list || []) {
        for (const p of item.product_list || []) {
          if (!p.subscribe_id) continue;
          
          if (subsMap.has(p.subscribe_id)) {
            duplicateSubs.push(p.subscribe_id);
          }
          
          subsMap.set(p.subscribe_id, {
            subscribe_id: p.subscribe_id,
            customer_guid: c.guid,
            product_id: p.product_id ?? null,
            product_name: p.product_name ?? null,
            status: p.status ?? null,
            expired_at: p.expired_at ? new Date(p.expired_at).toISOString() : null,
            transaction_id: item.transaction_id ?? null,
            synced_at: syncedAt,
          });
        }
      }
    }
    const subs = Array.from(subsMap.values());

    // Derive status per customer based on subscription expiry
    type StatusAgg = { total: number; expired: number; warning: number };
    const statusAggByGuid = new Map<string, StatusAgg>();
    for (const sub of subs) {
      const guid = sub.customer_guid;
      if (!guid) continue;
      const agg = statusAggByGuid.get(guid) || { total: 0, expired: 0, warning: 0 };
      agg.total += 1;

      const labelActive = (sub.status || "").toLowerCase().startsWith("active");
      const expMs = sub.expired_at ? new Date(sub.expired_at).getTime() : null;
      const isExpired = expMs !== null ? expMs < nowMs : false;
      const isWarning = expMs !== null && !isExpired && expMs - nowMs <= 7 * 24 * 60 * 60 * 1000;

      if (isExpired || !labelActive) {
        agg.expired += 1;
      } else if (isWarning) {
        agg.warning += 1;
      }
      statusAggByGuid.set(guid, agg);
    }

    const statusByGuid = new Map<string, string>();
    statusAggByGuid.forEach((agg, guid) => {
      if (agg.total === 0) {
        statusByGuid.set(guid, "none");
        return;
      }
      if (agg.expired > 0) {
        const pct = Math.round((agg.expired / agg.total) * 100);
        statusByGuid.set(guid, `${pct}% expired`);
        return;
      }
      if (agg.warning > 0) {
        const pct = Math.round((agg.warning / agg.total) * 100);
        statusByGuid.set(guid, `${pct}% warning`);
        return;
      }
      statusByGuid.set(guid, "active");
    });

    // Apply derived status into customer rows
    const customerRowsWithStatus = customerRows.map((c) => {
      const derived = statusByGuid.get(c.guid);
      const hasSubs = statusByGuid.has(c.guid);
      // No subscription: mark as registered
      const finalStatus = derived ?? (hasSubs ? "active" : "registered");
      return {
        ...c,
        status: finalStatus,
      };
    });

    console.log(`Prepared ${customerRowsWithStatus.length} customers for upsert...`);
    console.log(`Prepared ${subs.length} subscriptions for upsert...`);

    // Clear existing customers_current untuk memastikan data bersih
    console.log("Clearing existing customers_current data...");
    await supabase.from("customers_current").delete().neq("guid", "00000000-0000-0000-0000-000000000000");
    
    console.log("Clearing existing subscriptions_current data...");
    await supabase.from("subscriptions_current").delete().neq("subscribe_id", "temp");

    console.log(`Upserting ${customerRows.length} customers...`);
    const { error: upsertCustomersError } = await supabase
      .from("customers_current")
      .upsert(customerRowsWithStatus, { onConflict: "guid" });
    if (upsertCustomersError) {
      console.error("Upsert customers error:", upsertCustomersError);
      throw upsertCustomersError;
    }

    console.log(`Inserting ${customerRows.length} customer history records...`);
    if (customerRows.length > 0) {
      const historyRows = customerRows.map((c) => ({
        customer_guid: c.guid,
        snapshot: c.raw_payload,
        change_note: "sync",
        changed_at: syncedAt,
      }));
      await supabase.from("customers_history").insert(historyRows).select().limit(1);
    }

    console.log(`Upserting ${subs.length} subscriptions...`);
    if (subs.length > 0) {
      const { error: upsertSubsError } = await supabase
        .from("subscriptions_current")
        .upsert(subs, { onConflict: "subscribe_id" });
      if (upsertSubsError) {
        console.error("Upsert subscriptions error:", upsertSubsError);
        throw upsertSubsError;
      }

      const subsHistory = subs.map((s) => ({
        subscribe_id: s.subscribe_id,
        customer_guid: s.customer_guid,
        snapshot: s,
        change_note: "sync",
        changed_at: syncedAt,
      }));
      await supabase.from("subscriptions_history").insert(subsHistory).select().limit(1);
    }

    const finishedAt = new Date();
    const durationMs = finishedAt.getTime() - startedAt.getTime();

    if (syncJobId) {
      await supabase
        .from("sync_jobs")
        .update({
          finished_at: finishedAt.toISOString(),
          status: "success",
          duration_ms: durationMs,
          total_customers: customerRows.length,
          total_subscriptions: subs.length,
        })
        .eq("id", syncJobId);
    }

    console.log(`Sync completed successfully in ${durationMs}ms`);
    console.log(`Final results: ${customerRows.length} customers, ${subs.length} subscriptions`);
    return NextResponse.json({
      status: "success",
      total_customers: customerRows.length,
      total_subscriptions: subs.length,
      duration_ms: durationMs,
      duplicates_found: {
        guids: duplicateGuids.length,
        subscriptions: duplicateSubs.length
      }
    });
  } catch (error: any) {
    console.error("Sync failed:", error);
    const finishedAt = new Date();
    if (syncJobId) {
      await supabase
        .from("sync_jobs")
        .update({
          finished_at: finishedAt.toISOString(),
          status: "failed",
          note: error?.message || "sync failed",
        })
        .eq("id", syncJobId);
    }
    return NextResponse.json({ status: "failed", error: error?.message ?? "sync failed" }, { status: 500 });
  }
}
