import { NextRequest, NextResponse } from "next/server";
import { supabaseServerClient } from "@/lib/supabaseServer";

export async function GET(request: NextRequest) {
  try {
    const guid = request.nextUrl.searchParams.get("guid");
    if (!guid) {
      return NextResponse.json({ error: "guid is required" }, { status: 400 });
    }

    const supabase = supabaseServerClient({ serviceRole: false });
    const { data, error } = await supabase
      .from("subscriptions_current")
      .select("subscribe_id, product_id, product_name, status, expired_at, transaction_id, synced_at")
      .eq("customer_guid", guid)
      .order("expired_at", { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ data });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message ?? "Failed to fetch subscriptions" }, { status: 500 });
  }
}
