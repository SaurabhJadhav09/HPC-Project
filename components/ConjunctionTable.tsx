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
    <div className="flex flex-col rounded-xl border border-cyan-950/80 bg-slate-900/50 backdrop-blur-md shadow-[0_0_25px_rgba(6,182,212,0.04)]">
      <div className="flex items-center justify-between border-b border-cyan-950/80 px-4 py-3 sm:px-5">
        <div className="flex items-center gap-2">
          <AlertCircle className="h-4 w-4 text-cyan-400" />
          <h3 className="font-mono text-xs font-bold uppercase tracking-wider text-slate-100">
            Top 5 Closest Approaches
          </h3>
        </div>
        <span className="font-mono text-[11px] text-slate-400">
          {conjunctions.length > 0
            ? `${conjunctions.length} ranked pairs`
            : "No active screen"}
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-cyan-950/80 bg-slate-950/50 font-mono text-[10px] uppercase tracking-wider text-slate-400">
              <th className="px-4 py-2 sm:px-5">Sat A</th>
              <th className="px-4 py-2">Sat B</th>
              <th className="px-4 py-2 text-right font-mono">Miss Distance</th>
              <th className="px-4 py-2 text-center">Risk Level</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-cyan-950/40 font-sans">
            {conjunctions.length === 0 ? (
              <tr>
                <td
                  colSpan={4}
                  className="px-4 py-8 text-center font-mono text-xs text-slate-500"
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
                    className={`cursor-pointer transition-all ${
                      isSelected
                        ? "bg-cyan-950/60 ring-1 ring-inset ring-cyan-500/40 font-medium text-slate-100"
                        : "text-slate-300 hover:bg-cyan-950/20"
                    }`}
                  >
                    <td className="px-4 py-2.5 sm:px-5">
                      <div className="flex items-center gap-1.5">
                        <Satellite className="h-3.5 w-3.5 text-cyan-400 shrink-0" />
                        <span className="font-mono text-xs text-cyan-300 truncate max-w-[140px] sm:max-w-[180px]">
                          {nameA}
                        </span>
                        <span className="text-[10px] text-slate-400 font-mono">
                          [{row.a}]
                        </span>
                      </div>
                    </td>

                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-1.5">
                        <Zap className="h-3.5 w-3.5 text-rose-400 shrink-0" />
                        <span className="font-mono text-xs text-slate-300 truncate max-w-[140px] sm:max-w-[180px]">
                          {nameB}
                        </span>
                        <span className="text-[10px] text-slate-400 font-mono">
                          [{row.b}]
                        </span>
                      </div>
                    </td>

                    <td className="px-4 py-2.5 text-right font-mono text-xs">
                      <span className="text-cyan-400 font-semibold">
                        {row.distKm.toFixed(3)}
                      </span>{" "}
                      <span className="text-[10px] text-slate-400">km</span>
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
        <div className="flex items-center justify-between border-t border-cyan-950/80 bg-cyan-950/30 px-4 py-2 font-mono text-[11px] text-cyan-300 sm:px-5">
          <span>Active target pair locked onto 3D Globe</span>
          <button
            onClick={() => onSelectPair(null)}
            className="text-[10px] text-slate-400 hover:text-cyan-300 underline"
          >
            Clear Highlight
          </button>
        </div>
      )}
    </div>
  );
}
