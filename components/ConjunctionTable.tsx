"use client";

import React from "react";
import { AlertCircle, Satellite, Zap } from "lucide-react";
import { Conjunction, RiskLevel, riskOf, Tle } from "../lib/types";

interface ConjunctionTableProps {
  conjunctions: Conjunction[];
  selectedPair: [number, number] | null;
  onSelectPair: (pair: [number, number] | null) => void;
  tles: Tle[];
}

export default function ConjunctionTable({
  conjunctions,
  selectedPair,
  onSelectPair,
  tles,
}: ConjunctionTableProps) {
  const getBadge = (level: RiskLevel) => {
    switch (level) {
      case "critical":
        return (
          <span className="inline-flex items-center gap-1 rounded-full border border-red-500/50 bg-red-950/70 px-2 py-0.5 text-[10px] font-mono font-bold uppercase tracking-wider text-red-400 shadow-[0_0_10px_rgba(239,68,68,0.3)]">
            <span className="h-1.5 w-1.5 rounded-full bg-red-500 animate-ping" />
            CRITICAL
          </span>
        );
      case "high":
        return (
          <span className="inline-flex items-center gap-1 rounded-full border border-rose-500/40 bg-rose-950/70 px-2 py-0.5 text-[10px] font-mono font-semibold uppercase tracking-wider text-rose-400">
            <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
            HIGH
          </span>
        );
      case "medium":
        return (
          <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/40 bg-amber-950/70 px-2 py-0.5 text-[10px] font-mono font-semibold uppercase tracking-wider text-amber-400">
            <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
            MEDIUM
          </span>
        );
      case "low":
        return (
          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/40 bg-emerald-950/70 px-2 py-0.5 text-[10px] font-mono font-semibold uppercase tracking-wider text-emerald-400">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            LOW
          </span>
        );
    }
  };

  return (
    <div
      style={{
        backgroundColor: "var(--panel-bg)",
        borderColor: "var(--panel-border)",
        boxShadow: "0 0 25px var(--glow)",
      }}
      className="flex flex-col rounded-xl border backdrop-blur-md themed-transition"
    >
      {/* Header */}
      <div
        style={{ borderColor: "var(--panel-border)" }}
        className="flex items-center justify-between border-b px-4 py-3 sm:px-5 themed-transition"
      >
        <div className="flex items-center gap-2">
          <AlertCircle
            style={{ color: "var(--accent)" }}
            className="h-4 w-4 themed-transition"
          />
          <h3
            style={{ color: "var(--text)" }}
            className="font-mono text-xs font-bold uppercase tracking-wider themed-transition"
          >
            Top 5 Closest Approaches
          </h3>
        </div>
        <span
          style={{ color: "var(--text-dim)" }}
          className="font-mono text-[11px] themed-transition"
        >
          {conjunctions.length > 0
            ? `${conjunctions.length} ranked pairs`
            : "No active screen"}
        </span>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr
              style={{
                borderColor: "var(--panel-border)",
                backgroundColor: "var(--bg)",
                color: "var(--text-dim)",
              }}
              className="border-b font-mono text-[10px] uppercase tracking-wider themed-transition"
            >
              <th className="px-4 py-2 sm:px-5">Sat A</th>
              <th className="px-4 py-2">Sat B</th>
              <th className="px-4 py-2 text-right font-mono">Miss Distance</th>
              <th className="px-4 py-2 text-center">Risk Level</th>
            </tr>
          </thead>
          <tbody
            style={{ borderColor: "var(--panel-border)" }}
            className="divide-y divide-[var(--panel-border)] font-sans themed-transition"
          >
            {conjunctions.length === 0 ? (
              <tr>
                <td
                  colSpan={4}
                  style={{ color: "var(--text-dim)" }}
                  className="px-4 py-8 text-center font-mono text-xs themed-transition"
                >
                  Click &quot;Run screening&quot; to compute pairwise conjunctions from live positions.
                </td>
              </tr>
            ) : (
              conjunctions.slice(0, 5).map((row) => {
                const isSelected =
                  selectedPair &&
                  selectedPair[0] === row.a &&
                  selectedPair[1] === row.b;

                const nameA = tles[row.a]?.name || `SAT #${row.a}`;
                const nameB = tles[row.b]?.name || `SAT #${row.b}`;
                const risk = riskOf(row.distKm);

                return (
                  <tr
                    key={`${row.a}-${row.b}`}
                    onClick={() => {
                      if (isSelected) {
                        onSelectPair(null);
                      } else {
                        onSelectPair([row.a, row.b]);
                      }
                    }}
                    style={{
                      backgroundColor: isSelected ? "var(--accent-soft)" : "transparent",
                    }}
                    className={`cursor-pointer themed-transition ${
                      isSelected
                        ? "font-medium ring-1 ring-inset ring-[var(--accent)]"
                        : "hover:bg-[var(--accent-soft)]"
                    }`}
                  >
                    <td className="px-4 py-2.5 sm:px-5">
                      <div className="flex items-center gap-1.5">
                        <Satellite
                          style={{ color: "var(--accent)" }}
                          className="h-3.5 w-3.5 shrink-0 themed-transition"
                        />
                        <span
                          style={{ color: "var(--accent)" }}
                          className="font-mono text-xs font-semibold truncate max-w-[140px] sm:max-w-[180px] themed-transition"
                        >
                          {nameA}
                        </span>
                        <span
                          style={{ color: "var(--text-dim)" }}
                          className="text-[10px] font-mono themed-transition"
                        >
                          [{row.a}]
                        </span>
                      </div>
                    </td>

                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-1.5">
                        <Zap className="h-3.5 w-3.5 text-rose-400 shrink-0" />
                        <span
                          style={{ color: "var(--text)" }}
                          className="font-mono text-xs truncate max-w-[140px] sm:max-w-[180px] themed-transition"
                        >
                          {nameB}
                        </span>
                        <span
                          style={{ color: "var(--text-dim)" }}
                          className="text-[10px] font-mono themed-transition"
                        >
                          [{row.b}]
                        </span>
                      </div>
                    </td>

                    <td className="px-4 py-2.5 text-right font-mono text-xs">
                      <span
                        style={{ color: "var(--accent)" }}
                        className="font-semibold themed-transition"
                      >
                        {row.distKm.toFixed(3)}
                      </span>{" "}
                      <span
                        style={{ color: "var(--text-dim)" }}
                        className="text-[10px] themed-transition"
                      >
                        km
                      </span>
                    </td>

                    <td className="px-4 py-2.5 text-center">
                      {getBadge(risk)}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {selectedPair && (
        <div
          style={{
            borderColor: "var(--panel-border)",
            backgroundColor: "var(--accent-soft)",
            color: "var(--accent)",
          }}
          className="flex items-center justify-between border-t px-4 py-2 font-mono text-[11px] sm:px-5 themed-transition"
        >
          <span>Active target pair locked onto 3D Globe</span>
          <button
            onClick={() => onSelectPair(null)}
            style={{ color: "var(--text-dim)" }}
            className="text-[10px] hover:underline themed-transition"
          >
            Clear Highlight
          </button>
        </div>
      )}
    </div>
  );
}
