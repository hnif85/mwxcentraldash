import { NextResponse } from "next/server";
import { supabaseServerClient } from "@/lib/supabaseServer";

export async function GET() {
  try {
    const supabase = supabaseServerClient({ serviceRole: false });
    const { data, error } = await supabase.from("organizations").select("default_referral_code, name");

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const options = (data || [])
      .filter((r) => r.default_referral_code)
      .map((r) => ({ code: r.default_referral_code as string, label: r.name || (r.default_referral_code as string) }));

    return NextResponse.json({ data: options });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message ?? "Failed to load referral codes" }, { status: 500 });
  }
}
