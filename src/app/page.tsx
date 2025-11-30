/* eslint-disable @next/next/no-img-element */
"use client";

import styles from "./page.module.css";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type AppUser = {
  id: string;
  full_name: string | null;
  email: string;
  role: "superadmin" | "admin_instansi";
  organization_id: string | null;
};

export default function Home() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<"login" | "signup">("login");
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loginLoading, setLoginLoading] = useState(false);

  const [signupFullName, setSignupFullName] = useState("");
  const [signupRole, setSignupRole] = useState<"superadmin" | "admin_instansi">("superadmin");
  const [signupOrgId, setSignupOrgId] = useState("");
  const [signupEmail, setSignupEmail] = useState("");
  const [signupPassword, setSignupPassword] = useState("");
  const [signupConfirm, setSignupConfirm] = useState("");
  const [signupError, setSignupError] = useState<string | null>(null);
  const [signupMsg, setSignupMsg] = useState<string | null>(null);
  const [signupLoading, setSignupLoading] = useState(false);

  const [profile, setProfile] = useState<AppUser | null>(null);
  const [sessionReady, setSessionReady] = useState(false);
  useEffect(() => {
    const init = async () => {
      await loadProfile();
      setSessionReady(true);
    };
    init();
  }, []);

  const loadProfile = async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (!res.ok) {
        setProfile(null);
        return;
      }
      const body = await res.json();
      setProfile(body.user as AppUser);
      setLoginError(null);
    } catch (err) {
      console.error(err);
      setLoginError("Gagal memuat profil dari auth lokal.");
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setLoginLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: loginEmail, password: loginPassword }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setLoginError(body.error || "Gagal login. Cek email/password.");
        setLoginLoading(false);
        return;
      }
      setProfile(body.user as AppUser);
      setLoginLoading(false);
      router.push("/dashboard");
    } catch (err) {
      console.error(err);
      setLoginError("Terjadi kesalahan jaringan saat login.");
      setLoginLoading(false);
    }
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setSignupError(null);
    setSignupMsg(null);
    if (signupPassword !== signupConfirm) {
      setSignupError("Password dan konfirmasi tidak sama.");
      return;
    }
    setSignupLoading(true);
    try {
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: signupFullName,
          role: signupRole,
          organization_id: signupOrgId || null,
          email: signupEmail,
          password: signupPassword,
        }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setSignupError(body.error || "Gagal membuat akun.");
        setSignupLoading(false);
        return;
      }
      setSignupMsg("Akun berhasil dibuat. Silakan login dengan kredensial tersebut.");
      setActiveTab("login");
      setSignupLoading(false);
    } catch (err) {
      console.error(err);
      setSignupError("Terjadi kesalahan jaringan saat membuat akun.");
      setSignupLoading(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/auth/me", { method: "DELETE" });
    setProfile(null);
  };

  const roleLabel = profile?.role === "superadmin" ? "Superadmin" : "Admin instansi";

  useEffect(() => {
    if (profile) {
      router.push("/dashboard");
    }
  }, [profile, router]);

  return (
    <div className={styles.page}>
      <main className={styles.shell}>
        <header className={styles.hero}>
          <div className={styles.shield}>CC</div>
          <div className={styles.heroText}>
            <h1>Command Center</h1>
            <p className={styles.tagline}>MWX partnership Commannd Center</p>
          </div>
        </header>

        {!sessionReady ? (
          <div className={styles.loadingCard}>Memuat sesi...</div>
        ) : profile ? (
          <section className={styles.authedCard}>
            <div>
              <p className={styles.cardKicker}>Berhasil masuk</p>
              <h3 className={styles.authedHeading}>{profile.full_name || profile.email}</h3>
              <p className={styles.authedSub}>
                {roleLabel} {profile.organization_id ? `- Org: ${profile.organization_id}` : ""}
              </p>
              <p className={styles.helper}>Siap lanjut ke dashboard modular (placeholder).</p>
            </div>
            <div className={styles.authedActions}>
              <button className={styles.secondaryBtn} onClick={handleLogout}>
                Keluar
              </button>
            </div>
          </section>
        ) : (
          <section className={styles.cardStack}>
            <div className={styles.authTabs}>
              <button
                className={`${styles.tab} ${activeTab === "login" ? styles.tabActive : ""}`}
                onClick={() => setActiveTab("login")}
              >
                Masuk
              </button>
              <button
                className={`${styles.tab} ${activeTab === "signup" ? styles.tabActive : ""}`}
                onClick={() => setActiveTab("signup")}
              >
                Daftar
              </button>
            </div>

            {activeTab === "login" ? (
              <form className={styles.cardBody} onSubmit={handleLogin}>
                <div className={styles.formGroup}>
                  <label>Email</label>
                  <input
                    type="email"
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    required
                    placeholder="admin@smesco.id"
                  />
                </div>
                <div className={styles.formGroup}>
                  <label>Password</label>
                  <input
                    type="password"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    required
                    placeholder="********"
                  />
                </div>
                <div className={styles.formMetaRow}>
                  <label className={styles.checkbox}>
                    <input type="checkbox" /> Ingat saya
                  </label>
                  <a className={styles.linkMuted}>Lupa password?</a>
                </div>
                {loginError && <div className={styles.error}>{loginError}</div>}
                <button type="submit" className={styles.primaryBtn} disabled={loginLoading}>
                  {loginLoading ? "Memproses..." : "Masuk"}
                </button>
              </form>
            ) : (
              <form className={styles.cardBody} onSubmit={handleSignup}>
                <div className={styles.formRow}>
                  <div className={styles.formGroup}>
                    <label>Nama Lengkap</label>
                    <input
                      type="text"
                      value={signupFullName}
                      onChange={(e) => setSignupFullName(e.target.value)}
                      placeholder="John Doe"
                    />
                  </div>
                  <div className={styles.formGroup}>
                    <label>Role</label>
                    <select
                      value={signupRole}
                      onChange={(e) => setSignupRole(e.target.value as AppUser["role"])}
                    >
                      <option value="superadmin">Superadmin</option>
                      <option value="admin_instansi">Admin Instansi</option>
                    </select>
                  </div>
                </div>
                <div className={styles.formGroup}>
                  <label>Organization ID (opsional)</label>
                  <input
                    type="text"
                    value={signupOrgId}
                    onChange={(e) => setSignupOrgId(e.target.value)}
                    placeholder="UUID org (kosongkan jika tidak ada)"
                  />
                </div>
                <div className={styles.formGroup}>
                  <label>Email</label>
                  <input
                    type="email"
                    value={signupEmail}
                    onChange={(e) => setSignupEmail(e.target.value)}
                    required
                    placeholder="admin@smesco.id"
                  />
                </div>
                <div className={styles.formRow}>
                  <div className={styles.formGroup}>
                    <label>Password</label>
                    <input
                      type="password"
                      value={signupPassword}
                      onChange={(e) => setSignupPassword(e.target.value)}
                      required
                      placeholder="Password kuat"
                    />
                  </div>
                  <div className={styles.formGroup}>
                    <label>Konfirmasi</label>
                    <input
                      type="password"
                      value={signupConfirm}
                      onChange={(e) => setSignupConfirm(e.target.value)}
                      required
                      placeholder="Ulangi password"
                    />
                  </div>
                </div>
                {signupError && <div className={styles.error}>{signupError}</div>}
                {signupMsg && <div className={styles.success}>{signupMsg}</div>}
                <button type="submit" className={styles.primaryBtn} disabled={signupLoading}>
                  {signupLoading ? "Membuat akun..." : "Daftar akun"}
                </button>
              </form>
            )}
          </section>
        )}
      </main>
    </div>
  );
}
