"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  Activity,
  BarChart3,
  Check,
  Clipboard,
  Cpu,
  Download,
  RefreshCw,
  SlidersHorizontal,
} from "lucide-react";
import AppHeader from "@/components/AppHeader";

interface BenchmarkRow {
  benchmarkId: string;
  timestamp: string;
  workload: string;
  algorithm: string;
  implementation: string;
  satelliteCount: number;
  epoch: string;
  thresholdKm: number;
  threadCount: number;
  repetition: number;
  executionTimeMs: number;
  medianTimeMs: number;
  variationMs: number;
  speedup: number;
  efficiencyPct: number;
  validationStatus: string;
  hardware: string;
  compiler: string;
}

interface PlotConfig {
  key: string;
  label: string;
  x: number;
  y: number;
}

const CSV_COLUMNS = [
  "benchmark_id",
  "timestamp_utc",
  "workload",
  "algorithm",
  "implementation",
  "satellite_count",
  "epoch_utc",
  "collision_threshold_km",
  "thread_count",
  "repetition",
  "execution_time_ms",
  "median_time_ms",
  "variation_ms",
  "speedup",
  "parallel_efficiency_pct",
  "validation_status",
  "hardware",
  "compiler",
];
const COLORS = ["#1e5f8a", "#2a9d8f", "#6b8e23", "#64748b", "#d18b35"];

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let value = "";
  let quoted = false;

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (quoted && character === '"' && text[index + 1] === '"') {
      value += '"';
      index += 1;
    } else if (character === '"') {
      quoted = !quoted;
    } else if (character === "," && !quoted) {
      row.push(value);
      value = "";
    } else if ((character === "\n" || character === "\r") && !quoted) {
      if (character === "\r" && text[index + 1] === "\n") index += 1;
      row.push(value);
      if (row.some((cell) => cell.length > 0)) rows.push(row);
      row = [];
      value = "";
    } else {
      value += character;
    }
  }
  if (quoted) throw new Error("The results CSV contains an unclosed quoted field");
  if (row.length || value.length) {
    row.push(value);
    if (row.some((cell) => cell.length > 0)) rows.push(row);
  }
  return rows;
}

function parseResultRows(text: string): BenchmarkRow[] {
  const [header, ...records] = parseCsv(text);
  if (!header) return [];
  const indexByColumn = new Map(header.map((column, index) => [column, index]));
  const missingColumns = CSV_COLUMNS.filter((column) => !indexByColumn.has(column));
  if (missingColumns.length) {
    throw new Error(`Missing CSV columns: ${missingColumns.join(", ")}`);
  }

  const get = (record: string[], column: string) => record[indexByColumn.get(column)!] ?? "";
  const numeric = (record: string[], column: string) => {
    const number = Number(get(record, column));
    if (!Number.isFinite(number)) throw new Error(`Invalid numeric value in ${column}`);
    return number;
  };

  return records.map((record) => ({
    benchmarkId: get(record, "benchmark_id"),
    timestamp: get(record, "timestamp_utc"),
    workload: get(record, "workload"),
    algorithm: get(record, "algorithm"),
    implementation: get(record, "implementation"),
    satelliteCount: numeric(record, "satellite_count"),
    epoch: get(record, "epoch_utc"),
    thresholdKm: numeric(record, "collision_threshold_km"),
    threadCount: numeric(record, "thread_count"),
    repetition: numeric(record, "repetition"),
    executionTimeMs: numeric(record, "execution_time_ms"),
    medianTimeMs: numeric(record, "median_time_ms"),
    variationMs: numeric(record, "variation_ms"),
    speedup: numeric(record, "speedup"),
    efficiencyPct: numeric(record, "parallel_efficiency_pct"),
    validationStatus: get(record, "validation_status"),
    hardware: get(record, "hardware"),
    compiler: get(record, "compiler"),
  }));
}

