import styles from "./page.module.css";
import Link from "next/link";
import { supabaseServerClient } from "@/lib/supabaseServer";
import SyncButton from "@/components/SyncButton";
import CustomersTable from "@/components/CustomersTable";

type CustomerRow = {
  guid: string;
  username: string | null;
  full_name: string | null;
  email: string | null;
  referal_code: string | null;
  status: string | null;
  subscription_count: number;
  created_at: string | null;
};

async function getDashboardData() {
  // Use anon key for reads if service key not provided.
  const supabase = supabaseServerClient({ serviceRole: false });

  const [
    totalUsersRes,
    newUsersRes,
    activeSubsRes,
    instansiRes,
    syncJobRes,
  ] = await Promise.all([
    supabase.from("customers_current").select("guid", { count: "exact", head: true }),
    supabase
      .from("customers_current")
      .select("guid", { count: "exact", head: true })
      .gt("created_at", new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()),
    supabase
      .from("subscriptions_current")
      .select("subscribe_id", { count: "exact", head: true })
      .ilike("status", "active%"),
    supabase.from("customers_current").select("referal_code").not("referal_code", "is", null),
    supabase
      .from("sync_jobs")
      .select("id, started_at, finished_at, status, duration_ms, total_customers, total_subscriptions, note")
      .order("finished_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  const totalUsers = totalUsersRes.count ?? 0;
  const newUsers24h = newUsersRes.count ?? 0;
  const activeSubs = activeSubsRes.count ?? 0;

  const totalInstansi = new Set((instansiRes.data || []).map((r) => r.referal_code)).size;

  // User without subscription: fetch minimal guid list (limit large enough for bootstrap)
  const allGuidsRes = await supabase.from("customers_current").select("guid");
  const subsRes = await supabase.from("subscriptions_current").select("customer_guid");
  const subSet = new Set((subsRes.data || []).map((s) => s.customer_guid).filter(Boolean));
  const totalNoSubs = (allGuidsRes.data || []).filter((c) => !subSet.has(c.guid)).length;

  return {
    summary: {
      totalUsers,
      totalInstansi,
      newUsers24h,
      activeSubs,
      userWithoutSubs: totalNoSubs,
    },
    lastSync: syncJobRes.data || null,
  };
}

export async function ServerPage() {
  const data = await getDashboardData();

  const summaryCards = [
    { label: "Total User", value: data.summary.totalUsers, hint: "customers_current" },
    { label: "Total Instansi", value: data.summary.totalInstansi, hint: "distinct referral_code" },
    { label: "New User (24h)", value: data.summary.newUsers24h, hint: "created_at >= 24h" },
    { label: "Active Subscription", value: data.summary.activeSubs, hint: "subscriptions_current" },
    { label: "User w/o Subscription", value: data.summary.userWithoutSubs, hint: "no product" },
  ];

  return (
    <div className={styles.shell}>
      <aside className={styles.sidebar}>
        <div className={styles.brand}>
          <div className={styles.brandIcon}>CC</div>
          <div>
            <div className={styles.brandTitle}>Command Center</div>
            <div className={styles.brandSub}>Dashboard Modul 0</div>
          </div>
        </div>
        <nav className={styles.nav}>
          <Link className={styles.navItemActive} href="/dashboard">
            Dashboard
          </Link>
          <Link className={styles.navItem} href="/organizations">
            Organizations
          </Link>
          <Link className={styles.navItem} href="/">
            Login
          </Link>
          <Link className={styles.navItem} href="#">
            CRM (coming soon)
          </Link>
        </nav>
        <div className={styles.helperBox}>
          <div className={styles.helperTitle}>Akses</div>
          <p>Superadmin dapat sync. Admin instansi hanya melihat data instansinya.</p>
        </div>
      </aside>

      <main className={styles.main}>
        <header className={styles.header}>
          <div>
            <p className={styles.kicker}>Modul 0</p>
            <h1>Dashboard sinkronisasi user</h1>
            <p className={styles.subtitle}>
              Ringkasan customers_current, subscriptions_current, dan kontrol manual untuk menarik data via API MWX.
            </p>
          </div>
          <div className={styles.syncCard}>
            <div className={styles.syncRow}>
              <span className={`${styles.statusDot} ${styles.statusSuccess}`} />
              <span>Last sync: {data.lastSync?.finished_at || "belum ada"}</span>
            </div>
            <p className={styles.syncMeta}>
              Duration: {data.lastSync?.duration_ms ? `${(data.lastSync.duration_ms / 1000).toFixed(1)}s` : "-"} •
              Users: {data.lastSync?.total_customers ?? "-"} • Subs: {data.lastSync?.total_subscriptions ?? "-"}
            </p>
            <SyncButton />
          </div>
        </header>

        <section className={styles.cards}>
          {summaryCards.map((card) => (
            <div key={card.label} className={styles.card}>
              <p className={styles.cardLabel}>{card.label}</p>
              <p className={styles.cardValue}>{card.value}</p>
              <p className={styles.cardHint}>{card.hint}</p>
            </div>
          ))}
        </section>

        <section className={styles.tableSection}>
          <div className={styles.tableHeader}>
            <div>
              <p className={styles.tableTitle}>Users (customers_current)</p>
              <p className={styles.tableHint}>Data real dari Supabase dengan pagination & search email.</p>
            </div>
          </div>
          <CustomersTable />
        </section>
      </main>
    </div>
  );
}
