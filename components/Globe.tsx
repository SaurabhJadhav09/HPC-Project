"use client";

import React, { useMemo, useRef, useState, Suspense } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls, Stars, useTexture } from "@react-three/drei";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import * as THREE from "three";
import { gstime } from "satellite.js";
import { WorldType } from "@/lib/theme";
import { RotateCcw, Pause, Play } from "lucide-react";

export interface GlobeProps {
  positionsRef: React.MutableRefObject<Float32Array>;
  simTimeRef: React.MutableRefObject<number>;
  count: number;
  pair: [number, number] | null;
  world?: WorldType;
}

const SCALE = 1 / 1000;
const BODY_RADIUS = 6.371;

/* ══════════════════════════════════════════════════════════════════
   1. EARTH — Full 360° Sphere with Realistic NASA Blue Marble Map,
      Rotating Cloud Layer, and Atmospheric Limb Glow
══════════════════════════════════════════════════════════════════ */
function EarthSphere({
  simTimeRef,
  isPaused,
}: {
  simTimeRef: React.MutableRefObject<number>;
  isPaused: boolean;
}) {
  const earthGroupRef = useRef<THREE.Group>(null);
  const cloudMeshRef  = useRef<THREE.Mesh>(null);

  // Load equirectangular 2:1 textures (360° x 180°)
  const [earthMap, cloudsMap] = useTexture([
    "/textures/earth_equirect.jpg",
    "/textures/earth_clouds.png",
  ]);

  useFrame(() => {
    if (!earthGroupRef.current) return;
    if (!isPaused) {
      // Physically accurate Earth sidereal rotation based on simulation time
      const gst = gstime(new Date(simTimeRef.current));
      earthGroupRef.current.rotation.y = gst;

      // Dynamic clouds drift slightly faster than Earth rotation
      if (cloudMeshRef.current) {
        cloudMeshRef.current.rotation.y += 0.00025;
      }
    }
  });

  return (
    <group ref={earthGroupRef}>
      {/* ── Main 360° Earth Globe ── */}
      <mesh castShadow receiveShadow>
        <sphereGeometry args={[BODY_RADIUS, 128, 128]} />
        <meshStandardMaterial
          map={earthMap}
          roughness={0.65}
          metalness={0.05}
        />
      </mesh>

      {/* ── Semi-transparent Rotating Cloud Deck (DepthWrite=false prevents clipping) ── */}
      <mesh ref={cloudMeshRef}>
        <sphereGeometry args={[BODY_RADIUS * 1.012, 128, 128]} />
        <meshStandardMaterial
          map={cloudsMap}
          transparent
          opacity={0.38}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          roughness={1.0}
        />
      </mesh>

      {/* ── Atmospheric Rim Glow (Sky Blue) ── */}
      <mesh>
        <sphereGeometry args={[BODY_RADIUS * 1.025, 64, 64]} />
        <meshBasicMaterial
          color="#38bdf8"
          transparent
          opacity={0.16}
          side={THREE.BackSide}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>

      {/* ── Outer Exosphere Haze ── */}
      <mesh>
        <sphereGeometry args={[BODY_RADIUS * 1.06, 48, 48]} />
        <meshBasicMaterial
          color="#1e40af"
          transparent
          opacity={0.05}
          side={THREE.BackSide}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}

/* ══════════════════════════════════════════════════════════════════
   2. SUN — Full 360° Self-Luminous Star with Dynamic Corona Pulses
══════════════════════════════════════════════════════════════════ */
function SunSphere({ isPaused }: { isPaused: boolean }) {
  const sunGroupRef = useRef<THREE.Group>(null);
  const corona1Ref  = useRef<THREE.Mesh>(null);
  const corona2Ref  = useRef<THREE.Mesh>(null);
  const corona3Ref  = useRef<THREE.Mesh>(null);

  const sunMap = useTexture("/textures/sun_equirect.jpg");

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();

    if (!isPaused && sunGroupRef.current) {
      sunGroupRef.current.rotation.y += 0.0015;
    }

    // Solar flare / corona pulsations
    if (corona1Ref.current) {
      const scale1 = 1 + Math.sin(t * 1.3) * 0.025 + Math.cos(t * 2.1) * 0.015;
      corona1Ref.current.scale.setScalar(scale1);
      (corona1Ref.current.material as THREE.MeshBasicMaterial).opacity =
        0.32 + Math.sin(t * 1.8) * 0.08;
    }

    if (corona2Ref.current) {
      const scale2 = 1 + Math.cos(t * 0.8) * 0.035;
      corona2Ref.current.scale.setScalar(scale2);
      (corona2Ref.current.material as THREE.MeshBasicMaterial).opacity =
        0.14 + Math.cos(t * 1.2) * 0.04;
    }

    if (corona3Ref.current) {
      const scale3 = 1 + Math.sin(t * 0.5) * 0.05;
      corona3Ref.current.scale.setScalar(scale3);
    }
  });

  return (
    <group ref={sunGroupRef}>
      {/* ── Main Solar Surface: Emissive + Map so it glows 360° without dark sides ── */}
      <mesh>
        <sphereGeometry args={[BODY_RADIUS, 128, 128]} />
        <meshStandardMaterial
          map={sunMap}
          emissive="#ff9900"
          emissiveMap={sunMap}
          emissiveIntensity={1.05}
          roughness={0.9}
          metalness={0.0}
        />
      </mesh>

      {/* ── Inner Corona Layer ── */}
      <mesh ref={corona1Ref}>
        <sphereGeometry args={[BODY_RADIUS * 1.05, 64, 64]} />
        <meshBasicMaterial
          color="#ffb703"
          transparent
          opacity={0.32}
          side={THREE.BackSide}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>

      {/* ── Mid Corona Layer ── */}
      <mesh ref={corona2Ref}>
        <sphereGeometry args={[BODY_RADIUS * 1.18, 64, 64]} />
        <meshBasicMaterial
          color="#fb8500"
          transparent
          opacity={0.14}
          side={THREE.BackSide}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>

      {/* ── Outer Solar Atmosphere Glow ── */}
      <mesh ref={corona3Ref}>
        <sphereGeometry args={[BODY_RADIUS * 1.45, 48, 48]} />
        <meshBasicMaterial
          color="#d90429"
          transparent
          opacity={0.045}
          side={THREE.BackSide}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}

