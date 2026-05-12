"use client";
import { useState, useCallback } from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";
import UploadZone from "./components/UploadZone";
import Analyzing, { AnalysisResult } from "./components/Analyzing";
import Results from "./components/Results";

type Stage = "upload" | "analyzing" | "results" | "error";

export default function Home() {
  const [stage, setStage]   = useState<Stage>("upload");
  const [file, setFile]     = useState<File | null>(null);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [errorMsg, setErrorMsg] = useState("");

  const handleFileSelect = useCallback((f: File) => {
    setFile(f);
    setErrorMsg("");
    setStage("analyzing");
  }, []);

  const handleAnalysisComplete = useCallback((r: AnalysisResult) => {
    setResult(r);
    setStage("results");
  }, []);

  const handleError = useCallback((msg: string) => {
    setErrorMsg(msg);
    setStage("error");
  }, []);

  const handleReset = useCallback(() => {
    setFile(null);
    setResult(null);
    setErrorMsg("");
    setStage("upload");
  }, []);

  return (
    <main style={{ minHeight:"100vh", position:"relative", zIndex:1 }}>

      {/* ---- Header ---- */}
      <header style={{
        borderBottom:"1px solid var(--border)",
        padding:"0 32px",
        display:"flex", alignItems:"center", justifyContent:"space-between",
        height:60, background:"rgba(8,12,16,0.9)", backdropFilter:"blur(12px)",
        position:"sticky", top:0, zIndex:10,
      }}>
        <div style={{ display:"flex", alignItems:"center", gap:12 }}>
          <svg width="28" height="28" viewBox="0 0 28 28">
            <circle cx="14" cy="14" r="13" fill="none" stroke="var(--accent)" strokeWidth="1.5"/>
            <circle cx="14" cy="14" r="5" fill="var(--accent)" opacity="0.7"/>
            <line x1="14" y1="1" x2="14" y2="6" stroke="var(--accent)" strokeWidth="1.5" strokeLinecap="round"/>
            <line x1="14" y1="22" x2="14" y2="27" stroke="var(--accent)" strokeWidth="1.5" strokeLinecap="round"/>
            <line x1="1" y1="14" x2="6" y2="14" stroke="var(--accent)" strokeWidth="1.5" strokeLinecap="round"/>
            <line x1="22" y1="14" x2="27" y2="14" stroke="var(--accent)" strokeWidth="1.5" strokeLinecap="round"/>
          </svg>
          <span style={{ fontWeight:800, fontSize:18, letterSpacing:-0.5 }}>TruthLens</span>
          <span className="mono" style={{ fontSize:10, color:"var(--muted)", background:"var(--border)", padding:"2px 6px", borderRadius:4 }}>v0.1-alpha</span>
        </div>
        <nav style={{ display:"flex", gap:24, fontSize:13, color:"var(--muted)" }}>
          <span style={{cursor:"pointer"}}>Docs</span>
          <span style={{cursor:"pointer"}}>API</span>
          <span style={{cursor:"pointer"}}>GitHub</span>
        </nav>
      </header>

      {/* ---- Content ---- */}
      <div style={{ maxWidth:720, margin:"0 auto", padding:"60px 24px" }}>

        {/* Upload stage hero */}
        {stage === "upload" && (
          <div style={{ textAlign:"center", marginBottom:48 }}>
            <div className="mono" style={{ fontSize:11, letterSpacing:4, color:"var(--accent)", marginBottom:16 }}>
              FORENSIC AI DETECTION
            </div>
            <h1 style={{ fontSize:42, fontWeight:800, lineHeight:1.1, marginBottom:16 }}>
              Is this video{" "}
              <span style={{ color:"var(--accent)", textShadow:"0 0 20px rgba(0,212,255,0.4)" }}>real?</span>
            </h1>
            <p style={{ fontSize:16, color:"var(--muted)", maxWidth:480, margin:"0 auto", lineHeight:1.7 }}>
              Upload any video or image. TruthLens runs multi-model forensic
              analysis to detect AI generation, deepfakes, and synthetic media.
            </p>
            <div style={{ display:"flex", gap:8, justifyContent:"center", flexWrap:"wrap", marginTop:24 }}>
              {["Facial forensics","Temporal analysis","Metadata scan","EfficientNet-B4","Ensemble scoring"].map(tag => (
                <span key={tag} className="mono" style={{
                  fontSize:11, padding:"4px 10px",
                  background:"var(--bg3)", border:"1px solid var(--border)",
                  borderRadius:20, color:"var(--muted)",
                }}>{tag}</span>
              ))}
            </div>
          </div>
        )}

        {stage === "upload" && <UploadZone onFileSelect={handleFileSelect} />}

        {/* Analyzing stage */}
        {stage === "analyzing" && file && (
          <div>
            <div style={{ textAlign:"center", marginBottom:32 }}>
              <div className="mono" style={{ fontSize:11, color:"var(--accent)", letterSpacing:3, marginBottom:8 }}>ANALYSING</div>
              <h2 style={{ fontSize:20, fontWeight:700 }}>{file.name}</h2>
              <p style={{ fontSize:13, color:"var(--muted)", marginTop:4 }}>
                {(file.size / (1024 * 1024)).toFixed(1)} MB · Running forensic pipeline…
              </p>
            </div>
            <Analyzing
              file={file}
              onComplete={handleAnalysisComplete}
              onError={handleError}
            />
          </div>
        )}

        {/* Results stage */}
        {stage === "results" && result && file && (
          <Results result={result} fileName={file.name} onReset={handleReset} />
        )}

        {/* Error stage */}
        {stage === "error" && (
          <div style={{ maxWidth:520, margin:"0 auto", textAlign:"center" }}>
            <div style={{
              padding:"32px 28px", borderRadius:16,
              background:"rgba(255,68,85,0.06)", border:"1px solid rgba(255,68,85,0.25)",
              marginBottom:24,
            }}>
              <AlertTriangle size={40} color="var(--danger)" style={{ marginBottom:16 }} />
              <div className="mono" style={{ fontSize:11, color:"var(--danger)", letterSpacing:2, marginBottom:8 }}>
                ANALYSIS FAILED
              </div>
              <p style={{ fontSize:14, color:"var(--muted)", lineHeight:1.7, marginBottom:0 }}>
                {errorMsg}
              </p>
            </div>

            {/* Backend start hint */}
            <div style={{
              padding:"12px 16px", borderRadius:8, marginBottom:24,
              background:"var(--bg3)", border:"1px solid var(--border)",
              textAlign:"left",
            }}>
              <div className="mono" style={{ fontSize:11, color:"var(--muted)", marginBottom:6 }}>
                // make sure the backend is running
              </div>
              <div className="mono" style={{ fontSize:12, color:"var(--accent)" }}>
                cd backend<br/>
                venv\Scripts\activate<br/>
                python run.py
              </div>
            </div>

            <button onClick={handleReset} style={{
              display:"inline-flex", alignItems:"center", gap:8,
              padding:"12px 28px",
              background:"transparent", border:"1px solid var(--border2)",
              borderRadius:10, color:"var(--muted)", cursor:"pointer",
              fontSize:14, fontWeight:600, fontFamily:"Syne, sans-serif",
              transition:"all 0.2s",
            }}
            onMouseEnter={e => {
              (e.currentTarget as HTMLButtonElement).style.borderColor = "var(--accent)";
              (e.currentTarget as HTMLButtonElement).style.color = "var(--accent)";
            }}
            onMouseLeave={e => {
              (e.currentTarget as HTMLButtonElement).style.borderColor = "var(--border2)";
              (e.currentTarget as HTMLButtonElement).style.color = "var(--muted)";
            }}
            >
              <RefreshCw size={16} />
              Try again
            </button>
          </div>
        )}
      </div>
    </main>
  );
}
