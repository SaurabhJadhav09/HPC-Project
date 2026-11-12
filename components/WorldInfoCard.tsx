"use client";

import React, { useEffect, useCallback } from "react";
import { X, Globe as EarthIcon, Sun, Lightbulb, ShieldAlert, Radio } from "lucide-react";
import { WorldInfo } from "@/lib/worldInfo";

interface WorldInfoCardProps {
  info: WorldInfo;
  onClose: () => void;
  /** Current live flare class label (e.g. "M") and value (e.g. "2.4e-5") — Sun only */
  flare?: { classLabel: string; flux: string } | null;
}

export default function WorldInfoCard({ info, onClose, flare }: WorldInfoCardProps) {
  /* ── Keyboard: Esc closes ── */
  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    },
    [onClose]
  );

  useEffect(() => {
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [handleKeyDown]);

  const Icon = info.id === "earth" ? EarthIcon : Sun;

  return (
    <>
      {/* ── Backdrop (click outside → close) ── */}
      <div
        className="fixed inset-0 z-40 bg-black/40 backdrop-blur-[2px] animate-[fadeIn_0.25s_ease]"
        onClick={onClose}
        aria-hidden="true"
      />

      {/*
        ── Card ──
        Desktop: fixed bottom-right panel
        Mobile (< 640 px): full-width bottom sheet
      */}
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`${info.name} basic facts`}
        style={{
          backgroundColor: "var(--panel-bg)",
          borderColor: "var(--panel-border)",
          boxShadow: "0 0 40px var(--glow), 0 8px 32px rgba(0,0,0,0.6)",
          color: "var(--text)",
        }}
        className={[
          /* shared */
          "fixed z-50 w-full max-w-sm backdrop-blur-xl border",
          "overflow-y-auto max-h-[85dvh]",
          /* desktop: bottom-right */
          "sm:bottom-6 sm:right-6 sm:rounded-2xl",
          /* mobile: bottom sheet */
          "bottom-0 left-0 right-0 rounded-t-2xl sm:left-auto sm:w-80",
          /* enter animation */
          "animate-[slideUp_0.28s_cubic-bezier(0.34,1.1,0.64,1)_both]",
          "themed-transition",
        ].join(" ")}
      >
        {/* ── Header ── */}
        <div
          style={{
            backgroundColor: "var(--panel-bg)",
            borderColor: "var(--panel-border)",
          }}
          className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b px-4 py-3 backdrop-blur-xl themed-transition"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              style={{
                backgroundColor: "var(--accent-soft)",
                borderColor: "var(--panel-border)",
              }}
              className="shrink-0 flex h-8 w-8 items-center justify-center rounded-lg border themed-transition"
            >
              <Icon style={{ color: "var(--accent)" }} className="h-4 w-4 themed-transition" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2
                  style={{ color: "var(--accent)" }}
                  className="font-mono text-sm font-extrabold uppercase tracking-widest themed-transition leading-none"
                >
                  {info.name}
                </h2>
                {/* Live flare badge — Sun only */}
                {info.id === "sun" && flare && (
                  <span
                    className="flex items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider border"
                    style={{
                      color: "#fb923c",
                      backgroundColor: "rgba(251,146,60,0.15)",
                      borderColor: "rgba(251,146,60,0.4)",
                    }}
                  >
                    <Radio className="h-2.5 w-2.5 animate-pulse" />
                    LIVE · {flare.classLabel}{" "}
                    <span className="opacity-70">({flare.flux} W/m²)</span>
                  </span>
                )}
              </div>
              <p
                style={{ color: "var(--text-dim)" }}
                className="mt-0.5 text-[11px] font-mono themed-transition leading-tight"
              >
                {info.tagline}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            aria-label="Close world info card"
            style={{ color: "var(--text-dim)", borderColor: "var(--panel-border)" }}
            className="shrink-0 mt-0.5 flex h-7 w-7 items-center justify-center rounded-lg border transition-all hover:brightness-150 cursor-pointer themed-transition"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* ── Facts Grid ── */}
        <div className="px-4 py-3 space-y-0.5">
          {info.facts.map((fact, i) => (
            <div
              key={fact.label}
              style={{
                backgroundColor: i % 2 === 0 ? "rgba(255,255,255,0.03)" : "transparent",
                borderColor: "var(--panel-border)",
              }}
              className="flex items-baseline justify-between gap-3 rounded px-2 py-1.5 themed-transition"
            >
              <span
                style={{ color: "var(--text-dim)" }}
                className="shrink-0 font-mono text-[11px] themed-transition"
              >
                {fact.label}
              </span>
              <span
                style={{ color: "var(--text)" }}
                className="text-right font-mono text-[11px] font-semibold themed-transition"
              >
                {fact.value}
              </span>
            </div>
          ))}
        </div>

        {/* ── Did You Know ── */}
        <div
          style={{
            backgroundColor: "var(--accent-soft)",
            borderColor: "var(--panel-border)",
          }}
          className="mx-4 mb-3 flex items-start gap-2 rounded-xl border p-3 themed-transition"
        >
          <Lightbulb
            style={{ color: "var(--accent)" }}
            className="mt-0.5 h-3.5 w-3.5 shrink-0 themed-transition"
          />
          <p
            style={{ color: "var(--text)" }}
            className="font-mono text-[11px] leading-relaxed themed-transition"
          >
            <span
              style={{ color: "var(--accent)" }}
              className="font-bold themed-transition"
            >
              Did you know?{" "}
            </span>
            {info.didYouKnow}
          </p>
        </div>

        {/* ── Safety Note (Sun only) ── */}
        {info.safetyNote && (
          <div
            className="mx-4 mb-4 flex items-start gap-2 rounded-xl border p-3"
            style={{
              backgroundColor: "rgba(239,68,68,0.08)",
              borderColor: "rgba(239,68,68,0.3)",
            }}
          >
            <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-400" />
            <p className="font-mono text-[11px] leading-relaxed text-red-300">
              {info.safetyNote}
            </p>
          </div>
        )}
      </div>

      <style>{`
        @keyframes slideUp {
          from { opacity: 0; transform: translateY(28px) scale(0.97); }
          to   { opacity: 1; transform: translateY(0)     scale(1);    }
        }
        @keyframes fadeIn {
          from { opacity: 0; }
          to   { opacity: 1; }
        }
        @media (prefers-reduced-motion: reduce) {
          .animate-\\[slideUp_0\\.28s_cubic-bezier\\(0\\.34\\,1\\.1\\,0\\.64\\,1\\)_both\\],
          .animate-\\[fadeIn_0\\.25s_ease\\] {
            animation: none !important;
          }
        }
      `}</style>
    </>
  );
}
