"use client";
import React, { useCallback, useRef, useState } from "react";
import { Upload, Video, Loader2, CheckCircle2, AlertTriangle, X, Play } from "lucide-react";
import { analyzeVideo, TribeV2VideoResult } from "@/lib/tribeV2";

interface VideoUploadPanelProps {
  darkMode?: boolean;
  onResult?: (result: TribeV2VideoResult) => void;
}

export function VideoUploadPanel({ darkMode = false, onResult }: VideoUploadPanelProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [status, setStatus] = useState<"idle" | "analyzing" | "done" | "error">("idle");
  const [result, setResult] = useState<TribeV2VideoResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [participantId, setParticipantId] = useState("P001");

  const handleFile = useCallback((f: File) => {
    if (!f.type.startsWith("video/") && !f.name.match(/\.(mp4|mov|avi|mkv|webm)$/i)) {
      setError("Please upload a video file (.mp4, .mov, .avi, .mkv, .webm)");
      return;
    }
    setFile(f);
    setStatus("idle");
    setResult(null);
    setError(null);
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);
      const f = e.dataTransfer.files[0];
      if (f) handleFile(f);
    },
    [handleFile]
  );

  const runAnalysis = async () => {
    if (!file) return;
    setStatus("analyzing");
    setError(null);
    try {
      const res = await analyzeVideo(file, participantId);
      setResult(res);
      setStatus("done");
      onResult?.(res);
    } catch (err) {
      setError("Analysis failed. Check console for details.");
      setStatus("error");
    }
  };

  const card = darkMode ? "bg-zinc-800 border-zinc-700" : "bg-white border-stone-200";
  const muted = darkMode ? "text-zinc-400" : "text-stone-400";
  const text = darkMode ? "text-zinc-200" : "text-stone-700";

  return (
    <div className={`rounded-xl border ${card} flex flex-col gap-3 transition-colors duration-300 w-full`} style={{ padding: "0.75rem" }}>
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Video className={`w-4 h-4 ${darkMode ? "text-violet-400" : "text-violet-600"}`} />
          <span className={`text-xs font-bold uppercase tracking-widest ${darkMode ? "text-violet-400" : "text-violet-600"}`}>
            Tribe V2 — Video Input
          </span>
        </div>
        <span
          className={`text-[10px] px-2 py-0.5 rounded-full font-semibold border ${
            darkMode
              ? "bg-violet-900/30 border-violet-700 text-violet-300"
              : "bg-violet-50 border-violet-200 text-violet-600"
          }`}
        >
          MOCK
        </span>
      </div>

      {/* Participant ID */}
      <div className="flex items-center gap-2">
        <label className={`text-[10px] font-semibold uppercase tracking-wide ${muted} w-24 shrink-0`}>
          Participant
        </label>
        <input
          type="text"
          value={participantId}
          onChange={(e) => setParticipantId(e.target.value)}
          className={`flex-1 rounded-lg px-2 py-1 text-xs border outline-none focus:ring-1 focus:ring-violet-500 ${
            darkMode
              ? "bg-zinc-700 border-zinc-600 text-zinc-200"
              : "bg-stone-50 border-stone-200 text-stone-700"
          }`}
          placeholder="P001"
        />
      </div>

      {/* Drop zone */}
      <div
        onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        onClick={() => inputRef.current?.click()}
        className={`relative rounded-xl border-2 border-dashed cursor-pointer flex flex-col items-center justify-center gap-2 transition-all duration-200
          ${isDragging
            ? darkMode
              ? "border-violet-500 bg-violet-900/20"
              : "border-violet-400 bg-violet-50"
            : file
            ? darkMode
              ? "border-zinc-600 bg-zinc-700/40"
              : "border-stone-200 bg-stone-50"
            : darkMode
            ? "border-zinc-600 hover:border-violet-600 hover:bg-violet-900/10"
            : "border-stone-200 hover:border-violet-300 hover:bg-violet-50/50"
          }`}
        style={{ minHeight: "72px", padding: "0.75rem" }}
      >
        <input
          ref={inputRef}
          type="file"
          accept="video/*,.mp4,.mov,.avi,.mkv,.webm"
          className="hidden"
          onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f); }}
        />

        {file ? (
          <div className="flex items-center gap-2 w-full">
            <div className={`p-1.5 rounded-lg ${darkMode ? "bg-violet-900/30" : "bg-violet-100"}`}>
              <Play className={`w-3 h-3 ${darkMode ? "text-violet-400" : "text-violet-600"}`} />
            </div>
            <div className="flex-1 min-w-0">
              <p className={`text-xs font-semibold truncate ${text}`}>{file.name}</p>
              <p className={`text-[10px] ${muted}`}>{(file.size / 1e6).toFixed(1)} MB</p>
            </div>
            <button
              onClick={(e) => { e.stopPropagation(); setFile(null); setResult(null); setStatus("idle"); }}
              className={`p-1 rounded-md hover:bg-red-500/20 ${muted} hover:text-red-400 transition-colors`}
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        ) : (
          <>
            <Upload className={`w-5 h-5 ${isDragging ? "text-violet-500" : muted}`} />
            <p className={`text-[10px] text-center ${muted}`}>
              Drop simulation video or <span className={darkMode ? "text-violet-400" : "text-violet-600"}>browse</span>
            </p>
          </>
        )}
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-lg px-2 py-1.5 bg-red-500/10 border border-red-500/30">
          <AlertTriangle className="w-3 h-3 text-red-400 shrink-0" />
          <span className="text-[10px] text-red-400">{error}</span>
        </div>
      )}

      {/* Run button */}
      <button
        onClick={runAnalysis}
        disabled={!file || status === "analyzing"}
        className={`w-full rounded-lg py-1.5 text-xs font-bold uppercase tracking-wider transition-all duration-200 flex items-center justify-center gap-2
          ${!file || status === "analyzing"
            ? darkMode ? "bg-zinc-700 text-zinc-500 cursor-not-allowed" : "bg-stone-100 text-stone-400 cursor-not-allowed"
            : darkMode ? "bg-violet-700 hover:bg-violet-600 text-white" : "bg-violet-600 hover:bg-violet-700 text-white"
          }`}
      >
        {status === "analyzing" ? (
          <><Loader2 className="w-3 h-3 animate-spin" /> Analyzing...</>
        ) : status === "done" ? (
          <><CheckCircle2 className="w-3 h-3" /> Re-run Analysis</>
        ) : (
          "Run Tribe V2 Analysis"
        )}
      </button>

      {/* Results */}
      {result && status === "done" && (
        <div className={`rounded-xl border ${darkMode ? "bg-zinc-900/60 border-zinc-700" : "bg-stone-50 border-stone-200"} overflow-hidden`}>
          <div className={`px-3 py-2 flex items-center justify-between border-b ${darkMode ? "border-zinc-700" : "border-stone-200"}`}>
            <span className={`text-[10px] font-bold uppercase tracking-wider ${darkMode ? "text-violet-400" : "text-violet-600"}`}>
              Prediction Output
            </span>
            <div className="flex gap-3">
              <div className="flex flex-col items-center">
                <span className={`text-[9px] uppercase ${muted}`}>Stress</span>
                <span className={`text-sm font-bold ${result.overallStress > 65 ? "text-red-400" : result.overallStress > 40 ? "text-amber-400" : "text-emerald-400"}`}>
                  {result.overallStress}
                </span>
              </div>
              <div className="flex flex-col items-center">
                <span className={`text-[9px] uppercase ${muted}`}>Focus</span>
                <span className={`text-sm font-bold text-indigo-400`}>{result.overallFocus}</span>
              </div>
            </div>
          </div>
          <div className="flex flex-col gap-1" style={{ padding: "0.5rem" }}>
            {result.segments.map((seg, i) => (
              <div key={i} className={`flex items-center gap-2 text-[10px] rounded-md px-2 py-1 ${darkMode ? "bg-zinc-800" : "bg-white"}`}>
                <span className={`w-14 shrink-0 ${muted}`}>{seg.startSec}–{seg.endSec}s</span>
                <span
                  className="flex-1 truncate font-semibold"
                  style={{ color: seg.label.includes("Stress") ? "#f97316" : seg.label.includes("Recovery") ? "#10b981" : "#60a5fa" }}
                >
                  {seg.label}
                </span>
                <span className={`${muted}`}>{seg.dominantBand}</span>
                <span
                  className="font-bold w-8 text-right"
                  style={{ color: seg.stressPeak > 65 ? "#ef4444" : seg.stressPeak > 40 ? "#f59e0b" : "#10b981" }}
                >
                  {seg.stressPeak}
                </span>
              </div>
            ))}
          </div>
          <div className={`px-3 py-2 border-t text-[10px] ${muted} ${darkMode ? "border-zinc-700" : "border-stone-200"}`}>
            {result.summary}
          </div>
        </div>
      )}
    </div>
  );
}
