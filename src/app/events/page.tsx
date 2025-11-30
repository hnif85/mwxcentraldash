import { supabaseServerClient } from "@/lib/supabaseServer";
import EventManager from "./EventManager";
import styles from "./page.module.css";

async function getEvents() {
  const supabase = supabaseServerClient({ serviceRole: false });
  const { data } = await supabase
    .from("events")
    .select(
      "id, title, description, mode, start_at, end_at, location, online_link, status, quota, slug, banner_url, organization_id"
    )
    .order("start_at", { ascending: false });
  return data || [];
}

export default async function EventsPage() {
  const events = await getEvents();
  return (
    <div className={styles.page}>
      <div className={styles.content}>
        <header className={styles.header}>
          <p className={styles.kicker}>Events</p>
          <h1>Manajemen Event</h1>
          <p className={styles.subtitle}>Buat event online/offline dan bagikan link pendaftaran publik.</p>
        </header>
        <EventManager initialData={events} />
      </div>
    </div>
  );
}