function uniqueConfigurations(rows: BenchmarkRow[]): BenchmarkRow[] {
  const unique = new Map<string, BenchmarkRow>();
  for (const row of rows) {
    const key = [
      row.benchmarkId,
      row.workload,
      row.algorithm,
      row.implementation,
      row.satelliteCount,
      row.threadCount,
    ].join("|");
    if (!unique.has(key)) unique.set(key, row);
  }
  return [...unique.values()];
}

function csvCell(value: string | number) {
  const text = String(value);
  return `"${text.replaceAll('"', '""')}"`;
}

function Chart({
  title,
  description,
  configs,
  valueLabel,
}: {
  title: string;
  description: string;
  configs: PlotConfig[];
  valueLabel: string;
}) {
  if (!configs.length) {
    return (
      <section className="app-panel p-4 sm:p-5">
        <h3 className="font-semibold text-[#0b1f33]">{title}</h3>
        <p className="mt-1 text-xs text-slate-500">{description}</p>
        <div className="mt-4 grid h-48 place-items-center rounded-lg bg-slate-50 text-sm text-slate-500">
          No measurements for this chart yet.
        </div>
      </section>
    );
  }

  const groupedPoints = new Map<string, PlotConfig>();
  configs.forEach((point) => {
    groupedPoints.set(`${point.key}|${point.x}`, point);
  });
  const groups = new Map<string, PlotConfig[]>();
  for (const point of groupedPoints.values()) {
    const current = groups.get(point.key) ?? [];
    current.push(point);
    groups.set(point.key, current);
  }
  const points = [...groups.values()].flat();
  const minX = Math.min(...points.map((point) => point.x));
  const maxX = Math.max(...points.map((point) => point.x));
  const maxY = Math.max(...points.map((point) => point.y), 0.001);
  const x = (value: number) => 48 + ((value - minX) / Math.max(maxX - minX, 1)) * 660;
  const y = (value: number) => 178 - (value / maxY) * 148;
  const entries = [...groups.entries()];

  return (
    <section className="app-panel p-4 sm:p-5">
      <div className="mb-3">
        <h3 className="font-semibold text-[#0b1f33]">{title}</h3>
        <p className="mt-1 text-xs text-slate-500">{description}</p>
      </div>
      <div className="overflow-x-auto">
        <svg
          aria-label={`${title}, values in ${valueLabel}`}
          className="h-52 min-w-[560px] w-full"
          role="img"
          viewBox="0 0 740 220"
        >
          {[0, 0.5, 1].map((fraction) => {
            const axisValue = maxY * fraction;
            const axisY = y(axisValue);
            return (
              <g key={fraction}>
                <line x1="48" x2="708" y1={axisY} y2={axisY} stroke="#e2e8f0" />
                <text x="40" y={axisY - 5} textAnchor="end" fill="#64748b" fontSize="10">
                  {axisValue.toFixed(maxY < 10 ? 2 : 0)}
                </text>
              </g>
            );
          })}
          <line x1="48" x2="708" y1="178" y2="178" stroke="#94a3b8" />
          {entries.map(([label, values], index) => {
            const series = [...values].sort((a, b) => a.x - b.x);
            const color = COLORS[index % COLORS.length];
            const path = series
              .map((point, pointIndex) =>
                `${pointIndex === 0 ? "M" : "L"} ${x(point.x)} ${y(point.y)}`
              )
              .join(" ");
            return (
              <g key={label}>
                <path d={path} fill="none" stroke={color} strokeWidth="2.5" />
                {series.map((point) => (
                  <circle
                    key={`${point.x}-${point.y}`}
                    cx={x(point.x)}
                    cy={y(point.y)}
                    r="4"
                    fill={color}
                  >
                    <title>{`${label}: ${point.y.toFixed(3)} ${valueLabel}`}</title>
                  </circle>
                ))}
              </g>
            );
          })}
          {points.map((point) => (
            <text
              key={`x-${point.key}-${point.x}`}
              x={x(point.x)}
              y="196"
              textAnchor="middle"
              fill="#64748b"
              fontSize="10"
            >
              {point.x}
            </text>
          ))}
        </svg>
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-2 text-[11px] text-slate-600">
        {entries.map(([label], index) => (
          <li key={label} className="inline-flex items-center gap-2">
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: COLORS[index % COLORS.length] }} />
            {label}
          </li>
        ))}
      </ul>
    </section>
  );
}

