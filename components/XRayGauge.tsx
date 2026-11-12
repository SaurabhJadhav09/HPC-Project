"use client";

import React, { useState } from "react";
import { Flame, Radio, AlertTriangle } from "lucide-react";

export type FlareClass = "A" | "B" | "C" | "M" | "X";

interface FlareConfig {
  label: FlareClass;
  range: string;
  desc: string;
  color: string;
  bgColor: string;
  borderColor: string;
}

const FLARE_CLASSES: FlareConfig[] = [
  {
    label: "A",
    range: "< 1e-7",
    desc: "Quiet / Baseline",
    color: "#38bdf8",
    bgColor: "rgba(56, 189, 248, 0.15)",
    borderColor: "rgba(56, 189, 248, 0.4)",
  },
  {
    label: "B",
    range: "1e-7 - 1e-6",
    desc: "Background Minor",
    color: "#4ade80",
    bgColor: "rgba(74, 222, 128, 0.15)",
    borderColor: "rgba(74, 222, 128, 0.4)",
  },
  {
    label: "C",
    range: "1e-6 - 1e-5",
    desc: "Weak Solar Flare",
    color: "#facc15",
    bgColor: "rgba(250, 204, 21, 0.15)",
    borderColor: "rgba(250, 204, 21, 0.4)",
  },
  {
    label: "M",
    range: "1e-5 - 1e-4",
    desc: "Moderate / HF Blackout",
    color: "#fb923c",
    bgColor: "rgba(251, 146, 60, 0.15)",
    borderColor: "rgba(251, 146, 60, 0.4)",
  },
  {
    label: "X",
    range: "> 1e-4",
    desc: "Severe / Radiation Storm",
    color: "#f87171",
    bgColor: "rgba(248, 113, 113, 0.18)",
    borderColor: "rgba(248, 113, 113, 0.5)",
  },
];

export default function XRayGauge() {
  const [activeClass, setActiveClass] = useState<FlareClass>("M");
  const [currentFlux] = useState<string>("2.4e-5");

  const currentConfig = FLARE_CLASSES.find((c) => c.label === activeClass) || FLARE_CLASSES[3];

  return (
    <div
      style={{
        backgroundColor: "var(--panel-bg)",
        borderColor: "var(--panel-border)",
        boxShadow: "0 0 20px var(--glow)",
      }}
      className="rounded-xl border p-4 backdrop-blur-md themed-transition font-sans"
    >
      <div className="flex items-center justify-between border-b pb-2.5 mb-3 border-[var(--panel-border)] themed-transition">
        <div className="flex items-center gap-2">
          <Flame style={{ color: "var(--accent)" }} className="h-4 w-4 themed-transition" />
          <h4
            style={{ color: "var(--text)" }}
            className="font-mono text-xs font-bold uppercase tracking-wider themed-transition"
          >
            GOES Solar X-Ray Flux
          </h4>
        </div>
        <div className="flex items-center gap-1.5 font-mono text-[10px] text-emerald-400">
          <Radio className="h-3 w-3 animate-pulse" />
          <span>REALTIME 0.1-0.8 nm</span>
        </div>
      </div>

      {/* Flare Scale Bar (Strictly fixed colors per solar physics standard) */}
      <div className="grid grid-cols-5 gap-1.5 text-center font-mono">
        {FLARE_CLASSES.map((fc) => {
          const isSelected = fc.label === activeClass;
          return (
            <button
              key={fc.label}
              onClick={() => setActiveClass(fc.label)}
              style={{
                color: fc.color,
                backgroundColor: isSelected ? fc.bgColor : "transparent",
                borderColor: fc.borderColor,
                boxShadow: isSelected ? `0 0 12px ${fc.borderColor}` : "none",
              }}
              className={`rounded-lg py-2 border transition-all text-xs font-bold cursor-pointer hover:scale-[1.02] ${
                isSelected ? "ring-1" : "opacity-75 hover:opacity-100"
              }`}
            >
              <div className="text-sm">{fc.label}</div>
              <div className="text-[9px] opacity-80 mt-0.5">{fc.range}</div>
            </button>
          );
        })}
      </div>

      {/* Reading Details */}
      <div
        style={{
          backgroundColor: "var(--bg)",
          borderColor: "var(--panel-border)",
        }}
        className="mt-3 flex items-center justify-between rounded-lg border p-2.5 font-mono text-xs themed-transition"
      >
        <div className="flex items-center gap-2">
          <AlertTriangle style={{ color: currentConfig.color }} className="h-4 w-4" />
          <div>
            <span style={{ color: "var(--text)" }} className="font-bold">
              Class {currentConfig.label} ({currentFlux} W/m²)
            </span>
            <div style={{ color: "var(--text-dim)" }} className="text-[10px]">
              {currentConfig.desc}
            </div>
          </div>
        </div>
        <span
          style={{
            color: currentConfig.color,
            borderColor: currentConfig.borderColor,
            backgroundColor: currentConfig.bgColor,
          }}
          className="rounded px-2 py-0.5 text-[10px] font-bold border"
        >
          {activeClass === "X" ? "WARNING" : activeClass === "M" ? "ELEVATED" : "NORMAL"}
        </span>
      </div>
    </div>
  );
}

