import { supabaseServerClient } from "@/lib/supabaseServer";
import { hashPassword } from "@/lib/localAuth";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const full_name = (body.full_name as string | undefined)?.trim() || null;
  const email = (body.email as string | undefined)?.trim().toLowerCase();
  const password = body.password as string | undefined;
  const role = (body.role as string | undefined) || "admin_instansi";
  const organization_id = (body.organization_id as string | undefined)?.trim() || null;

  if (!email || !password) {
    return NextResponse.json({ error: "Email dan password wajib diisi." }, { status: 400 });
  }
  if (password.length < 8) {
    return NextResponse.json({ error: "Password minimal 8 karakter." }, { status: 400 });
  }

  const supabase = supabaseServerClient();

  const { data: existing } = await supabase.from("app_users").select("id").eq("email", email).maybeSingle();
  if (existing) {
    return NextResponse.json({ error: "Email sudah terdaftar." }, { status: 409 });
  }

  const { hash, salt } = hashPassword(password);

  const { data, error } = await supabase
    .from("app_users")
    .insert({
      email,
      full_name,
      role,
      organization_id,
      password_hash: hash,
      password_salt: salt,
    })
    .select("id, email, full_name, role, organization_id")
    .single();

  if (error || !data) {
    return NextResponse.json(
      {
        error:
          error?.message ||
          "Gagal membuat user baru. Pastikan kolom password_hash dan password_salt tersedia di tabel app_users.",
      },
      { status: 500 }
    );
  }

  return NextResponse.json({ user: data }, { status: 201 });
}