function formatNumber(value: number, digits = 2) {
  return value.toLocaleString(undefined, { maximumFractionDigits: digits });
}

export default function HpcResultsDashboard() {
  const [rows, setRows] = useState<BenchmarkRow[]>([]);
  const [loadError, setLoadError] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);
  const [workloadFilter, setWorkloadFilter] = useState("all");
  const [algorithmFilter, setAlgorithmFilter] = useState("all");
  const [implementationFilter, setImplementationFilter] = useState("all");
  const [configWorkload, setConfigWorkload] = useState("propagation");
  const [configAlgorithm, setConfigAlgorithm] = useState("sgp4");
  const [configImplementation, setConfigImplementation] = useState("sequential");
  const [configCount, setConfigCount] = useState("500");
  const [configThreads, setConfigThreads] = useState("1");
  const [configEpoch, setConfigEpoch] = useState("2026-12-01T00:00:00Z");
  const [configThreshold, setConfigThreshold] = useState("50");
  const [configRepetitions, setConfigRepetitions] = useState("5");
  const [datasetPath, setDatasetPath] = useState("public/data/active.txt");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/data/hpc-results.csv", { cache: "no-store" })
      .then((response) => {
        if (!response.ok) throw new Error(`Results request failed (${response.status})`);
        return response.text();
      })
      .then((csv) => {
        if (active) setRows(parseResultRows(csv));
      })
      .catch((error: unknown) => {
        if (active) {
          setLoadError(error instanceof Error ? error.message : "Could not read benchmark results");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [refreshKey]);

  const filteredRows = useMemo(
    () =>
      rows.filter(
        (row) =>
          (workloadFilter === "all" || row.workload === workloadFilter) &&
          (algorithmFilter === "all" || row.algorithm === algorithmFilter) &&
          (implementationFilter === "all" || row.implementation === implementationFilter)
      ),
    [algorithmFilter, implementationFilter, rows, workloadFilter]
  );
  const configurations = useMemo(() => uniqueConfigurations(filteredRows), [filteredRows]);

  const latest = useMemo(
    () =>
      [...configurations].sort((left, right) => right.timestamp.localeCompare(left.timestamp)),
    [configurations]
  );
  const bestSpeedup = Math.max(
    0,
    ...configurations
      .filter((row) => row.implementation === "openmp_cpp")
      .map((row) => row.speedup)
  );
  const latestMedian = latest[0]?.medianTimeMs;

  const propagationTimes = configurations
    .filter((row) => row.workload === "propagation")
    .map((row) => ({
      key: `${row.algorithm} · ${row.implementation}`,
      label: `${row.algorithm} · ${row.implementation}`,
      x: row.threadCount,
      y: row.medianTimeMs,
    }));
  const collisionTimes = configurations
    .filter((row) => row.workload === "collisions")
    .map((row) => ({
      key: `${row.algorithm} · ${row.implementation}`,
      label: `${row.algorithm} · ${row.implementation}`,
      x: row.threadCount,
      y: row.medianTimeMs,
    }));
  const speedupPoints = configurations
    .filter((row) => row.implementation === "openmp_cpp")
    .map((row) => ({
      key: `${row.workload} · ${row.algorithm}`,
      label: `${row.workload} · ${row.algorithm}`,
      x: row.threadCount,
      y: row.speedup,
    }));
  const efficiencyPoints = configurations
    .filter((row) => row.implementation === "openmp_cpp")
    .map((row) => ({
      key: `${row.workload} · ${row.algorithm}`,
      label: `${row.workload} · ${row.algorithm}`,
      x: row.threadCount,
      y: row.efficiencyPct,
    }));
  const scalabilityPoints = configurations.map((row) => ({
    key: `${row.workload} · ${row.implementation}`,
    label: `${row.workload} · ${row.implementation}`,
    x: row.satelliteCount,
    y: row.medianTimeMs,
  }));
  const gridComparison = configurations
    .filter((row) => row.workload === "collisions")
    .map((row) => ({
      key: `${row.algorithm} · ${row.implementation}`,
      label: `${row.algorithm} · ${row.implementation}`,
      x: row.satelliteCount,
      y: row.medianTimeMs,
    }));

  const algorithms = [...new Set(rows.map((row) => row.algorithm))];
  const workloads = [...new Set(rows.map((row) => row.workload))];
  const implementations = [...new Set(rows.map((row) => row.implementation))];

  const command = useMemo(() => {
    const selectedAlgorithm =
      configWorkload === "propagation" ? "sgp4" : configAlgorithm;
    return [
      "npm run hpc:benchmark --",
      `--workload "${configWorkload}"`,
      `--implementation "${configImplementation}"`,
      `--algorithm "${selectedAlgorithm}"`,
      `--tle "${datasetPath}"`,
      `--epoch "${configEpoch}"`,
      `--count "${configCount}"`,
      `--threads "${configThreads}"`,
      `--repetitions "${configRepetitions}"`,
      `--threshold-km "${configThreshold}"`,
    ].join(" ");
  }, [
    configAlgorithm,
    configCount,
    configEpoch,
    configImplementation,
    configRepetitions,
    configThreads,
    configThreshold,
    configWorkload,
    datasetPath,
  ]);

  async function copyCommand() {
    try {
      await navigator.clipboard.writeText(command);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch (error) {
      setLoadError(error instanceof Error ? `Clipboard copy failed: ${error.message}` : "Clipboard copy failed");
    }
  }

  function refreshResults() {
    setLoadError("");
    setLoading(true);
    setRefreshKey((key) => key + 1);
  }

  function exportCsv() {
    const header = CSV_COLUMNS.join(",");
    const records = filteredRows.map((row) =>
      [
        row.benchmarkId,
        row.timestamp,
        row.workload,
        row.algorithm,
        row.implementation,
        row.satelliteCount,
        row.epoch,
        row.thresholdKm,
        row.threadCount,
        row.repetition,
        row.executionTimeMs,
        row.medianTimeMs,
        row.variationMs,
        row.speedup,
        row.efficiencyPct,
        row.validationStatus,
        row.hardware,
        row.compiler,
      ]
        .map(csvCell)
        .join(",")
    );
    const url = URL.createObjectURL(new Blob([[header, ...records].join("\n")], { type: "text/csv" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "oure-hpc-results.csv";
    anchor.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="app-shell">
      <AppHeader active="hpc" status="Native result history" />
      <main className="mx-auto w-full max-w-[1680px] space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        <section className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="mb-1 text-xs font-semibold uppercase tracking-[0.16em] text-[#2a9d8f]">
              Sequential · OpenMP · measured results
            </p>
            <h1 className="text-2xl font-bold tracking-tight text-[#0b1f33] sm:text-3xl">
              HPC benchmark results
            </h1>
            <p className="mt-1 max-w-3xl text-sm text-slate-600">
              Review correctness-checked native runs, compare algorithms, and export the CSV
              history used by this dashboard.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              className="app-button app-button-secondary"
              onClick={refreshResults}
              type="button"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
              Refresh results
            </button>
            <button
              className="app-button app-button-primary"
              disabled={!filteredRows.length}
              onClick={exportCsv}
              type="button"
            >
              <Download className="h-4 w-4" />
              Export filtered CSV
            </button>
          </div>
        </section>

        {loadError && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800" role="alert">
            {loadError}
          </div>
        )}

        <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Benchmark summary">
          <SummaryCard
            label="Recorded configurations"
            value={loading ? "Loading…" : configurations.length.toLocaleString()}
            hint="Unique benchmark configurations"
            icon={<BarChart3 className="h-4 w-4" />}
          />
          <SummaryCard
            label="Latest median"
            value={latestMedian === undefined ? "—" : `${formatNumber(latestMedian)} ms`}
            hint={latest[0]?.workload ?? "No benchmark data"}
            icon={<Activity className="h-4 w-4" />}
          />
          <SummaryCard
            label="Best measured speedup"
            value={bestSpeedup ? `${formatNumber(bestSpeedup)}×` : "—"}
            hint="OpenMP versus sequential"
            icon={<Cpu className="h-4 w-4" />}
          />
          <SummaryCard
            label="Validation"
            value={configurations.length ? `${configurations.length} recorded` : "—"}
            hint="Each run stores its validation status"
            icon={<Check className="h-4 w-4" />}
          />
        </section>

        <section className="app-panel p-4 sm:p-5" aria-labelledby="config-title">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="h-4 w-4 text-[#1e5f8a]" />
              <div>
                <h2 id="config-title" className="text-sm font-bold text-[#0b1f33]">
                  Benchmark configuration
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Configure the native CLI run. Browsers do not launch local executables; the
                  dashboard loads the resulting CSV after the command completes.
                </p>
              </div>
            </div>
            <span className="rounded-full bg-slate-100 px-3 py-1 text-[11px] font-medium text-slate-600">
              Existing TLE catalog · custom path supported
            </span>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="text-xs font-semibold text-slate-600">
              Workload
              <select
                className="app-control mt-1.5"
                value={configWorkload}
                onChange={(event) => {
                  const workload = event.target.value;
                  setConfigWorkload(workload);
                  setConfigAlgorithm(workload === "propagation" ? "sgp4" : "spatial_grid");
                }}
              >
                <option value="propagation">Orbit propagation</option>
                <option value="collisions">Collision detection</option>
              </select>
            </label>
            <label className="text-xs font-semibold text-slate-600">
              Algorithm
              <select
                className="app-control mt-1.5"
                disabled={configWorkload === "propagation"}
                value={configWorkload === "propagation" ? "sgp4" : configAlgorithm}
                onChange={(event) => setConfigAlgorithm(event.target.value)}
              >
                <option value="sgp4">SGP4</option>
                <option value="brute_force">Brute force O(N²)</option>
                <option value="spatial_grid">Spatial grid</option>
              </select>
            </label>
            <label className="text-xs font-semibold text-slate-600">
              Implementation
              <select
                className="app-control mt-1.5"
                value={configImplementation}
                onChange={(event) => setConfigImplementation(event.target.value)}
              >
                <option value="sequential">Sequential C++</option>
                <option value="openmp">OpenMP C++</option>
              </select>
            </label>
            <label className="text-xs font-semibold text-slate-600">
              Satellite count
              <select
                className="app-control mt-1.5"
                value={configCount}
                onChange={(event) => setConfigCount(event.target.value)}
              >
                <option value="500">500</option>
                <option value="1000">1,000</option>
                <option value="1500">1,500</option>
              </select>
            </label>
            <label className="text-xs font-semibold text-slate-600">
              TLE dataset path
              <input
                className="app-control mt-1.5"
                value={datasetPath}
                onChange={(event) => setDatasetPath(event.target.value)}
              />
            </label>
            <label className="text-xs font-semibold text-slate-600">
              Propagation epoch (UTC)
              <input
                className="app-control mt-1.5"
                value={configEpoch}
                onChange={(event) => setConfigEpoch(event.target.value)}
                placeholder="2026-12-01T00:00:00Z"
              />
            </label>
            <label className="text-xs font-semibold text-slate-600">
              OpenMP thread count
              <select
                className="app-control mt-1.5"
                disabled={configImplementation === "sequential"}
                value={configThreads}
                onChange={(event) => setConfigThreads(event.target.value)}
              >
                {[1, 2, 4, 8].map((count) => (
                  <option key={count} value={count}>
                    {count} thread{count > 1 ? "s" : ""}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs font-semibold text-slate-600">
              Collision threshold (km)
              <input
                className="app-control mt-1.5"
                type="number"
                min="0.001"
                step="1"
                value={configThreshold}
                onChange={(event) => setConfigThreshold(event.target.value)}
              />
            </label>
            <label className="text-xs font-semibold text-slate-600">
              Repetitions (min. 5)
              <input
                className="app-control mt-1.5"
                type="number"
                min="5"
                step="1"
                value={configRepetitions}
                onChange={(event) => setConfigRepetitions(event.target.value)}
              />
            </label>
          </div>

          <div className="mt-4 rounded-xl bg-[#0b1f33] p-3 text-slate-100">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold">Local or cluster command</p>
              <button
                className="app-button min-h-8 border border-white/20 bg-white/10 px-3 text-xs text-white"
                onClick={copyCommand}
                type="button"
              >
                {copied ? <Check className="h-3.5 w-3.5" /> : <Clipboard className="h-3.5 w-3.5" />}
                {copied ? "Copied" : "Copy command"}
              </button>
            </div>
            <code className="block overflow-x-auto whitespace-pre text-[11px] leading-5 text-[#c8dfed]">
              {command}
            </code>
            <p className="mt-2 text-[11px] text-slate-300">
              Build once with <code>npm run hpc:build</code>. The benchmark validates against
              satellite.js, performs warm-up, then records at least five measured repetitions
              into <code>public/data/hpc-results.csv</code>.
            </p>
          </div>
        </section>

        <section className="app-panel p-4 sm:p-5" aria-labelledby="filters-title">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 id="filters-title" className="text-sm font-bold text-[#0b1f33]">
                Benchmark history and filters
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                {loading
                  ? "Reading the results CSV…"
                  : `${filteredRows.length.toLocaleString()} measurement rows from the CSV`}
              </p>
            </div>
            <div className="grid w-full gap-2 sm:w-auto sm:grid-cols-3">
              <FilterSelect
                label="Workload"
                value={workloadFilter}
                values={workloads}
                onChange={setWorkloadFilter}
              />
              <FilterSelect
                label="Algorithm"
                value={algorithmFilter}
                values={algorithms}
                onChange={setAlgorithmFilter}
              />
              <FilterSelect
                label="Implementation"
                value={implementationFilter}
                values={implementations}
                onChange={setImplementationFilter}
              />
            </div>
          </div>

          {!loading && !loadError && !filteredRows.length && (
            <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-5 py-10 text-center">
              <BarChart3 className="mx-auto h-8 w-8 text-slate-400" />
              <h3 className="mt-3 font-semibold text-[#0b1f33]">No benchmark measurements yet</h3>
              <p className="mx-auto mt-1 max-w-lg text-sm text-slate-500">
                No results are fabricated. Run a validated native benchmark with the configuration
                above; its measured rows will populate these charts and history.
              </p>
            </div>
          )}

          {!!filteredRows.length && (
            <div className="overflow-x-auto rounded-lg border border-slate-200">
              <table className="w-full min-w-[920px] text-left text-xs">
                <thead className="bg-slate-50 text-[10px] uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-3 py-3">Timestamp / run</th>
                    <th className="px-3 py-3">Workload</th>
                    <th className="px-3 py-3">Algorithm</th>
                    <th className="px-3 py-3">Implementation</th>
                    <th className="px-3 py-3 text-right">N / threads</th>
                    <th className="px-3 py-3 text-right">Median ± range</th>
                    <th className="px-3 py-3 text-right">Speedup / efficiency</th>
                    <th className="px-3 py-3">Validation</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {latest.slice(0, 30).map((row) => (
                    <tr key={`${row.benchmarkId}-${row.implementation}-${row.threadCount}`} className="text-slate-700">
                      <td className="px-3 py-3">
                        <span className="block font-medium">{row.timestamp.replace("T", " ").replace("Z", " UTC")}</span>
                        <span className="mt-0.5 block max-w-36 truncate font-mono text-[10px] text-slate-400">
                          {row.benchmarkId}
                        </span>
                      </td>
                      <td className="px-3 py-3">{row.workload}</td>
                      <td className="px-3 py-3">{row.algorithm}</td>
                      <td className="px-3 py-3">{row.implementation}</td>
                      <td className="px-3 py-3 text-right tabular-nums">
                        {row.satelliteCount.toLocaleString()} / {row.threadCount}
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums">
                        {formatNumber(row.medianTimeMs, 3)} ± {formatNumber(row.variationMs, 3)} ms
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums">
                        {formatNumber(row.speedup, 2)}× / {formatNumber(row.efficiencyPct, 1)}%
                      </td>
                      <td className="px-3 py-3">
                        <span className="rounded-full bg-emerald-50 px-2 py-1 font-medium text-emerald-800">
                          {row.validationStatus}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="grid gap-4 xl:grid-cols-2" aria-label="Benchmark charts">
          <Chart
            title="Orbit propagation execution time"
            description="Median milliseconds by OpenMP thread count; labels identify implementation and algorithm."
            configs={propagationTimes}
            valueLabel="ms"
          />
          <Chart
            title="Collision detection execution time"
            description="Sequential/OpenMP timing separated by brute-force and spatial-grid algorithms."
            configs={collisionTimes}
            valueLabel="ms"
          />
          <Chart
            title="Measured speedup"
            description="Sequential median divided by OpenMP median; calculated from measured runs."
            configs={speedupPoints}
            valueLabel="×"
          />
          <Chart
            title="Parallel efficiency"
            description="Measured speedup divided by thread count, expressed as percent."
            configs={efficiencyPoints}
            valueLabel="%"
          />
          <Chart
            title="Workload scalability"
            description="Median time as satellite count changes for recorded configurations."
            configs={scalabilityPoints}
            valueLabel="ms"
          />
          <Chart
            title="Brute-force versus spatial-grid"
            description="Collision timing by satellite count; each line is a measured algorithm/implementation."
            configs={gridComparison}
            valueLabel="ms"
          />
        </section>

        <section className="grid gap-4 lg:grid-cols-2">
          <div className="app-panel p-4 sm:p-5">
            <h2 className="text-sm font-bold text-[#0b1f33]">CPU execution</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              Sequential C++ and OpenMP are the native benchmark backends. Measurements are taken
              after input parsing and initialization, use a warm-up, and report a median and run
              range. Small satellite counts may be slower with OpenMP due to thread overhead.
            </p>
          </div>
          <div className="app-panel p-4 sm:p-5">
            <h2 className="text-sm font-bold text-[#0b1f33]">GPU and Param Rudra</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              The local RTX 3050 is visible to the NVIDIA driver, but CUDA toolkit/nvcc is not
              installed; no GPU acceleration is claimed or required. CPU-only SLURM job templates
              are available under <code>hpc/slurm/</code>; cluster runs need a staged JavaScript
              reference file and result CSV before import here.
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}

function SummaryCard({
  label,
  value,
  hint,
  icon,
}: {
  label: string;
  value: string;
  hint: string;
  icon: ReactNode;
}) {
  return (
    <article className="app-panel flex items-start justify-between gap-3 p-4">
      <div>
        <p className="text-xs font-medium text-slate-500">{label}</p>
        <p className="mt-1 text-2xl font-bold text-[#0b1f33]">{value}</p>
        <p className="mt-1 text-xs text-slate-500">{hint}</p>
      </div>
      <span className="grid h-9 w-9 place-items-center rounded-lg bg-[#1e5f8a]/10 text-[#1e5f8a]">
        {icon}
      </span>
    </article>
  );
}

function FilterSelect({
  label,
  value,
  values,
  onChange,
}: {
  label: string;
  value: string;
  values: string[];
  onChange: (value: string) => void;
}) {
  return (
    <label className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
      {label}
      <select className="app-control mt-1 min-w-36 text-xs normal-case" value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="all">All</option>
        {values.map((entry) => (
          <option key={entry} value={entry}>
            {entry}
          </option>
        ))}
      </select>
    </label>
  );
}
