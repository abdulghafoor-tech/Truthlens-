"use client";
import { AnalysisResult } from "./Analyzing";
import { RefreshCw, AlertTriangle, CheckCircle, XCircle, HelpCircle } from "lucide-react";

const VERDICT_CONFIG = {
  REAL:         { color: "var(--success)", bg: "rgba(0,229,160,0.08)",  border: "rgba(0,229,160,0.25)",  icon: CheckCircle,    label: "AUTHENTIC" },
  AI_GENERATED: { color: "var(--danger)",  bg: "rgba(255,68,85,0.08)",  border: "rgba(255,68,85,0.25)",  icon: XCircle,        label: "AI GENERATED" },
  LIKELY_AI:    { color: "var(--warn)",    bg: "rgba(255,184,0,0.08)",  border: "rgba(255,184,0,0.25)",  icon: AlertTriangle,  label: "LIKELY AI" },
  INCONCLUSIVE: { color: "var(--muted)",   bg: "rgba(90,122,148,0.08)", border: "rgba(90,122,148,0.25)", icon: HelpCircle,     label: "INCONCLUSIVE" },
};

function ScoreBar({ label, value, flag }: { label: string; value: number; flag: boolean }) {
  const color = flag ? (value > 70 ? "var(--danger)" : "var(--warn)") : "var(--success)";
  return (
    <div style={{ marginBottom: 12 }}>
      <div style={{ display:"flex", justifyContent:"space-between", marginBottom:4 }}>
        <span style={{ fontSize:13, color:"var(--text)" }}>{label}</span>
        <span className="mono" style={{ fontSize:12, color, fontWeight:700 }}>{value}</span>
      </div>
      <div style={{ height:4, background:"var(--border)", borderRadius:2, overflow:"hidden" }}>
        <div style={{
          height:"100%", width:`${value}%`, borderRadius:2,
          background: color,
          transition:"width 1s ease",
          boxShadow: `0 0 6px ${color}`,
        }} />
      </div>
    </div>
  );
}

interface ResultsProps {
  result: AnalysisResult;
  fileName: string;
  onReset: () => void;
}

