"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import styles from "../app/dashboard/page.module.css";
import { formatDate } from "@/lib/date";

type CustomerRow = {
  guid: string;
  username: string | null;
  full_name: string | null;
  email: string | null;
  referal_code: string | null;
  status_effective: "active" | "expired" | "none";
  status_original: string | null;
  subscription_count: number;
  created_at: string | null;
};

type SubscriptionRow = {
  subscribe_id: string;
  product_id: string | null;
  product_name: string | null;
  status: string | null;
  expired_at: string | null;
  transaction_id: string | null;
  synced_at: string | null;
};

type EventRow = {
  id: string;
  event_id: string;
  status: string;
  registered_at: string;
  events: {
    id: string;
    title: string;
    slug: string;
    mode: string;
    start_at: string;
    end_at: string;
  } | null;
};

type Pagination = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
};

type SubStatus = "" | "registered" | "active" | "warning" | "expired";

export default function CustomersTable() {
  const searchParams = useSearchParams();
  const initialSearch = searchParams.get("search") || "";
  const initialReferral = searchParams.get("referral") || "";
  const initialReferralNone = searchParams.get("referral_none") === "true";
  const initialEventId = searchParams.get("event_id") || "";
  const initialDateFrom = searchParams.get("date_from") || "";
  const initialDateTo = searchParams.get("date_to") || "";
  const initialSort = searchParams.get("sort") === "asc" ? "asc" : "desc";
  const initialSubStatus = (searchParams.get("sub_status") as SubStatus) || "";

  const [data, setData] = useState<CustomerRow[]>([]);
  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 0,
    hasNext: false,
    hasPrev: false,
  });
  const [search, setSearch] = useState(initialSearch);
  const [referral, setReferral] = useState(initialReferral);
  const [referralOptions, setReferralOptions] = useState<Array<{ code: string; label: string }>>([]);
  const [referralNone, setReferralNone] = useState(initialReferralNone);
  const [eventId, setEventId] = useState(initialEventId);
  const [eventOptions, setEventOptions] = useState<Array<{ id: string; title: string; slug: string }>>([]);
  const [dateFrom, setDateFrom] = useState(initialDateFrom);
  const [dateTo, setDateTo] = useState(initialDateTo);
  const [sort, setSort] = useState<"asc" | "desc">(initialSort);
  const [subStatus, setSubStatus] = useState<SubStatus>(initialSubStatus);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<CustomerRow | null>(null);
  const [subs, setSubs] = useState<SubscriptionRow[]>([]);
  const [events, setEvents] = useState<EventRow[]>([]);
  const [subsLoading, setSubsLoading] = useState(false);
  const [eventsLoading, setEventsLoading] = useState(false);

  const fetchData = async (
    page = 1,
    overrides: Partial<{
      search: string;
      referral: string;
      referralNone: boolean;
      eventId: string;
      dateFrom: string;
      dateTo: string;
      sort: "asc" | "desc";
      subStatus: SubStatus;
    }> = {}
  ) => {
    const searchTerm = overrides.search ?? search;
    const referralParam = overrides.referral ?? referral;
    const referralNoneParam = overrides.referralNone ?? referralNone;
    const eventIdParam = overrides.eventId ?? eventId;
    const dateFromParam = overrides.dateFrom ?? dateFrom;
    const dateToParam = overrides.dateTo ?? dateTo;
    const sortParam = overrides.sort ?? sort;
    const subStatusParam = overrides.subStatus ?? subStatus;

    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: "20",
      });
      if (searchTerm) params.set("search", searchTerm);
      if (referralParam) params.set("referral", referralParam);
      if (referralNoneParam) params.set("referral_none", "true");
      if (eventIdParam) params.set("event_id", eventIdParam);
      if (dateFromParam) params.set("date_from", dateFromParam);
      if (dateToParam) params.set("date_to", dateToParam);
      if (sortParam) params.set("sort", sortParam);
      if (subStatusParam) params.set("sub_status", subStatusParam);
      const res = await fetch(`/api/customers?${params.toString()}`, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal load data");
      setData(json.customers || []);
      setPagination(json.pagination);
    } catch (e: any) {
      setError(e?.message || "Gagal load data");
    } finally {
      setLoading(false);
    }
  };

  const renderExpiryBadge = (expired_at: string | null) => {
    if (!expired_at) return "-";
    const now = Date.now();
    const exp = new Date(expired_at).getTime();
    const diffDays = Math.floor((exp - now) / (1000 * 60 * 60 * 24));
    if (diffDays < 0) {
      return <span className={`${styles.badge} ${styles.badgeDanger}`}>Expired</span>;
    }
    if (diffDays === 0) {
      return <span className={`${styles.badge} ${styles.badgeDanger}`}>Expired today</span>;
    }
    if (diffDays <= 7) {
      return (
        <span className={`${styles.badge} ${styles.badgeWarn}`}>
          Expiring in {diffDays} day{diffDays === 1 ? "" : "s"}
        </span>
      );
    }
    return <span className={`${styles.badge} ${styles.badgeMuted}`}>{formatDate(expired_at)}</span>;
  };

  useEffect(() => {
    // preload dropdown referral list
    (async () => {
      try {
        const res = await fetch("/api/customers/referrals", { cache: "no-store" });
        const json = await res.json();
        if (res.ok && Array.isArray(json.data)) {
          setReferralOptions(json.data);
        }
      } catch (err) {
        console.warn("Failed to load referral list", err);
      }
    })();
    // preload event list
    (async () => {
      try {
        const res = await fetch("/api/events/options", { cache: "no-store" });
        const json = await res.json();
        if (res.ok && Array.isArray(json.data)) {
          setEventOptions(json.data);
        }
      } catch (err) {
        console.warn("Failed to load event list", err);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const params = searchParams;
    const nextSearch = params.get("search") || "";
    const nextReferral = params.get("referral") || "";
    const nextReferralNone = params.get("referral_none") === "true";
    const nextEventId = params.get("event_id") || "";
    const nextDateFrom = params.get("date_from") || "";
    const nextDateTo = params.get("date_to") || "";
    const nextSort = params.get("sort") === "asc" ? "asc" : "desc";
    const nextSubStatus = (params.get("sub_status") as SubStatus) || "";

    setSearch(nextSearch);
    setReferral(nextReferral);
    setReferralNone(nextReferralNone);
    setEventId(nextEventId);
    setDateFrom(nextDateFrom);
    setDateTo(nextDateTo);
    setSort(nextSort);
    setSubStatus(nextSubStatus);

    fetchData(1, {
      search: nextSearch,
      referral: nextReferral,
      referralNone: nextReferralNone,
      eventId: nextEventId,
      dateFrom: nextDateFrom,
      dateTo: nextDateTo,
      sort: nextSort,
      subStatus: nextSubStatus,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams.toString()]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    fetchData(1, { search });
  };

  const loadSubscriptions = async (guid: string) => {
    setSubsLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/customers/subscriptions?guid=${guid}`, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal memuat subscription");
      setSubs(json.data || []);
    } catch (e: any) {
      setSubs([]);
      setError(e?.message || "Gagal memuat subscription");
    } finally {
      setSubsLoading(false);
    }
  };

  const loadEvents = async (guid: string) => {
    setEventsLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/customers/events?guid=${guid}`, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal memuat event");
      setEvents(json.data || []);
    } catch (e: any) {
      setEvents([]);
      setError(e?.message || "Gagal memuat event");
    } finally {
      setEventsLoading(false);
    }
  };

  const openDetail = (row: CustomerRow) => {
    setSelected(row);
    loadSubscriptions(row.guid);
    loadEvents(row.guid);
  };

  const closeDetail = () => {
    setSelected(null);
    setSubs([]);
    setEvents([]);
    setError(null);
  };

  const computeExpiryStats = () => {
    if (!subs.length) return null;
    const total = subs.length;
    const now = Date.now();
    const soon = subs.filter((s) => {
      if (!s.expired_at) return false;
      const diffDays = (new Date(s.expired_at).getTime() - now) / (1000 * 60 * 60 * 24);
      return diffDays > 0 && diffDays <= 7;
    }).length;
    const expired = subs.filter((s) => {
      if (!s.expired_at) return false;
      const diff = new Date(s.expired_at).getTime() - now;
      return diff <= 0;
    }).length;
    const soonPct = Math.round((soon / total) * 100);
    const expiredPct = Math.round((expired / total) * 100);
    return { soon, expired, total, soonPct, expiredPct };
  };

  const getOrgLabel = (code: string | null) => {
    if (!code) return "-";
    const hit = referralOptions.find((o) => o.code === code);
    return hit?.label || code;
  };

  return (
    <div>
      <div className={styles.tableControls} style={{ flexDirection: "column", alignItems: "stretch", gap: "10px" }}>
        <form className={styles.searchForm} onSubmit={handleSearch} style={{ gap: "8px", alignItems: "center" }}>
          <input
            className={styles.searchInput}
            placeholder="Cari email/nama"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <select
              className={styles.searchInput}
              value={referral}
              onChange={(e) => {
                setReferral(e.target.value);
                if (referralNone && e.target.value) setReferralNone(false);
              }}
              disabled={referralNone}
              style={{ minWidth: 180 }}
            >
              <option value="">Organisasi: Semua</option>
              {referralOptions.map((opt) => (
                <option key={opt.code} value={opt.code}>
                  {opt.label}
                </option>
              ))}
            </select>
            <label className={styles.checkbox} style={{ color: "#475569", gap: 6 }}>
              <input
                type="checkbox"
                checked={referralNone}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setReferralNone(checked);
                  if (checked) setReferral("");
                }}
                style={{ width: 16, height: 16 }}
              />
              Tanpa organisasi
            </label>
          </div>
          <select
            className={styles.searchInput}
            value={eventId}
            onChange={(e) => setEventId(e.target.value)}
            style={{ minWidth: 200 }}
          >
            <option value="">Event: Semua</option>
            {eventOptions.map((ev) => (
              <option key={ev.id} value={ev.id}>
                {ev.title || ev.slug}
              </option>
            ))}
          </select>
          <select
            className={styles.searchInput}
            value={subStatus}
            onChange={(e) => setSubStatus(e.target.value as SubStatus)}
            style={{ minWidth: 180 }}
          >
            <option value="">Status: Semua</option>
            <option value="registered">Status: Registered</option>
            <option value="active">Status: Active</option>
            <option value="warning">Status: Warning</option>
            <option value="expired">Status: Expired</option>
          </select>
          <select
            className={styles.searchInput}
            value={sort}
            onChange={(e) => setSort(e.target.value as "asc" | "desc")}
            style={{ minWidth: 120 }}
          >
            <option value="desc">Terbaru</option>
            <option value="asc">Terlama</option>
          </select>
          <button className={styles.secondaryBtn} type="submit" disabled={loading}>
            Filter
          </button>
        </form>
        <div className={styles.searchControls} style={{ gap: 8, alignItems: "center" }}>
          <label className={styles.checkbox} style={{ color: "#475569" }}>
            Dari
            <input
              type="date"
              className={styles.searchInput}
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              style={{ marginLeft: 6 }}
            />
          </label>
          <label className={styles.checkbox} style={{ color: "#475569" }}>
            Sampai
            <input
              type="date"
              className={styles.searchInput}
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              style={{ marginLeft: 6 }}
            />
          </label>
          <div className={styles.pager}>
            <button
              className={styles.pagerBtn}
              onClick={() => fetchData(pagination.page - 1)}
              disabled={!pagination.hasPrev || loading}
            >
              Prev
            </button>
            <span className={styles.pagerInfo}>
              Page {pagination.page} / {Math.max(1, pagination.totalPages || 1)}
            </span>
            <button
              className={styles.pagerBtn}
              onClick={() => fetchData(pagination.page + 1)}
              disabled={!pagination.hasNext || loading}
            >
              Next
            </button>
          </div>
        </div>
      </div>
      {error && <div className={styles.errorBox}>{error}</div>}
      <div className={styles.tableWrapper}>
        <table className={styles.table}>
          <thead>
            <tr>
                    <th>User</th>
                    <th>Email</th>
                    <th>Organisasi</th>
                    <th>Status</th>
                    <th>Subs</th>
                    <th>Registered</th>
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr>
                <td colSpan={6} style={{ textAlign: "center", padding: "12px" }}>
                  Loading...
                </td>
              </tr>
            )}
            {!loading &&
              data.map((row) => (
                <tr key={row.guid} className={styles.clickableRow} onClick={() => openDetail(row)}>
                  <td>
                    <div className={styles.cellMain}>{row.username || "-"}</div>
                  </td>
                  <td>{row.email}</td>
                      <td>{getOrgLabel(row.referal_code)}</td>
                  <td>
                    <span
                      className={`${styles.badge} ${
                        (row.status_original || row.status_effective).toLowerCase().includes("expired")
                          ? styles.badgeDanger
                          : (row.status_original || row.status_effective).toLowerCase().includes("warning")
                          ? styles.badgeWarn
                          : (row.status_original || row.status_effective).toLowerCase().includes("active")
                          ? styles.badgeSuccess
                          : styles.badgeMuted
                      }`}
                    >
                      {row.status_original || row.status_effective}
                    </span>
                  </td>
                  <td>{row.subscription_count}</td>
                  <td>{formatDate(row.created_at)}</td>
                </tr>
              ))}
            {!loading && data.length === 0 && (
              <tr>
                <td colSpan={6} style={{ textAlign: "center", padding: "12px" }}>
                  Tidak ada data
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {selected && (
        <div className={styles.modalBackdrop} onClick={closeDetail}>
          <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <div>
                <div className={styles.cardKicker}>Detail User</div>
                <h3 style={{ fontStyle: "italic" }}>{selected.username || selected.email || selected.guid}</h3>
              </div>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                {(() => {
                  const stats = computeExpiryStats();
                  if (!stats) return null;
                  return (
                    <>
                      {stats.expired > 0 && (
                        <span className={`${styles.badge} ${styles.badgeDanger}`}>
                          {stats.expiredPct}% expired/today
                        </span>
                      )}
                      {stats.soon > 0 && (
                        <span className={`${styles.badge} ${styles.badgeWarn}`}>
                          {stats.soonPct}% expired &lt;=7d
                        </span>
                      )}
                    </>
                  );
                })()}
              </div>
              <button className={styles.secondaryBtn} onClick={closeDetail}>
                Tutup
              </button>
            </div>
            <div className={styles.tableWrapper}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>Status</th>
                    <th>Expired At</th>
                  </tr>
                </thead>
                <tbody>
                  {subsLoading && (
                    <tr>
                      <td colSpan={3} style={{ textAlign: "center", padding: "12px" }}>
                        Memuat...
                      </td>
                    </tr>
                  )}
                  {!subsLoading &&
                    subs.map((s) => (
                      <tr key={s.subscribe_id}>
                        <td>
                          <div className={styles.cellMain}>{s.product_name || "-"}</div>
                          <div className={styles.cellSub}>{s.product_id || "-"}</div>
                        </td>
                        <td>
                          <span
                            className={`${styles.badge} ${
                              s.status && s.status.toLowerCase().startsWith("active")
                                ? styles.badgeSuccess
                                : styles.badgeMuted
                            }`}
                          >
                            {s.status || "-"}
                          </span>
                        </td>
                        <td>{renderExpiryBadge(s.expired_at)}</td>
                      </tr>
                    ))}
                  {!subsLoading && subs.length === 0 && (
                    <tr>
                      <td colSpan={3} style={{ textAlign: "center", padding: "12px" }}>
                        Tidak ada subscription
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className={styles.tableHeader} style={{ marginTop: 12 }}>
              <div></div>
            </div>
            <div className={styles.tableWrapper}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Event</th>
                    <th>Status</th>
                    <th>Jadwal</th>
                    
                  </tr>
                </thead>
                <tbody>
                  {eventsLoading && (
                    <tr>
                      <td colSpan={4} style={{ textAlign: "center", padding: "12px" }}>
                        Memuat...
                      </td>
                    </tr>
                  )}
                  {!eventsLoading &&
                    events.map((ev) => (
                      <tr key={ev.id}>
                        <td>
                          <div className={styles.cellMain}>{ev.events?.title || ev.event_id}</div>
                          
                        </td>
                        <td>
                          <span className={`${styles.badge} ${styles.badgeMuted}`}>{ev.status}</span>
                        </td>
                        <td>
                          <div className={styles.cellSub}>
                            {ev.events ? `${formatDate(ev.events.start_at)} s.d ${formatDate(ev.events.end_at)}` : "-"}
                          </div>
                        </td>
                        
                      </tr>
                    ))}
                  {!eventsLoading && events.length === 0 && (
                    <tr>
                      <td colSpan={4} style={{ textAlign: "center", padding: "12px" }}>
                        Tidak ada event
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
