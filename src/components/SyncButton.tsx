"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import styles from "../app/dashboard/page.module.css";

export default function SyncButton() {
  const router = useRouter();
  const [status, setStatus] = useState<"idle" | "running" | "success" | "failed">("idle");
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<number>(0);
  const [result, setResult] = useState<{ users?: number; subs?: number; duration?: number } | null>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  const handleSync = async () => {
    setStatus("running");
    setError(null);
    setResult(null);
    setProgress(10);
    // pseudo progress animation
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setProgress((p) => {
        if (p >= 80) return 80;
        return p + 5;
      });
    }, 400);

    try {
      const res = await fetch("/api/sync", { method: "POST" });
      const json = await res.json();
      if (!res.ok || json.status !== "success") {
        throw new Error(json.error || "Sync gagal");
      }
      setStatus("success");
      setProgress(100);
      setResult({
        users: json.total_customers,
        subs: json.total_subscriptions,
        duration: json.duration_ms,
      });
      router.refresh();
    } catch (err: any) {
      setStatus("failed");
      setError(err?.message || "Sync gagal");
      setProgress(0);
    }
  };

  useEffect(() => {
    if (status !== "running" && timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [status]);

  return (
    <div className={styles.syncButtonStack}>
      <button className={styles.primaryBtn} onClick={handleSync} disabled={status === "running"}>
        {status === "running" ? "Sync..." : "Sync Now"}
      </button>
      {status === "running" && (
        <div className={styles.progressBar}>
          <div className={styles.progressFill} style={{ width: `${progress}%` }} />
        </div>
      )}
      {status === "success" && result && (
        <div className={styles.successBox}>
          Sync sukses: users {result.users ?? "-"}, subs {result.subs ?? "-"},{" "}
          {result.duration ? `${(result.duration / 1000).toFixed(1)}s` : "-"}
        </div>
      )}
      {error && <div className={styles.errorBox}>{error}</div>}
    </div>
  );
}
