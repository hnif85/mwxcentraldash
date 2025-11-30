"use client";

import { useEffect, useState } from "react";
import styles from "./page.module.css";
import { formatDate } from "@/lib/date";

type RegistrationRow = {
  id: string;
  event_id: string;
  customer_guid: string | null;
  full_name: string;
  email: string;
  phone: string | null;
  address: string | null;
  business_name: string | null;
  national_id: string | null;
  status: string;
  source: string;
  registered_at: string;
};

type Pagination = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
};

export default function RegistrationsTable({ eventId }: { eventId: string }) {
  const [data, setData] = useState<RegistrationRow[]>([]);
  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 1,
    hasNext: false,
    hasPrev: false,
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState("");
  const [showUpload, setShowUpload] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadSuccess, setUploadSuccess] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);

  const load = async (page = 1) => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ page: String(page), limit: "20" });
      if (email) params.set("email", email);
      if (status) params.set("status", status);
      const res = await fetch(`/api/events/${eventId}/registrations?${params.toString()}`, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal memuat registrasi");
      setData(json.data || []);
      if (json.pagination) setPagination(json.pagination);
    } catch (e: any) {
      setError(e?.message || "Gagal memuat registrasi");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    load(1);
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      setUploadError("Pilih file CSV terlebih dahulu.");
      return;
    }
    setUploading(true);
    setUploadError(null);
    setUploadSuccess(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch(`/api/events/${eventId}/registrations/import`, {
        method: "POST",
        body: fd,
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(body.error || "Gagal mengunggah CSV");
      }
      setUploadSuccess(`Berhasil memproses ${body.inserted || 0} baris (skipped ${body.skipped || 0}).`);
      setFile(null);
      setShowUpload(false);
      load(1);
    } catch (err: any) {
      setUploadError(err?.message || "Gagal mengunggah CSV");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div>
      <div className={styles.actionRow}>
        <a className={styles.secondaryBtn} href={`/api/events/${eventId}/registrations/template`}>
          Unduh template CSV
        </a>
        <button className={styles.primaryBtn} onClick={() => setShowUpload(true)}>
          Upload CSV
        </button>
      </div>

      <div className={styles.tableControls}>
        <form className={styles.searchForm} onSubmit={handleSearch}>
          <input
            className={styles.searchInput}
            placeholder="Cari email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <select className={styles.searchInput} value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">Semua status</option>
            <option value="registered">Registered</option>
            <option value="waitlist">Waitlist</option>
            <option value="canceled">Canceled</option>
            <option value="attended">Attended</option>
          </select>
          <button className={styles.secondaryBtn} type="submit" disabled={loading}>
            Filter
          </button>
        </form>
        <div className={styles.pager}>
          <button className={styles.pagerBtn} onClick={() => load(pagination.page - 1)} disabled={!pagination.hasPrev || loading}>
            Prev
          </button>
          <span className={styles.pagerInfo}>
            Page {pagination.page} / {Math.max(1, pagination.totalPages || 1)}
          </span>
          <button className={styles.pagerBtn} onClick={() => load(pagination.page + 1)} disabled={!pagination.hasNext || loading}>
            Next
          </button>
        </div>
      </div>
      {showUpload && (
        <div className={styles.modalOverlay}>
          <div className={styles.modal}>
            <h4>Upload CSV registrasi</h4>
            <p className={styles.cellSub}>Gunakan template untuk kolom: Nama, Email, No HP, UMKM, NIK.</p>
            <form onSubmit={handleUpload} className={styles.uploadForm}>
              <input
                type="file"
                accept=".csv,text/csv"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              />
              {uploadError && <div className={styles.errorBox}>{uploadError}</div>}
              {uploadSuccess && <div className={styles.successBox}>{uploadSuccess}</div>}
              {uploading && (
                <div className={styles.progressBar}>
                  <div className={styles.progressBarInner} />
                </div>
              )}
              <div className={styles.modalActions}>
                <button type="button" className={styles.secondaryBtn} onClick={() => setShowUpload(false)} disabled={uploading}>
                  Batal
                </button>
                <button type="submit" className={styles.primaryBtn} disabled={uploading}>
                  {uploading ? "Mengunggah..." : "Unggah"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {error && <div className={styles.errorBox}>{error}</div>}
      <div className={styles.tableWrapper}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Nama</th>
              <th>Email</th>
              <th>Data UMKM</th>
              <th>Status</th>
              <th>Waktu</th>
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr>
                <td colSpan={5} style={{ textAlign: "center", padding: "12px" }}>
                  Memuat...
                </td>
              </tr>
            )}
            {!loading &&
              data.map((row) => (
                <tr key={row.id}>
                  <td>
                    <div className={styles.cellMain}>{row.full_name}</div>
                    <div className={styles.cellSub}>Customer: {row.customer_guid || "-"}</div>
                  </td>
                  <td>{row.email}</td>
                  <td>
                    <div className={styles.cellSub}>UMKM: {row.business_name || "-"}</div>
                    <div className={styles.cellSub}>NIK: {row.national_id || "-"}</div>
                  </td>
                  <td>
                    <span className={`${styles.badge} ${styles.badgeMuted}`}>{row.status}</span>
                  </td>
                  <td>{formatDate(row.registered_at)}</td>
                </tr>
              ))}
            {!loading && data.length === 0 && (
              <tr>
                <td colSpan={5} style={{ textAlign: "center", padding: "12px" }}>
                  Belum ada registrasi
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
