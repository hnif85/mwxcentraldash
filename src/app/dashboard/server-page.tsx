import { Fragment } from "react";
import styles from "./page.module.css";
import { supabaseServerClient } from "@/lib/supabaseServer";
import Link from "next/link";
import SyncButton from "@/components/SyncButton";
import CustomersTable from "@/components/CustomersTable";
import Script from "next/script";

async function getDashboardData() {
  const supabase = supabaseServerClient({ serviceRole: true });

  const [totalUsersRes, newUsersRes, activeSubsRes, instansiRes, syncJobRes, orgRes] = await Promise.all([
    supabase.from("customers_current").select("guid", { count: "exact", head: true }),
    supabase
      .from("customers_current")
      .select("guid", { count: "exact", head: true })
      .gt("created_at", new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()),
    supabase.from("subscriptions_current").select("subscribe_id", { count: "exact", head: true }).ilike("status", "active%"),
    supabase.from("customers_current").select("referal_code").not("referal_code", "is", null),
    supabase
      .from("sync_jobs")
      .select("id, started_at, finished_at, status, duration_ms, total_customers, total_subscriptions, note")
      .order("finished_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase.from("organizations").select("id, name, default_referral_code"),
  ]);

  const totalUsers = totalUsersRes.count ?? 0;
  const newUsers24h = newUsersRes.count ?? 0;
  const activeSubs = activeSubsRes.count ?? 0;

  const totalInstansi = new Set((instansiRes.data || []).map((r) => r.referal_code)).size;

  const allGuidsRes = await supabase.from("customers_current").select("guid");
  const subsRes = await supabase.from("subscriptions_current").select("customer_guid");
  const subSet = new Set((subsRes.data || []).map((s) => s.customer_guid).filter(Boolean));
  const totalNoSubs = (allGuidsRes.data || []).filter((c) => !subSet.has(c.guid)).length;

  // Referral codes from organizations (map code -> org name)
  const orgMap = new Map<string, string>();
  const orgIdByCode = new Map<string, string>();
  (orgRes.data || [])
    .filter((o) => o.default_referral_code)
    .forEach((o) => {
      orgMap.set(o.default_referral_code as string, o.name || o.default_referral_code || "Unknown org");
      if (o.default_referral_code && o.id) {
        orgIdByCode.set(o.default_referral_code as string, o.id as string);
      }
    });
  const orgCodes = new Set(orgMap.keys());
  const orgIds = Array.from(new Set(Array.from(orgIdByCode.values())));

  // Events per organization
  const eventsByOrg = new Map<
    string,
    Array<{ id: string; title: string; status: string }>
  >();
  const eventIds: string[] = [];
  if (orgIds.length > 0) {
    const { data: evData } = await supabase
      .from("events")
      .select("id, title, status, organization_id")
      .in("organization_id", orgIds);
    (evData || []).forEach((ev) => {
      if (!ev.organization_id) return;
      const list = eventsByOrg.get(ev.organization_id) || [];
      list.push({ id: ev.id, title: ev.title || ev.id, status: ev.status || "draft" });
      eventsByOrg.set(ev.organization_id, list);
      eventIds.push(ev.id);
    });
  }

  // Event-level stats based on registrations + customer status
  const eventStats = new Map<
    string,
    { total: number; active: number; warning: number; expired: number; registered: number }
  >();

  if (eventIds.length > 0) {
    // Grab registrations and join customer status directly (align with SQL you ran)
    const { data: regs } = await supabase
      .from("event_registrations")
      .select("event_id, customer_guid, customers_current(status)")
      .in("event_id", eventIds);

    const seenByEvent = new Map<string, Set<string>>();

    (regs || []).forEach((r) => {
      if (!r.event_id) return;
      const guid = r.customer_guid || "";
      if (!seenByEvent.has(r.event_id)) seenByEvent.set(r.event_id, new Set());
      const seen = seenByEvent.get(r.event_id)!;
      if (seen.has(guid)) return; // avoid double-counting same customer in the same event
      seen.add(guid);

      const stat =
        eventStats.get(r.event_id) || { total: 0, active: 0, warning: 0, expired: 0, registered: 0 };
      stat.total += 1;
      const nestedStatus = (r as any).customers_current?.status as string | undefined;
      const status = (nestedStatus || "registered").toLowerCase();
      if (status.includes("expired")) stat.expired += 1;
      else if (status.includes("warning")) stat.warning += 1;
      else if (status.includes("active")) stat.active += 1;
      else stat.registered += 1;
      eventStats.set(r.event_id, stat);
    });
  }

  let referralScoped = {
    expired100: 0,
    warning: 0,
    registered: 0,
    matrix: [] as Array<{
      org: string;
      code: string;
      total: number;
      active: number;
      warning: number;
      expired: number;
      registered: number;
    }>,
  };

  if (orgCodes.size > 0) {
    const { data: scopedUsers } = await supabase
      .from("customers_current")
      .select("referal_code, status")
      .in("referal_code", Array.from(orgCodes));

    const matrixMap = new Map<
      string,
      { total: number; active: number; warning: number; expired: number; registered: number }
    >();

    (scopedUsers || []).forEach((u) => {
      const key = u.referal_code || "none";
      const m =
        matrixMap.get(key) || { total: 0, active: 0, warning: 0, expired: 0, registered: 0 };
      m.total += 1;
      const status = (u.status || "").toLowerCase();
      if (status.includes("expired")) m.expired += 1;
      else if (status.includes("warning")) m.warning += 1;
      else if (status.includes("active")) m.active += 1;
      else m.registered += 1;
      matrixMap.set(key, m);
    });

    referralScoped = {
      expired100: (scopedUsers || []).filter((u) => (u.status || "").toLowerCase().includes("expired")).length,
      warning: (scopedUsers || []).filter((u) => (u.status || "").toLowerCase().includes("warning")).length,
      registered: (scopedUsers || []).filter((u) => (u.status || "").toLowerCase().includes("registered")).length,
      matrix: Array.from(matrixMap.entries()).map(([code, agg]) => ({
        code,
        org: orgMap.get(code) || code,
        ...agg,
      })),
    };
  }

  return {
    summary: {
      totalUsers,
      totalInstansi,
      newUsers24h,
      activeSubs,
      userWithoutSubs: totalNoSubs,
      expired100: referralScoped.expired100,
      warning: referralScoped.warning,
      registered: referralScoped.registered,
    },
    referralMatrix: referralScoped.matrix.map((m) => {
      const orgId = orgIdByCode.get(m.code) || null;
      const events = orgId
        ? (eventsByOrg.get(orgId) || []).map((ev) => ({
            ...ev,
            stats: eventStats.get(ev.id) || { total: 0, active: 0, warning: 0, expired: 0, registered: 0 },
          }))
        : [];
      return {
        ...m,
        org: m.org,
        orgId,
        events,
        eventCount: events.length,
      };
    }),
    lastSync: syncJobRes.data || null,
  };
}

export async function ServerPage() {
  const data = await getDashboardData();
  const buildFilterHref = (referral: string, status?: string) => {
    const params = new URLSearchParams();
    if (referral) params.set("referral", referral);
    if (status) params.set("sub_status", status);
    return `/dashboard?${params.toString()}`;
  };

  const summaryCards = [
    { label: "Total User", value: data.summary.totalUsers, hint: "customers_current" },
    { label: "Total Instansi", value: data.summary.totalInstansi, hint: "distinct referral_code" },
    { label: "New User (24h)", value: data.summary.newUsers24h, hint: "created_at >= 24h" },
    { label: "Active Subscription", value: data.summary.activeSubs, hint: "subscriptions_current" },
    { label: "User w/o Subscription", value: data.summary.userWithoutSubs, hint: "no product" },
    { label: "Expired 100%", value: data.summary.expired100, hint: "referral in organizations" },
    { label: "Warning", value: data.summary.warning, hint: "referral in organizations" },
    { label: "Registered", value: data.summary.registered, hint: "referral in organizations" },
  ];

  return (
    <div className={styles.shellNoSidebar}>
      <main className={styles.main}>
        <header className={styles.header}>
          <div>
            <h1>Dashboard Seluruh Data</h1>
          </div>
          <div className={styles.syncCard}>
            <div className={styles.syncRow}>
              <span className={`${styles.statusDot} ${styles.statusSuccess}`} />
              <span>Last sync: {data.lastSync?.finished_at || "belum ada"}</span>
            </div>
            <p className={styles.syncMeta}>
              Duration: {data.lastSync?.duration_ms ? `${(data.lastSync.duration_ms / 1000).toFixed(1)}s` : "-"} |
              Users: {data.lastSync?.total_customers ?? "-"} | Subs: {data.lastSync?.total_subscriptions ?? "-"}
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

        {data.referralMatrix.length > 0 && (
          <section className={styles.tableSection}>
            <div className={styles.tableHeader}>
              <div>
                <p className={styles.tableTitle}>Referral Matrix</p>
                <p className={styles.tableHint}>Hanya referral code yang ada di tabel organizations.</p>
              </div>
            </div>
            <div className={styles.tableWrapper}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Organization</th>
                    <th>Referral</th>
                    <th>
                      Total Data
                      <span className={styles.infoBadge} title="Total data peserta pada referral ini.">i</span>
                    </th>
                    <th>
                      Registered
                      <span className={styles.infoBadge} title="Status default: peserta sudah terdaftar, belum aktif.">
                        i
                      </span>
                    </th>
                    <th>
                      Active
                      <span className={styles.infoBadge} title="Status aktif dan berjalan normal.">i</span>
                    </th>
                    <th>
                      Warning
                      <span className={styles.infoBadge} title="Status mendekati expired (peringatan).">i</span>
                    </th>
                    <th>
                      Expired
                      <span className={styles.infoBadge} title="Status langganan sudah kedaluwarsa.">i</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {data.referralMatrix.map((row) => {
                    const detailsId = `details-${row.code}`;
                    const hasDetail = row.eventCount > 0;

                    return (
                      <Fragment key={row.code}>
                        <tr
                          data-detail-id={hasDetail ? detailsId : undefined}
                          className={hasDetail ? styles.clickableRow : undefined}
                        >
                          <td>{row.org}</td>
                          <td>
                            <Link href={buildFilterHref(row.code)} className={styles.matrixLink}>
                              {row.code}
                            </Link>
                          </td>
                          <td>
                            <Link href={buildFilterHref(row.code)} className={styles.matrixLink}>
                              {row.total}
                            </Link>
                          </td>
                          <td>
                            <Link href={buildFilterHref(row.code, "registered")} className={styles.matrixLink}>
                              {row.registered}
                            </Link>
                          </td>
                          <td>
                            <Link href={buildFilterHref(row.code, "active")} className={styles.matrixLink}>
                              {row.active}
                            </Link>
                          </td>
                          <td>
                            <Link href={buildFilterHref(row.code, "warning")} className={styles.matrixLink}>
                              {row.warning}
                            </Link>
                          </td>
                          <td>
                            <Link href={buildFilterHref(row.code, "expired")} className={styles.matrixLink}>
                              {row.expired}
                            </Link>
                          </td>
                        </tr>
                        {hasDetail && (
                          <tr className={styles.matrixDetailRow}>
                            <td colSpan={7}>
                              <details id={detailsId}>
                                <summary style={{ cursor: "pointer" }}>
                                  {row.eventCount} event di organisasi ini
                                </summary>
                                <div className={styles.matrixEventTableWrap}>
                                  <table className={styles.matrixEventTable}>
                                    <thead>
                                      <tr>
                                        <th>Event</th>
                                        <th>
                                          Total Data
                                          <span className={styles.infoBadge} title="Total data peserta pada event ini.">i</span>
                                        </th>
                                        <th>
                                          Registered
                                          <span className={styles.infoBadge} title="Status default: peserta sudah terdaftar, belum aktif.">
                                            i
                                          </span>
                                        </th>
                                        <th>
                                          Active
                                          <span className={styles.infoBadge} title="Status aktif dan berjalan normal.">i</span>
                                        </th>
                                        <th>
                                          Warning
                                          <span className={styles.infoBadge} title="Status mendekati expired (peringatan).">
                                            i
                                          </span>
                                        </th>
                                        <th>
                                          Expired
                                          <span className={styles.infoBadge} title="Status langganan sudah kedaluwarsa.">i</span>
                                        </th>
                                      </tr>
                                    </thead>
                                    <tbody>
                                      {row.events.map((ev) => (
                                        <tr key={ev.id}>
                                          <td>
                                            <div className={styles.cellMain}>{ev.title}</div>
                                            <div className={styles.cellSub}>({ev.status})</div>
                                          </td>
                                          <td>{ev.stats.total}</td>
                                          <td>{ev.stats.registered}</td>
                                          <td>{ev.stats.active}</td>
                                          <td>{ev.stats.warning}</td>
                                          <td>{ev.stats.expired}</td>
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </div>
                              </details>
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })}
                </tbody>
            </table>
          </div>
        </section>
        )}

        <section className={styles.tableSection}>
          <div className={styles.tableHeader}>
            <div>
              <p className={styles.tableTitle}>Users</p>
              <p className={styles.tableHint}>Update data diatas dengan klik sync button diatas kanan.</p>
            </div>
          </div>
          <CustomersTable />
        </section>
      </main>
      <Script id="matrix-row-toggle" strategy="afterInteractive">
        {`
          document.addEventListener('click', (event) => {
            const target = event.target;
            if (!(target instanceof HTMLElement)) return;
            if (target.closest('a')) return;
            const row = target.closest('[data-detail-id]');
            if (!row) return;
            const detailId = row.getAttribute('data-detail-id');
            if (!detailId) return;
            const detail = document.getElementById(detailId);
            if (detail && detail.tagName === 'DETAILS') {
              detail.open = !detail.open;
            }
          });
        `}
      </Script>
    </div>
  );
}
