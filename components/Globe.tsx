"use client";

import React, { useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls, Stars } from "@react-three/drei";
import * as THREE from "three";
import { gstime } from "satellite.js";

export interface GlobeProps {
  positionsRef: React.MutableRefObject<Float32Array>;
  simTimeRef: React.MutableRefObject<number>;
  count: number;
  pair: [number, number] | null;
}

const SCALE = 1 / 1000;
const EARTH_RADIUS = 6.371; // 6371 km * 1/1000

function Earth({ simTimeRef }: { simTimeRef: React.MutableRefObject<number> }) {
  const earthRef = useRef<THREE.Group>(null);

  useFrame(() => {
    if (earthRef.current) {
      const gst = gstime(new Date(simTimeRef.current));
      earthRef.current.rotation.y = gst;
    }
  });

  return (
    <group ref={earthRef}>
      {/* Dark inner Earth core for depth occlusion */}
      <mesh>
        <sphereGeometry args={[EARTH_RADIUS * 0.995, 36, 36]} />
        <meshStandardMaterial
          color="#020617"
          roughness={0.9}
          metalness={0.1}
          emissive="#030712"
          emissiveIntensity={0.5}
        />
      </mesh>

      {/* Dark Wireframe Earth Sphere */}
      <mesh>
        <sphereGeometry args={[EARTH_RADIUS, 36, 18]} />
        <meshBasicMaterial
          color="#0284c7"
          wireframe
          transparent
          opacity={0.22}
        />
      </mesh>

      {/* Atmosphere glow ring */}
      <mesh>
        <sphereGeometry args={[EARTH_RADIUS * 1.025, 36, 18]} />
        <meshBasicMaterial
          color="#06b6d4"
          transparent
          opacity={0.06}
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
}: {
  positionsRef: React.MutableRefObject<Float32Array>;
  count: number;
  pair: [number, number] | null;
}) {
  const pointsRef = useRef<THREE.Points>(null);
  const markerARef = useRef<THREE.Mesh>(null);
  const markerBRef = useRef<THREE.Mesh>(null);
  const lineRef = useRef<THREE.Line>(null);

  // Allocate buffer for scene points [x, y, z]
  const sceneBuffer = useMemo(() => new Float32Array(count * 3), [count]);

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
        // Map ECI (x,y,z) to scene (x,z,-y), scale 1/1000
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

    // Zero out any remaining indices
    for (let i = n; i < count; i++) {
      const o = i * 3;
      dst[o] = 0;
      dst[o + 1] = 0;
      dst[o + 2] = 0;
    }

    positionAttr.needsUpdate = true;

    // Update highlight marker A
    if (markerARef.current) {
      if (posA) {
        markerARef.current.position.set(posA[0], posA[1], posA[2]);
        markerARef.current.visible = true;
      } else {
        markerARef.current.visible = false;
      }
    }

    // Update highlight marker B
    if (markerBRef.current) {
      if (posB) {
        markerBRef.current.position.set(posB[0], posB[1], posB[2]);
        markerBRef.current.visible = true;
      } else {
        markerBRef.current.visible = false;
      }
    }

    // Update conjunction vector line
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
          size={0.08}
          color="#38bdf8"
          transparent
          opacity={0.8}
          sizeAttenuation
        />
      </points>

      {/* Highlight Marker A (Cyan) */}
      <mesh ref={markerARef} visible={false}>
        <sphereGeometry args={[0.22, 16, 16]} />
        <meshBasicMaterial color="#06b6d4" />
      </mesh>

      {/* Highlight Marker B (Rose / Red) */}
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
}: GlobeProps) {
  return (
    <div className="relative w-full h-full min-h-[460px] rounded-xl overflow-hidden bg-slate-950/95 border border-cyan-950/80 shadow-[0_0_35px_rgba(6,182,212,0.06)]">
      <Canvas
        camera={{ position: [0, 12, 18], fov: 45 }}
        gl={{ antialias: true, alpha: true }}
      >
        <ambientLight intensity={0.5} />
        <directionalLight position={[10, 10, 10]} intensity={1.2} color="#f8fafc" />
        <directionalLight position={[-10, -5, -10]} intensity={0.4} color="#0284c7" />

        <Stars
          radius={70}
          depth={30}
          count={1500}
          factor={4}
          saturation={0}
          fade
          speed={0.5}
        />

        <Earth simTimeRef={simTimeRef} />

        <SatellitePoints
          positionsRef={positionsRef}
          count={count}
          pair={pair}
        />

        <OrbitControls
          enablePan={false}
          minDistance={7.5}
          maxDistance={50}
          rotateSpeed={0.6}
          autoRotate={false}
        />
      </Canvas>

      {/* Mission Control HUD Overlays */}
      <div className="absolute top-3 left-3 flex items-center gap-2 px-2.5 py-1 rounded-md bg-slate-900/80 backdrop-blur-md border border-cyan-500/20 text-[11px] font-mono text-cyan-300">
        <span className="h-1.5 w-1.5 rounded-full bg-cyan-400 animate-pulse" />
        ECI FRAME • GST ROTATION LOCKED
      </div>

      <div className="absolute bottom-3 right-3 text-[11px] font-mono text-slate-400 bg-slate-900/80 px-2 py-0.5 rounded border border-slate-800">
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
