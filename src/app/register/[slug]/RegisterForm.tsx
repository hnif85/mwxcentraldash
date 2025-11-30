"use client";

import { useState } from "react";
import styles from "./page.module.css";
import { formatDate } from "@/lib/date";

type EventInfo = {
  slug: string;
  title: string;
  mode: "online" | "offline";
  start_at: string;
  end_at: string;
  location: string | null;
  online_link: string | null;
};

type Prefill = {
  full_name: string | null;
  email: string | null;
} | null;

export default function RegisterForm({ event }: { event: EventInfo }) {
  const [step, setStep] = useState<"email" | "confirm" | "details" | "success">("email");
  const [exists, setExists] = useState(false);
  const [prefill, setPrefill] = useState<Prefill>(null);
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [address, setAddress] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [nationalId, setNationalId] = useState("");
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const checkEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch(`/api/customers/check-email`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal cek email");
      setExists(Boolean(json.exists));
      setPrefill(json.prefill || null);
      if (json.prefill?.full_name) setFullName(json.prefill.full_name);
      setStep(json.exists ? "confirm" : "details");
    } catch (err: any) {
      setError(err?.message || "Gagal cek email");
    } finally {
      setLoading(false);
    }
  };

  const submit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setLoading(true);
    try {
      const payload = {
        email,
        full_name: fullName || prefill?.full_name || email,
        address,
        business_name: businessName,
        national_id: nationalId,
        phone,
      };
      const res = await fetch(`/api/events/${event.slug}/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Registrasi gagal");
      setSuccessMsg(`Anda sudah terdaftar di event ${event.title}.`);
      setStep("success");
    } catch (err: any) {
      setError(err?.message || "Registrasi gagal");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={styles.card}>
      <div style={{ marginBottom: 8 }}>
        <span className={styles.pill}>{event.mode}</span>
        <div style={{ marginTop: 6, color: "#475569" }}>
          {formatDate(event.start_at)} s.d {formatDate(event.end_at)}
        </div>
        {event.mode === "offline" && <div style={{ color: "#475569" }}>Lokasi: {event.location || "-"}</div>}
        {event.mode === "online" && <div style={{ color: "#475569" }}>Link akan dikirim setelah registrasi.</div>}
      </div>

      {step === "email" && (
        <form className={styles.form} onSubmit={checkEmail}>
          <div className={styles.formGroup}>
            <label>Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="email@contoh.com"
            />
          </div>
          {error && <div className={styles.error}>{error}</div>}
          <button className={styles.primaryBtn} type="submit" disabled={loading}>
            {loading ? "Memeriksa..." : "Lanjut"}
          </button>
        </form>
      )}

      {step === "confirm" && (
        <div className={styles.form}>
          <div className={styles.success}>
            Email ditemukan. Daftarkan ke event <strong>{event.title}</strong> pada{" "}
            <strong>{formatDate(event.start_at)}</strong>?
          </div>
          <div className={styles.formGroup}>
            <label>Email</label>
            <input type="email" value={email} disabled />
          </div>
          <div className={styles.formGroup}>
            <label>Nama</label>
            <input value={fullName} onChange={(e) => setFullName(e.target.value)} />
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <button className={styles.secondaryBtn} type="button" onClick={() => setStep("email")} disabled={loading}>
              Ubah email
            </button>
            <button className={styles.primaryBtn} type="button" onClick={() => submit()} disabled={loading}>
              {loading ? "Mendaftar..." : "Ya, daftar"}
            </button>
          </div>
          <button
            className={styles.linkBtn}
            type="button"
            onClick={() => setStep("details")}
            style={{ alignSelf: "flex-start" }}
          >
            Data belum lengkap? Isi ulang formulir
          </button>
          {error && <div className={styles.error}>{error}</div>}
        </div>
      )}

      {step === "details" && (
        <form className={styles.form} onSubmit={submit}>
          <div className={styles.formGroup}>
            <label>Email</label>
            <input type="email" value={email} disabled />
            {exists && <div className={styles.success}>Email ditemukan di sistem. Data akan ditautkan.</div>}
          </div>
          <div className={styles.formGroup}>
            <label>Nama lengkap</label>
            <input
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
              placeholder="Nama lengkap"
            />
          </div>
          <div className={styles.formGroup}>
            <label>Jenis usaha / Nama UMKM</label>
            <input
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              required
              placeholder="Nama usaha"
            />
          </div>
          <div className={styles.formGroup}>
            <label>NIK (16 digit)</label>
            <input
              value={nationalId}
              onChange={(e) => setNationalId(e.target.value)}
              required
              inputMode="numeric"
              maxLength={16}
              placeholder="16 digit"
            />
          </div>
          <div className={styles.formGroup}>
            <label>Nomor HP (opsional)</label>
            <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="08xxxx" />
          </div>
          <div className={styles.formGroup}>
            <label>Alamat (opsional)</label>
            <textarea value={address} onChange={(e) => setAddress(e.target.value)} rows={2} />
          </div>
          {error && <div className={styles.error}>{error}</div>}
          <div style={{ display: "flex", gap: 8 }}>
            <button className={styles.secondaryBtn} type="button" onClick={() => setStep("email")} disabled={loading}>
              Kembali
            </button>
            <button className={styles.primaryBtn} type="submit" disabled={loading}>
              {loading ? "Mendaftar..." : "Daftar Event"}
            </button>
          </div>
        </form>
      )}

      {step === "success" && (
        <div>
          <div className={styles.success}>{successMsg || "Registrasi berhasil"}</div>
          <p style={{ marginTop: 10 }}>
            Jika event online, link akan dibagikan via email. Untuk offline, siapkan data diri saat hadir.
          </p>
        </div>
      )}
    </div>
  );
}
