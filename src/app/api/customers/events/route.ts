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
      .from("event_registrations")
      .select(
        `
        id,
        event_id,
        customer_guid,
        status,
        registered_at,
        events:events (
          id,
          title,
          slug,
          mode,
          start_at,
          end_at
        )
      `
      )
      .eq("customer_guid", guid)
      .order("registered_at", { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ data });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message ?? "Failed to fetch customer events" }, { status: 500 });
  }
}
