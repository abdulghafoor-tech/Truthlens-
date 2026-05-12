"use client";
import { useEffect, useRef, useState } from "react";
import { analyzeFile, submitAsyncJob, pollJob, ApiError } from "../lib/api";

// ---------------------------------------------------------------------------
// Pipeline steps — mirrors the real backend stages
// ---------------------------------------------------------------------------
const STEPS = [
  { id: "upload",   label: "Uploading file",         detail: "Sending to analysis server" },
  { id: "extract",  label: "Extracting frames",       detail: "Sampling keyframes via OpenCV" },
  { id: "facial",   label: "Facial forensics",        detail: "Checking landmark consistency" },
  { id: "temporal", label: "Temporal analysis",       detail: "Inter-frame coherence scan" },
  { id: "metadata", label: "Metadata forensics",      detail: "EXIF · codec · container" },
  { id: "ensemble", label: "Ensemble scoring",        detail: "Aggregating model outputs" },
];

// Files larger than this go through the async job queue
const ASYNC_THRESHOLD_MB = 50;

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------
export interface AnalysisResult {
  verdict: "REAL" | "AI_GENERATED" | "LIKELY_AI" | "INCONCLUSIVE";
  confidence: number;
  scores: { label: string; value: number; flag: boolean }[];
  frameCount: number;
  duration: string;
  modelVersion: string;
  analysisTime?: number;
  flags?: string[];
}

interface AnalyzingProps {
  file: File;
  onComplete: (result: AnalysisResult) => void;
  onError: (message: string) => void;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------
export default function Analyzing({ file, onComplete, onError }: AnalyzingProps) {
  const [currentStep, setCurrentStep] = useState(0);
  const [progress, setProgress]       = useState(0);
  const [uploadPct, setUploadPct]     = useState(0);
  const [logs, setLogs]               = useState<string[]>([]);
  const [statusMsg, setStatusMsg]     = useState("Connecting to server…");
  const [isUploading, setIsUploading] = useState(true);

  const abortRef  = useRef<AbortController | null>(null);
  const logEndRef = useRef<HTMLDivElement | null>(null);

  const addLog = (msg: string) =>
    setLogs(prev => [...prev, msg]);

  // Auto-scroll log
  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [logs]);

