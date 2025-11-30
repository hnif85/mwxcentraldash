import { NextRequest, NextResponse } from "next/server";
import { supabaseServerClient } from "@/lib/supabaseServer";

function isEmailValid(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

type RouteParams = Promise<{ event: string }>;

export async function POST(request: NextRequest, { params }: { params: RouteParams }) {
  try {
    const { event } = await params;
    const supabase = supabaseServerClient({ serviceRole: false });
    const body = await request.json();
    const email = (body?.email || "").toLowerCase().trim();
    if (!isEmailValid(email)) {
      return NextResponse.json({ error: "Email tidak valid" }, { status: 400 });
    }

    const selectFields = "id, title, status, start_at, end_at, slug";
    // Only resolve by slug for public registration.
    const { data: event, error: eventErr } = await supabase
      .from("events")
      .select(selectFields)
      .eq("slug", event)
      .maybeSingle();
    if (eventErr) return NextResponse.json({ error: eventErr.message }, { status: 500 });
    if (!event || event.status !== "published") {
      return NextResponse.json({ error: "Event tidak tersedia" }, { status: 404 });
    }

    const { data: customer } = await supabase
      .from("customers_current")
      .select("guid, full_name, email")
      .ilike("email", email)
      .maybeSingle();

    return NextResponse.json({
      exists: Boolean(customer),
      customer_guid: customer?.guid ?? null,
      prefill: customer
        ? {
            full_name: customer.full_name,
            email: customer.email,
          }
        : null,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message ?? "Gagal cek email" }, { status: 500 });
  }
}
