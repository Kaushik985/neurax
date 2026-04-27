"use client";
import React, { useEffect, useRef } from "react";

interface StressBarProps {
  value: number;          // 0–100
  focusIndex?: number;    // 0–100, optional overlay
  darkMode?: boolean;
  showLabel?: boolean;
  animated?: boolean;
}

export function StressBar({
  value,
  focusIndex,
  darkMode = false,
  showLabel = true,
  animated = true,
}: StressBarProps) {
  const clampedValue = Math.min(100, Math.max(0, value));
  const clampedFocus = focusIndex !== undefined
    ? Math.min(100, Math.max(0, focusIndex))
    : undefined;

  // Color stops: green → yellow → orange → red
  const getStressColor = (v: number) => {
    if (v < 30) return { from: "#10b981", to: "#34d399" };    // green
    if (v < 55) return { from: "#f59e0b", to: "#fbbf24" };    // amber
    if (v < 75) return { from: "#f97316", to: "#fb923c" };    // orange
    return { from: "#ef4444", to: "#f87171" };                 // red
  };

  const getLabel = (v: number) => {
    if (v < 30) return "Low";
    if (v < 55) return "Moderate";
    if (v < 75) return "Elevated";
    return "High";
  };

  const { from, to } = getStressColor(clampedValue);

  return (
    <div className="w-full flex flex-col gap-1">
      {showLabel && (
        <div className="flex justify-between items-center px-0.5">
          <span
            className={`text-[10px] font-semibold uppercase tracking-widest ${
              darkMode ? "text-zinc-400" : "text-stone-400"
            }`}
          >
            Stress Index
          </span>
          <div className="flex items-center gap-2">
            <span
              className={`text-xs font-bold tabular-nums`}
              style={{ color: from }}
            >
              {clampedValue}
              <span className={`text-[10px] font-normal ml-0.5 ${darkMode ? "text-zinc-500" : "text-stone-400"}`}>
                /100
              </span>
            </span>
            <span
              className={`text-[10px] px-1.5 py-0.5 rounded-full font-semibold`}
              style={{
                background: from + "22",
                color: from,
                border: `1px solid ${from}55`,
              }}
            >
              {getLabel(clampedValue)}
            </span>
          </div>
        </div>
      )}

      {/* Bar track */}
      <div
        className={`relative w-full rounded-full overflow-hidden ${
          darkMode ? "bg-zinc-700" : "bg-stone-200"
        }`}
        style={{ height: "10px" }}
      >
        {/* Stress fill */}
        <div
          className={`absolute inset-y-0 left-0 rounded-full ${
            animated ? "transition-all duration-700 ease-in-out" : ""
          }`}
          style={{
            width: `${clampedValue}%`,
            background: `linear-gradient(90deg, ${from}, ${to})`,
            boxShadow: `0 0 8px ${from}88`,
          }}
        />

        {/* Threshold markers */}
        <div
          className="absolute inset-y-0 w-px opacity-60"
          style={{ left: "30%", background: darkMode ? "#10b981" : "#059669" }}
        />
        <div
          className="absolute inset-y-0 w-px opacity-60"
          style={{ left: "75%", background: darkMode ? "#ef4444" : "#dc2626" }}
        />
      </div>

      {/* Focus Index underbar */}
      {clampedFocus !== undefined && (
        <div className="flex items-center gap-2">
          <span
            className={`text-[10px] font-semibold uppercase tracking-widest w-16 ${
              darkMode ? "text-zinc-400" : "text-stone-400"
            }`}
          >
            Focus
          </span>
          <div
            className={`flex-1 rounded-full overflow-hidden ${
              darkMode ? "bg-zinc-700" : "bg-stone-200"
            }`}
            style={{ height: "6px" }}
          >
            <div
              className={`h-full rounded-full ${animated ? "transition-all duration-700" : ""}`}
              style={{
                width: `${clampedFocus}%`,
                background:
                  clampedFocus > 75
                    ? "linear-gradient(90deg,#6366f1,#818cf8)"
                    : clampedFocus > 40
                    ? "linear-gradient(90deg,#8b5cf6,#a78bfa)"
                    : "linear-gradient(90deg,#ec4899,#f472b6)",
                boxShadow:
                  clampedFocus > 75
                    ? "0 0 6px #6366f188"
                    : "0 0 6px #ec489988",
              }}
            />
          </div>
          <span
            className={`text-[10px] font-bold tabular-nums w-8 text-right ${
              clampedFocus > 75
                ? "text-indigo-400"
                : clampedFocus > 40
                ? "text-violet-400"
                : "text-pink-400"
            }`}
          >
            {clampedFocus}
          </span>
        </div>
      )}
    </div>
  );
}
