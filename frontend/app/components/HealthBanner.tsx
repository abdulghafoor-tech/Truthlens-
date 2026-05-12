"use client";
import { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle, Loader } from "lucide-react";
import { checkHealth } from "../lib/api";

type Status = "checking" | "online" | "offline";

export default function HealthBanner() {
  const [status, setStatus] = useState<Status>("checking");

  useEffect(() => {
    let cancelled = false;

    const check = async () => {
      const ok = await checkHealth();
      if (!cancelled) setStatus(ok ? "online" : "offline");
    };

    check();
    // Re-check every 30 seconds
    const interval = setInterval(check, 30_000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, []);

  // Don't render anything when online — keep UI clean
  if (status === "online") return null;

  if (status === "checking") {
    return (
      <div style={{
        display:"flex", alignItems:"center", gap:8,
        padding:"8px 16px",
        background:"rgba(90,122,148,0.08)", borderBottom:"1px solid var(--border)",
        fontSize:12, color:"var(--muted)",
      }}>
        <Loader size={12} style={{ animation:"spin 1s linear infinite" }} />
        <span className="mono">Connecting to analysis server…</span>
      </div>
    );
  }

  // Offline
  return (
    <div style={{
      display:"flex", alignItems:"center", gap:8,
      padding:"8px 16px",
      background:"rgba(255,68,85,0.06)", borderBottom:"1px solid rgba(255,68,85,0.2)",
      fontSize:12,
    }}>
      <AlertTriangle size={13} color="var(--danger)" />
      <span className="mono" style={{ color:"var(--danger)" }}>
        Backend offline —
      </span>
      <span className="mono" style={{ color:"var(--muted)" }}>
        run <code style={{ color:"var(--accent)" }}>python run.py</code> in the{" "}
        <code style={{ color:"var(--accent)" }}>backend/</code> folder
      </span>
    </div>
  );
}
