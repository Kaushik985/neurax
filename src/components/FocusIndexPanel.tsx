"use client";
import React from "react";
import { Zap, AlertCircle } from "lucide-react";
import { FOCUS_THRESHOLD_HIGH, FOCUS_THRESHOLD_LOW, shouldActivateCountermeasure } from "@/lib/tribeV2";

interface FocusIndexPanelProps {
  focusIndex: number;
  alpha: number;
  beta: number;
  theta: number;
  darkMode?: boolean;
}

export function FocusIndexPanel({
  focusIndex,
  alpha,
  beta,
  theta,
  darkMode = false,
}: FocusIndexPanelProps) {
  const needsCountermeasure = shouldActivateCountermeasure(focusIndex);
  const clamped = Math.min(100, Math.max(0, focusIndex));

  const getFocusColor = () => {
    if (clamped >= FOCUS_THRESHOLD_HIGH) return "#6366f1";
    if (clamped >= FOCUS_THRESHOLD_LOW) return "#f59e0b";
    return "#ec4899";
  };

  const getFocusLabel = () => {
    if (clamped >= FOCUS_THRESHOLD_HIGH) return "High Focus";
    if (clamped >= FOCUS_THRESHOLD_LOW) return "Moderate";
    return "Low Focus";
  };

  const focusColor = getFocusColor();
  const card = darkMode ? "bg-zinc-800 border-zinc-700" : "bg-white border-stone-200";
  const muted = darkMode ? "text-zinc-400" : "text-stone-400";

  // Arc SVG: 180° semi-circle gauge
  const cx = 60, cy = 60, r = 46;
  const circumference = Math.PI * r;           // half circle
  const offset = circumference * (1 - clamped / 100);

  const bandBars = [
    { label: "Alpha", value: alpha, color: "#6366f1" },
    { label: "Beta", value: beta, color: "#f59e0b" },
    { label: "Theta", value: theta, color: "#10b981" },
  ];
  const maxBand = Math.max(...bandBars.map(b => b.value), 0.001);

  return (
    <div className={`rounded-xl border ${card} flex flex-col gap-2 transition-colors duration-300`} style={{ padding: "0.75rem" }}>
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Zap className={`w-4 h-4`} style={{ color: focusColor }} />
          <span className={`text-xs font-bold uppercase tracking-widest`} style={{ color: focusColor }}>
            Focus Index
          </span>
        </div>
        <span className={`text-[10px] px-2 py-0.5 rounded-full font-semibold border`}
          style={{ color: focusColor, borderColor: focusColor + "44", background: focusColor + "18" }}>
          {getFocusLabel()}
        </span>
      </div>

      {/* Gauge */}
      <div className="flex items-center justify-center">
        <svg width="120" height="70" viewBox="0 0 120 72">
          {/* Track */}
          <path
            d={`M 14 60 A ${r} ${r} 0 0 1 106 60`}
            fill="none"
            stroke={darkMode ? "#3f3f46" : "#e7e5e4"}
            strokeWidth="10"
            strokeLinecap="round"
          />
          {/* Value arc */}
          <path
            d={`M 14 60 A ${r} ${r} 0 0 1 106 60`}
            fill="none"
            stroke={focusColor}
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={`${circumference * (clamped / 100)} ${circumference}`}
            style={{ transition: "stroke-dasharray 0.7s ease, stroke 0.5s" }}
          />
          {/* Threshold markers */}
          {/* LOW at 40% */}
          <line
            x1={cx + Math.cos(Math.PI * (1 - 0.4)) * (r + 3)}
            y1={cy + Math.sin(Math.PI * (1 - 0.4)) * (r + 3)}
            x2={cx + Math.cos(Math.PI * (1 - 0.4)) * (r - 3)}
            y2={cy + Math.sin(Math.PI * (1 - 0.4)) * (r - 3)}
            stroke="#ec4899" strokeWidth="2" opacity="0.7"
          />
          {/* HIGH at 75% */}
          <line
            x1={cx + Math.cos(Math.PI * (1 - 0.75)) * (r + 3)}
            y1={cy + Math.sin(Math.PI * (1 - 0.75)) * (r + 3)}
            x2={cx + Math.cos(Math.PI * (1 - 0.75)) * (r - 3)}
            y2={cy + Math.sin(Math.PI * (1 - 0.75)) * (r - 3)}
            stroke="#6366f1" strokeWidth="2" opacity="0.7"
          />
          {/* Center number */}
          <text x={cx} y={cy + 4} textAnchor="middle" fontSize="22" fontWeight="bold" fill={focusColor}>
            {clamped}
          </text>
          <text x={cx} y={cy + 16} textAnchor="middle" fontSize="8" fill={darkMode ? "#71717a" : "#a8a29e"}>
            /100
          </text>
        </svg>
      </div>

      {/* Band bars */}
      <div className="flex flex-col gap-1.5">
        {bandBars.map((b) => (
          <div key={b.label} className="flex items-center gap-2">
            <span className={`text-[10px] w-8 ${muted}`}>{b.label}</span>
            <div className={`flex-1 rounded-full overflow-hidden ${darkMode ? "bg-zinc-700" : "bg-stone-200"}`} style={{ height: "5px" }}>
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{ width: `${(b.value / maxBand) * 100}%`, background: b.color, boxShadow: `0 0 5px ${b.color}88` }}
              />
            </div>
            <span className={`text-[10px] font-mono w-10 text-right`} style={{ color: b.color }}>
              {b.value.toFixed(2)}
            </span>
          </div>
        ))}
      </div>

      {/* Countermeasure alert */}
      {needsCountermeasure && (
        <div className={`flex items-center gap-2 rounded-lg px-2 py-1.5 border animate-pulse`}
          style={{ background: "#ec489918", borderColor: "#ec489944" }}>
          <AlertCircle className="w-3 h-3 text-pink-400 shrink-0" />
          <span className="text-[10px] text-pink-400 font-semibold">
            Countermeasure threshold — 8213 Hz cue recommended
          </span>
        </div>
      )}

      {/* Threshold legend */}
      <div className="flex justify-between">
        <span className={`text-[9px] ${muted}`}>Low &lt;{FOCUS_THRESHOLD_LOW}</span>
        <span className={`text-[9px] ${muted}`}>High ≥{FOCUS_THRESHOLD_HIGH}</span>
      </div>
    </div>
  );
}
