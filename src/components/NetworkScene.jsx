import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { Object3D, Vector3 } from "three";
import { palette } from "@/lib/chapters";

function Cable({ points, bottleneck = false }) {
  const positions = useMemo(() => new Float32Array(points.flat()), [points]);

  return (
    <line>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <lineBasicMaterial color={bottleneck ? palette.lavender : "#45454d"} />
    </line>
  );
}

function Host({ position, color }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.16, 0]}>
        <boxGeometry args={[0.6, 0.2, 0.48]} />
        <meshStandardMaterial color="#34343b" roughness={0.8} />
      </mesh>
      <mesh position={[0, 0.28, 0]}>
        <boxGeometry args={[0.5, 0.025, 0.38]} />
        <meshBasicMaterial color={color} />
      </mesh>
      <mesh position={[0, 0.04, 0]}>
        <boxGeometry args={[0.67, 0.05, 0.55]} />
        <meshStandardMaterial color="#24242a" />
      </mesh>
    </group>
  );
}

function Switch({ x }) {
  return (
    <group position={[x, 0.05, 0]}>
      <mesh position={[0, 0.18, 0]}>
        <boxGeometry args={[1.25, 0.36, 1.1]} />
        <meshStandardMaterial
          color="#3f3f46"
          roughness={0.55}
          metalness={0.3}
        />
      </mesh>
      {[0, 1, 2, 3].map((i) => (
        <mesh key={i} position={[-0.38 + i * 0.25, 0.37, 0]}>
          <boxGeometry args={[0.12, 0.025, 0.65]} />
          <meshBasicMaterial color={palette.lavender} />
        </mesh>
      ))}
    </group>
  );
}

function Packets({ reverse, running }) {
  const mesh = useRef();
  const time = useRef(0);
  const dummy = useRef(new Object3D());
  const points = useMemo(
    () =>
      [-2.1, -0.7, 0.7, 2.1].map((z) => [
        new Vector3(-4.4, 0.25, z),
        new Vector3(-1.45, 0.25, 0),
        new Vector3(1.45, 0.25, 0),
        new Vector3(4.4, 0.25, z),
      ]),
    [],
  );

  useFrame((_, delta) => {
    if (!mesh.current) return;

    if (running) time.current += Math.min(delta, 0.05);

    for (let i = 0; i < 36; i++) {
      let progress = (time.current * 0.14 + i / 36) % 1;

      if (reverse) progress = 1 - progress;

      const segment = Math.min(2, Math.floor(progress * 3));
      const line = points[i % 4];
      dummy.current.position.lerpVectors(
        line[segment],
        line[segment + 1],
        progress * 3 - segment,
      );
      dummy.current.position.y += reverse ? 0.11 : 0;
      dummy.current.scale.setScalar(reverse ? 0.65 : 1);
      dummy.current.updateMatrix();
      mesh.current.setMatrixAt(i, dummy.current.matrix);
    }

    mesh.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={mesh} args={[null, null, 36]} frustumCulled={false}>
      <boxGeometry args={[0.11, 0.08, 0.08]} />
      <meshBasicMaterial color={reverse ? palette.cyan : palette.lime} />
    </instancedMesh>
  );
}

function Network({ running }) {
  const group = useRef();
  const camera = useThree((state) => state.camera);

  useEffect(() => {
    camera.lookAt(0, 0, 0);
  }, [camera]);

  useFrame(({ pointer }, delta) => {
    if (!running || !group.current) return;

    const amount = 1 - Math.exp(-4 * delta);
    group.current.rotation.y +=
      (pointer.x * 0.07 - group.current.rotation.y) * amount;
  });

  return (
    <group ref={group} rotation={[0, 0, -0.08]}>
      {[-2.1, -0.7, 0.7, 2.1].map((z) => (
        <group key={z}>
          <Cable
            points={[
              [-4.4, 0.1, z],
              [-1.45, 0.1, 0],
            ]}
          />
          <Cable
            points={[
              [1.45, 0.1, 0],
              [4.4, 0.1, z],
            ]}
          />
          <Host position={[-4.4, 0, z]} color={palette.lime} />
          <Host position={[4.4, 0, z]} color={palette.cyan} />
        </group>
      ))}
      {[-0.07, 0.07].map((z) => (
        <Cable
          key={z}
          points={[
            [-1.45, 0.1, z],
            [1.45, 0.1, z],
          ]}
          bottleneck
        />
      ))}
      <Switch x={-1.45} />
      <Switch x={1.45} />
      <Packets running={running} />
      <Packets reverse running={running} />
    </group>
  );
}

export default function NetworkScene({ running }) {
  return (
    <Canvas
      dpr={[1, 1.5]}
      camera={{ position: [0.7, 7.5, 11], fov: 40 }}
      frameloop={running ? "always" : "demand"}
      gl={{ antialias: true, alpha: true }}
      fallback={
        <div className="canvas-fallback">
          4 senders → 10 Mbps bottleneck → 4 receivers
        </div>
      }
    >
      <ambientLight intensity={1.6} />
      <directionalLight position={[-3, 8, 4]} intensity={3} />
      <Network running={running} />
    </Canvas>
  );
}
