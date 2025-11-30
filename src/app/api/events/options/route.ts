import { NextResponse } from "next/server";
import { supabaseServerClient } from "@/lib/supabaseServer";

export async function GET() {
  try {
    const supabase = supabaseServerClient({ serviceRole: false });
    const { data, error } = await supabase
      .from("events")
      .select("id, title, slug, status")
      .order("title", { ascending: true });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    // Only show published events for filter options
    const options = (data || [])
      .filter((ev) => ev.status === "published")
      .map((ev) => ({ id: ev.id, title: ev.title, slug: ev.slug }));

    return NextResponse.json({ data: options });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message ?? "Failed to fetch events" }, { status: 500 });
  }
}
