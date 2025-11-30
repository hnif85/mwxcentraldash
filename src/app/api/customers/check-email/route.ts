import { NextRequest, NextResponse } from "next/server";
import { supabaseServerClient } from "@/lib/supabaseServer";

function isEmailValid(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export async function POST(request: NextRequest) {
  try {
    const supabase = supabaseServerClient({ serviceRole: false });
    const body = await request.json();
    const email = (body?.email || "").toLowerCase().trim();

    if (!isEmailValid(email)) {
      return NextResponse.json({ error: "Email tidak valid" }, { status: 400 });
    }

    const { data: customer, error } = await supabase
      .from("customers_current")
      .select("guid, full_name, email")
      .ilike("email", email)
      .maybeSingle();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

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
