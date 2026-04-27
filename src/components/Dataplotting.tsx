// NeurAX — ASTROVITAL Signal Visualizer
"use client";
import { useState, useRef, useCallback, useEffect } from "react";
import { useMotionValue } from "framer-motion";
import {
  ResponsiveContainer, RadarChart, PolarGrid, PolarAngleAxis,
  PolarRadiusAxis, Radar,
} from "recharts";
import {
  Activity, Brain, Heart, Box, Moon, Sun, Zap, Video, ChevronDown, ChevronUp,
} from "lucide-react";
import { useBleStream } from "@/components/Bledata";
import WebglPlotCanvas from "@/components/WebglPlotCanvas";
import Contributors from "@/components/Contributors";
import { WebglPlotCanvasHandle } from "@/components/WebglPlotCanvas";
import HRVPlotCanvas, { HRVPlotCanvasHandle } from "@/components/Hrvwebglplot";
import { StateIndicator, State } from "@/components/StateIndicator";
import MeditationWaveform from "@/components/MeditationWaveform";
import { predictState } from "@/lib/stateClassifier";
import { MeditationSession } from "@/components/MeditationSession";
import QuoteCard from "@/components/QuoteCard";
import Link from "next/link";
import { runInference, TribeV2VideoResult } from "@/lib/tribeV2";
import { StressBar } from "@/components/StressBar";
import { FocusIndexPanel } from "@/components/FocusIndexPanel";
import { VideoUploadPanel } from "@/components/VideoUploadPanel";

const CHANNEL_COLORS: Record<string, string> = {
  ch0: "#C29963",
  ch1: "#63A2C2",
  ch2: "#E4967E",
};

function HoverCard({ children, tip, darkMode }: { children: React.ReactNode; tip: string; darkMode: boolean }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative" onMouseEnter={() => setShow(true)} onMouseLeave={() => setShow(false)}>
      {children}
      {show && (
        <div className={`absolute z-50 bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 rounded-lg text-[10px] whitespace-nowrap pointer-events-none shadow-xl
          ${darkMode ? "bg-zinc-700 text-zinc-100 border border-zinc-600" : "bg-stone-800 text-white"}`}>
          {tip}
          <div className={`absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent ${darkMode ? "border-t-zinc-700" : "border-t-stone-800"}`} />
        </div>
      )}
    </div>
  );
}

function BandPill({ label, value, color }: { label: string; value: number; color: string; darkMode?: boolean }) {
  const [hovered, setHovered] = useState(false);
  return (
    <div onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}
      className="flex flex-col items-center cursor-default transition-all duration-150"
      style={{ transform: hovered ? "translateY(-2px)" : "none" }}>
      <span className="text-[10px] font-bold uppercase" style={{ color }}>{label}</span>
      <span className="text-xs font-bold tabular-nums rounded px-1"
        style={{ color, background: hovered ? color + "22" : "transparent", transition: "background 0.2s" }}>
        {value.toFixed(2)}
      </span>
    </div>
  );
}

// Thin section label used inside panels
function SectionLabel({ children, darkMode }: { children: React.ReactNode; darkMode: boolean }) {
  return (
    <span className={`text-[10px] font-bold uppercase tracking-widest ${darkMode ? "text-zinc-500" : "text-stone-400"}`}>
      {children}
    </span>
  );
}

