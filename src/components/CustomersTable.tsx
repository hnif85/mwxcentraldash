"use client";

import { useEffect, useState } from "react";
import styles from "../app/dashboard/page.module.css";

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

type SubscriptionRow = {
  subscribe_id: string;
  product_id: string | null;
  product_name: string | null;
  status: string | null;
  expired_at: string | null;
  transaction_id: string | null;
  synced_at: string | null;
};

type Pagination = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
};

export default function CustomersTable() {
  const [data, setData] = useState<CustomerRow[]>([]);
  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 0,
    hasNext: false,
    hasPrev: false,
  });
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<CustomerRow | null>(null);
  const [subs, setSubs] = useState<SubscriptionRow[]>([]);
  const [subsLoading, setSubsLoading] = useState(false);

  const fetchData = async (page = 1, searchTerm = search) => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: "20",
      });
      if (searchTerm) params.set("search", searchTerm);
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

  useEffect(() => {
    fetchData(1, search);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    fetchData(1, search);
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

  const openDetail = (row: CustomerRow) => {
    setSelected(row);
    loadSubscriptions(row.guid);
  };

  const closeDetail = () => {
    setSelected(null);
    setSubs([]);
    setError(null);
  };

  return (
    <div>
      <div className={styles.tableControls}>
        <form className={styles.searchForm} onSubmit={handleSearch}>
          <input
            className={styles.searchInput}
            placeholder="Cari email"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <button className={styles.secondaryBtn} type="submit" disabled={loading}>
            Search
          </button>
        </form>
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
      {error && <div className={styles.errorBox}>{error}</div>}
      <div className={styles.tableWrapper}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>User</th>
              <th>Email</th>
              <th>Referral</th>
              <th>Status</th>
              <th>Subs</th>
              <th>Created</th>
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
                    <div className={styles.cellSub}>{row.guid}</div>
                  </td>
                  <td>{row.email}</td>
                  <td>{row.referal_code}</td>
                  <td>
                    <span className={`${styles.badge} ${row.status === "active" ? styles.badgeSuccess : styles.badgeMuted}`}>
                      {row.status || "-"}
                    </span>
                  </td>
                  <td>{row.subscription_count}</td>
                  <td>{row.created_at ?? "-"}</td>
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
                <h3>{selected.username || selected.email || selected.guid}</h3>
                <p className={styles.tableHint}>
                  Email: {selected.email || "-"} • Referral: {selected.referal_code || "-"} • Status:{" "}
                  {selected.status || "-"}
                </p>
              </div>
              <button className={styles.secondaryBtn} onClick={closeDetail}>
                Tutup
              </button>
            </div>
            <div className={styles.tableWrapper}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Subscribe ID</th>
                    <th>Product</th>
                    <th>Status</th>
                    <th>Expired At</th>
                    <th>Transaction</th>
                  </tr>
                </thead>
                <tbody>
                  {subsLoading && (
                    <tr>
                      <td colSpan={5} style={{ textAlign: "center", padding: "12px" }}>
                        Memuat...
                      </td>
                    </tr>
                  )}
                  {!subsLoading &&
                    subs.map((s) => (
                      <tr key={s.subscribe_id}>
                        <td>{s.subscribe_id}</td>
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
                        <td>{s.expired_at || "-"}</td>
                        <td>{s.transaction_id || "-"}</td>
                      </tr>
                    ))}
                  {!subsLoading && subs.length === 0 && (
                    <tr>
                      <td colSpan={5} style={{ textAlign: "center", padding: "12px" }}>
                        Tidak ada subscription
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
