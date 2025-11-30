"use client";

import { useEffect, useState } from "react";
import styles from "./page.module.css";

type BlockRow = { id: string; pattern: string };

export default function EmailBlocklistManager() {
  const [rows, setRows] = useState<BlockRow[]>([]);
  const [pattern, setPattern] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/email-blocklist", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal memuat blocklist");
      setRows(json.data || []);
    } catch (e: any) {
      setError(e?.message || "Gagal memuat blocklist");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const addPattern = async () => {
    if (!pattern.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/email-blocklist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pattern }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal menambah pattern");
      setPattern("");
      await load();
    } catch (e: any) {
      setError(e?.message || "Gagal menambah pattern");
    } finally {
      setLoading(false);
    }
  };

  const remove = async (id: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/email-blocklist", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal menghapus pattern");
      await load();
    } catch (e: any) {
      setError(e?.message || "Gagal menghapus pattern");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={styles.card}>
      <div className={styles.cardHeader}>
        <div>
          <p className={styles.cardHint}>Email Blocklist</p>
          <h3 className={styles.cardTitle}>Pola email yang di-skip</h3>
        </div>
      </div>
      <div className={styles.formRow}>
        <input
          className={styles.input}
          placeholder="contoh: test.rudi.import* atau ^accounttrial\\d+@trial\\.com$"
          value={pattern}
          onChange={(e) => setPattern(e.target.value)}
        />
        <button className={styles.btnPrimary} onClick={addPattern} disabled={loading || !pattern.trim()}>
          Tambah
        </button>
      </div>
      {error && <div className={styles.cardHint} style={{ color: "#b91c1c" }}>{error}</div>}
      <div className={styles.tableWrapper}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Pola</th>
              <th>Aksi</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td>{r.pattern}</td>
                <td>
                  <button className={styles.pillBtn} onClick={() => remove(r.id)} disabled={loading}>
                    Hapus
                  </button>
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={2} style={{ textAlign: "center", padding: 10 }}>
                  Belum ada pola
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