  useEffect(() => {
    abortRef.current = new AbortController();
    const signal = abortRef.current.signal;
    const isLarge = file.size > ASYNC_THRESHOLD_MB * 1024 * 1024;

    setLogs([
      `[INFO] File: ${file.name}`,
      `[INFO] Size: ${(file.size / 1024 / 1024).toFixed(2)} MB`,
      `[INFO] Mode: ${isLarge ? "async (large file)" : "sync"}`,
      `[INFO] Uploading…`,
    ]);

    // Step 0 = upload
    setCurrentStep(0);
    setStatusMsg("Uploading to analysis server…");

    const handleUploadProgress = (pct: number) => {
      setUploadPct(pct);
      // Map upload 0-100% → overall progress 0-15%
      setProgress(Math.round(pct * 0.15));
    };

    const handleResult = (apiResult: ReturnType<typeof Object.assign>) => {
      // Snap to complete
      setCurrentStep(STEPS.length);
      setProgress(100);
      setIsUploading(false);
      setStatusMsg("Analysis complete");
      addLog("[OK]   Pipeline finished");
      addLog(`[OK]   Verdict: ${apiResult.verdict} (${apiResult.confidence}% confidence)`);

      setTimeout(() => onComplete({
        verdict:      apiResult.verdict,
        confidence:   apiResult.confidence,
        scores:       apiResult.scores,
        frameCount:   apiResult.frameCount,
        duration:     apiResult.duration,
        modelVersion: apiResult.modelVersion,
        analysisTime: apiResult.detail?.analysis_time_s,
        flags:        apiResult.detail?.flags ?? [],
      }), 600);
    };

    const handleError = (err: unknown) => {
      if ((err as Error).name === "AbortError") return;
      const msg =
        err instanceof ApiError
          ? `Server error (${err.status}): ${err.message}`
          : "Could not reach the analysis server. Is the backend running?";
      addLog(`[ERR]  ${msg}`);
      onError(msg);
    };

    // ---- Animate analysis steps while waiting for the server ----
    // Upload step completes when upload hits 100%, then we tick through analysis steps
    let animStep = 1; // start at step 1 (post-upload)
    const STEP_MS = 2500;

    const startAnalysisAnimation = () => {
      setIsUploading(false);
      setCurrentStep(1);
      setStatusMsg(STEPS[1].detail);
      addLog(`[RUN]  ${STEPS[1].label}…`);

      const ticker = setInterval(() => {
        animStep = Math.min(animStep + 1, STEPS.length - 1);
        setCurrentStep(animStep);
        // Map analysis steps → progress 15-90%
        setProgress(15 + Math.round(((animStep - 1) / (STEPS.length - 2)) * 75));
        setStatusMsg(STEPS[animStep].detail);
        addLog(`[RUN]  ${STEPS[animStep].label}…`);
      }, STEP_MS);

      return ticker;
    };

    let ticker: ReturnType<typeof setInterval> | null = null;

    if (isLarge) {
      // ---- Async path ----
      submitAsyncJob(file, { onUploadProgress: handleUploadProgress, signal })
        .then(jobId => {
          addLog(`[OK]   Upload complete — job ${jobId.slice(0, 8)}…`);
          ticker = startAnalysisAnimation();
          return pollJob(jobId, { signal });
        })
        .then(result => {
          if (ticker) clearInterval(ticker);
          handleResult(result);
        })
        .catch(err => {
          if (ticker) clearInterval(ticker);
          handleError(err);
        });
    } else {
      // ---- Sync path ----
      analyzeFile(file, { onUploadProgress: handleUploadProgress, signal })
        .then(result => {
          // Upload done — start animation briefly then snap to complete
          addLog("[OK]   Upload complete");
          ticker = startAnalysisAnimation();
          // Give animation 1 step to show, then resolve
          setTimeout(() => {
            if (ticker) clearInterval(ticker);
            handleResult(result);
          }, 800);
        })
        .catch(err => {
          if (ticker) clearInterval(ticker);
          handleError(err);
        });
    }

    return () => {
      if (ticker) clearInterval(ticker);
      abortRef.current?.abort();
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div style={{ maxWidth: 600, margin: "0 auto" }}>

      {/* ---- Scanner ring ---- */}
      <div style={{
        position: "relative", width: 160, height: 160, margin: "0 auto 32px",
        borderRadius: "50%",
        border: "1px solid var(--border2)",
        background: "radial-gradient(circle, rgba(0,212,255,0.06) 0%, transparent 70%)",
        display: "flex", alignItems: "center", justifyContent: "center",
      }}>
        <svg width="160" height="160" style={{ position:"absolute", inset:0, animation:"spin 3s linear infinite" }}>
          <circle cx="80" cy="80" r="70" fill="none" stroke="var(--accent)" strokeWidth="1.5"
            strokeDasharray="60 380" strokeLinecap="round" opacity="0.6" />
        </svg>
        <svg width="160" height="160" style={{ position:"absolute", inset:0, animation:"spin 2s linear infinite reverse" }}>
          <circle cx="80" cy="80" r="56" fill="none" stroke="var(--accent2)" strokeWidth="1"
            strokeDasharray="30 320" strokeLinecap="round" opacity="0.4" />
        </svg>
        <div className="mono" style={{ fontSize: 28, fontWeight: 700, color: "var(--accent)", zIndex: 1 }}>
          {progress}%
        </div>
      </div>

      {/* ---- Upload progress bar (visible during upload) ---- */}
      {isUploading && (
        <div style={{ marginBottom: 24 }}>
          <div style={{ display:"flex", justifyContent:"space-between", marginBottom:6 }}>
            <span className="mono" style={{ fontSize:11, color:"var(--muted)" }}>Uploading…</span>
            <span className="mono" style={{ fontSize:11, color:"var(--accent)" }}>{uploadPct}%</span>
          </div>
          <div style={{ height:3, background:"var(--border)", borderRadius:2, overflow:"hidden" }}>
            <div style={{
              height:"100%",
              width:`${uploadPct}%`,
              background:"linear-gradient(90deg, var(--accent2), var(--accent))",
              borderRadius:2,
              transition:"width 0.3s ease",
              boxShadow:"0 0 8px rgba(0,212,255,0.5)",
            }} />
          </div>
        </div>
      )}

      {/* ---- Status line ---- */}
      {!isUploading && (
        <div className="mono" style={{
          textAlign:"center", fontSize:11, color:"var(--muted)",
          marginBottom:20, letterSpacing:1,
        }}>
          {statusMsg}
        </div>
      )}

      {/* ---- Steps ---- */}
      <div style={{ display:"flex", flexDirection:"column", gap:"8px", marginBottom:"28px" }}>
        {STEPS.map((step, i) => {
          const done   = i < currentStep;
          const active = i === currentStep;
          return (
            <div key={step.id} style={{
              display: "flex", alignItems: "center", gap: "12px",
              padding: "10px 14px", borderRadius: "8px",
              background: active ? "rgba(0,212,255,0.06)" : done ? "rgba(0,229,160,0.04)" : "transparent",
              border: `1px solid ${active ? "rgba(0,212,255,0.25)" : done ? "rgba(0,229,160,0.15)" : "var(--border)"}`,
              transition: "all 0.3s ease",
              opacity: i > currentStep + 1 ? 0.3 : 1,
            }}>
              {/* Icon */}
              <div style={{ width:20, height:20, flexShrink:0, display:"flex", alignItems:"center", justifyContent:"center" }}>
                {done ? (
                  <svg width="16" height="16" viewBox="0 0 16 16">
                    <circle cx="8" cy="8" r="8" fill="rgba(0,229,160,0.2)"/>
                    <path d="M4.5 8l2.5 2.5 4-4" stroke="var(--success)" strokeWidth="1.5" fill="none" strokeLinecap="round"/>
                  </svg>
                ) : active ? (
                  <div style={{ width:14, height:14, borderRadius:"50%", border:"2px solid var(--accent)", borderTopColor:"transparent", animation:"spin 0.8s linear infinite" }} />
                ) : (
                  <div style={{ width:8, height:8, borderRadius:"50%", background:"var(--border2)" }} />
                )}
              </div>

              {/* Label */}
              <div style={{ flex:1 }}>
                <div style={{
                  fontSize:13,
                  fontWeight: active ? 600 : 400,
                  color: done ? "var(--success)" : active ? "var(--accent)" : "var(--muted)",
                }}>
                  {step.label}
                  {/* Inline upload % on the upload step */}
                  {active && step.id === "upload" && uploadPct > 0 && uploadPct < 100 && (
                    <span className="mono" style={{ fontSize:11, marginLeft:8, color:"var(--accent)" }}>
                      {uploadPct}%
                    </span>
                  )}
                </div>
                {active && (
                  <div className="mono" style={{ fontSize:11, color:"var(--muted)", marginTop:2 }}>
                    {step.detail}
                  </div>
                )}
              </div>

              {done && (
                <div className="mono" style={{ fontSize:11, color:"var(--success)" }}>DONE</div>
              )}
            </div>
          );
        })}
      </div>

      {/* ---- Log terminal ---- */}
      <div style={{
        background:"var(--bg)", border:"1px solid var(--border)",
        borderRadius:"8px", padding:"12px 16px",
        maxHeight: 130, overflowY:"auto",
      }}>
        <div className="mono" style={{ fontSize:11, color:"var(--muted)", marginBottom:6 }}>// analysis log</div>
        {logs.map((log, i) => (
          <div key={i} className="mono" style={{
            fontSize:11, marginBottom:2,
            color: log.startsWith("[OK]")   ? "var(--success)"
                 : log.startsWith("[ERR]")  ? "var(--danger)"
                 : log.startsWith("[WARN]") ? "var(--warn)"
                 : "var(--muted)",
          }}>
            {log}
          </div>
        ))}
        <div className="mono" style={{ fontSize:11, color:"var(--accent)", display:"inline-flex", alignItems:"center", gap:4 }}>
          <span style={{ animation:"blink 1s step-end infinite" }}>▮</span>
        </div>
        <div ref={logEndRef} />
      </div>
    </div>
  );
}
