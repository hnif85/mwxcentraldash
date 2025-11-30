/* eslint-disable react-hooks/exhaustive-deps */
"use client";

import { useEffect, useState } from "react";
import styles from "./page.module.css";
import { formatDate } from "@/lib/date";

type EventRow = {
  id: string;
  title: string;
  description: string | null;
  mode: "online" | "offline";
  start_at: string;
  end_at: string;
  location: string | null;
  online_link: string | null;
  status: "draft" | "published" | "archived";
  quota: number | null;
  slug: string;
  banner_url: string | null;
  organization_id?: string | null;
};

type Pagination = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
};

const defaultForm: EventRow = {
  id: "",
  title: "",
  description: "",
  mode: "offline",
  start_at: "",
  end_at: "",
  location: "",
  online_link: "",
  status: "draft",
  quota: null,
  slug: "",
  banner_url: "",
  organization_id: null,
};

export default function EventManager({ initialData }: { initialData: EventRow[] }) {
  const [events, setEvents] = useState<EventRow[]>(initialData);
  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    limit: 20,
    total: initialData.length,
    totalPages: 1,
    hasNext: false,
    hasPrev: false,
  });
  const [form, setForm] = useState<EventRow>(defaultForm);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [orgs, setOrgs] = useState<Array<{ id: string; name: string; default_referral_code: string | null }>>([]);

  const load = async (page = 1) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/events?page=${page}&limit=20`, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal memuat event");
      setEvents(json.data || []);
      if (json.pagination) setPagination(json.pagination);
    } catch (e: any) {
      setError(e?.message || "Gagal memuat event");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load(1);
    // fetch organizations for partner select
    const loadOrgs = async () => {
      try {
        const res = await fetch("/api/organizations", { cache: "no-store" });
        const json = await res.json();
        if (res.ok && json.data) {
          setOrgs(json.data);
        }
      } catch (err) {
        // ignore
      }
    };
    loadOrgs();
  }, []);

  const resetForm = () => {
    setForm(defaultForm);
    setError(null);
    setSuccess(null);
    setShowForm(false);
  };

  const save = async () => {
    setLoading(true);
    setError(null);
    setSuccess(null);
    try {
      const payload = {
        title: form.title,
        description: form.description,
        mode: form.mode,
        start_at: form.start_at,
        end_at: form.end_at,
        location: form.location,
        online_link: form.online_link,
        status: form.status,
        quota: form.quota,
        slug: form.slug || undefined,
        banner_url: form.banner_url,
        organization_id: form.organization_id || null,
      };
      const url = form.id ? `/api/events/${form.id}` : "/api/events";
      const method = form.id ? "PUT" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal simpan event");
      setSuccess(form.id ? "Event diperbarui" : "Event dibuat");
      await load(pagination.page);
      if (!form.id) resetForm();
      else setShowForm(false);
    } catch (e: any) {
      setError(e?.message || "Gagal simpan event");
    } finally {
      setLoading(false);
    }
  };

  const startEdit = (row: EventRow) => {
    setForm({
      ...row,
      description: row.description || "",
      location: row.location || "",
      online_link: row.online_link || "",
      banner_url: row.banner_url || "",
      organization_id: row.organization_id || null,
    });
    setSuccess(null);
    setError(null);
    setShowForm(true);
  };

  return (
    <div className={styles.layout}>
      <div className={styles.card}>
        <div className={styles.cardHeader}>
          <div>
            <p className={styles.cardKicker}>Daftar event</p>
            <h3>Link pendaftaran publik</h3>
          </div>
          <div className={styles.actions}>
            <button className={styles.primaryBtn} onClick={() => { resetForm(); setShowForm(true); }} disabled={loading}>
              Tambah event
            </button>
            <button className={styles.secondaryBtn} onClick={() => load(pagination.page)} disabled={loading}>
              Refresh
            </button>
          </div>
        </div>
        <div className={styles.tableWrapper}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Judul</th>
                <th>Jadwal</th>
                <th>Mode</th>
                <th>Status</th>
                <th>Quota</th>
                <th>Link</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {events.map((ev) => (
                    <tr key={ev.id}>
                      <td>
                        <div className={styles.cellMain}>{ev.title}</div>
                        <div className={styles.cellSub}>{ev.description}</div>
                      </td>
                  <td>
                    <div className={styles.cellMain}>{formatDate(ev.start_at)}</div>
                    <div className={styles.cellSub}>s.d {formatDate(ev.end_at)}</div>
                  </td>
                  <td>{ev.mode}</td>
                  <td>
                    <span className={`${styles.badge} ${styles.badgeMuted}`}>{ev.status}</span>
                  </td>
                  <td>{ev.quota ?? "-"}</td>
                  <td>
                    <div className={styles.cellSub}>
                      <a className={styles.linkBtn} href={`/register/${ev.slug}`}>
                        /register/{ev.slug}
                      </a>
                    </div>
                    <div className={styles.cellSub}>
                      <a className={styles.linkBtn} href={`/events/${ev.id}`}>
                        /events/{ev.id}
                      </a>
                    </div>
                  </td>
                  <td className={styles.actionsCell}>
                    <button className={styles.linkBtn} onClick={() => startEdit(ev)}>
                      Edit
                    </button>
                    <a className={styles.linkBtn} href={`/events/${ev.id}`}>
                      Registrasi
                    </a>
                  </td>
                </tr>
              ))}
              {events.length === 0 && (
                <tr>
                  <td colSpan={7} style={{ textAlign: "center", padding: "12px" }}>
                    Belum ada event
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showForm && (
        <div className={styles.modalBackdrop} onClick={resetForm}>
          <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <div>
                <p className={styles.cardKicker}>{form.id ? "Edit event" : "Buat event baru"}</p>
                <h3>{form.id ? "Perbarui data event" : "Tambah event"}</h3>
              </div>
              <div className={styles.actions}>
                <button className={styles.secondaryBtn} onClick={resetForm} disabled={loading}>
                  Tutup
                </button>
              </div>
            </div>
            <div className={styles.formGrid}>
              <label className={styles.field}>
                <span>Judul</span>
                <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
              </label>
              <label className={styles.field}>
                <span>Mode</span>
                <select
                  value={form.mode}
                  onChange={(e) => setForm({ ...form, mode: e.target.value as EventRow["mode"] })}
                >
                  <option value="offline">Offline</option>
                  <option value="online">Online</option>
                </select>
              </label>
              <label className={styles.field}>
                <span>Start at</span>
                <input
                  type="datetime-local"
                  value={form.start_at}
                  onChange={(e) => setForm({ ...form, start_at: e.target.value })}
                />
              </label>
              <label className={styles.field}>
                <span>End at</span>
                <input
                  type="datetime-local"
                  value={form.end_at}
                  onChange={(e) => setForm({ ...form, end_at: e.target.value })}
                />
              </label>
              {form.mode === "offline" ? (
                <label className={styles.field} style={{ gridColumn: "1 / -1" }}>
                  <span>Lokasi</span>
                  <input
                    value={form.location || ""}
                    onChange={(e) => setForm({ ...form, location: e.target.value })}
                    placeholder="Alamat atau venue"
                  />
                </label>
              ) : (
                <label className={styles.field} style={{ gridColumn: "1 / -1" }}>
                  <span>Link Online</span>
                  <input
                    value={form.online_link || ""}
                    onChange={(e) => setForm({ ...form, online_link: e.target.value })}
                    placeholder="https://..."
                  />
                </label>
              )}
              <label className={styles.field} style={{ gridColumn: "1 / -1" }}>
                <span>Deskripsi</span>
                <textarea
                  value={form.description || ""}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  rows={3}
                />
              </label>
              <label className={styles.field}>
                <span>Quota (opsional)</span>
                <input
                  type="number"
                value={form.quota ?? ""}
                  onChange={(e) => setForm({ ...form, quota: e.target.value === "" ? null : Number(e.target.value) })}
                  placeholder="mis. 100"
                />
              </label>
              <label className={styles.field}>
                <span>Status</span>
                <select
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value as EventRow["status"] })}
                >
                  <option value="draft">Draft</option>
                  <option value="published">Published</option>
                  <option value="archived">Archived</option>
                </select>
              </label>
              <label className={styles.field}>
                <span>Partner (opsional)</span>
                <select
                  value={form.organization_id || ""}
                  onChange={(e) =>
                    setForm({ ...form, organization_id: e.target.value ? e.target.value : null })
                  }
                >
                  <option value="">-- Tidak ada partner --</option>
                  {orgs.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className={styles.field}>
                <span>Slug (opsional)</span>
                <input
                  value={form.slug || ""}
                  onChange={(e) => setForm({ ...form, slug: e.target.value })}
                  placeholder="event-slug"
                />
              </label>
              <label className={styles.field}>
                <span>Banner URL (opsional)</span>
                <input
                  value={form.banner_url || ""}
                  onChange={(e) => setForm({ ...form, banner_url: e.target.value })}
                  placeholder="https://..."
                />
              </label>
            </div>
            {error && <div className={styles.errorBox}>{error}</div>}
            {success && <div className={styles.successBox}>{success}</div>}
            <div className={styles.buttonRow}>
              <button className={styles.primaryBtn} onClick={save} disabled={loading}>
                {loading ? "Memproses..." : form.id ? "Simpan perubahan" : "Tambah event"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