export default function Results({ result, fileName, onReset }: ResultsProps) {
  const cfg = VERDICT_CONFIG[result.verdict];
  const Icon = cfg.icon;

  // Gauge arc params
  const r = 60, cx = 90, cy = 90;
  const circumference = Math.PI * r; // half circle
  const dashOffset = circumference * (1 - result.confidence / 100);

  return (
    <div className="animate-slide-up" style={{ maxWidth:680, margin:"0 auto" }}>
      {/* Verdict banner */}
      <div style={{
        padding:"24px 28px", borderRadius:16,
        background: cfg.bg, border:`1px solid ${cfg.border}`,
        display:"flex", alignItems:"center", gap:20,
        marginBottom:24,
      }}>
        <Icon size={40} color={cfg.color} strokeWidth={1.5} />
        <div style={{ flex:1 }}>
          <div className="mono" style={{ fontSize:11, color:cfg.color, marginBottom:4, letterSpacing:2 }}>VERDICT</div>
          <div style={{ fontSize:28, fontWeight:800, color:cfg.color }}>{cfg.label}</div>
          <div style={{ fontSize:13, color:"var(--muted)", marginTop:2 }}>
            {fileName} &nbsp;·&nbsp; {result.modelVersion}
          </div>
        </div>
        <div style={{ textAlign:"right" }}>
          <div className="mono" style={{ fontSize:11, color:"var(--muted)", marginBottom:4 }}>CONFIDENCE</div>
          <div style={{ fontSize:36, fontWeight:800, color:cfg.color }}>{result.confidence}%</div>
        </div>
      </div>

      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:16, marginBottom:24 }}>
        {/* Gauge */}
        <div style={{
          background:"var(--card)", border:"1px solid var(--border)",
          borderRadius:12, padding:"20px 24px",
          display:"flex", flexDirection:"column", alignItems:"center",
        }}>
          <div className="mono" style={{ fontSize:11, color:"var(--muted)", marginBottom:16, letterSpacing:2 }}>CONFIDENCE GAUGE</div>
          <svg width="180" height="100" viewBox="0 0 180 100">
            {/* background arc */}
            <path d={`M 20 90 A ${r} ${r} 0 0 1 160 90`} fill="none" stroke="var(--border2)" strokeWidth="8" strokeLinecap="round"/>
            {/* value arc */}
            <path
              d={`M 20 90 A ${r} ${r} 0 0 1 160 90`}
              fill="none"
              stroke={cfg.color}
              strokeWidth="8"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              style={{ filter:`drop-shadow(0 0 4px ${cfg.color})`, transition:"stroke-dashoffset 1.2s ease" }}
            />
            <text x="90" y="82" textAnchor="middle" fill={cfg.color} fontSize="22" fontFamily="Space Mono" fontWeight="700">
              {result.confidence}%
            </text>
            <text x="22" y="100" fill="var(--muted)" fontSize="9" fontFamily="Space Mono">0</text>
            <text x="153" y="100" fill="var(--muted)" fontSize="9" fontFamily="Space Mono">100</text>
          </svg>
        </div>

        {/* Stats */}
        <div style={{
          background:"var(--card)", border:"1px solid var(--border)",
          borderRadius:12, padding:"20px 24px",
        }}>
          <div className="mono" style={{ fontSize:11, color:"var(--muted)", marginBottom:16, letterSpacing:2 }}>FILE STATS</div>
          {[
            { k:"Frames analysed", v: result.frameCount.toLocaleString() },
            { k:"Media duration",  v: result.duration },
            { k:"Detection model", v: "EfficientNet-B4" },
            { k:"Analysis time",   v: result.analysisTime != null ? `${result.analysisTime.toFixed(1)}s` : "—" },
          ].map(({ k, v }) => (
            <div key={k} style={{ display:"flex", justifyContent:"space-between", marginBottom:10 }}>
              <span style={{ fontSize:13, color:"var(--muted)" }}>{k}</span>
              <span className="mono" style={{ fontSize:12, color:"var(--text)", fontWeight:700 }}>{v}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Score breakdown */}
      <div style={{
        background:"var(--card)", border:"1px solid var(--border)",
        borderRadius:12, padding:"20px 24px", marginBottom:24,
      }}>
        <div className="mono" style={{ fontSize:11, color:"var(--muted)", marginBottom:16, letterSpacing:2 }}>SIGNAL BREAKDOWN</div>
        {result.scores.map((s) => (
          <ScoreBar key={s.label} label={s.label} value={s.value} flag={s.flag} />
        ))}
      </div>

      {/* Forensic flags (only shown when backend returns them) */}
      {result.flags && result.flags.length > 0 && (
        <div style={{
          background:"var(--card)", border:"1px solid var(--border)",
          borderRadius:12, padding:"20px 24px", marginBottom:24,
        }}>
          <div className="mono" style={{ fontSize:11, color:"var(--muted)", marginBottom:12, letterSpacing:2 }}>
            FORENSIC FLAGS
          </div>
          {result.flags.map((flag, i) => (
            <div key={i} style={{
              display:"flex", alignItems:"flex-start", gap:8,
              marginBottom:8, fontSize:13, color:"var(--warn)",
            }}>
              <AlertTriangle size={13} style={{ marginTop:2, flexShrink:0 }} />
              <span>{flag}</span>
            </div>
          ))}
        </div>
      )}

      {/* Disclaimer */}
      <div style={{
        padding:"12px 16px", borderRadius:8,
        background:"rgba(255,184,0,0.05)", border:"1px solid rgba(255,184,0,0.15)",
        marginBottom:24,
      }}>
        <div style={{ display:"flex", gap:10, alignItems:"flex-start" }}>
          <AlertTriangle size={14} color="var(--warn)" style={{ marginTop:2, flexShrink:0 }} />
          <p style={{ fontSize:12, color:"var(--muted)", lineHeight:1.6 }}>
            Results are produced by a <strong style={{color:"var(--text)"}}>heuristic pipeline</strong> using
            EfficientNet-B4 (ImageNet weights), OpenCV optical flow, and metadata forensics.
            Accuracy improves significantly with fine-tuned weights on FaceForensics++.
            Do not use for legal or journalistic decisions without further verification.
          </p>
        </div>
      </div>

      {/* Analyse another */}
      <button onClick={onReset} style={{
        width:"100%", padding:"14px",
        background:"transparent", border:"1px solid var(--border2)",
        borderRadius:10, color:"var(--muted)", cursor:"pointer",
        display:"flex", alignItems:"center", justifyContent:"center", gap:8,
        fontSize:14, fontWeight:600, fontFamily:"Syne, sans-serif",
        transition:"all 0.2s",
      }}
      onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.borderColor = "var(--accent)"; (e.currentTarget as HTMLButtonElement).style.color = "var(--accent)"; }}
      onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.borderColor = "var(--border2)"; (e.currentTarget as HTMLButtonElement).style.color = "var(--muted)"; }}
      >
        <RefreshCw size={16} />
        Analyse another file
      </button>
    </div>
  );
}
