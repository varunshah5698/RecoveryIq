"use client";

import { Suspense, useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Line } from "@react-three/drei";
import * as THREE from "three";

function Network() {
  const group = useRef<THREE.Group>(null);
  const nodes = useMemo(
    () =>
      Array.from({ length: 34 }).map((_, i) => {
        const phi = Math.acos(1 - (2 * (i + 0.5)) / 34);
        const theta = Math.PI * (1 + Math.sqrt(5)) * i;
        const r = 1.75;
        return {
          position: [
            Math.cos(theta) * Math.sin(phi) * r,
            Math.cos(phi) * r,
            Math.sin(theta) * Math.sin(phi) * r,
          ] as [number, number, number],
          lime: i % 4 === 0,
          size: i % 5 === 0 ? 0.075 : 0.04,
        };
      }),
    []
  );

  useFrame(({ clock, pointer }) => {
    if (!group.current) return;
    group.current.rotation.y = clock.elapsedTime * 0.16 + pointer.x * 0.2;
    group.current.rotation.x = Math.sin(clock.elapsedTime * 0.22) * 0.12 - pointer.y * 0.12;
  });

  return (
    <group ref={group}>
      <mesh>
        <icosahedronGeometry args={[1.05, 1]} />
        <meshStandardMaterial color="#191A23" roughness={0.3} metalness={0.4} flatShading />
      </mesh>
      <mesh scale={1.04}>
        <icosahedronGeometry args={[1.05, 1]} />
        <meshBasicMaterial color="#B9FF66" wireframe transparent opacity={0.7} />
      </mesh>
      {nodes.map((node, i) => (
        <group key={i}>
          <mesh position={node.position}>
            <sphereGeometry args={[node.size, 12, 12]} />
            <meshBasicMaterial color={node.lime ? "#B9FF66" : "#191A23"} />
          </mesh>
          {i % 3 === 0 ? (
            <Line
              points={[[0, 0, 0], node.position]}
              color={node.lime ? "#B9FF66" : "#191A23"}
              lineWidth={0.6}
              transparent
              opacity={node.lime ? 0.5 : 0.18}
            />
          ) : null}
        </group>
      ))}
    </group>
  );
}

export function MiniNetwork() {
  return (
    <Canvas camera={{ position: [0, 0, 5.2], fov: 42 }} dpr={[1, 1.6]} gl={{ alpha: true, antialias: true }}>
      <Suspense fallback={null}>
        <ambientLight intensity={1} />
        <directionalLight position={[3, 4, 5]} intensity={2} />
        <Network />
      </Suspense>
    </Canvas>
  );
}
