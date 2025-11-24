"use client";

import { useEffect, useState } from "react";
import styles from "./page.module.css";

type OrgRow = {
  id: string;
  name: string;
  code: string;
  default_referral_code: string | null;
  referral_codes?: string[];
};

type Props = {
  initialData: OrgRow[];
};

export default function OrganizationManager({ initialData }: Props) {
  const [orgs, setOrgs] = useState<OrgRow[]>(initialData);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState<{ id?: string; name: string; code: string; referral: string }>({
    name: "",
    code: "",
    referral: "",
  });

  const resetForm = () => setForm({ name: "", code: "", referral: "" });

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/organizations", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal load organisasi");
      setOrgs(json.data);
    } catch (e: any) {
      setError(e?.message || "Load gagal");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // refresh after CRUD
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const submit = async (method: "POST" | "PUT") => {
    if (!form.name || !form.code) {
      setError("Name dan code wajib diisi");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/organizations", {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: form.id,
          name: form.name,
          code: form.code,
          referral_code: form.referral || null,
          default_referral_code: form.referral || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "CRUD gagal");
      await load();
      resetForm();
    } catch (e: any) {
      setError(e?.message || "CRUD gagal");
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Hapus organisasi ini?")) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/organizations?id=${id}`, { method: "DELETE" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Delete gagal");
      await load();
    } catch (e: any) {
      setError(e?.message || "Delete gagal");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={styles.orgLayout}>
      <div className={styles.card}>
        <div className={styles.cardHeader}>
          <div>
            <p className={styles.cardKicker}>{form.id ? "Edit organisasi" : "Buat organisasi"}</p>
            <h3>{form.id ? "Update data" : "Tambah baru"}</h3>
          </div>
          <div className={styles.actions}>
            <button className={styles.secondaryBtn} onClick={resetForm} disabled={loading}>
              Reset
            </button>
          </div>
        </div>
        <div className={styles.formGrid}>
          <label className={styles.field}>
            <span>Nama</span>
            <input
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="Nama organisasi"
            />
          </label>
          <label className={styles.field}>
            <span>Kode</span>
            <input
              value={form.code}
              onChange={(e) => setForm((f) => ({ ...f, code: e.target.value }))}
              placeholder="Kode unik"
            />
          </label>
          <label className={styles.field}>
            <span>Referral code</span>
            <input
              value={form.referral}
              onChange={(e) => setForm((f) => ({ ...f, referral: e.target.value }))}
              placeholder="Kode referral"
            />
          </label>
        </div>
        {error && <div className={styles.errorBox}>{error}</div>}
        <div className={styles.buttonRow}>
          <button
            className={styles.primaryBtn}
            onClick={() => submit(form.id ? "PUT" : "POST")}
            disabled={loading}
          >
            {loading ? "Memproses..." : form.id ? "Simpan perubahan" : "Tambah"}
          </button>
        </div>
      </div>

      <div className={styles.card}>
        <div className={styles.cardHeader}>
          <div>
            <p className={styles.cardKicker}>Daftar organisasi</p>
            <h3>Terhubung ke referral codes</h3>
          </div>
          <button className={styles.secondaryBtn} onClick={load} disabled={loading}>
            Refresh
          </button>
        </div>
        <div className={styles.tableWrapper}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Nama</th>
                <th>Kode</th>
                <th>Referral codes</th>
                <th>Default</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {orgs.map((org) => (
                <tr key={org.id}>
                  <td>{org.name}</td>
                  <td>{org.code}</td>
                  <td>{org.referral_codes?.join(", ") || "-"}</td>
                  <td>{org.default_referral_code || "-"}</td>
                  <td className={styles.actionsCell}>
                    <button
                      className={styles.linkBtn}
                      onClick={() =>
                        setForm({
                          id: org.id,
                          name: org.name,
                          code: org.code,
                          referral: org.default_referral_code || org.referral_codes?.[0] || "",
                        })
                      }
                    >
                      Edit
                    </button>
                    <button className={styles.dangerBtn} onClick={() => handleDelete(org.id)} disabled={loading}>
                      Hapus
                    </button>
                  </td>
                </tr>
              ))}
              {orgs.length === 0 && (
                <tr>
                  <td colSpan={5} style={{ textAlign: "center", padding: "12px" }}>
                    Belum ada data
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
