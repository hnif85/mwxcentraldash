import { supabaseServerClient } from "@/lib/supabaseServer";
import RegisterForm from "./RegisterForm";
import styles from "./page.module.css";
import { formatDate } from "@/lib/date";

async function getEvent(identifier: string) {
  const supabase = supabaseServerClient({ serviceRole: false });
  const selectFields = "id, title, mode, start_at, end_at, location, online_link, status, slug";

  // Try slug match first, then id as fallback.
  const bySlug = await supabase.from("events").select(selectFields).eq("slug", identifier).maybeSingle();
  if (bySlug.data && bySlug.data.status === "published") return bySlug.data;

  const byId = await supabase.from("events").select(selectFields).eq("id", identifier).maybeSingle();
  if (byId.data && byId.data.status === "published") return byId.data;

  return null;
}

type PageProps = {
  params: Promise<{ slug: string }>;
};

export default async function RegisterPage({ params }: PageProps) {
  const { slug } = await params;
  const event = await getEvent(slug);

  if (!event) {
    return (
      <div className={`${styles.page} ${styles.shellNoSidebar || ""}`}>
        <div className={styles.shell}>
          <div className={styles.card}>
            <h3>Event tidak tersedia</h3>
            <p>Link pendaftaran tidak ditemukan atau event belum dipublish.</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`${styles.page} ${styles.shellNoSidebar || ""}`}>
      <div className={styles.shell}>
        <header className={styles.hero}>
          <p className={styles.kicker}>Pendaftaran Event</p>
          <h1>{event.title}</h1>
          <p className={styles.subtitle}>
            {event.mode.toUpperCase()} | {formatDate(event.start_at)} s.d {formatDate(event.end_at)}
          </p>
        </header>
        <RegisterForm event={event} />
      </div>
    </div>
  );
}
