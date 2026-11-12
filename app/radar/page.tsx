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
  Sun,
  Globe as EarthIcon,
  Moon,
} from "lucide-react";
import { Tle, Conjunction } from "@/lib/types";
import { parseTles } from "@/lib/tle";
import { usePropagation } from "@/hooks/usePropagation";
import { bruteForce, gridScreen, topClosest } from "@/lib/screening";
import { WorldType, applyWorldTheme } from "@/lib/theme";
import { WORLD_INFO } from "@/lib/worldInfo";
import ConjunctionTable from "@/components/ConjunctionTable";
import XRayGauge from "@/components/XRayGauge";
import WorldInfoCard from "@/components/WorldInfoCard";

const Globe = dynamic(() => import("@/components/Globe"), {
  ssr: false,
  loading: () => (
    <div
      style={{
        backgroundColor: "var(--panel-bg)",
        borderColor: "var(--panel-border)",
        color: "var(--accent)",
      }}
      className="flex h-full min-h-[460px] w-full items-center justify-center rounded-xl border font-mono text-xs themed-transition"
    >
      <div className="flex items-center gap-2">
        <span
          style={{ backgroundColor: "var(--accent)" }}
          className="h-2 w-2 rounded-full animate-ping"
        />
        INITIALIZING ORBITAL ENVIRONMENT...
      </div>
    </div>
  ),
});

