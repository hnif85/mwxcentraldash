import { NextRequest, NextResponse } from "next/server";
import { supabaseServerClient } from "@/lib/supabaseServer";

const SELECT_FIELDS =
  "id, title, description, mode, start_at, end_at, location, online_link, status, quota, slug, banner_url, organization_id, created_at, updated_at";

export async function GET(_req: NextRequest, { params }: { params: { event: string } }) {
  try {
    const supabase = supabaseServerClient();
    const { data, error } = await supabase.from("events").select(SELECT_FIELDS).eq("id", params.event).maybeSingle();
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    if (!data) return NextResponse.json({ error: "Not found" }, { status: 404 });

    const { count } = await supabase
      .from("event_registrations")
      .select("id", { count: "exact", head: true })
      .eq("event_id", params.event);

    return NextResponse.json({ data: { ...data, registration_count: count ?? 0 } });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message ?? "Failed to fetch event" }, { status: 500 });
  }
}

export async function PUT(request: NextRequest, { params }: { params: { event: string } }) {
  try {
    const supabase = supabaseServerClient();
    const body = await request.json();
    const {
      title,
      description,
      mode,
      start_at,
      end_at,
      location,
      online_link,
      status,
      quota,
      slug,
      banner_url,
      organization_id = null,
    } = body || {};

    if (!title || !mode || !start_at || !end_at) {
      return NextResponse.json({ error: "title, mode, start_at, end_at are required" }, { status: 400 });
    }
    if (!["online", "offline"].includes(mode)) {
      return NextResponse.json({ error: "mode must be online or offline" }, { status: 400 });
    }
    if (mode === "online" && !online_link) {
      return NextResponse.json({ error: "online_link is required for online event" }, { status: 400 });
    }
    if (mode === "offline" && !location) {
      return NextResponse.json({ error: "location is required for offline event" }, { status: 400 });
    }
    if (status && !["draft", "published", "archived"].includes(status)) {
      return NextResponse.json({ error: "status invalid" }, { status: 400 });
    }
    if (new Date(start_at).getTime() > new Date(end_at).getTime()) {
      return NextResponse.json({ error: "start_at must be before or equal to end_at" }, { status: 400 });
    }

    const orgId = organization_id && organization_id !== "undefined" ? organization_id : null;

    const payload: Record<string, any> = {
      title,
      description,
      mode,
      start_at,
      end_at,
      location: location || null,
      online_link: online_link || null,
      quota: quota ?? null,
      slug,
      banner_url: banner_url || null,
      organization_id: orgId,
    };
    if (status) payload.status = status;

    const { data, error } = await supabase
      .from("events")
      .update(payload)
      .eq("id", params.event)
      .select(SELECT_FIELDS)
      .single();
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    return NextResponse.json({ data });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message ?? "Failed to update event" }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest, { params }: { params: { event: string } }) {
  try {
    const supabase = supabaseServerClient();
    const body = await request.json();
    const { status } = body || {};
    if (!["draft", "published", "archived"].includes(status)) {
      return NextResponse.json({ error: "status invalid" }, { status: 400 });
    }
    const { data, error } = await supabase
      .from("events")
      .update({ status })
      .eq("id", params.event)
      .select(SELECT_FIELDS)
      .single();
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ data });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message ?? "Failed to update status" }, { status: 500 });
  }
}
