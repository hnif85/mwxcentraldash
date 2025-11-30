import { supabaseServerClient } from "@/lib/supabaseServer";
import styles from "./page.module.css";

async function fetchReportData() {
  const supabase = supabaseServerClient({ serviceRole: false });

  const [customersRes, registrationsRes] = await Promise.all([
    supabase.from("customers_current").select("guid, status, referal_code, created_at"),
    supabase
      .from("event_registrations")
      .select("event_id, customer_guid, status, events(title, slug)")
      .order("registered_at", { ascending: false }),
  ]);

  const customers = customersRes.data || [];
  const regs = registrationsRes.data || [];

  // Status cards
  const statusCounts: Record<string, number> = { registered: 0, active: 0, warning: 0, expired: 0 };
  customers.forEach((c) => {
    const s = (c.status || "").toLowerCase();
    if (s.includes("expired")) statusCounts.expired += 1;
    else if (s.includes("warning")) statusCounts.warning += 1;
    else if (s.includes("active")) statusCounts.active += 1;
    else statusCounts.registered += 1;
  });

  // Referral table
  const referralMap = new Map<
    string,
    { total: number; active: number; warning: number; expired: number; registered: number }
  >();
  customers.forEach((c) => {
    const key = c.referal_code || "none";
    const entry =
      referralMap.get(key) || { total: 0, active: 0, warning: 0, expired: 0, registered: 0 };
    entry.total += 1;
    const s = (c.status || "").toLowerCase();
    if (s.includes("expired")) entry.expired += 1;
    else if (s.includes("warning")) entry.warning += 1;
    else if (s.includes("active")) entry.active += 1;
    else entry.registered += 1;
    referralMap.set(key, entry);
  });
  const referralRows = Array.from(referralMap.entries()).map(([code, agg]) => ({ code, ...agg }));

  // Event table (registrations grouped)
  const eventMap = new Map<string, { title: string; slug: string; total: number; registered: number }>();
  regs.forEach((r: any) => {
    const key = r.event_id || "unknown";
    const entry =
      eventMap.get(key) || {
        title: r.events?.title || key,
        slug: r.events?.slug || "-",
        total: 0,
        registered: 0,
      };
    entry.total += 1;
    if ((r.status || "").toLowerCase() === "registered") entry.registered += 1;
    eventMap.set(key, entry);
  });
  const eventRows = Array.from(eventMap.values());

  return { statusCounts, referralRows, eventRows };
}

export default async function ReportsPage() {
  const data = await fetchReportData();

  const cards = [
    { label: "Registered", value: data.statusCounts.registered },
    { label: "Active", value: data.statusCounts.active },
    { label: "Warning", value: data.statusCounts.warning },
    { label: "Expired", value: data.statusCounts.expired },
  ];

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div>
          <h1 className={styles.title}>Reports</h1>
          <p className={styles.subtitle}>Ringkasan status user, referral, dan event registrations.</p>
        </div>
      </header>

      <section className={styles.cards}>
        {cards.map((card) => (
          <div key={card.label} className={styles.card}>
            <p className={styles.cardLabel}>{card.label}</p>
            <p className={styles.cardValue}>{card.value}</p>
          </div>
        ))}
      </section>

      <section className={styles.section}>
        <h3 className={styles.sectionTitle}>Referral breakdown</h3>
        <p className={styles.sectionHint}>Distribusi user per referral code dan status.</p>
        <div className={styles.tableWrapper}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Referral</th>
                <th>Total</th>
                <th>Active</th>
                <th>Warning</th>
                <th>Expired</th>
                <th>Registered</th>
              </tr>
            </thead>
            <tbody>
              {data.referralRows.map((row) => (
                <tr key={row.code}>
                  <td>{row.code}</td>
                  <td>{row.total}</td>
                  <td>{row.active}</td>
                  <td>{row.warning}</td>
                  <td>{row.expired}</td>
                  <td>{row.registered}</td>
                </tr>
              ))}
              {data.referralRows.length === 0 && (
                <tr>
                  <td colSpan={6} style={{ textAlign: "center", padding: 12 }}>
                    Tidak ada data
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className={styles.section}>
        <h3 className={styles.sectionTitle}>Event registrations</h3>
        <p className={styles.sectionHint}>Aggregat event_registrations per event.</p>
        <div className={styles.tableWrapper}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Event</th>
                <th>Slug</th>
                <th>Total Reg</th>
                <th>Registered</th>
              </tr>
            </thead>
            <tbody>
              {data.eventRows.map((row) => (
                <tr key={row.slug}>
                  <td>{row.title}</td>
                  <td>{row.slug}</td>
                  <td>{row.total}</td>
                  <td>{row.registered}</td>
                </tr>
              ))}
              {data.eventRows.length === 0 && (
                <tr>
                  <td colSpan={4} style={{ textAlign: "center", padding: 12 }}>
                    Tidak ada data
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
