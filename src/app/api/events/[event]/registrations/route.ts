import { NextRequest, NextResponse } from "next/server";
import { supabaseServerClient } from "@/lib/supabaseServer";

const MAX_LIMIT = 100;
type RouteParams = Promise<{ event: string }>;

export async function GET(request: NextRequest, { params }: { params: RouteParams }) {
  try {
    const { event } = await params;
    const supabase = supabaseServerClient();
    const searchParams = request.nextUrl.searchParams;
    const status = searchParams.get("status");
    const email = searchParams.get("email");
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10));
    const limit = Math.min(MAX_LIMIT, Math.max(1, parseInt(searchParams.get("limit") || "20", 10)));
    const offset = (page - 1) * limit;

    let query = supabase
      .from("event_registrations")
      .select(
        "id, event_id, customer_guid, full_name, email, phone, address, business_name, national_id, status, source, registered_at",
        { count: "exact" }
      )
      .eq("event_id", event)
      .order("registered_at", { ascending: false })
      .range(offset, offset + limit - 1);

    if (status) query = query.eq("status", status);
    if (email) query = query.ilike("email", `%${email}%`);

    const { data, error, count } = await query;
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    const totalPages = Math.ceil((count || 0) / limit);
    return NextResponse.json({
      data,
      pagination: {
        page,
        limit,
        total: count || 0,
        totalPages,
        hasNext: page < totalPages,
        hasPrev: page > 1,
      },
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message ?? "Failed to fetch registrations" }, { status: 500 });
  }
}
