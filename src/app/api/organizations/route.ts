import { NextResponse } from "next/server";
import { supabaseServerClient } from "@/lib/supabaseServer";

type OrgPayload = {
  id?: string;
  name?: string;
  code?: string;
  default_referral_code?: string | null;
  referral_code?: string | null;
};

async function getClient() {
  // CRUD but safe to prefer service role for inserts/updates/deletes.
  return supabaseServerClient();
}

export async function GET() {
  try {
    const supabase = await getClient();
    const { data: orgs, error: orgErr } = await supabase
      .from("organizations")
      .select("id, name, code, default_referral_code")
      .order("created_at", { ascending: false });
    if (orgErr) throw orgErr;

    const orgIds = orgs?.map((o) => o.id) ?? [];
    let referrals: { code: string; organization_id: string; is_active: boolean }[] = [];
    if (orgIds.length > 0) {
      const { data: refData, error: refErr } = await supabase
        .from("referral_codes")
        .select("code, organization_id, is_active")
        .in("organization_id", orgIds);
      if (refErr) throw refErr;
      referrals = refData ?? [];
    }

    const response = (orgs ?? []).map((o) => ({
      ...o,
      referral_codes: referrals.filter((r) => r.organization_id === o.id).map((r) => r.code),
    }));

    return NextResponse.json({ data: response });
  } catch (error: any) {
    return NextResponse.json({ error: error?.message ?? "Failed to fetch organizations" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body: OrgPayload = await req.json();
    if (!body.name || !body.code) {
      return NextResponse.json({ error: "name and code are required" }, { status: 400 });
    }
    const supabase = await getClient();

    const { data: orgData, error: orgErr } = await supabase
      .from("organizations")
      .insert({
        name: body.name,
        code: body.code,
        default_referral_code: body.default_referral_code ?? body.referral_code ?? null,
      })
      .select("id, name, code, default_referral_code")
      .single();
    if (orgErr) throw orgErr;

    if (body.referral_code) {
      const { error: refErr } = await supabase
        .from("referral_codes")
        .upsert({
          code: body.referral_code,
          organization_id: orgData.id,
          is_active: true,
        });
      if (refErr) throw refErr;
    }

    return NextResponse.json({ data: orgData });
  } catch (error: any) {
    return NextResponse.json({ error: error?.message ?? "Failed to create organization" }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  try {
    const body: OrgPayload = await req.json();
    if (!body.id || !body.name || !body.code) {
      return NextResponse.json({ error: "id, name, code are required" }, { status: 400 });
    }
    const supabase = await getClient();

    const { data: orgData, error: orgErr } = await supabase
      .from("organizations")
      .update({
        name: body.name,
        code: body.code,
        default_referral_code: body.default_referral_code ?? body.referral_code ?? null,
      })
      .eq("id", body.id)
      .select("id, name, code, default_referral_code")
      .single();
    if (orgErr) throw orgErr;

    if (body.referral_code) {
      const { error: refErr } = await supabase
        .from("referral_codes")
        .upsert({
          code: body.referral_code,
          organization_id: body.id,
          is_active: true,
        });
      if (refErr) throw refErr;
    }

    return NextResponse.json({ data: orgData });
  } catch (error: any) {
    return NextResponse.json({ error: error?.message ?? "Failed to update organization" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const url = new URL(req.url);
    const id = url.searchParams.get("id");
    if (!id) return NextResponse.json({ error: "id is required" }, { status: 400 });
    const supabase = await getClient();
    const { error } = await supabase.from("organizations").delete().eq("id", id);
    if (error) throw error;
    return NextResponse.json({ ok: true });
  } catch (error: any) {
    return NextResponse.json({ error: error?.message ?? "Failed to delete organization" }, { status: 500 });
  }
}