/* ══════════════════════════════════════════════════════════════════
   3. MOON — Full 360° Rocky Sphere with Craters, Maria & Ridges
══════════════════════════════════════════════════════════════════ */
function MoonSphere({ isPaused }: { isPaused: boolean }) {
  const moonGroupRef = useRef<THREE.Group>(null);

  const moonMap = useTexture("/textures/moon_equirect.jpg");

  useFrame(() => {
    if (!isPaused && moonGroupRef.current) {
      moonGroupRef.current.rotation.y += 0.0006;
    }
  });

  return (
    <group ref={moonGroupRef}>
      {/* ── Full 360° Lunar Sphere ── */}
      <mesh castShadow receiveShadow>
        <sphereGeometry args={[BODY_RADIUS, 128, 128]} />
        <meshStandardMaterial
          map={moonMap}
          roughness={0.92}
          metalness={0.02}
        />
      </mesh>

      {/* ── Subtle Lunar Exosphere Haze (DepthWrite=false) ── */}
      <mesh>
        <sphereGeometry args={[BODY_RADIUS * 1.018, 48, 48]} />
        <meshBasicMaterial
          color="#94a3b8"
          transparent
          opacity={0.04}
          side={THREE.BackSide}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}

/* ── Fallback Wireframe while textures stream in ── */
function PlanetaryFallback({ world }: { world: WorldType }) {
  const meshRef = useRef<THREE.Mesh>(null);
  const color = world === "sun" ? "#f59e0b" : world === "earth" ? "#38bdf8" : "#94a3b8";

  useFrame(() => {
    if (meshRef.current) meshRef.current.rotation.y += 0.005;
  });

  return (
    <mesh ref={meshRef}>
      <sphereGeometry args={[BODY_RADIUS, 32, 32]} />
      <meshBasicMaterial color={color} wireframe transparent opacity={0.35} />
    </mesh>
  );
}

/* ══════════════════════════════════════════════════════════════════
   Dispatcher: Selects the active planetary sphere
══════════════════════════════════════════════════════════════════ */
function CentralAstronomicalBody({
  simTimeRef,
  world,
  isPaused,
}: {
  simTimeRef: React.MutableRefObject<number>;
  world: WorldType;
  isPaused: boolean;
}) {
  if (world === "sun")  return <SunSphere  isPaused={isPaused} />;
  if (world === "moon") return <MoonSphere isPaused={isPaused} />;
  return <EarthSphere simTimeRef={simTimeRef} isPaused={isPaused} />;
}

/* ══════════════════════════════════════════════════════════════════
   Satellite Point Cloud & Highlighted Conjunction Pairs
══════════════════════════════════════════════════════════════════ */
function SatelliteFleet({
  positionsRef,
  count,
  pair,
  world = "earth",
}: {
  positionsRef: React.MutableRefObject<Float32Array>;
  count: number;
  pair: [number, number] | null;
  world?: WorldType;
}) {
  const pointsRef  = useRef<THREE.Points>(null);
  const markerARef = useRef<THREE.Mesh>(null);
  const markerBRef = useRef<THREE.Mesh>(null);
  const lineRef    = useRef<THREE.Line>(null);

  const sceneBuffer = useMemo(() => new Float32Array(count * 3), [count]);

  const dotColor = useMemo(() => {
    switch (world) {
      case "sun":  return "#fef08a";
      case "earth": return "#93c5fd";
      case "moon":
      default:     return "#38bdf8";
    }
  }, [world]);

  useFrame(() => {
    if (!pointsRef.current) return;

    const src = positionsRef.current;
    const posAttr = pointsRef.current.geometry.attributes.position as THREE.BufferAttribute;
    const dst = posAttr.array as Float32Array;
    const n = Math.min(count, Math.floor(src.length / 3));

    let posA: [number, number, number] | null = null;
    let posB: [number, number, number] | null = null;

    for (let i = 0; i < n; i++) {
      const o = i * 3;
      const x = src[o], y = src[o + 1], z = src[o + 2];

      if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) {
        dst[o] = dst[o + 1] = dst[o + 2] = 0;
      } else {
        const sx = x * SCALE, sy = z * SCALE, sz = -y * SCALE;
        dst[o] = sx; dst[o + 1] = sy; dst[o + 2] = sz;
        if (pair) {
          if (i === pair[0]) posA = [sx, sy, sz];
          if (i === pair[1]) posB = [sx, sy, sz];
        }
      }
    }

    for (let i = n; i < count; i++) {
      const o = i * 3;
      dst[o] = dst[o + 1] = dst[o + 2] = 0;
    }
    posAttr.needsUpdate = true;

    if (markerARef.current) {
      if (posA) {
        markerARef.current.position.set(...posA);
        markerARef.current.visible = true;
      } else {
        markerARef.current.visible = false;
      }
    }

    if (markerBRef.current) {
      if (posB) {
        markerBRef.current.position.set(...posB);
        markerBRef.current.visible = true;
      } else {
        markerBRef.current.visible = false;
      }
    }

    if (lineRef.current) {
      if (posA && posB) {
        lineRef.current.geometry.setFromPoints([
          new THREE.Vector3(...posA),
          new THREE.Vector3(...posB),
        ]);
        lineRef.current.visible = true;
      } else {
        lineRef.current.visible = false;
      }
    }
  });

  const markerAColor = world === "sun" ? "#facc15" : world === "earth" ? "#38bdf8" : "#06b6d4";

  return (
    <>
      <points ref={pointsRef} frustumCulled={false}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[sceneBuffer, 3]} />
        </bufferGeometry>
        <pointsMaterial
          size={0.088}
          color={dotColor}
          transparent
          opacity={0.88}
          sizeAttenuation
        />
      </points>

      {/* Target Marker A */}
      <mesh ref={markerARef} visible={false}>
        <sphereGeometry args={[0.24, 16, 16]} />
        <meshBasicMaterial color={markerAColor} />
      </mesh>

      {/* Target Marker B */}
      <mesh ref={markerBRef} visible={false}>
        <sphereGeometry args={[0.24, 16, 16]} />
        <meshBasicMaterial color="#f43f5e" />
      </mesh>

      {/* Conjunction Link Line */}
      <primitive
        object={
          new THREE.Line(
            new THREE.BufferGeometry(),
            new THREE.LineBasicMaterial({
              color: "#f43f5e",
              linewidth: 2,
              transparent: true,
              opacity: 0.95,
            })
          )
        }
        ref={lineRef}
      />
    </>
  );
}

