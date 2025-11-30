import { supabaseServerClient } from "@/lib/supabaseServer";
import { signSession, validatePassword } from "@/lib/localAuth";
import { NextResponse } from "next/server";

type DbUser = {
  id: string;
  email: string;
  full_name: string | null;
  role: "superadmin" | "admin_instansi" | string;
  organization_id: string | null;
  password_hash: string | null;
  password_salt: string | null;
};

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const email = (body.email as string | undefined)?.trim().toLowerCase();
  const password = body.password as string | undefined;

  if (!email || !password) {
    return NextResponse.json({ error: "Email dan password wajib diisi." }, { status: 400 });
  }

  const supabase = supabaseServerClient();
  const { data: user, error } = await supabase
    .from("app_users")
    .select("id, email, full_name, role, organization_id, password_hash, password_salt")
    .eq("email", email)
    .maybeSingle<DbUser>();

  if (error) {
    return NextResponse.json(
      { error: `Gagal mengambil data user. Pastikan kolom password_hash & password_salt tersedia. (${error.message})` },
      { status: 500 }
    );
  }

  if (!user || !user.password_hash || !user.password_salt) {
    return NextResponse.json({ error: "Email atau password salah." }, { status: 401 });
  }

  const isValid = validatePassword(password, user.password_salt, user.password_hash);
  if (!isValid) {
    return NextResponse.json({ error: "Email atau password salah." }, { status: 401 });
  }

  const session = signSession({
    userId: user.id,
    email: user.email,
    role: user.role,
    organization_id: user.organization_id,
  });

  const publicUser = {
    id: user.id,
    email: user.email,
    full_name: user.full_name,
    role: user.role,
    organization_id: user.organization_id,
  };

  const response = NextResponse.json({ user: publicUser });
  response.cookies.set({
    name: "app_auth",
    value: session,
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
  return response;
}