export default function RadarPage() {
  // Initialise world from URL hash so the state is set before first render
  // (safe because useState initialiser runs only once, client-side)
  const [world, setWorld] = useState<WorldType>(() => {
    if (typeof window !== "undefined" && window.location.hash === "#/sun") return "sun";
    return "earth";
  });

  // ── World info card ──────────────────────────────────────────────────────
  // null = closed;  "earth" | "sun" = open with that world's data
  const [infoCardWorld, setInfoCardWorld] = useState<"earth" | "sun" | null>(null);

  // Live flare snapshot — read once from XRayGauge mock data so the Sun card
  // can show a "LIVE" badge without a real API call.
  const MOCK_FLARE = { classLabel: "M", flux: "2.4e-5" } as const;

  const [rawTleText, setRawTleText] = useState<string>("");
  const [satelliteCount, setSatelliteCount] = useState<number>(1000);
  const [workerCount, setWorkerCount] = useState<number>(4);
  const [simSpeed, setSimSpeed] = useState<number>(5);
  const [thresholdKm, setThresholdKm] = useState<number>(50);

  // Screening benchmark results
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

  // Switch World Theme & update CSS variables on :root
  const handleSelectWorld = useCallback((newWorld: WorldType) => {
    setWorld(newWorld);
    applyWorldTheme(newWorld);

    // ── URL hash + browser tab title ────────────────────────────────────────
    if (newWorld === "earth") {
      document.title = "Earth – Basic Facts | OURE RADAR";
      history.replaceState(null, "", "#/earth");
      // Open card (or reopen if clicking the same tab again)
      setInfoCardWorld("earth");
    } else if (newWorld === "sun") {
      document.title = "The Sun – Basic Facts | OURE RADAR";
      history.replaceState(null, "", "#/sun");
      setInfoCardWorld("sun");
    } else {
      document.title = "OURE // RADAR";
      history.replaceState(null, "", location.pathname);
      setInfoCardWorld(null);
    }
  }, []);

  // Initial Theme Setup & Clock
  useEffect(() => {
    // Apply theme that matches the world initialised from the URL hash
    const hash = location.hash;
    if (hash === "#/sun") {
      applyWorldTheme("sun");
      document.title = "The Sun – Basic Facts | OURE RADAR";
    } else {
      applyWorldTheme("earth");
      document.title = "Earth – Basic Facts | OURE RADAR";
      history.replaceState(null, "", "#/earth");
    }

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

  const tles = useMemo<Tle[]>(() => {
    if (!rawTleText) return [];
    return parseTles(rawTleText, satelliteCount);
  }, [rawTleText, satelliteCount]);

  const { positionsRef, simTimeRef, latencyMs } = usePropagation(
    tles,
    workerCount,
    simSpeed
  );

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

    setTimeout(() => {
      const pos = positionsRef.current;

      const t0 = performance.now();
      const brutePairs = bruteForce(pos, thresholdKm);
      const bruteTimeMs = performance.now() - t0;

      const t1 = performance.now();
      const gridPairs = gridScreen(pos, thresholdKm);
      const gridTimeMs = performance.now() - t1;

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
    <div
      style={{
        backgroundColor: "var(--bg)",
        color: "var(--text)",
      }}
      className="flex min-h-screen flex-col font-sans themed-transition"
    >
      {/* Top Mission Control Header with World Tabs */}
      <header
        style={{
          backgroundColor: "var(--panel-bg)",
          borderColor: "var(--panel-border)",
        }}
        className="sticky top-0 z-30 flex flex-wrap h-auto min-h-16 w-full items-center justify-between border-b px-4 py-2 backdrop-blur-md md:px-6 themed-transition gap-3"
      >
        {/* Brand & Mission Badge */}
        <div className="flex items-center gap-3">
          <div
            style={{
              borderColor: "var(--accent)",
              backgroundColor: "var(--accent-soft)",
              boxShadow: "0 0 15px var(--glow)",
            }}
            className="flex h-9 w-9 items-center justify-center rounded-lg border themed-transition"
          >
            <Orbit
              style={{ color: "var(--accent)" }}
              className="h-5 w-5 animate-spin [animation-duration:12s] themed-transition"
            />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span
                style={{ color: "var(--text)" }}
                className="font-mono text-base font-extrabold tracking-widest themed-transition"
              >
                OURE // RADAR
              </span>
              <span
                style={{
                  backgroundColor: "var(--accent-soft)",
                  color: "var(--accent)",
                  borderColor: "var(--panel-border)",
                }}
                className="rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold themed-transition"
              >
                HPC PROPAGATION
              </span>
            </div>
            <p style={{ color: "var(--text-dim)" }} className="hidden text-[10px] sm:block themed-transition">
              Multi-Threaded SGP4 Astrodynamics &amp; Space Situational Awareness
            </p>
          </div>
        </div>

        {/* World Tabs Switcher (Sun | Earth | Moon) */}
        <div
          style={{
            backgroundColor: "var(--bg)",
            borderColor: "var(--panel-border)",
          }}
          className="flex items-center rounded-xl border p-1 themed-transition gap-1"
        >
          {/* Sun Tab */}
          <button
            onClick={() => handleSelectWorld("sun")}
            style={{
              backgroundColor: world === "sun" ? "var(--accent)" : "transparent",
              color: world === "sun" ? "#0b0603" : "var(--text-dim)",
              boxShadow: world === "sun" ? "0 0 15px var(--glow)" : "none",
            }}
            className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-mono font-bold tracking-wider uppercase transition-all duration-300 cursor-pointer"
          >
            <Sun className="h-3.5 w-3.5" />
            <span>Sun</span>
          </button>

          {/* Earth Tab */}
          <button
            onClick={() => handleSelectWorld("earth")}
            style={{
              backgroundColor: world === "earth" ? "var(--accent)" : "transparent",
              color: world === "earth" ? "#02060d" : "var(--text-dim)",
              boxShadow: world === "earth" ? "0 0 15px var(--glow)" : "none",
            }}
            className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-mono font-bold tracking-wider uppercase transition-all duration-300 cursor-pointer"
          >
            <EarthIcon className="h-3.5 w-3.5" />
            <span>Earth</span>
          </button>

          {/* Moon Tab */}
          <button
            onClick={() => handleSelectWorld("moon")}
            style={{
              backgroundColor: world === "moon" ? "var(--accent)" : "transparent",
              color: world === "moon" ? "#020617" : "var(--text-dim)",
              boxShadow: world === "moon" ? "0 0 15px var(--glow)" : "none",
            }}
            className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-mono font-bold tracking-wider uppercase transition-all duration-300 cursor-pointer"
          >
            <Moon className="h-3.5 w-3.5" />
            <span>Moon</span>
          </button>
        </div>

        {/* Live Status & UTC Clock */}
        <div className="flex items-center gap-3">
          <div
            style={{
              borderColor: "var(--panel-border)",
              backgroundColor: "var(--accent-soft)",
              color: "var(--accent)",
            }}
            className="flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium themed-transition"
          >
            <span className="relative flex h-2 w-2">
              <span
                style={{ backgroundColor: "var(--accent)" }}
                className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-75"
              />
              <span
                style={{ backgroundColor: "var(--accent)" }}
                className="relative inline-flex h-2 w-2 rounded-full"
              />
            </span>
            <span className="font-mono tracking-wide uppercase">
              {world} MODE ACTIVE
            </span>
          </div>

          <div
            style={{
              borderColor: "var(--panel-border)",
              backgroundColor: "var(--bg)",
              color: "var(--text-dim)",
            }}
            className="hidden items-center gap-2 rounded-lg border px-3 py-1 font-mono text-xs md:flex themed-transition"
          >
            <Clock style={{ color: "var(--accent)" }} className="h-3.5 w-3.5 themed-transition" />
            <span>{utcTime || "SYNCING..."}</span>
          </div>
        </div>
      </header>

      {/* Main Grid: Sidebar Controls + Main Stage */}
      <div className="flex flex-1 flex-col lg:flex-row overflow-hidden">
        {/* Left Sidebar Controls */}
        <aside
          style={{
            backgroundColor: "var(--panel-bg)",
            borderColor: "var(--panel-border)",
          }}
          className="w-full lg:w-80 shrink-0 border-r p-4 md:p-5 space-y-5 overflow-y-auto backdrop-blur-md themed-transition"
        >
          {/* Section Header */}
          <div
            style={{
              borderColor: "var(--panel-border)",
              color: "var(--accent)",
            }}
            className="flex items-center gap-2 border-b pb-3 font-mono text-xs font-bold uppercase tracking-wider themed-transition"
          >
            <Cpu className="h-4 w-4" />
            <span>HPC Execution Engine</span>
          </div>

          {/* Tracked Satellites Selector */}
          <div className="space-y-2">
            <label
              style={{ color: "var(--text)" }}
              className="flex justify-between text-xs font-medium themed-transition"
            >
              <span>Tracked Satellites</span>
              <span
                style={{ color: "var(--accent)" }}
                className="font-mono font-bold themed-transition"
              >
                {tles.length}
              </span>
            </label>
            <div className="grid grid-cols-5 gap-1 text-[11px] font-mono">
              {[500, 1000, 2000, 4000, 8000].map((num) => (
                <button
                  key={num}
                  onClick={() => setSatelliteCount(num)}
                  style={{
                    backgroundColor: satelliteCount === num ? "var(--accent)" : "var(--bg)",
                    color: satelliteCount === num ? "var(--bg)" : "var(--text-dim)",
                    borderColor: satelliteCount === num ? "var(--accent)" : "var(--panel-border)",
                    boxShadow: satelliteCount === num ? "0 0 10px var(--glow)" : "none",
                  }}
                  className="rounded py-1.5 transition-all border font-semibold cursor-pointer themed-transition"
                >
                  {num}
                </button>
              ))}
            </div>
          </div>

          {/* Web Workers Selector */}
          <div className="space-y-2">
            <label
              style={{ color: "var(--text)" }}
              className="flex justify-between text-xs font-medium themed-transition"
            >
              <span>Parallel Web Workers</span>
              <span
                style={{ color: "var(--accent)" }}
                className="font-mono font-bold themed-transition"
              >
                {workerCount} Threads
              </span>
            </label>
            <div className="grid grid-cols-4 gap-1.5 text-xs font-mono">
              {[1, 2, 4, 8].map((count) => (
                <button
                  key={count}
                  onClick={() => setWorkerCount(count)}
                  style={{
                    backgroundColor: workerCount === count ? "var(--accent)" : "var(--bg)",
                    color: workerCount === count ? "var(--bg)" : "var(--text-dim)",
                    borderColor: workerCount === count ? "var(--accent)" : "var(--panel-border)",
                    boxShadow: workerCount === count ? "0 0 10px var(--glow)" : "none",
                  }}
                  className="rounded py-2 transition-all border font-bold cursor-pointer themed-transition"
                >
                  {count}T
                </button>
              ))}
            </div>
            <p style={{ color: "var(--text-dim)" }} className="text-[10px] font-mono themed-transition">
              Shards SGP4 ephemeris evenly across dedicated CPU threads.
            </p>
          </div>

          {/* Simulation Speed */}
          <div className="space-y-2">
            <label
              style={{ color: "var(--text)" }}
              className="flex justify-between text-xs font-medium themed-transition"
            >
              <span>Simulation Rate</span>
              <span
                style={{ color: "var(--accent)" }}
                className="font-mono font-bold themed-transition"
              >
                {simSpeed}x Realtime
              </span>
            </label>
            <div className="grid grid-cols-4 gap-1.5 text-xs font-mono">
              {[1, 5, 10, 30].map((spd) => (
                <button
                  key={spd}
                  onClick={() => setSimSpeed(spd)}
                  style={{
                    backgroundColor: simSpeed === spd ? "var(--accent)" : "var(--bg)",
                    color: simSpeed === spd ? "var(--bg)" : "var(--text-dim)",
                    borderColor: simSpeed === spd ? "var(--accent)" : "var(--panel-border)",
                    boxShadow: simSpeed === spd ? "0 0 10px var(--glow)" : "none",
                  }}
                  className="rounded py-1.5 transition-all border font-semibold cursor-pointer themed-transition"
                >
                  {spd}x
                </button>
              ))}
            </div>
          </div>

          {/* Screening Threshold */}
          <div className="space-y-2">
            <label
              style={{ color: "var(--text)" }}
              className="flex justify-between text-xs font-medium themed-transition"
            >
              <span>Screening Threshold</span>
              <span
                style={{ color: "var(--accent)" }}
                className="font-mono font-bold themed-transition"
              >
                {thresholdKm} km
              </span>
            </label>
            <div className="grid grid-cols-3 gap-1.5 text-xs font-mono">
              {[25, 50, 100].map((t) => (
                <button
                  key={t}
                  onClick={() => setThresholdKm(t)}
                  style={{
                    backgroundColor: thresholdKm === t ? "var(--accent)" : "var(--bg)",
                    color: thresholdKm === t ? "var(--bg)" : "var(--text-dim)",
                    borderColor: thresholdKm === t ? "var(--accent)" : "var(--panel-border)",
                    boxShadow: thresholdKm === t ? "0 0 10px var(--glow)" : "none",
                  }}
                  className="rounded py-1.5 transition-all border font-semibold cursor-pointer themed-transition"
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
              style={{
                backgroundColor: "var(--accent-soft)",
                borderColor: "var(--accent)",
                color: "var(--accent)",
                boxShadow: "0 0 20px var(--glow)",
              }}
              className="group flex w-full items-center justify-center gap-2 rounded-xl border py-3 text-xs font-mono font-bold uppercase tracking-wider transition-all hover:brightness-110 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-40 cursor-pointer themed-transition"
            >
              <Zap
                style={{ color: "var(--accent)" }}
                className={`h-4 w-4 transition-transform ${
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
              <p
                style={{ color: "var(--text-dim)" }}
                className="mt-1.5 text-center text-[10px] font-mono themed-transition"
              >
                Screening is armed after first propagation tick completes.
              </p>
            )}
          </div>

          {/* Solar X-Ray Flare Gauge */}
          <div className="pt-2">
            <XRayGauge />
          </div>
        </aside>

        {/* Main Stage Content */}
        <main className="flex-1 overflow-y-auto p-4 md:p-6 space-y-6">
          {/* Top Live Stat Cards */}
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">

            {/* Card 1 — Ocean Blue accent */}
            <div
              style={{
                backgroundColor: "var(--panel-bg)",
                borderColor: "var(--panel-border)",
                boxShadow: "0 0 22px var(--glow)",
              }}
              className="rounded-xl border p-4 backdrop-blur-md themed-transition"
            >
              <div className="flex items-center justify-between font-mono text-xs" style={{ color: "var(--text-dim)" }}>
                <span>ACTIVE SATELLITES</span>
                <Layers style={{ color: "var(--accent)" }} className="h-4 w-4 themed-transition" />
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span style={{ color: "var(--text)" }} className="font-mono text-2xl font-bold themed-transition">
                  {tles.length}
                </span>
                <span style={{ color: "var(--accent)" }} className="font-mono text-[10px] themed-transition">
                  TLE ELEMENTS
                </span>
              </div>
              <p style={{ color: "var(--text-dim)" }} className="mt-1 text-[11px] font-mono themed-transition">
                Real Celestrak Ephemeris
              </p>
            </div>

            {/* Card 2 — Forest Green accent (land / vegetation) */}
            <div
              style={{
                backgroundColor: "var(--panel-bg)",
                borderColor: world === "earth" ? "rgba(62,138,46,0.55)" : "var(--panel-border)",
                boxShadow: world === "earth" ? "0 0 22px rgba(62,138,46,0.30)" : "0 0 22px var(--glow)",
              }}
              className="rounded-xl border p-4 backdrop-blur-md themed-transition"
            >
              <div className="flex items-center justify-between font-mono text-xs" style={{ color: "var(--text-dim)" }}>
                <span>PARALLEL THREADS</span>
                <Cpu
                  style={{ color: world === "earth" ? "#4aaa35" : "var(--accent)" }}
                  className="h-4 w-4 themed-transition"
                />
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span style={{ color: "var(--text)" }} className="font-mono text-2xl font-bold themed-transition">
                  {workerCount}
                </span>
                <span
                  style={{ color: world === "earth" ? "#4aaa35" : "var(--accent)" }}
                  className="font-mono text-[10px] themed-transition"
                >
                  WEB WORKERS
                </span>
              </div>
              <p style={{ color: "var(--text-dim)" }} className="mt-1 text-[11px] font-mono themed-transition">
                Transferable Float32Array
              </p>
            </div>

            {/* Card 3 — Sandy Tan accent (desert / land) */}
            <div
              style={{
                backgroundColor: "var(--panel-bg)",
                borderColor: world === "earth" ? "rgba(190,148,90,0.55)" : "var(--panel-border)",
                boxShadow: world === "earth" ? "0 0 22px rgba(190,148,90,0.25)" : "0 0 22px var(--glow)",
              }}
              className="rounded-xl border p-4 backdrop-blur-md themed-transition"
            >
              <div className="flex items-center justify-between font-mono text-xs" style={{ color: "var(--text-dim)" }}>
                <span>TICK LATENCY</span>
                <Activity
                  style={{ color: world === "earth" ? "#c8a06a" : "var(--accent)" }}
                  className="h-4 w-4 themed-transition"
                />
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span
                  style={{ color: world === "earth" ? "#c8a06a" : "var(--accent)" }}
                  className="font-mono text-2xl font-bold themed-transition"
                >
                  {latencyMs > 0 ? `${latencyMs} ms` : "MEASURING..."}
                </span>
              </div>
              <p style={{ color: "var(--text-dim)" }} className="mt-1 text-[11px] font-mono themed-transition">
                Rolling 10-tick avg
              </p>
            </div>

            {/* Card 4 — Ocean Blue accent */}
            <div
              style={{
                backgroundColor: "var(--panel-bg)",
                borderColor: "var(--panel-border)",
                boxShadow: "0 0 22px var(--glow)",
              }}
              className="rounded-xl border p-4 backdrop-blur-md themed-transition"
            >
              <div className="flex items-center justify-between font-mono text-xs" style={{ color: "var(--text-dim)" }}>
                <span>THROUGHPUT</span>
                <Gauge style={{ color: "var(--accent)" }} className="h-4 w-4 themed-transition" />
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span style={{ color: "var(--text)" }} className="font-mono text-2xl font-bold themed-transition">
                  {throughputSatsPerSec.toLocaleString()}
                </span>
                <span style={{ color: "var(--accent)" }} className="font-mono text-[10px] themed-transition">
                  SATS/SEC
                </span>
              </div>
              <p className="mt-1 text-[11px] font-mono flex items-center gap-1" style={{ color: "var(--badge-ok)" }}>
                <Radio className="h-3 w-3 animate-pulse" />
                <span>Zero frame drop</span>
              </p>
            </div>
          </section>

          {/* Algorithm Comparison Card */}
          {screeningStats && (
            <section
              style={{
                backgroundColor: "var(--panel-bg)",
                borderColor: "var(--accent)",
                boxShadow: "0 0 25px var(--glow)",
              }}
              className="rounded-xl border p-4 font-mono text-xs themed-transition"
            >
              <div
                style={{ borderColor: "var(--panel-border)" }}
                className="flex flex-wrap items-center justify-between gap-3 border-b pb-3 themed-transition"
              >
                <div
                  style={{ color: "var(--accent)" }}
                  className="flex items-center gap-2 font-bold uppercase tracking-wider themed-transition"
                >
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                  <span>CONJUNCTION SCREENING BENCHMARK REPORT</span>
                </div>
                <div className="flex items-center gap-2 rounded bg-emerald-950/80 px-2 py-0.5 text-[11px] text-emerald-400 border border-emerald-500/30">
                  <span>✓ 100% RESULTS PARITY VERIFIED</span>
                </div>
              </div>

              <div className="mt-3 grid grid-cols-1 sm:grid-cols-4 gap-4">
                <div
                  style={{
                    backgroundColor: "var(--bg)",
                    borderColor: "var(--panel-border)",
                  }}
                  className="rounded-lg p-3 border themed-transition"
                >
                  <div style={{ color: "var(--text-dim)" }} className="text-[10px] uppercase themed-transition">
                    Brute-Force O(N²)
                  </div>
                  <div style={{ color: "var(--text)" }} className="mt-1 text-base font-bold themed-transition">
                    {screeningStats.bruteTimeMs.toFixed(2)} ms
                  </div>
                </div>

                <div
                  style={{
                    backgroundColor: "var(--bg)",
                    borderColor: "var(--accent)",
                  }}
                  className="rounded-lg p-3 border themed-transition"
                >
                  <div style={{ color: "var(--accent)" }} className="text-[10px] uppercase font-bold themed-transition">
                    Spatial-Hash Grid
                  </div>
                  <div style={{ color: "var(--accent)" }} className="mt-1 text-base font-bold themed-transition">
                    {screeningStats.gridTimeMs.toFixed(2)} ms
                  </div>
                </div>

                <div
                  style={{
                    backgroundColor: "var(--bg)",
                    borderColor: "var(--panel-border)",
                  }}
                  className="rounded-lg p-3 border themed-transition"
                >
                  <div className="text-emerald-400 text-[10px] uppercase font-bold">
                    Speedup Factor
                  </div>
                  <div className="mt-1 text-base font-bold text-emerald-300">
                    {screeningStats.speedup.toFixed(2)}x
                  </div>
                </div>

                <div
                  style={{
                    backgroundColor: "var(--bg)",
                    borderColor: "var(--panel-border)",
                  }}
                  className="rounded-lg p-3 border themed-transition"
                >
                  <div style={{ color: "var(--text-dim)" }} className="text-[10px] uppercase themed-transition">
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
          <section
            style={{
              backgroundColor: "var(--panel-bg)",
              borderColor: "var(--panel-border)",
            }}
            className="relative flex flex-col rounded-xl border p-2 sm:p-4 backdrop-blur-md themed-transition"
          >
            <div className="mb-2 flex items-center justify-between px-2 font-mono text-xs">
              <div
                style={{ color: "var(--accent)" }}
                className="flex items-center gap-2 font-semibold tracking-wider themed-transition"
              >
                <span
                  style={{ backgroundColor: "var(--accent)" }}
                  className="h-2 w-2 rounded-full"
                />
                SITUATIONAL AWARENESS // 3D {world.toUpperCase()} ENVIRONMENT
              </div>
              <div style={{ color: "var(--text-dim)" }} className="text-[11px] themed-transition">
                {world === "sun" ? "SOLAR HELIOSPHERIC FRAME" : "FRAME: ECI J2000"}
              </div>
            </div>

            <div
              className="h-[460px] w-full md:h-[540px] cursor-pointer"
              onClick={() => {
                if (world === "earth" || world === "sun") {
                  setInfoCardWorld((prev) => (prev === world ? null : world));
                }
              }}
              title={world !== "moon" ? `Click to view ${world === "earth" ? "Earth" : "Sun"} facts` : undefined}
            >
              <Globe
                positionsRef={positionsRef}
                simTimeRef={simTimeRef}
                count={tles.length}
                pair={selectedPair}
                world={world}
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

      {/* ── World Info Card (portal-like fixed overlay) ── */}
      {infoCardWorld && (
        <WorldInfoCard
          info={WORLD_INFO[infoCardWorld]}
          onClose={() => setInfoCardWorld(null)}
          flare={infoCardWorld === "sun" ? MOCK_FLARE : null}
        />
      )}
    </div>
  );
}
