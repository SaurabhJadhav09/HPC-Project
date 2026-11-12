"use client";

import React, { useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls, Stars } from "@react-three/drei";
import * as THREE from "three";
import { gstime } from "satellite.js";
import { WorldType } from "@/lib/theme";

export interface GlobeProps {
  positionsRef: React.MutableRefObject<Float32Array>;
  simTimeRef: React.MutableRefObject<number>;
  count: number;
  pair: [number, number] | null;
  world?: WorldType;
}

const SCALE = 1 / 1000;
const BODY_RADIUS = 6.371; // Base sphere radius

function CentralBody({
  simTimeRef,
  world = "earth",
}: {
  simTimeRef: React.MutableRefObject<number>;
  world?: WorldType;
}) {
  const bodyRef = useRef<THREE.Group>(null);

  useFrame(() => {
    if (bodyRef.current) {
      if (world === "sun") {
        bodyRef.current.rotation.y += 0.002;
      } else {
        const gst = gstime(new Date(simTimeRef.current));
        bodyRef.current.rotation.y = gst;
      }
    }
  });

  const wireframeColor = useMemo(() => {
    switch (world) {
      case "sun":
        return "#fb923c";
      case "earth":
        return "#5a8c5c"; // muted gray-green — like land borders from orbit
      case "moon":
      default:
        return "#0284c7";
    }
  }, [world]);

  const coreColor = useMemo(() => {
    switch (world) {
      case "sun":
        return "#451a03";
      case "earth":
        return "#0d1a0e"; // very dark charcoal-green — deep ocean/land
      case "moon":
      default:
        return "#020617";
    }
  }, [world]);

  const atmosphereColor = useMemo(() => {
    switch (world) {
      case "sun":
        return "#f97316";
      case "earth":
        return "#7aab7c"; // soft gray-green atmosphere rim
      case "moon":
      default:
        return "#06b6d4";
    }
  }, [world]);

  return (
    <group ref={bodyRef}>
      {/* Inner Core */}
      <mesh>
        <sphereGeometry args={[BODY_RADIUS * 0.995, 36, 36]} />
        <meshStandardMaterial
          color={coreColor}
          roughness={0.8}
          metalness={0.2}
          emissive={world === "sun" ? "#7c2d12" : "#030712"}
          emissiveIntensity={world === "sun" ? 0.9 : 0.4}
        />
      </mesh>

      {/* Wireframe Grid */}
      <mesh>
        <sphereGeometry args={[BODY_RADIUS, 36, 18]} />
        <meshBasicMaterial
          color={wireframeColor}
          wireframe
          transparent
          opacity={world === "sun" ? 0.35 : 0.25}
        />
      </mesh>

      {/* Corona / Atmosphere Rim */}
      <mesh>
        <sphereGeometry args={[BODY_RADIUS * 1.035, 36, 18]} />
        <meshBasicMaterial
          color={atmosphereColor}
          transparent
          opacity={world === "sun" ? 0.18 : 0.08}
          side={THREE.BackSide}
        />
      </mesh>
    </group>
  );
}

