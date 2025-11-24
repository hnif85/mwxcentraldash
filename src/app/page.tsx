/* eslint-disable @next/next/no-img-element */
"use client";

import styles from "./page.module.css";
import { supabaseClient } from "../lib/supabaseClient";
import { useEffect, useMemo, useState } from "react";

type AppUser = {
  id: string;
  full_name: string | null;
  email: string;
  role: "superadmin" | "admin_instansi";
  organization_id: string | null;
};

export default function Home() {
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

  const supabaseEnvOk = useMemo(() => {
    return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  }, []);

  useEffect(() => {
    const initSession = async () => {
      const { data } = await supabaseClient.auth.getSession();
      if (data.session) {
        await loadProfile();
      }
      setSessionReady(true);
    };
    initSession();
    const { data: listener } = supabaseClient.auth.onAuthStateChange(async (event, currentSession) => {
      if (event === "SIGNED_OUT") {
        setProfile(null);
      }
      if (event === "SIGNED_IN" && currentSession) {
        await loadProfile();
      }
    });
    return () => {
      listener?.subscription.unsubscribe();
    };
  }, []);

  const loadProfile = async () => {
    const { data: authData } = await supabaseClient.auth.getUser();
    const authUserId = authData.user?.id;
    if (!authUserId) return;

    const { data, error } = await supabaseClient
      .from("app_users")
      .select("id, full_name, email, role, organization_id")
      .eq("auth_user_id", authUserId)
      .maybeSingle();

    if (error) {
      setLoginError("Gagal memuat profil. Periksa RLS/policy app_users.");
      return;
    }
    if (data) {
      setProfile(data as AppUser);
      setLoginError(null);
      return;
    }

    // Fallback: cari berdasarkan email jika auth_user_id belum dipetakan.
    const authEmail = authData.user?.email;
    if (authEmail) {
      const { data: byEmail, error: errByEmail } = await supabaseClient
        .from("app_users")
        .select("id, full_name, email, role, organization_id")
        .eq("email", authEmail)
        .maybeSingle();

      if (errByEmail) {
        setLoginError("Gagal memuat profil (by email). Periksa RLS/policy app_users.");
        return;
      }
      if (byEmail) {
        setProfile(byEmail as AppUser);
        setLoginError(
          `auth_user_id ${authUserId} belum diisi di app_users; menggunakan match by email. Update auth_user_id agar konsisten.`
        );
        return;
      }
    }

    setLoginError(`app_users tidak ditemukan untuk auth_user_id: ${authUserId}`);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setLoginLoading(true);
    const { error } = await supabaseClient.auth.signInWithPassword({
      email: loginEmail,
      password: loginPassword,
    });
    if (error) {
      setLoginError(error.message);
    }
    setLoginLoading(false);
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

    const { data, error } = await supabaseClient.auth.signUp({
      email: signupEmail,
      password: signupPassword,
      options: {
        data: {
          full_name: signupFullName,
          role: signupRole,
        },
      },
    });

    if (error || !data.user) {
      setSignupError(error?.message || "Gagal sign up.");
      setSignupLoading(false);
      return;
    }

    // Insert mapping ke app_users agar role terbaca
    const { error: insertError } = await supabaseClient.from("app_users").insert({
      auth_user_id: data.user.id,
      email: signupEmail,
      full_name: signupFullName || data.user.email,
      role: signupRole,
      organization_id: signupOrgId || null,
    });

    if (insertError) {
      setSignupError(
        `User auth dibuat, tapi gagal isi app_users: ${insertError.message}. Pastikan organization_id UUID atau kosong. Periksa RLS/policy.`
      );
      setSignupLoading(false);
      return;
    }

    setSignupMsg("User dibuat. Cek email verifikasi (jika diaktifkan). Silakan login.");
    setSignupLoading(false);
  };

  const handleLogout = async () => {
    await supabaseClient.auth.signOut();
    setProfile(null);
  };

  const roleLabel = profile?.role === "superadmin" ? "Superadmin" : "Admin instansi";

  return (
    <div className={styles.page}>
      <main className={styles.shell}>
        <header className={styles.hero}>
          <div className={styles.shield}>CC</div>
          <div className={styles.heroText}>
            <h1>Command Center</h1>
            <p className={styles.tagline}>Dashboard Modular Administration</p>
            <p className={styles.subtitle}>
              Supabase Auth dengan role Superadmin / Admin Instansi. Setelah login, tampilkan dashboard kosong
              siap diisi modul CRM & lainnya.
            </p>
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
                <button type="submit" className={styles.primaryBtn} disabled={loginLoading || !supabaseEnvOk}>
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
                <button type="submit" className={styles.primaryBtn} disabled={signupLoading || !supabaseEnvOk}>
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
