import { supabaseServerClient } from "@/lib/supabaseServer";
import { verifySession } from "@/lib/localAuth";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

export async function GET() {
  const token = cookies().get("app_auth")?.value;
  if (!token) {
    return NextResponse.json({ user: null }, { status: 401 });
  }

  const payload = verifySession(token);
  if (!payload) {
    const res = NextResponse.json({ user: null }, { status: 401 });
    res.cookies.set({ name: "app_auth", value: "", path: "/", maxAge: 0 });
    return res;
  }

  const supabase = supabaseServerClient();
  const { data: user, error } = await supabase
    .from("app_users")
    .select("id, email, full_name, role, organization_id")
    .eq("id", payload.userId)
    .maybeSingle();

  if (error || !user) {
    const res = NextResponse.json({ user: null }, { status: 401 });
    res.cookies.set({ name: "app_auth", value: "", path: "/", maxAge: 0 });
    return res;
  }

  return NextResponse.json({ user });
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set({ name: "app_auth", value: "", path: "/", maxAge: 0 });
  return res;
}