function SatellitePoints({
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
  const pointsRef = useRef<THREE.Points>(null);
  const markerARef = useRef<THREE.Mesh>(null);
  const markerBRef = useRef<THREE.Mesh>(null);
  const lineRef = useRef<THREE.Line>(null);

  const sceneBuffer = useMemo(() => new Float32Array(count * 3), [count]);

  const dotColor = useMemo(() => {
    switch (world) {
      case "sun":
        return "#fde047";
      case "earth":
        return "#a8c8a9"; // light gray-green dots — neutral orbital debris
      case "moon":
      default:
        return "#38bdf8";
    }
  }, [world]);

  useFrame(() => {
    if (!pointsRef.current) return;

    const src = positionsRef.current;
    const positionAttr = pointsRef.current.geometry.attributes.position as THREE.BufferAttribute;
    const dst = positionAttr.array as Float32Array;
    const n = Math.min(count, Math.floor(src.length / 3));

    let posA: [number, number, number] | null = null;
    let posB: [number, number, number] | null = null;

    for (let i = 0; i < n; i++) {
      const o = i * 3;
      const x = src[o];
      const y = src[o + 1];
      const z = src[o + 2];

      if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) {
        dst[o] = 0;
        dst[o + 1] = 0;
        dst[o + 2] = 0;
      } else {
        const sx = x * SCALE;
        const sy = z * SCALE;
        const sz = -y * SCALE;

        dst[o] = sx;
        dst[o + 1] = sy;
        dst[o + 2] = sz;

        if (pair) {
          if (i === pair[0]) posA = [sx, sy, sz];
          if (i === pair[1]) posB = [sx, sy, sz];
        }
      }
    }

    for (let i = n; i < count; i++) {
      const o = i * 3;
      dst[o] = 0;
      dst[o + 1] = 0;
      dst[o + 2] = 0;
    }

    positionAttr.needsUpdate = true;

    if (markerARef.current) {
      if (posA) {
        markerARef.current.position.set(posA[0], posA[1], posA[2]);
        markerARef.current.visible = true;
      } else {
        markerARef.current.visible = false;
      }
    }

    if (markerBRef.current) {
      if (posB) {
        markerBRef.current.position.set(posB[0], posB[1], posB[2]);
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

  return (
    <>
      <points ref={pointsRef} frustumCulled={false}>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position"
            args={[sceneBuffer, 3]}
          />
        </bufferGeometry>
        <pointsMaterial
          size={0.085}
          color={dotColor}
          transparent
          opacity={0.82}
          sizeAttenuation
        />
      </points>

      {/* Highlight Marker A */}
      <mesh ref={markerARef} visible={false}>
        <sphereGeometry args={[0.22, 16, 16]} />
        <meshBasicMaterial color={world === "sun" ? "#facc15" : world === "earth" ? "#52c454" : "#06b6d4"} />
      </mesh>

      {/* Highlight Marker B */}
      <mesh ref={markerBRef} visible={false}>
        <sphereGeometry args={[0.22, 16, 16]} />
        <meshBasicMaterial color="#f43f5e" />
      </mesh>

      {/* Conjunction Line */}
      <primitive
        object={
          new THREE.Line(
            new THREE.BufferGeometry(),
            new THREE.LineBasicMaterial({
              color: "#f43f5e",
              linewidth: 2,
              transparent: true,
              opacity: 0.9,
            })
          )
        }
        ref={lineRef}
      />
    </>
  );
}

export default function Globe({
  positionsRef,
  simTimeRef,
  count,
  pair,
  world = "earth",
}: GlobeProps) {
  const starColors = useMemo(() => {
    switch (world) {
      case "sun":
        return { light: "#ffedd5", dir: "#fed7aa" };
      case "earth":
        return { light: "#ddeedd", dir: "#b8d4ba" }; // cool gray-green starlight
      case "moon":
      default:
        return { light: "#f8fafc", dir: "#e2e8f0" };
    }
  }, [world]);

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
        camera={{ position: [0, 12, 18], fov: 45 }}
        gl={{ antialias: true, alpha: true }}
      >
        <ambientLight intensity={world === "sun" ? 0.8 : 0.5} color={starColors.light} />
        <directionalLight position={[10, 10, 10]} intensity={1.4} color={starColors.dir} />
        <directionalLight position={[-10, -5, -10]} intensity={0.4} color={starColors.light} />

        <Stars
          radius={70}
          depth={30}
          count={1500}
          factor={4}
          saturation={world === "sun" ? 1 : 0}
          fade
          speed={0.5}
        />

        <CentralBody simTimeRef={simTimeRef} world={world} />

        <SatellitePoints
          positionsRef={positionsRef}
          count={count}
          pair={pair}
          world={world}
        />

        <OrbitControls
          enablePan={false}
          minDistance={7.5}
          maxDistance={50}
          rotateSpeed={0.6}
          autoRotate={false}
        />
      </Canvas>

      {/* HUD Overlays */}
      <div
        style={{
          backgroundColor: "var(--panel-bg)",
          borderColor: "var(--panel-border)",
          color: "var(--accent)",
        }}
        className="absolute top-3 left-3 flex items-center gap-2 px-2.5 py-1 rounded-md border text-[11px] font-mono themed-transition backdrop-blur-md"
      >
        <span
          style={{ backgroundColor: "var(--accent)" }}
          className="h-1.5 w-1.5 rounded-full animate-pulse"
        />
        {world === "sun"
          ? "SOLAR COORDINATE SYSTEM • HELIOPHYSICS FRAME"
          : world === "earth"
          ? "ECI FRAME • GST ROTATION LOCKED"
          : "CISLUNAR ORBITAL DOMAIN • LUNAR FRAME"}
      </div>

      <div
        style={{
          backgroundColor: "var(--panel-bg)",
          borderColor: "var(--panel-border)",
          color: "var(--text-dim)",
        }}
        className="absolute bottom-3 right-3 text-[11px] font-mono px-2 py-0.5 rounded border themed-transition backdrop-blur-md"
      >
        Scale 1:1,000 km • Drag to orbit
      </div>

      {pair && (
        <div className="absolute top-3 right-3 flex items-center gap-2 px-2.5 py-1 rounded-md bg-rose-950/80 backdrop-blur-md border border-rose-500/30 text-[11px] font-mono text-rose-300 animate-pulse">
          TARGET PAIR HIGHLIGHTED: SAT [{pair[0]}] ↔ [{pair[1]}]
        </div>
      )}
    </div>
  );
}
