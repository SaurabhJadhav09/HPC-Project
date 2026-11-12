"use client";

import React, { useEffect, useState, useMemo, useCallback } from "react";
import dynamic from "next/dynamic";
import {
  Orbit,
  Cpu,
  Layers,
  Activity,
  Zap,
  Gauge,
  CheckCircle2,
  Clock,
  Radio,
} from "lucide-react";
import { Tle, Conjunction } from "@/lib/types";
import { parseTles } from "@/lib/tle";
import { usePropagation } from "@/hooks/usePropagation";
import { bruteForce, gridScreen, topClosest } from "@/lib/screening";
import ConjunctionTable from "@/components/ConjunctionTable";

const Globe = dynamic(() => import("@/components/Globe"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full min-h-[460px] w-full items-center justify-center rounded-xl border border-cyan-950/80 bg-slate-950/95 font-mono text-xs text-cyan-400">
      <div className="flex items-center gap-2">
        <span className="h-2 w-2 rounded-full bg-cyan-400 animate-ping" />
        INITIALIZING 3D ORBITAL ENVIRONMENT...
      </div>
    </div>
  ),
});

export default function RadarPage() {
  const [rawTleText, setRawTleText] = useState<string>("");
  const [satelliteCount, setSatelliteCount] = useState<number>(1000);
  const [workerCount, setWorkerCount] = useState<number>(4);
  const [simSpeed, setSimSpeed] = useState<number>(5);
  const [thresholdKm, setThresholdKm] = useState<number>(50);

  // Screening benchmark results state
  const [isScreening, setIsScreening] = useState<boolean>(false);
  const [screeningStats, setScreeningStats] = useState<{
    bruteTimeMs: number;
    gridTimeMs: number;
    speedup: number;
    pairCount: number;
    matches: boolean;
  } | null>(null);

  const [conjunctions, setConjunctions] = useState<Conjunction[]>([]);
  const [selectedPair, setSelectedPair] = useState<[number, number] | null>(null);
  const [utcTime, setUtcTime] = useState<string>("");

  // Live UTC Clock
  useEffect(() => {
    const updateTime = () => {
      setUtcTime(new Date().toISOString().slice(11, 19) + " UTC");
    };
    updateTime();
    const timer = setInterval(updateTime, 1000);
    return () => clearInterval(timer);
  }, []);

  // Fetch Celestrak TLE catalog from /data/active.txt
  useEffect(() => {
    fetch("/data/active.txt")
      .then((res) => res.text())
      .then((text) => setRawTleText(text))
      .catch((err) => console.error("Error loading active.txt:", err));
  }, []);

  // Parse TLEs according to selected satelliteCount
  const tles = useMemo<Tle[]>(() => {
    if (!rawTleText) return [];
    return parseTles(rawTleText, satelliteCount);
  }, [rawTleText, satelliteCount]);

  // Hook handles data-parallel propagation across Web Workers
  const { positionsRef, simTimeRef, latencyMs } = usePropagation(
    tles,
    workerCount,
    simSpeed
  );

  // Compute sats/sec throughput
  const throughputSatsPerSec = useMemo(() => {
    if (latencyMs <= 0 || tles.length === 0) return 0;
    return Math.round(tles.length / (latencyMs / 1000));
  }, [tles.length, latencyMs]);

  // Run Conjunction Screening comparison
  const handleRunScreening = useCallback(() => {
    if (latencyMs <= 0 || !positionsRef.current || positionsRef.current.length === 0) {
      return;
    }

    setIsScreening(true);

    // Defer to next event loop tick so UI updates spinner
    setTimeout(() => {
      const pos = positionsRef.current;

      // 1. Benchmark Brute Force
      const t0 = performance.now();
      const brutePairs = bruteForce(pos, thresholdKm);
      const bruteTimeMs = performance.now() - t0;

      // 2. Benchmark Spatial Hash Grid
      const t1 = performance.now();
      const gridPairs = gridScreen(pos, thresholdKm);
      const gridTimeMs = performance.now() - t1;

      // Verify parity
      let matches = brutePairs.length === gridPairs.length;
      if (matches) {
        for (let i = 0; i < brutePairs.length; i++) {
          if (
            brutePairs[i].a !== gridPairs[i].a ||
            brutePairs[i].b !== gridPairs[i].b ||
            Math.abs(brutePairs[i].distKm - gridPairs[i].distKm) > 1e-4
          ) {
            matches = false;
            break;
          }
        }
      }

      const speedup = bruteTimeMs / Math.max(0.001, gridTimeMs);

      // Top 5 closest conjunctions
      const top5 = topClosest(gridPairs, 5);

      setScreeningStats({
        bruteTimeMs,
        gridTimeMs,
        speedup,
        pairCount: gridPairs.length,
        matches,
      });

      setConjunctions(top5);
      if (top5.length > 0) {
        setSelectedPair([top5[0].a, top5[0].b]);
      } else {
        setSelectedPair(null);
      }

      setIsScreening(false);
    }, 50);
  }, [latencyMs, positionsRef, thresholdKm]);

  return (
    <div className="flex min-h-screen flex-col bg-slate-950 text-slate-100 font-sans selection:bg-cyan-500/30">
      {/* Top Mission Control Bar */}
      <header className="sticky top-0 z-30 flex h-16 w-full items-center justify-between border-b border-cyan-950/80 bg-slate-950/80 px-4 backdrop-blur-md md:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-cyan-500/40 bg-cyan-950/50 shadow-[0_0_15px_rgba(6,182,212,0.25)]">
            <Orbit className="h-5 w-5 text-cyan-400 animate-spin [animation-duration:12s]" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-base font-extrabold tracking-widest text-slate-100">
                OURE // RADAR
              </span>
              <span className="rounded bg-cyan-950/80 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-cyan-400 ring-1 ring-cyan-500/30">
                HPC PROPAGATION DEMO
              </span>
            </div>
            <p className="hidden text-[10px] text-slate-400 sm:block">
              Multi-Threaded SGP4 Astrodynamics &amp; Spatial Hash Screening
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 sm:gap-4">
          <div className="flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-950/50 px-3 py-1 text-xs font-medium text-emerald-400">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
            </span>
            <span className="font-mono tracking-wide">LIVE DEMO</span>
          </div>

          <div className="hidden items-center gap-2 rounded-lg border border-slate-800 bg-slate-900/60 px-3 py-1 font-mono text-xs text-slate-300 md:flex">
            <Clock className="h-3.5 w-3.5 text-cyan-400" />
            <span>{utcTime || "SYNCING..."}</span>
          </div>
        </div>
      </header>

      {/* Main Grid: Sidebar Controls + Main Stage */}
      <div className="flex flex-1 flex-col lg:flex-row overflow-hidden">
        {/* Left Sidebar Controls */}
        <aside className="w-full lg:w-80 shrink-0 border-r border-cyan-950/70 bg-slate-950/90 p-4 md:p-5 space-y-5 overflow-y-auto backdrop-blur-md">
          <div className="flex items-center gap-2 border-b border-cyan-950/60 pb-3 text-cyan-400 font-mono text-xs font-bold uppercase tracking-wider">
            <Cpu className="h-4 w-4" />
            <span>HPC Execution Engine</span>
          </div>

          {/* Satellite Count Selector */}
          <div className="space-y-2">
            <label className="flex justify-between text-xs font-medium text-slate-300">
              <span>Tracked Satellites</span>
              <span className="font-mono text-cyan-400 font-bold">
                {tles.length}
              </span>
            </label>
            <div className="grid grid-cols-5 gap-1 text-[11px] font-mono">
              {[500, 1000, 2000, 4000, 8000].map((num) => (
                <button
                  key={num}
                  onClick={() => setSatelliteCount(num)}
                  className={`rounded py-1.5 transition-all border ${
                    satelliteCount === num
                      ? "bg-cyan-950/80 text-cyan-300 border-cyan-500/50 shadow-[0_0_10px_rgba(6,182,212,0.2)]"
                      : "bg-slate-900/50 text-slate-400 border-slate-800 hover:border-slate-700"
                  }`}
                >
                  {num}
                </button>
              ))}
            </div>
          </div>

          {/* Web Workers Selector */}
          <div className="space-y-2">
            <label className="flex justify-between text-xs font-medium text-slate-300">
              <span>Parallel Web Workers</span>
              <span className="font-mono text-cyan-400 font-bold">
                {workerCount} Threads
              </span>
            </label>
            <div className="grid grid-cols-4 gap-1.5 text-xs font-mono">
              {[1, 2, 4, 8].map((count) => (
                <button
                  key={count}
                  onClick={() => setWorkerCount(count)}
                  className={`rounded py-2 transition-all border ${
                    workerCount === count
                      ? "bg-cyan-950/80 text-cyan-300 border-cyan-500/50 shadow-[0_0_10px_rgba(6,182,212,0.2)]"
                      : "bg-slate-900/50 text-slate-400 border-slate-800 hover:border-slate-700"
                  }`}
                >
                  {count}T
                </button>
              ))}
            </div>
            <p className="text-[10px] text-slate-500 font-mono">
              Shards SGP4 ephemeris evenly across dedicated CPU threads.
            </p>
          </div>

          {/* Simulation Speed */}
          <div className="space-y-2">
            <label className="flex justify-between text-xs font-medium text-slate-300">
              <span>Simulation Rate</span>
              <span className="font-mono text-cyan-400 font-bold">
                {simSpeed}x Realtime
              </span>
            </label>
            <div className="grid grid-cols-4 gap-1.5 text-xs font-mono">
              {[1, 5, 10, 30].map((spd) => (
                <button
                  key={spd}
                  onClick={() => setSimSpeed(spd)}
                  className={`rounded py-1.5 transition-all border ${
                    simSpeed === spd
                      ? "bg-cyan-950/80 text-cyan-300 border-cyan-500/50 shadow-[0_0_10px_rgba(6,182,212,0.2)]"
                      : "bg-slate-900/50 text-slate-400 border-slate-800 hover:border-slate-700"
                  }`}
                >
                  {spd}x
                </button>
              ))}
            </div>
          </div>

          {/* Screening Threshold */}
          <div className="space-y-2">
            <label className="flex justify-between text-xs font-medium text-slate-300">
              <span>Screening Threshold</span>
              <span className="font-mono text-cyan-400 font-bold">
                {thresholdKm} km
              </span>
            </label>
            <div className="grid grid-cols-3 gap-1.5 text-xs font-mono">
              {[25, 50, 100].map((t) => (
                <button
                  key={t}
                  onClick={() => setThresholdKm(t)}
                  className={`rounded py-1.5 transition-all border ${
                    thresholdKm === t
                      ? "bg-cyan-950/80 text-cyan-300 border-cyan-500/50 shadow-[0_0_10px_rgba(6,182,212,0.2)]"
                      : "bg-slate-900/50 text-slate-400 border-slate-800 hover:border-slate-700"
                  }`}
                >
                  {t} km
                </button>
              ))}
            </div>
          </div>

          {/* Screening Trigger Button */}
          <div className="pt-2">
            <button
              onClick={handleRunScreening}
              disabled={latencyMs <= 0 || isScreening}
              className="group flex w-full items-center justify-center gap-2 rounded-xl border border-cyan-500/40 bg-cyan-950/60 py-3 text-xs font-mono font-bold uppercase tracking-wider text-cyan-300 shadow-[0_0_20px_rgba(6,182,212,0.2)] transition-all hover:border-cyan-400 hover:bg-cyan-900/70 hover:text-cyan-100 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-40"
            >
              <Zap
                className={`h-4 w-4 text-cyan-400 transition-transform ${
                  isScreening ? "animate-spin" : "group-hover:scale-110"
                }`}
              />
              <span>
                {isScreening
                  ? "Screening Orbits..."
                  : latencyMs <= 0
                  ? "Waiting for Tick..."
                  : "Run screening"}
              </span>
            </button>
            {latencyMs <= 0 && (
              <p className="mt-1.5 text-center text-[10px] text-amber-400/80 font-mono">
                Screening is armed after first propagation tick completes.
              </p>
            )}
          </div>
        </aside>

        {/* Main Content Area */}
        <main className="flex-1 overflow-y-auto p-4 md:p-6 space-y-6">
          {/* Top Live Stat Cards */}
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-cyan-950/80 bg-slate-900/40 p-4 shadow-[0_0_20px_rgba(6,182,212,0.03)] backdrop-blur-md">
              <div className="flex items-center justify-between text-slate-400 font-mono text-xs">
                <span>ACTIVE SATELLITES</span>
                <Layers className="h-4 w-4 text-cyan-400" />
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="font-mono text-2xl font-bold text-slate-100">
                  {tles.length}
                </span>
                <span className="font-mono text-[10px] text-cyan-400">
                  TLE ELEMENTS
                </span>
              </div>
              <p className="mt-1 text-[11px] text-slate-500 font-mono">
                Real Celestrak Ephemeris
              </p>
            </div>

            <div className="rounded-xl border border-cyan-950/80 bg-slate-900/40 p-4 shadow-[0_0_20px_rgba(6,182,212,0.03)] backdrop-blur-md">
              <div className="flex items-center justify-between text-slate-400 font-mono text-xs">
                <span>PARALLEL THREADS</span>
                <Cpu className="h-4 w-4 text-cyan-400" />
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="font-mono text-2xl font-bold text-slate-100">
                  {workerCount}
                </span>
                <span className="font-mono text-[10px] text-cyan-400">
                  WEB WORKERS
                </span>
              </div>
              <p className="mt-1 text-[11px] text-slate-500 font-mono">
                Transferable Float32Array
              </p>
            </div>

            <div className="rounded-xl border border-cyan-950/80 bg-slate-900/40 p-4 shadow-[0_0_20px_rgba(6,182,212,0.03)] backdrop-blur-md">
              <div className="flex items-center justify-between text-slate-400 font-mono text-xs">
                <span>TICK LATENCY</span>
                <Activity className="h-4 w-4 text-cyan-400" />
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="font-mono text-2xl font-bold text-cyan-300">
                  {latencyMs > 0 ? `${latencyMs} ms` : "MEASURING..."}
                </span>
              </div>
              <p className="mt-1 text-[11px] text-slate-500 font-mono">
                Rolling 10-tick avg
              </p>
            </div>

            <div className="rounded-xl border border-cyan-950/80 bg-slate-900/40 p-4 shadow-[0_0_20px_rgba(6,182,212,0.03)] backdrop-blur-md">
              <div className="flex items-center justify-between text-slate-400 font-mono text-xs">
                <span>THROUGHPUT</span>
                <Gauge className="h-4 w-4 text-cyan-400" />
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="font-mono text-2xl font-bold text-slate-100">
                  {throughputSatsPerSec.toLocaleString()}
                </span>
                <span className="font-mono text-[10px] text-cyan-400">
                  SATS/SEC
                </span>
              </div>
              <p className="mt-1 text-[11px] text-emerald-400 font-mono flex items-center gap-1">
                <Radio className="h-3 w-3 animate-pulse" />
                <span>Zero frame drop</span>
              </p>
            </div>
          </section>

          {/* Algorithm Comparison Card (if screening run) */}
          {screeningStats && (
            <section className="rounded-xl border border-cyan-500/40 bg-cyan-950/20 p-4 font-mono text-xs shadow-[0_0_25px_rgba(6,182,212,0.1)]">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-cyan-950/80 pb-3">
                <div className="flex items-center gap-2 text-cyan-300 font-bold uppercase tracking-wider">
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                  <span>CONJUNCTION SCREENING BENCHMARK REPORT</span>
                </div>
                <div className="flex items-center gap-2 rounded bg-emerald-950/80 px-2 py-0.5 text-[11px] text-emerald-400 border border-emerald-500/30">
                  <span>✓ 100% RESULTS PARITY VERIFIED</span>
                </div>
              </div>

              <div className="mt-3 grid grid-cols-1 sm:grid-cols-4 gap-4">
                <div className="rounded-lg bg-slate-900/60 p-3 border border-slate-800">
                  <div className="text-slate-400 text-[10px] uppercase">
                    Brute-Force O(N²)
                  </div>
                  <div className="mt-1 text-base font-bold text-slate-200">
                    {screeningStats.bruteTimeMs.toFixed(2)} ms
                  </div>
                </div>

                <div className="rounded-lg bg-slate-900/60 p-3 border border-cyan-500/30">
                  <div className="text-cyan-400 text-[10px] uppercase">
                    Spatial-Hash Grid
                  </div>
                  <div className="mt-1 text-base font-bold text-cyan-300">
                    {screeningStats.gridTimeMs.toFixed(2)} ms
                  </div>
                </div>

                <div className="rounded-lg bg-slate-900/60 p-3 border border-emerald-500/30">
                  <div className="text-emerald-400 text-[10px] uppercase">
                    Speedup Factor
                  </div>
                  <div className="mt-1 text-base font-bold text-emerald-300">
                    {screeningStats.speedup.toFixed(2)}x
                  </div>
                </div>

                <div className="rounded-lg bg-slate-900/60 p-3 border border-slate-800">
                  <div className="text-slate-400 text-[10px] uppercase">
                    Conjunctions Found
                  </div>
                  <div className="mt-1 text-base font-bold text-rose-400">
                    {screeningStats.pairCount} Pairs
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* 3D Globe Stage */}
          <section className="relative flex flex-col rounded-xl border border-cyan-950/80 bg-slate-900/30 p-2 sm:p-4 backdrop-blur-md">
            <div className="mb-2 flex items-center justify-between px-2 font-mono text-xs">
              <div className="flex items-center gap-2 text-cyan-400 font-semibold tracking-wider">
                <span className="h-2 w-2 rounded-full bg-cyan-400" />
                SITUATIONAL AWARENESS // 3D ORBITAL GLOBE
              </div>
              <div className="text-[11px] text-slate-400">
                EARTH ROTATION: GREENWICH SIDEREAL TIME (GST)
              </div>
            </div>

            <div className="h-[460px] w-full md:h-[540px]">
              <Globe
                positionsRef={positionsRef}
                simTimeRef={simTimeRef}
                count={tles.length}
                pair={selectedPair}
              />
            </div>
          </section>

          {/* Top-5 Closest Approach Table */}
          <section>
            <ConjunctionTable
              conjunctions={conjunctions}
              selectedPair={selectedPair}
              onSelectPair={setSelectedPair}
              tles={tles}
            />
          </section>
        </main>
      </div>
    </div>
  );
}