export default function SignalVisualizer() {
  const [darkMode, setDarkMode] = useState(false);
  const canvaseeg1Ref = useRef<WebglPlotCanvasHandle>(null);
  const canvaseeg2Ref = useRef<WebglPlotCanvasHandle>(null);
  const canvasecgRef = useRef<WebglPlotCanvasHandle>(null);
  const buf0Ref = useRef<number[]>([]);
  const buf1Ref = useRef<number[]>([]);
  const radarDataCh0Ref = useRef<{ subject: string; value: number }[]>([]);
  const radarDataCh1Ref = useRef<{ subject: string; value: number }[]>([]);
  const workerRef = useRef<Worker | null>(null);
  const dataProcessorWorkerRef = useRef<Worker | null>(null);
  const [isBeating, setIsBeating] = useState(false);
  const [displayState, setDisplayState] = useState<State>("no_data");
  const stateWindowRef = useRef<{ state: State; timestamp: number }[]>([]);
  const lastStateUpdateRef = useRef<number>(0);
  const connectionStartRef = useRef<number | null>(null);

  const [stressScore, setStressScore] = useState(0);
  const [focusIndex, setFocusIndex] = useState(50);
  const [tribeLabel, setTribeLabel] = useState("—");
  const [liveBands, setLiveBands] = useState({ alpha: 0, beta: 0, theta: 0, delta: 0 });
  const [videoResult, setVideoResult] = useState<TribeV2VideoResult | null>(null);
  const [showTribePanel, setShowTribePanel] = useState(true);
  const [showVideoPanel, setShowVideoPanel] = useState(false);

  const [sessionResults, setSessionResults] = useState<any | null>(null);
  const currentRef = useRef<HTMLDivElement>(null);
  const highRef = useRef<HTMLDivElement>(null);
  const lowRef = useRef<HTMLDivElement>(null);
  const avgRef = useRef<HTMLDivElement>(null);
  const bpmWorkerRef = useRef<Worker | null>(null);
  const hrvRef = useRef<HTMLSpanElement>(null);
  const hrvHighRef = useRef<HTMLSpanElement>(null);
  const hrvLowRef = useRef<HTMLSpanElement>(null);
  const hrvAvgRef = useRef<HTMLSpanElement>(null);
  const hrvplotRef = useRef<HRVPlotCanvasHandle>(null);
  const leftMV = useMotionValue(0);
  const rightMV = useMotionValue(0);
  const ecgBufRef = useRef<number[]>([]);
  const [viewMode] = useState<"radar" | "meditation">("radar");
  const [selectedGoal] = useState<"anxiety" | "meditation" | "sleep">("anxiety");
  const [showResults, setShowResults] = useState(false);
  const lastBPMRef = useRef<number | null>(null);
  const lastHRVRef = useRef<number | null>(null);
  const selectedGoalRef = useRef(selectedGoal);
  useEffect(() => { selectedGoalRef.current = selectedGoal; }, [selectedGoal]);

  const [, setCalmScore] = useState<number | null>(null);
  const sessionDataRef = useRef<{ timestamp: number; alpha: number; beta: number; theta: number; delta: number; symmetry: number; }[]>([]);
  const isMeditatingRef = useRef(false);
  const SAMPLE_RATE = 500;
  const FFT_SIZE = 256;
  const sampleCounterRef = useRef(0);

  useEffect(() => {
    const interval = setInterval(() => { setIsBeating(true); setTimeout(() => setIsBeating(false), 200); }, 1000);
    return () => clearInterval(interval);
  }, []);

  const datastream = useCallback((data: number[]) => {
    dataProcessorWorkerRef.current?.postMessage({ command: "process", rawData: { counter: data[0], raw0: data[1], raw1: data[2], raw2: data[3] } });
  }, []);

  const { connected, connect, disconnect } = useBleStream(datastream);

  const bandData = [
    { subject: "Delta", value: 0 }, { subject: "Theta", value: 0 },
    { subject: "Alpha", value: 0 }, { subject: "Beta", value: 0 }, { subject: "Gamma", value: 0 },
  ];

  useEffect(() => {
    const worker = new Worker(new URL("../webworker/dataProcessor.worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = (e) => {
      if (e.data.type === "processedData") {
        const { counter, eeg0, eeg1, ecg } = e.data.data;
        canvaseeg1Ref.current?.updateData([counter, eeg0, 1]);
        canvaseeg2Ref.current?.updateData([counter, eeg1, 2]);
        canvasecgRef.current?.updateData([counter, ecg, 3]);
        onNewSample(eeg0, eeg1);
      }
    };
    dataProcessorWorkerRef.current = worker;
    return () => worker.terminate();
  }, []);

  useEffect(() => {
    const w = new Worker(new URL("../webworker/bandPower.worker.ts", import.meta.url), { type: "module" });
    w.onmessage = (e: MessageEvent<{ smooth0: Record<string, number>; smooth1: Record<string, number> }>) => {
      const { smooth0, smooth1 } = e.data;
      leftMV.set(smooth0.beta);
      rightMV.set(smooth1.beta);
      const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
      radarDataCh0Ref.current = Object.entries(smooth0).map(([subject, value]) => ({ subject: capitalize(subject), value }));
      radarDataCh1Ref.current = Object.entries(smooth1).map(([subject, value]) => ({ subject: capitalize(subject), value }));
      const avgAlpha = (smooth0.alpha + smooth1.alpha) / 2;
      const avgBeta = (smooth0.beta + smooth1.beta) / 2;
      const avgTheta = (smooth0.theta + smooth1.theta) / 2;
      const avgDelta = (smooth0.delta + smooth1.delta) / 2;
      setLiveBands({ alpha: avgAlpha, beta: avgBeta, theta: avgTheta, delta: avgDelta });
      const prediction = runInference({ alpha: avgAlpha, beta: avgBeta, theta: avgTheta, delta: avgDelta, hrv: lastHRVRef.current ?? 60, bpm: lastBPMRef.current ?? 70 });
      setStressScore(prediction.stressScore);
      setFocusIndex(prediction.focusIndex);
      setTribeLabel(prediction.label);
      let score = 0;
      const goal = selectedGoalRef.current;
      if (goal === "anxiety") score = (smooth0.alpha + smooth1.alpha) / (smooth0.beta + smooth1.beta + 0.001);
      else if (goal === "meditation") score = (smooth0.theta + smooth1.theta) / 2;
      else if (goal === "sleep") score = (smooth0.delta + smooth1.delta) / 2;
      if (isMeditatingRef.current) sessionDataRef.current.push({ timestamp: Date.now(), alpha: avgAlpha, beta: avgBeta, theta: avgTheta, delta: avgDelta, symmetry: Math.abs(smooth0.alpha - smooth1.alpha) });
      setCalmScore(score);
    };
    workerRef.current = w;
    return () => w.terminate();
  }, []);

  const onNewSample = useCallback((eeg0: number, eeg1: number) => {
    buf0Ref.current.push(eeg0);
    buf1Ref.current.push(eeg1);
    sampleCounterRef.current++;
    if (buf0Ref.current.length > FFT_SIZE) { buf0Ref.current.shift(); buf1Ref.current.shift(); }
    if (sampleCounterRef.current % 10 === 0 && buf0Ref.current.length === FFT_SIZE) {
      workerRef.current?.postMessage({ eeg0: [...buf0Ref.current], eeg1: [...buf1Ref.current], sampleRate: SAMPLE_RATE, fftSize: FFT_SIZE });
    }
  }, []);

  const onNewECG = useCallback((ecg: number) => {
    ecgBufRef.current.push(ecg);
    if (ecgBufRef.current.length > 2500) ecgBufRef.current.shift();
    if (ecgBufRef.current.length % 500 === 0) bpmWorkerRef.current?.postMessage({ ecgBuffer: [...ecgBufRef.current], sampleRate: 500 });
  }, []);

  useEffect(() => {
    const worker = new Worker(new URL("../webworker/bpm.worker.ts", import.meta.url), { type: "module" });
    const bpmWindow: number[] = [];
    const windowSize = 5;
    let displayedBPM: number | null = null;
    const maxChange = 2;
    worker.onmessage = (e: MessageEvent<{ bpm: number | null; high: number | null; low: number | null; avg: number | null; peaks: number[]; hrv: number | null; hrvHigh: number | null; hrvLow: number | null; hrvAvg: number | null; sdnn: number; rmssd: number; pnn50: number; }>) => {
      const { bpm, high, low, avg, hrv, hrvHigh, hrvLow, hrvAvg, sdnn, rmssd, pnn50 } = e.data;
      if (hrv !== null && !isNaN(hrv)) hrvplotRef.current?.updateHRV(hrv);
      if (bpm !== null) {
        bpmWindow.push(bpm);
        if (bpmWindow.length > windowSize) bpmWindow.shift();
        const avgBPM = bpmWindow.reduce((a, b) => a + b, 0) / bpmWindow.length;
        if (displayedBPM === null) displayedBPM = avgBPM;
        else { const diff = avgBPM - displayedBPM; displayedBPM += Math.sign(diff) * Math.min(Math.abs(diff), maxChange); }
        if (currentRef.current) currentRef.current.textContent = `${Math.round(displayedBPM)}`;
      } else {
        bpmWindow.length = 0; displayedBPM = null;
        if (currentRef.current) currentRef.current.textContent = "--";
      }
      if (highRef.current) highRef.current.textContent = high !== null ? `${high}` : "--";
      if (lowRef.current) lowRef.current.textContent = low !== null ? `${low}` : "--";
      if (avgRef.current) avgRef.current.textContent = avg !== null ? `${avg}` : "--";
      if (hrvRef.current) hrvRef.current.textContent = hrv !== null ? `${hrv}` : "--";
      if (hrvHighRef.current) hrvHighRef.current.textContent = hrvHigh !== null ? `${hrvHigh}` : "--";
      if (hrvLowRef.current) hrvLowRef.current.textContent = hrvLow !== null ? `${hrvLow}` : "--";
      if (hrvAvgRef.current) hrvAvgRef.current.textContent = hrvAvg !== null ? `${hrvAvg}` : "--";
      const currentState = predictState({ sdnn, rmssd, pnn50 });
      const now = Date.now();
      if (connectionStartRef.current === null) { connectionStartRef.current = now; lastStateUpdateRef.current = now; }
      if (bpm !== null) lastBPMRef.current = bpm;
      if (hrv !== null) lastHRVRef.current = hrv;
      stateWindowRef.current.push({ state: currentState, timestamp: now });
      const STATE_UPDATE_INTERVAL = 5000;
      stateWindowRef.current = stateWindowRef.current.filter(item => item.timestamp >= now - STATE_UPDATE_INTERVAL);
      if (now - connectionStartRef.current < STATE_UPDATE_INTERVAL) {
        setDisplayState("no_data");
      } else if (now - lastStateUpdateRef.current >= STATE_UPDATE_INTERVAL && stateWindowRef.current.length > 0) {
        const stateCounts: Record<string, number> = {};
        stateWindowRef.current.forEach(item => { stateCounts[item.state] = (stateCounts[item.state] || 0) + 1; });
        const dominantState = Object.entries(stateCounts).reduce((a, b) => a[1] > b[1] ? a : b)[0] as State;
        setDisplayState(dominantState);
        lastStateUpdateRef.current = now;
      }
    };
    bpmWorkerRef.current = worker;
    return () => worker.terminate();
  }, []);

  useEffect(() => { isMeditatingRef.current = viewMode === "meditation"; }, [viewMode]);

  useEffect(() => {
    if (connected) { connectionStartRef.current = Date.now(); lastStateUpdateRef.current = Date.now(); stateWindowRef.current = []; setDisplayState("no_data"); }
    else { connectionStartRef.current = null; lastStateUpdateRef.current = 0; stateWindowRef.current = []; setDisplayState("no_data"); }
  }, [connected]);

  useEffect(() => {
    const dp = dataProcessorWorkerRef.current!;
    const handler = (e: MessageEvent) => { if (e.data.type === "processedData") { const { eeg0, eeg1, ecg } = e.data.data; onNewSample(eeg0, eeg1); onNewECG(ecg); } };
    dp.addEventListener("message", handler);
    return () => dp.removeEventListener("message", handler);
  }, [onNewSample, onNewECG]);

  // ── Theme tokens ──────────────────────────────────────────────────────────
  const bg = darkMode ? "bg-zinc-950" : "bg-stone-100";
  const sidebarBg = darkMode ? "bg-zinc-900" : "bg-white";
  const borderColor = darkMode ? "border-zinc-800" : "border-stone-200";
  const cardBg = darkMode ? "bg-zinc-800/80 border-zinc-700/60" : "bg-white border-stone-200";
  const statCardBg = darkMode ? "bg-zinc-700/50" : "bg-stone-100";
  const primaryAccent = darkMode ? "text-amber-300" : "text-amber-600";
  const secondaryAccent = darkMode ? "text-rose-300" : "text-rose-500";
  const textPrimary = darkMode ? "text-zinc-100" : "text-stone-800";
  const textSecondary = darkMode ? "text-zinc-400" : "text-stone-500";
  const gridLines = darkMode ? "rgb(255,255,255)" : "rgb(0,0,0)";
  const axisColor = darkMode ? "#71717a" : "#78716c";
  const iconBoxBg = darkMode ? "bg-amber-900/20" : "bg-amber-50";
  const heartIconBoxBg = darkMode ? "bg-rose-900/20" : "bg-rose-50";
  const labelText = darkMode ? "text-zinc-400" : "text-stone-500";
  const buttonbg = darkMode ? "bg-amber-300 text-zinc-900" : "bg-amber-600 text-white";
  const headerBg = darkMode ? "bg-zinc-900/95 border-b border-zinc-800" : "bg-white/95 border-b border-stone-200";
  const footerBg = darkMode ? "bg-zinc-900/95 border-t border-zinc-800" : "bg-white/95 border-t border-stone-200";
  const panelHeaderBg = darkMode ? "border-b border-zinc-800 bg-zinc-900/40" : "border-b border-stone-200 bg-stone-50/60";

  return (
    <div className={`flex flex-col h-screen w-full overflow-hidden text-sm ${bg} transition-colors duration-300`}>

      {/* ── HEADER ──────────────────────────────────────────────────────── */}
      <header className={`h-12 flex-shrink-0 z-10 flex items-center justify-between px-4 ${headerBg}`}>
        <div className="flex items-center gap-3">
          <Activity className={`${primaryAccent} w-5 h-5`} />
          <div className="flex flex-col leading-tight">
            <h1 className="text-sm font-bold">
              <span className={textPrimary}>Neur</span>
              <span className={primaryAccent}>AX</span>
            </h1>
            <p className={`text-[9px] font-medium uppercase tracking-widest ${textSecondary}`}>ASTROVITAL · Biosignal Suite</p>
          </div>
          <span className={`text-[10px] px-2 py-0.5 rounded-full border font-semibold hidden md:inline-flex
            ${darkMode ? "border-violet-700/60 bg-violet-900/20 text-violet-400" : "border-violet-200 bg-violet-50 text-violet-600"}`}>
            Tribe V2 · EEG · ECG
          </span>
        </div>

        {connected && (
          <div className="flex-1 mx-8 max-w-sm hidden lg:block">
            <StressBar value={stressScore} focusIndex={focusIndex} darkMode={darkMode} showLabel={false} />
          </div>
        )}

        <div className="flex items-center gap-3">
          {connected && (
            <HoverCard tip={`Tribe V2: ${tribeLabel}`} darkMode={darkMode}>
              <div className={`flex items-center gap-1.5 px-2 py-1 rounded-lg cursor-default
                ${darkMode ? "bg-violet-900/30 border border-violet-700/60" : "bg-violet-50 border border-violet-200"}`}>
                <Zap className="w-3 h-3 text-violet-400" />
                <span className="text-xs font-bold text-violet-400">{tribeLabel}</span>
              </div>
            </HoverCard>
          )}
          <button onClick={() => setDarkMode(!darkMode)}
            className={`p-2 rounded-xl transition-all hover:scale-105 cursor-pointer ${darkMode ? "text-zinc-300 hover:bg-zinc-800" : "text-stone-600 hover:bg-stone-100"}`}>
            {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          <Contributors darkMode={darkMode} />
        </div>
      </header>

      {/* ── MAIN ────────────────────────────────────────────────────────── */}
      <main className="flex-1 min-h-0 flex overflow-hidden">

        {/* LEFT SIDEBAR ─────────────────────────────────────────────────── */}
        <aside className={`w-56 xl:w-64 flex-shrink-0 flex flex-col overflow-y-auto overflow-x-hidden border-r ${sidebarBg} ${borderColor}`}>
          <div className="flex flex-col gap-2 p-3">

            {/* Device Panel */}
            <div className={`rounded-xl border ${cardBg} p-3 flex flex-col gap-2.5`}>
              <div className="flex items-center gap-2">
                <div className={`p-1.5 rounded-lg ${iconBoxBg} flex-shrink-0`}>
                  <Box className={`${primaryAccent} w-4 h-4`} strokeWidth={1.5} />
                </div>
                <span className={`text-xs font-semibold ${textPrimary}`}>NPG Lite</span>
                <div className="ml-auto flex items-center gap-1.5">
                  <div className={`w-2 h-2 rounded-full flex-shrink-0 ${connected ? "bg-emerald-400 animate-pulse" : darkMode ? "bg-zinc-600" : "bg-stone-300"}`} />
                  <span className={`text-[10px] font-semibold ${connected ? "text-emerald-400" : textSecondary}`}>
                    {connected ? "Live" : "Offline"}
                  </span>
                </div>
              </div>
              <button onClick={connected ? disconnect : connect}
                className={`w-full py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer hover:opacity-90 ${buttonbg}`}>
                {connected ? "Disconnect" : "Connect Device"}
              </button>
            </div>

            {/* Live Analysis Panel */}
            <div className={`rounded-xl border ${cardBg} p-3 flex flex-col gap-2`}>
              <div className="flex items-center justify-between">
                <SectionLabel darkMode={darkMode}>Live Analysis</SectionLabel>
                <button onClick={() => setShowTribePanel(!showTribePanel)} className={`${textSecondary} cursor-pointer hover:scale-110 transition-transform`}>
                  {showTribePanel ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                </button>
              </div>
              {showTribePanel && (
                <>
                  <StressBar value={stressScore} focusIndex={focusIndex} darkMode={darkMode} />
                  <div className="flex justify-between px-1 pt-1">
                    <BandPill label="α" value={liveBands.alpha} color="#6366f1" darkMode={darkMode} />
                    <BandPill label="β" value={liveBands.beta} color="#f59e0b" darkMode={darkMode} />
                    <BandPill label="θ" value={liveBands.theta} color="#10b981" darkMode={darkMode} />
                    <BandPill label="δ" value={liveBands.delta} color="#ec4899" darkMode={darkMode} />
                  </div>
                  <div className={`rounded-lg px-2 py-1.5 text-center ${darkMode ? "bg-zinc-700/50" : "bg-stone-100"}`}>
                    <span className={`text-[10px] font-semibold ${darkMode ? "text-violet-300" : "text-violet-600"}`}>
                      {tribeLabel || "Waiting for signal…"}
                    </span>
                  </div>
                </>
              )}
            </div>

            {/* Meditation Panel */}
            <div className={`rounded-xl border ${cardBg} flex flex-col`}>
              <div className={`flex items-center justify-center px-3 pt-2.5 pb-1`}>
                <h3 className={`text-xs font-semibold ${primaryAccent}`}>Meditation</h3>
              </div>
              <MeditationSession
                connected={connected}
                onStartSession={() => { sessionDataRef.current = []; isMeditatingRef.current = true; }}
                onEndSession={() => { isMeditatingRef.current = false; }}
                sessionData={sessionDataRef.current}
                darkMode={darkMode}
                sessionResults={sessionResults}
                setSessionResults={setSessionResults}
                setShowResults={setShowResults}
                renderSessionResults={(_results: any) => (
                  <>
                    <div className="flex justify-center pb-2">
                      <button onClick={() => setSessionResults(null)} className={`px-4 py-1.5 rounded-md text-xs font-bold cursor-pointer ${buttonbg}`}>
                        New Session
                      </button>
                    </div>
                    {showResults && (
                      <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50">
                        <div className={`w-full max-w-4xl mx-4 my-6 rounded-xl max-h-[90vh] overflow-y-auto ${darkMode ? "bg-zinc-900" : "bg-white"}`}>
                          <div className="relative flex items-center justify-center h-12 border-b border-stone-200 dark:border-zinc-700">
                            <h4 className="text-base font-bold text-teal-600">Session Complete</h4>
                            <button onClick={() => setShowResults(false)} className="absolute right-3 text-stone-400 hover:text-red-500 p-1.5 rounded-lg cursor-pointer">
                              ✕
                            </button>
                          </div>
                          <div className="p-4">
                            <MeditationWaveform
                              data={sessionDataRef.current}
                              sessionDuration={sessionDataRef.current.length > 1 ? Math.floor((sessionDataRef.current.at(-1)!.timestamp - sessionDataRef.current[0].timestamp) / 60000) : 0}
                              darkMode={darkMode}
                            />
                          </div>
                        </div>
                      </div>
                    )}
                  </>
                )}
              />
            </div>

            {/* Quote */}
            <div className={`rounded-xl border ${cardBg} overflow-hidden`}>
              <QuoteCard cardBg={cardBg} refreshInterval={9000} darkMode={darkMode} />
            </div>

          </div>
        </aside>

        {/* EEG CENTER COLUMN ─────────────────────────────────────────────── */}
        <section className={`flex-1 flex flex-col min-w-0 overflow-hidden border-r ${borderColor}`}>

          {/* Section header */}
          <div className={`flex-shrink-0 flex items-center justify-between px-4 py-2.5 ${panelHeaderBg}`}>
            <div className="flex items-center gap-2.5">
              <div className={`p-1.5 rounded-lg ${iconBoxBg}`}>
                <Brain className={`${primaryAccent} w-4 h-4`} />
              </div>
              <div>
                <h2 className={`text-sm font-semibold ${textPrimary}`}>Brain Activity</h2>
                <p className={`text-[10px] ${textSecondary}`}>EEG — alpha · beta · theta</p>
              </div>
            </div>
            <HoverCard tip="Focus Index (Tribe V2)" darkMode={darkMode}>
              <div className="flex flex-col items-center cursor-default">
                <span className={`text-[10px] font-bold uppercase ${darkMode ? "text-indigo-400" : "text-indigo-600"}`}>Focus</span>
                <span className={`text-xl font-bold tabular-nums ${focusIndex >= 75 ? "text-indigo-400" : focusIndex >= 40 ? "text-amber-400" : "text-pink-400"}`}>
                  {focusIndex}
                </span>
              </div>
            </HoverCard>
          </div>

          {/* Focus gauge + Radar side-by-side */}
          <div className={`flex-shrink-0 flex gap-0 border-b ${borderColor}`} style={{ height: "220px" }}>
            <div className="flex-1 min-w-0 p-2 overflow-hidden">
              <FocusIndexPanel focusIndex={focusIndex} alpha={liveBands.alpha} beta={liveBands.beta} theta={liveBands.theta} darkMode={darkMode} />
            </div>
            <div className={`w-44 xl:w-52 flex-shrink-0 flex gap-0.5 p-2 border-l ${borderColor}`}>
              {[
                { ref: radarDataCh0Ref, color: CHANNEL_COLORS.ch0, label: "Left" },
                { ref: radarDataCh1Ref, color: CHANNEL_COLORS.ch1, label: "Right" },
              ].map(({ ref, color, label }) => (
                <div key={label} className="flex-1 flex flex-col">
                  <div className="flex-1 min-h-0">
                    <ResponsiveContainer width="100%" height="100%">
                      <RadarChart data={ref.current.length ? ref.current : bandData} cx="50%" cy="50%" outerRadius="62%">
                        <PolarGrid strokeDasharray="2 3" stroke={gridLines} strokeOpacity={0.5} />
                        <PolarAngleAxis dataKey="subject" tick={{ fill: axisColor, fontSize: 8 }} />
                        <PolarRadiusAxis domain={[0, "auto"]} tick={false} axisLine={false} tickLine={false} />
                        <Radar name={label} dataKey="value" stroke={color} strokeWidth={1.5} fill={color} fillOpacity={0.3} dot={{ fill: color, r: 2 }} />
                      </RadarChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="text-center pb-1">
                    <span className={`text-[9px] font-semibold ${primaryAccent}`}>{label}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* EEG waveforms */}
          <div className="flex-1 min-h-0 flex flex-col gap-1.5 p-2">
            <div className="flex items-center gap-2 px-1">
              <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: CHANNEL_COLORS.ch0 }} />
              <SectionLabel darkMode={darkMode}>Ch0 — EEG Left</SectionLabel>
            </div>
            <div className={`flex-1 min-h-0 rounded-xl overflow-hidden ${darkMode ? "bg-zinc-800/90" : "bg-stone-50"} border ${borderColor}`}>
              <WebglPlotCanvas ref={canvaseeg1Ref} channels={[0]} colors={{ 0: CHANNEL_COLORS.ch0 }} gridnumber={50} />
            </div>
            <div className="flex items-center gap-2 px-1">
              <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: CHANNEL_COLORS.ch1 }} />
              <SectionLabel darkMode={darkMode}>Ch1 — EEG Right</SectionLabel>
            </div>
            <div className={`flex-1 min-h-0 rounded-xl overflow-hidden ${darkMode ? "bg-zinc-800/90" : "bg-stone-50"} border ${borderColor}`}>
              <WebglPlotCanvas ref={canvaseeg2Ref} channels={[1]} colors={{ 1: CHANNEL_COLORS.ch1 }} gridnumber={50} />
            </div>
          </div>

        </section>

        {/* ECG RIGHT COLUMN ──────────────────────────────────────────────── */}
        <section className={`w-72 xl:w-80 flex-shrink-0 flex flex-col overflow-y-auto overflow-x-hidden ${sidebarBg}`}>

          {/* Section header */}
          <div className={`flex-shrink-0 flex items-center justify-between px-4 py-2.5 ${panelHeaderBg}`}>
            <div className="flex items-center gap-2.5">
              {connected ? (
                <div className={`p-1.5 rounded-full ${heartIconBoxBg} transition-all ${isBeating ? "scale-110" : "scale-100"}`}>
                  <Heart className={`${secondaryAccent} w-4 h-4`} strokeWidth={1.5} fill={isBeating ? "currentColor" : "none"} />
                </div>
              ) : (
                <div className={`p-1.5 rounded-full ${heartIconBoxBg}`}>
                  <Heart className={`${secondaryAccent} w-4 h-4`} strokeWidth={1.5} />
                </div>
              )}
              <div>
                <h2 className={`text-sm font-semibold ${textPrimary}`}>Heart Activity</h2>
                <p className={`text-[10px] ${textSecondary}`}>ECG + HRV</p>
              </div>
            </div>
            <HoverCard tip="Tribe V2 Stress Score" darkMode={darkMode}>
              <div className="flex flex-col items-center cursor-default">
                <span className={`text-[10px] font-bold uppercase ${stressScore > 65 ? "text-red-400" : stressScore > 40 ? "text-amber-400" : "text-emerald-400"}`}>
                  Stress
                </span>
                <span className={`text-xl font-bold tabular-nums ${stressScore > 65 ? "text-red-400" : stressScore > 40 ? "text-amber-400" : "text-emerald-400"}`}>
                  {stressScore}
                </span>
              </div>
            </HoverCard>
          </div>

          {/* BPM stats */}
          <div className={`flex-shrink-0 p-3 border-b ${borderColor}`}>
            <div className="flex items-end gap-3 mb-3">
              <div>
                <div className="flex items-baseline gap-1">
                  <span ref={currentRef} className={`text-3xl font-bold tabular-nums ${secondaryAccent}`}>--</span>
                  <span className={`text-xs ${labelText}`}>BPM</span>
                </div>
              </div>
              <div className="flex-1 grid grid-cols-3 gap-1">
                {[{ label: "LOW", ref: lowRef }, { label: "AVG", ref: avgRef }, { label: "HIGH", ref: highRef }].map(({ label, ref }) => (
                  <div key={label} className={`flex flex-col items-center ${statCardBg} rounded-lg py-1`}>
                    <span className={`text-[9px] ${labelText}`}>{label}</span>
                    <span ref={ref} className={`text-xs font-semibold ${textPrimary}`}>--</span>
                  </div>
                ))}
              </div>
            </div>

            {/* HRV plot */}
            <div className={`w-full rounded-xl overflow-hidden border ${borderColor}`} style={{ height: "72px" }}>
              <HRVPlotCanvas ref={hrvplotRef} numPoints={2000} color={darkMode ? "#f59e0b" : "#d97706"} darkMode={darkMode} />
            </div>

            {/* HRV stats + State */}
            <div className="grid grid-cols-4 gap-1 mt-2">
              {[
                { label: "LO HRV", ref: hrvLowRef },
                { label: "AVG HRV", ref: hrvAvgRef, accent: true },
                { label: "HI HRV", ref: hrvHighRef },
              ].map(({ label, ref, accent }) => (
                <div key={label} className={`flex flex-col items-center ${statCardBg} rounded-lg p-1`}>
                  <span className={`text-[9px] ${accent ? primaryAccent : labelText}`}>{label}</span>
                  <div className="flex items-baseline gap-0.5">
                    <span ref={ref} className={`text-xs font-semibold ${accent ? primaryAccent : textPrimary}`}>--</span>
                    <span className={`text-[9px] ${labelText}`}>ms</span>
                  </div>
                </div>
              ))}
              <div className={`flex flex-col items-center ${darkMode ? "bg-zinc-700/60" : "bg-stone-200/80"} rounded-lg p-1`}>
                <span className={`text-[9px] ${primaryAccent}`}>State</span>
                <div style={{ transform: "scale(0.75)", transformOrigin: "center center" }}>
                  <StateIndicator state={displayState} />
                </div>
              </div>
            </div>
          </div>

          {/* Video result (when present) */}
          {videoResult && (
            <div className={`flex-shrink-0 border-b ${borderColor}`}>
              <div className="px-3 py-2 flex items-center justify-between">
                <span className={`text-[10px] font-bold uppercase tracking-wider ${darkMode ? "text-violet-400" : "text-violet-600"}`}>
                  Video · {videoResult.participantId}
                </span>
                <div className="flex gap-2 items-center">
                  <span className={`text-[10px] ${textSecondary}`}>
                    S: <b className={stressScore > 65 ? "text-red-400" : "text-amber-400"}>{videoResult.overallStress}</b>
                  </span>
                  <span className={`text-[10px] ${textSecondary}`}>
                    F: <b className="text-indigo-400">{videoResult.overallFocus}</b>
                  </span>
                  <button onClick={() => setVideoResult(null)} className={`text-xs ${textSecondary} hover:text-red-400 cursor-pointer`}>✕</button>
                </div>
              </div>
              <p className={`px-3 pb-2 text-[10px] ${textSecondary}`}>{videoResult.summary}</p>
            </div>
          )}

          {/* ECG waveform */}
          <div className="flex flex-col gap-1 p-2">
            <div className="flex items-center gap-2 px-1">
              <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: CHANNEL_COLORS.ch2 }} />
              <SectionLabel darkMode={darkMode}>Ch2 — ECG</SectionLabel>
            </div>
            <div className={`rounded-xl overflow-hidden border ${borderColor} ${darkMode ? "bg-zinc-800/90" : "bg-stone-50"}`} style={{ height: "160px" }}>
              <WebglPlotCanvas ref={canvasecgRef} channels={[2]} colors={{ 2: CHANNEL_COLORS.ch2 }} gridnumber={100} />
            </div>
          </div>

          {/* Video Upload Panel */}
          <div className="p-2 pt-0">
            <button onClick={() => setShowVideoPanel(!showVideoPanel)}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-xl border text-xs font-bold transition-all cursor-pointer
                ${darkMode ? "bg-zinc-800/80 border-zinc-700 text-violet-400 hover:border-violet-600" : "bg-stone-50 border-stone-200 text-violet-600 hover:border-violet-300"}`}>
              <div className="flex items-center gap-2">
                <Video className="w-3 h-3" />
                <span className="text-[10px] uppercase tracking-wider">Video / Tribe V2</span>
              </div>
              {showVideoPanel ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
            </button>
            {showVideoPanel && (
              <div className="mt-2">
                <VideoUploadPanel darkMode={darkMode} onResult={setVideoResult} />
              </div>
            )}
          </div>

        </section>

      </main>

      {/* ── FOOTER ──────────────────────────────────────────────────────── */}
      <footer className={`h-8 flex-shrink-0 z-10 flex items-center justify-between px-4 ${footerBg}`}>
        <span className={`${textSecondary} text-xs`}>
          <span className="font-semibold">NeurAX</span> · ASTROVITAL · &copy; {new Date().getFullYear()}{" "}
          <Link href="https://upsidedownlabs.tech/" target="_blank" className="hover:underline">Upside Down Labs</Link>
        </span>
        <nav className={`flex gap-4 ${textSecondary} text-xs`}>
          <Link href="https://docs.upsidedownlabs.tech/guides/index.html" target="_blank" className="hover:underline">Docs</Link>
          <Link href="https://linktr.ee/Upside_Down_Labs_Stores" target="_blank" className="hover:underline">Store</Link>
        </nav>
      </footer>

    </div>
  );
}
