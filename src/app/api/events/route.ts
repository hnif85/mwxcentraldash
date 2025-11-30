import { NextRequest, NextResponse } from "next/server";
import { supabaseServerClient } from "@/lib/supabaseServer";

const MAX_LIMIT = 100;

function slugify(title: string) {
  const base = title
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  const fallback = base || "event";
  const suffix = Math.random().toString(36).slice(2, 6);
  return `${fallback}-${suffix}`;
}

export async function GET(request: NextRequest) {
  try {
    const supabase = supabaseServerClient();
    const searchParams = request.nextUrl.searchParams;
    const status = searchParams.get("status");
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10));
    const limit = Math.min(MAX_LIMIT, Math.max(1, parseInt(searchParams.get("limit") || "20", 10)));
    const offset = (page - 1) * limit;

    let query = supabase
      .from("events")
      .select(
        "id, title, description, mode, start_at, end_at, location, online_link, status, quota, slug, banner_url, organization_id, created_at, updated_at",
        { count: "exact" }
      )
      .order("start_at", { ascending: false })
      .range(offset, offset + limit - 1);

    if (status) {
      query = query.eq("status", status);
    }

    const { data, error, count } = await query;
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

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
    return NextResponse.json({ error: err?.message ?? "Failed to fetch events" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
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
      status = "draft",
      quota = null,
      slug,
      banner_url,
      organization_id = null,
      created_by = null,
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
    if (!["draft", "published", "archived"].includes(status)) {
      return NextResponse.json({ error: "status invalid" }, { status: 400 });
    }
    if (new Date(start_at).getTime() > new Date(end_at).getTime()) {
      return NextResponse.json({ error: "start_at must be before or equal to end_at" }, { status: 400 });
    }

    const finalSlug = slug || slugify(title);
    const orgId = organization_id && organization_id !== "undefined" ? organization_id : null;

    const { data, error } = await supabase
      .from("events")
      .insert({
        title,
        description,
        mode,
        start_at,
        end_at,
        location: location || null,
        online_link: online_link || null,
        status,
        quota: quota ?? null,
        slug: finalSlug,
        banner_url: banner_url || null,
        created_by,
        organization_id: orgId,
      })
      .select(
        "id, title, description, mode, start_at, end_at, location, online_link, status, quota, slug, banner_url, organization_id, created_at, updated_at"
      )
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ data });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message ?? "Failed to create event" }, { status: 500 });
  }
}