/* ══════════════════════════════════════════════════════════════════
   4. MAIN GLOBE CANVAS COMPONENT
══════════════════════════════════════════════════════════════════ */
export default function Globe({
  positionsRef,
  simTimeRef,
  count,
  pair,
  world = "earth",
}: GlobeProps) {
  const [isPaused, setIsPaused] = useState(false);
  const controlsRef = useRef<OrbitControlsImpl>(null);

  /* Reset camera position & OrbitControls target */
  const handleResetCamera = () => {
    if (controlsRef.current) {
      controlsRef.current.reset();
    }
  };

  /* ── Balanced Multi-Directional Lighting for 360° Visibility ──
     Ensures NO dark or missing half-spheres. Both sides remain fully visible. */
  const lighting = useMemo(() => {
    switch (world) {
      case "sun":
        // Sun is self-luminous: high ambient + local glow
        return {
          ambientIntensity: 1.5,
          ambientColor: "#fffbeb",
          mainDirIntensity: 0.0,
          mainDirPos: [20, 10, 20] as [number, number, number],
          fillDirIntensity: 0.0,
          pointLightColor: "#ffedd5",
        };

      case "moon":
        // Moon: key light for crater relief + strong ambient & fill so back/sides are 100% visible
        return {
          ambientIntensity: 0.68,
          ambientColor: "#cbd5e1",
          mainDirIntensity: 1.35,
          mainDirPos: [18, 8, 16] as [number, number, number],
          fillDirIntensity: 0.55,
          pointLightColor: "#e2e8f0",
        };

      case "earth":
      default:
        // Earth: daylight sun key light + soft space fill light so all continents/oceans are visible
        return {
          ambientIntensity: 0.72,
          ambientColor: "#e0f2fe",
          mainDirIntensity: 1.45,
          mainDirPos: [18, 10, 16] as [number, number, number],
          fillDirIntensity: 0.60,
          pointLightColor: "#bae6fd",
        };
    }
  }, [world]);

  const hudLabel =
    world === "earth"
      ? "ECI FRAME · GST ROTATION ACTIVE"
      : world === "sun"
      ? "SOLAR COORDINATE SYSTEM · HELIOSPHERIC FRAME"
      : "CISLUNAR ORBITAL DOMAIN · LUNAR FRAME";

  return (
    <div
      style={{
        backgroundColor: "var(--panel-bg)",
        borderColor: "var(--panel-border)",
        boxShadow: "0 0 35px var(--glow)",
      }}
      className="relative w-full h-full min-h-[460px] rounded-xl overflow-hidden border backdrop-blur-md themed-transition"
    >
      <Canvas
        camera={{ position: [0, 4, 19], fov: 45, near: 0.1, far: 1000 }}
        gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
        onCreated={({ gl }) => {
          gl.toneMapping = THREE.ACESFilmicToneMapping;
          gl.toneMappingExposure = 1.05;
        }}
      >
        {/* ── 360° Omnidirectional Balanced Lighting ── */}
        <ambientLight
          intensity={lighting.ambientIntensity}
          color={lighting.ambientColor}
        />

        {lighting.mainDirIntensity > 0 && (
          <>
            {/* Primary Key Light */}
            <directionalLight
              position={lighting.mainDirPos}
              intensity={lighting.mainDirIntensity}
              color="#fff8f0"
            />
            {/* Secondary Opposite Fill Light — prevents pitch black rear hemisphere */}
            <directionalLight
              position={[-18, -6, -16]}
              intensity={lighting.fillDirIntensity}
              color={lighting.ambientColor}
            />
            {/* Soft Top/Pole Fill Light */}
            <directionalLight
              position={[0, 20, 0]}
              intensity={0.35}
              color="#ffffff"
            />
          </>
        )}

        {/* Sun central point illumination */}
        {world === "sun" && (
          <pointLight
            position={[0, 0, 0]}
            intensity={4.0}
            color="#ffaa00"
            distance={150}
            decay={1.5}
          />
        )}

        {/* ── Background Deep Starfield ── */}
        <Stars
          radius={80}
          depth={40}
          count={1800}
          factor={4}
          saturation={world === "sun" ? 1 : 0}
          fade
          speed={0.4}
        />

        {/* ── 3D Astronomical Planetary Sphere ── */}
        <Suspense fallback={<PlanetaryFallback world={world} />}>
          <CentralAstronomicalBody
            simTimeRef={simTimeRef}
            world={world}
            isPaused={isPaused}
          />
        </Suspense>

        {/* ── Real-Time Satellite Fleet Ephemeris ── */}
        <SatelliteFleet
          positionsRef={positionsRef}
          count={count}
          pair={pair}
          world={world}
        />

        {/* ── Smooth Interactive Orbit Controls with Boundaries ── */}
        <OrbitControls
          ref={controlsRef}
          enablePan={false}
          minDistance={8.5}
          maxDistance={45}
          rotateSpeed={0.65}
          zoomSpeed={0.85}
          autoRotate={false}
          target={[0, 0, 0]}
          enableDamping
          dampingFactor={0.05}
        />
      </Canvas>

      {/* ── Top-Left Frame HUD Badge ── */}
      <div
        style={{
          backgroundColor: "var(--panel-bg)",
          borderColor: "var(--panel-border)",
          color: "var(--accent)",
        }}
        className="absolute top-3 left-3 flex items-center gap-2 px-2.5 py-1 rounded-md border text-[11px] font-mono themed-transition backdrop-blur-md pointer-events-none select-none"
      >
        <span
          style={{ backgroundColor: "var(--accent)" }}
          className="h-1.5 w-1.5 rounded-full animate-pulse"
        />
        {hudLabel}
      </div>

      {/* ── Bottom-Right Scale/Interaction HUD ── */}
      <div
        style={{
          backgroundColor: "var(--panel-bg)",
          borderColor: "var(--panel-border)",
          color: "var(--text-dim)",
        }}
        className="absolute bottom-3 right-3 text-[11px] font-mono px-2.5 py-1 rounded-md border themed-transition backdrop-blur-md pointer-events-none select-none hidden sm:block"
      >
        Drag to rotate · Scroll to zoom
      </div>

      {/* ── Bottom-Center Interactive Controls (Pause/Resume & Reset Camera) ── */}
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-2 select-none">
        <button
          onClick={(e) => {
            e.stopPropagation();
            setIsPaused((p) => !p);
          }}
          aria-label={isPaused ? "Resume rotation" : "Pause rotation"}
          style={{
            backgroundColor: "var(--panel-bg)",
            borderColor: "var(--panel-border)",
            color: "var(--accent)",
          }}
          className="flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[11px] font-mono backdrop-blur-md hover:brightness-125 active:scale-95 transition-all cursor-pointer themed-transition shadow-lg"
        >
          {isPaused ? (
            <>
              <Play className="h-3 w-3" />
              <span>Resume</span>
            </>
          ) : (
            <>
              <Pause className="h-3 w-3" />
              <span>Pause</span>
            </>
          )}
        </button>

        <button
          onClick={(e) => {
            e.stopPropagation();
            handleResetCamera();
          }}
          aria-label="Reset 3D camera"
          style={{
            backgroundColor: "var(--panel-bg)",
            borderColor: "var(--panel-border)",
            color: "var(--text-dim)",
          }}
          className="flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[11px] font-mono backdrop-blur-md hover:brightness-125 active:scale-95 transition-all cursor-pointer themed-transition shadow-lg"
        >
          <RotateCcw className="h-3 w-3" />
          <span>Reset</span>
        </button>
      </div>

      {/* ── Top-Right Target Conjunction Alert ── */}
      {pair && (
        <div className="absolute top-3 right-3 flex items-center gap-2 px-2.5 py-1 rounded-md bg-rose-950/85 backdrop-blur-md border border-rose-500/40 text-[11px] font-mono text-rose-300 animate-pulse pointer-events-none select-none">
          TARGET PAIR HIGHLIGHTED: SAT [{pair[0]}] ↔ [{pair[1]}]
        </div>
      )}
    </div>
  );
}
