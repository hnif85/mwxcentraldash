import Link from "next/link";
import styles from "./page.module.css";
import EmailBlocklistManager from "./EmailBlocklistManager";

const navItems = [
  { href: "/organizations", label: "Organizations" },
  { href: "/dashboard", label: "User baru" },
  { href: "/settings", label: "Email blocklist" },
];

export default function SettingsPage() {
  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div>
          <h1 className={styles.title}>Settings</h1>
          <p className={styles.subtitle}>Konfigurasi organisasi, user baru, dan email blocklist.</p>
        </div>
        <div className={styles.nav}>
          {navItems.map((item) => (
            <Link key={item.href} href={item.href} className={styles.navBtn}>
              {item.label}
            </Link>
          ))}
        </div>
      </header>

      <div className={styles.card}>
        <h3 className={styles.cardTitle}>Organizations</h3>
        <p className={styles.cardHint}>Kelola organisasi dan referral codes.</p>
        <Link href="/organizations" className={`${styles.navBtn} ${styles.navBtnPrimary}`}>
          Buka Organizations
        </Link>
      </div>

      <div className={styles.card}>
        <h3 className={styles.cardTitle}>User Baru</h3>
        <p className={styles.cardHint}>Gunakan halaman login untuk membuat user baru (sign up).</p>
        <Link href="/" className={`${styles.navBtn} ${styles.navBtnPrimary}`}>
          Buka Halaman Login
        </Link>
      </div>

      <EmailBlocklistManager />
    </div>
  );
}
