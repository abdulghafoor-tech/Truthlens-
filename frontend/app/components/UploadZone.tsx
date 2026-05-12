"use client";
import { useCallback, useState } from "react";
import { Upload, Film, AlertCircle } from "lucide-react";

interface UploadZoneProps {
  onFileSelect: (file: File) => void;
}

const ACCEPTED = ["video/mp4", "video/webm", "video/quicktime", "video/avi", "image/jpeg", "image/png", "image/gif"];
const MAX_MB = 200;

export default function UploadZone({ onFileSelect }: UploadZoneProps) {
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState("");

  const validate = (file: File) => {
    if (!ACCEPTED.includes(file.type)) {
      setError("Unsupported format. Use MP4, WebM, MOV, AVI, JPG, or PNG.");
      return false;
    }
    if (file.size > MAX_MB * 1024 * 1024) {
      setError(`File too large. Max ${MAX_MB}MB.`);
      return false;
    }
    setError("");
    return true;
  };

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files[0];
    if (file && validate(file)) onFileSelect(file);
  }, [onFileSelect]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && validate(file)) onFileSelect(file);
  };

  return (
    <div className="w-full">
      <label
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        style={{
          display: "block",
          border: `2px dashed ${dragging ? "var(--accent)" : "var(--border2)"}`,
          borderRadius: "16px",
          padding: "64px 32px",
          textAlign: "center",
          cursor: "pointer",
          background: dragging ? "rgba(0,212,255,0.04)" : "var(--card)",
          transition: "all 0.2s ease",
          position: "relative",
          overflow: "hidden",
        }}
      >
        {dragging && (
          <div style={{
            position: "absolute", inset: 0,
            background: "radial-gradient(ellipse at center, rgba(0,212,255,0.08) 0%, transparent 70%)",
            pointerEvents: "none",
          }} />
        )}

        {/* Animated icon */}
        <div style={{ position: "relative", display: "inline-block", marginBottom: "24px" }}>
          <div style={{
            width: 72, height: 72,
            borderRadius: "50%",
            background: "rgba(0,212,255,0.08)",
            border: "1px solid rgba(0,212,255,0.2)",
            display: "flex", alignItems: "center", justifyContent: "center",
            margin: "0 auto",
          }}>
            <Film size={32} color="var(--accent)" />
          </div>
          {dragging && (
            <>
              <div style={{ position:"absolute", inset:0, borderRadius:"50%", border:"1px solid var(--accent)", animation:"pulse-ring 1s ease-out infinite" }} />
              <div style={{ position:"absolute", inset:0, borderRadius:"50%", border:"1px solid var(--accent)", animation:"pulse-ring 1s ease-out 0.3s infinite" }} />
            </>
          )}
        </div>

        <div style={{ marginBottom: "8px", fontSize: "20px", fontWeight: 700, color: "var(--text)" }}>
          {dragging ? "Drop to analyse" : "Drop your video or image"}
        </div>
        <div className="mono" style={{ fontSize: "12px", color: "var(--muted)", marginBottom: "24px" }}>
          MP4 · WebM · MOV · AVI · JPG · PNG &nbsp;·&nbsp; max {MAX_MB}MB
        </div>

        <div style={{
          display: "inline-flex", alignItems: "center", gap: "8px",
          padding: "10px 24px",
          background: "rgba(0,212,255,0.1)",
          border: "1px solid rgba(0,212,255,0.3)",
          borderRadius: "8px",
          fontSize: "14px", fontWeight: 600,
          color: "var(--accent)",
          transition: "all 0.2s",
        }}>
          <Upload size={16} />
          Browse files
        </div>

        <input
          type="file"
          accept={ACCEPTED.join(",")}
          onChange={handleChange}
          style={{ position: "absolute", inset: 0, opacity: 0, cursor: "pointer" }}
        />
      </label>

      {error && (
        <div style={{
          marginTop: "12px", display: "flex", alignItems: "center", gap: "8px",
          padding: "10px 16px", borderRadius: "8px",
          background: "rgba(255,68,85,0.08)", border: "1px solid rgba(255,68,85,0.3)",
          color: "var(--danger)", fontSize: "13px",
        }}>
          <AlertCircle size={16} />
          {error}
        </div>
      )}
    </div>
  );
}
