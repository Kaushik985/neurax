/**
 * Tribe V2 — Mock Integration Module
 * ─────────────────────────────────────────────────────────────
 * PLACEHOLDER: Replace `runInference` with real Tribe V2 API
 * when the model endpoint is available.
 *
 * Interface contract is frozen — swap internals only.
 */

export type BrainSignalInput = {
  alpha: number;
  beta: number;
  theta: number;
  delta: number;
  gamma?: number;
  symmetry?: number; // |left_alpha − right_alpha|
  hrv?: number;
  bpm?: number;
};

export type TribeV2Prediction = {
  stressScore: number;       // 0–100
  focusIndex: number;        // 0–100
  arousalLevel: "low" | "moderate" | "high";
  valence: "negative" | "neutral" | "positive";
  confidence: number;        // 0–1
  label: string;             // human-readable summary
  timestamp: number;
};

export type TribeV2VideoResult = {
  participantId: string;
  videoFile: string;
  durationSeconds: number;
  segments: Array<{
    startSec: number;
    endSec: number;
    stressPeak: number;
    dominantBand: string;
    label: string;
  }>;
  overallStress: number;
  overallFocus: number;
  summary: string;
};

// ─── Mock Inference ────────────────────────────────────────────

/**
 * Predict stress + focus from live band powers.
 * MOCK: uses a simple heuristic until real model is wired.
 */
export function runInference(input: BrainSignalInput): TribeV2Prediction {
  const { alpha, beta, theta, delta, hrv = 60, bpm = 70 } = input;
  const total = alpha + beta + theta + delta + 0.001;

  // Stress heuristic: high beta, low alpha, low HRV → stressed
  const betaRatio = beta / total;
  const alphaRatio = alpha / total;
  const thetaRatio = theta / total;

  const hrvNorm = Math.min(hrv / 100, 1);
  const bpmNorm = Math.min(bpm / 120, 1);

  // Stress: inverse of calm
  const rawStress = (betaRatio * 0.5 + (1 - alphaRatio) * 0.3 + (1 - hrvNorm) * 0.2) * 100;
  const stressScore = Math.min(100, Math.max(0, rawStress + (Math.random() - 0.5) * 4));

  // Focus: beta + low theta mismatch
  const rawFocus = ((betaRatio * 0.6 + alphaRatio * 0.25 + (1 - thetaRatio) * 0.15)) * 100;
  const focusIndex = Math.min(100, Math.max(0, rawFocus + (Math.random() - 0.5) * 3));

  const arousalLevel: TribeV2Prediction["arousalLevel"] =
    stressScore > 65 ? "high" : stressScore > 35 ? "moderate" : "low";

  const valence: TribeV2Prediction["valence"] =
    alphaRatio > 0.35 ? "positive" : betaRatio > 0.4 ? "negative" : "neutral";

  const labels: Record<string, string> = {
    "high-negative": "Acute Stress",
    "high-neutral": "High Arousal / Alert",
    "high-positive": "Excited / Engaged",
    "moderate-negative": "Mild Anxiety",
    "moderate-neutral": "Focused Work",
    "moderate-positive": "Engaged / Flow",
    "low-negative": "Disengaged / Low",
    "low-neutral": "Calm / Resting",
    "low-positive": "Deep Relaxation",
  };

  const label = labels[`${arousalLevel}-${valence}`] ?? "Unknown";

  return {
    stressScore: Math.round(stressScore),
    focusIndex: Math.round(focusIndex),
    arousalLevel,
    valence,
    confidence: 0.72 + Math.random() * 0.15,
    label,
    timestamp: Date.now(),
  };
}

/**
 * Analyze a video file for stressor response prediction.
 * MOCK: returns synthetic segmented results.
 * Replace body with real Tribe V2 video API call.
 */
export async function analyzeVideo(
  file: File,
  participantId = "P001"
): Promise<TribeV2VideoResult> {
  // Simulate processing delay
  await new Promise((r) => setTimeout(r, 1800));

  const durationSeconds = 60; // mock — real impl reads video metadata
  const numSegments = 6;
  const segLen = durationSeconds / numSegments;

  const bands = ["alpha", "beta", "theta", "delta", "gamma"];

  const segments = Array.from({ length: numSegments }, (_, i) => ({
    startSec: Math.round(i * segLen),
    endSec: Math.round((i + 1) * segLen),
    stressPeak: Math.round(30 + Math.random() * 55),
    dominantBand: bands[Math.floor(Math.random() * bands.length)],
    label: i < 2 ? "Baseline" : i < 4 ? "Stressor Exposure" : "Recovery",
  }));

  const overallStress = Math.round(
    segments.reduce((s, seg) => s + seg.stressPeak, 0) / segments.length
  );

  return {
    participantId,
    videoFile: file.name,
    durationSeconds,
    segments,
    overallStress,
    overallFocus: Math.round(100 - overallStress * 0.6),
    summary: `Tribe V2 [MOCK] — ${file.name} analyzed for ${durationSeconds}s. Peak stress at segment 3. Overall stress index: ${overallStress}/100.`,
  };
}

// ─── Focus Index Threshold ──────────────────────────────────────

export const FOCUS_THRESHOLD_HIGH = 75;
export const FOCUS_THRESHOLD_LOW = 40;
export const COUNTERMEASURE_FREQ_HZ = 8213; // per study spec

export function shouldActivateCountermeasure(focusIndex: number): boolean {
  return focusIndex < FOCUS_THRESHOLD_LOW;
}
