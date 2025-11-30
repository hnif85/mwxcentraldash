import { supabaseServerClient } from "@/lib/supabaseServer";
import OrganizationManager from "./OrganizationManager";
import styles from "./page.module.css";

async function getData() {
  const supabase = supabaseServerClient({ serviceRole: false });
  const { data: orgs } = await supabase
    .from("organizations")
    .select("id, name, code, default_referral_code")
    .order("created_at", { ascending: false });

  const ids = orgs?.map((o) => o.id) ?? [];
  let refs: { code: string; organization_id: string }[] = [];
  if (ids.length) {
    const { data: refData } = await supabase
      .from("referral_codes")
      .select("code, organization_id")
      .in("organization_id", ids);
    refs = refData ?? [];
  }

  const merged =
    orgs?.map((o) => ({
      ...o,
      referral_codes: refs.filter((r) => r.organization_id === o.id).map((r) => r.code),
    })) ?? [];

  return merged;
}

export default async function OrganizationsPage() {
  const data = await getData();
  return (
    <div className={styles.page}>
      <div className={styles.content}>
        <header className={styles.header}>
          <p className={styles.kicker}>Setting</p>
          <h1>Organisasi & Referral Code</h1>
          <p className={styles.subtitle}>Kelola organisasi dan hubungan ke referral_codes.</p>
        </header>
        <OrganizationManager initialData={data} />
      </div>
    </div>
  );
}
