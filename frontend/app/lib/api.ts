/**
 * TruthLens API client
 * Handles communication with the FastAPI backend.
 */

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

export interface ApiAnalysisResult {
  verdict: "REAL" | "AI_GENERATED" | "LIKELY_AI" | "INCONCLUSIVE";
  confidence: number;
  scores: { label: string; value: number; flag: boolean }[];
  frameCount: number;
  duration: string;
  modelVersion: string;
  detail: {
    analysis_time_s: number;
    flags: string[];
    fake_probability: number;
    signal_scores: Record<string, number>;
  };
}

export interface JobStatus {
  job_id: string;
  status: "queued" | "running" | "done" | "failed";
  step?: string;
  result?: ApiAnalysisResult;
  error?: string;
}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

// ---------------------------------------------------------------------------
// Synchronous analysis (small files, direct response)
// ---------------------------------------------------------------------------

/**
 * Upload a file and wait for the synchronous analysis result.
 * Uses XMLHttpRequest so we can track upload progress.
 */
export function analyzeFile(
  file: File,
  options: {
    onUploadProgress?: (pct: number) => void;
    signal?: AbortSignal;
  } = {},
): Promise<ApiAnalysisResult> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const form = new FormData();
    form.append("file", file);

    xhr.open("POST", `${API_BASE}/analyze`);

    // Upload progress
    if (options.onUploadProgress) {
      xhr.upload.addEventListener("progress", (e) => {
        if (e.lengthComputable) {
          options.onUploadProgress!(Math.round((e.loaded / e.total) * 100));
        }
      });
    }

    // Abort support
    options.signal?.addEventListener("abort", () => xhr.abort());

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          resolve(JSON.parse(xhr.responseText) as ApiAnalysisResult);
        } catch {
          reject(new ApiError(xhr.status, "Invalid JSON response from server"));
        }
      } else {
        let detail = `HTTP ${xhr.status}`;
        try {
          detail = JSON.parse(xhr.responseText).detail ?? detail;
        } catch { /* ignore */ }
        reject(new ApiError(xhr.status, detail));
      }
    };

    xhr.onerror  = () => reject(new ApiError(0, "Network error — could not reach the server"));
    xhr.onabort  = () => reject(Object.assign(new Error("AbortError"), { name: "AbortError" }));
    xhr.ontimeout = () => reject(new ApiError(0, "Request timed out"));

    xhr.timeout = 5 * 60 * 1000; // 5 min
    xhr.send(form);
  });
}

// ---------------------------------------------------------------------------
// Async job queue (large files)
// ---------------------------------------------------------------------------

/** Submit a file for async analysis. Returns a job_id. */
export async function submitAsyncJob(
  file: File,
  options: {
    onUploadProgress?: (pct: number) => void;
    signal?: AbortSignal;
  } = {},
): Promise<string> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const form = new FormData();
    form.append("file", file);

    xhr.open("POST", `${API_BASE}/analyze/async`);

    if (options.onUploadProgress) {
      xhr.upload.addEventListener("progress", (e) => {
        if (e.lengthComputable) {
          options.onUploadProgress!(Math.round((e.loaded / e.total) * 100));
        }
      });
    }

    options.signal?.addEventListener("abort", () => xhr.abort());

    xhr.onload = () => {
      if (xhr.status === 202) {
        try {
          resolve(JSON.parse(xhr.responseText).job_id as string);
        } catch {
          reject(new ApiError(xhr.status, "Invalid response"));
        }
      } else {
        let detail = `HTTP ${xhr.status}`;
        try { detail = JSON.parse(xhr.responseText).detail ?? detail; } catch { /* ignore */ }
        reject(new ApiError(xhr.status, detail));
      }
    };

    xhr.onerror = () => reject(new ApiError(0, "Network error"));
    xhr.onabort = () => reject(Object.assign(new Error("AbortError"), { name: "AbortError" }));
    xhr.send(form);
  });
}

/** Poll a job until it completes or fails. */
export async function pollJob(
  jobId: string,
  options: {
    intervalMs?: number;
    signal?: AbortSignal;
  } = {},
): Promise<ApiAnalysisResult> {
  const interval = options.intervalMs ?? 2000;

  while (true) {
    if (options.signal?.aborted) {
      throw Object.assign(new Error("AbortError"), { name: "AbortError" });
    }

    const res = await fetch(`${API_BASE}/analyze/status/${jobId}`, {
      signal: options.signal,
    });

    if (!res.ok) throw new ApiError(res.status, `Status check failed: HTTP ${res.status}`);

    const status: JobStatus = await res.json();

    if (status.status === "done" && status.result) return status.result;
    if (status.status === "failed") throw new ApiError(500, status.error ?? "Job failed");

    await new Promise(r => setTimeout(r, interval));
  }
}

// ---------------------------------------------------------------------------
// Health check
// ---------------------------------------------------------------------------

export async function checkHealth(): Promise<boolean> {
  try {
    const res = await fetch(`${API_BASE}/health`, { cache: "no-store" });
    return res.ok;
  } catch {
    return false;
  }
}
