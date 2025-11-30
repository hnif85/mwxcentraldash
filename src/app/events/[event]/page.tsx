import { supabaseServerClient } from "@/lib/supabaseServer";
import RegistrationsTable from "../RegistrationsTable";
import styles from "../page.module.css";
import { formatDate } from "@/lib/date";

async function getEvent(identifier: string) {
  const supabase = supabaseServerClient({ serviceRole: false });
  const fields =
    "id, title, description, mode, start_at, end_at, location, online_link, status, quota, slug, banner_url, created_at, updated_at";

  // Try by UUID, fallback by slug so link works for both.
  const byId = await supabase.from("events").select(fields).eq("id", identifier).maybeSingle();
  if (byId.data) return byId.data;

  const bySlug = await supabase.from("events").select(fields).eq("slug", identifier).maybeSingle();
  return bySlug.data || null;
}

type PageProps = {
  params: Promise<{ event: string }>;
};

export default async function EventDetailPage({ params }: PageProps) {
  const { event: identifier } = await params;
  const event = await getEvent(identifier);

  if (!event) {
    return (
      <div className={styles.page}>
        <div className={styles.content}>
          <div className={styles.card}>
            <h3>Event tidak ditemukan</h3>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <div className={styles.content}>
        <header className={styles.header}>
          <p className={styles.kicker}>Events</p>
          <h1>{event.title}</h1>
          <p className={styles.subtitle}>
            {event.mode.toUpperCase()} | {formatDate(event.start_at)} s.d {formatDate(event.end_at)} | Status {event.status}
          </p>
        </header>
        <div className={styles.card}>
          <div className={styles.cardHeader}>
            <div>
              <p className={styles.cardKicker}>Pendaftaran</p>
              <h3>Registrasi peserta</h3>
              <p className={styles.cellSub}>
                Link publik: <a className={styles.linkBtn} href={`/register/${event.slug}`}>/register/{event.slug}</a>
              </p>
            </div>
          </div>
          <RegistrationsTable eventId={event.id} />
        </div>
      </div>
    </div>
  );
}
