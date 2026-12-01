import { Canvas, extend, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import {
  CanvasTexture,
  Color,
  CubicBezierCurve3,
  Object3D,
  Spherical,
  SRGBColorSpace,
  Vector3,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { palette } from "@/lib/chapters";
import { network, createTraffic, trafficAt } from "@/lib/traffic";
import { portLedOn, updateTrafficStatus } from "./Traffic";

extend({ RoundedBoxGeometry });

function Block({ size, position, color = "#3f3f46", radius = 0.04 }) {
  return (
    <mesh position={position} castShadow receiveShadow>
      <roundedBoxGeometry args={[...size, 2, radius]} />
      <meshStandardMaterial color={color} roughness={0.65} metalness={0.25} />
    </mesh>
  );
}

function Details({ parts, color, glow = false }) {
  const mesh = useRef();

  useLayoutEffect(() => {
    const part = new Object3D();

    parts.forEach(([x, y, z, width, height, depth], i) => {
      part.position.set(x, y, z);
      part.scale.set(width, height, depth);
      part.updateMatrix();
      mesh.current.setMatrixAt(i, part.matrix);
    });

    mesh.current.instanceMatrix.needsUpdate = true;
  }, [parts]);

  return (
    <instancedMesh ref={mesh} args={[null, null, parts.length]}>
      <boxGeometry />
      {glow ? (
        <meshBasicMaterial color={color} />
      ) : (
        <meshStandardMaterial color={color} roughness={0.7} metalness={0.2} />
      )}
    </instancedMesh>
  );
}

function Screen({ label, color }) {
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 320;
    canvas.height = 200;
    const context = canvas.getContext("2d");
    context.fillStyle = "#10181a";
    context.fillRect(0, 0, 320, 200);
    context.fillStyle = color;
    context.fillRect(23, 26, 10, 10);
    context.font = "500 27px 'Geist Mono Variable', monospace";
    context.fillText(label, 49, 40);
    context.globalAlpha = 0.65;

    [176, 236, 145].forEach((width, i) => {
      context.fillRect(23, 73 + i * 23, width, 7);
    });

    context.globalAlpha = 1;

    for (let i = 0; i < 6; i++) {
      context.fillRect(23 + i * 24, 164, 15, 10);
    }

    const result = new CanvasTexture(canvas);
    result.colorSpace = SRGBColorSpace;

    return result;
  }, [label, color]);

  useEffect(() => () => texture.dispose(), [texture]);

  return (
    <mesh position={[0, 0, 0.076]}>
      <planeGeometry args={[0.94, 0.58]} />
      <meshBasicMaterial map={texture} toneMapped={false} />
    </mesh>
  );
}

function Host({ position, color, label }) {
  return (
    <group position={position}>
      <group position={[0, 0.72, 0]} rotation={[-0.09, 0, 0]}>
        <Block size={[1.08, 0.72, 0.15]} position={[0, 0, 0]} />
        <Screen label={label} color={color} />
      </group>
      <Block size={[0.09, 0.3, 0.12]} position={[0, 0.22, 0]} color="#71717a" />
      <Block size={[0.48, 0.055, 0.29]} position={[0, 0.055, 0.06]} />
      <Block
        size={[0.88, 0.05, 0.31]}
        position={[0, 0.045, 0.5]}
        color="#27272a"
      />
      <Block size={[0.14, 0.07, 0.2]} position={[0.59, 0.055, 0.5]} />
      <Details
        color="#71717a"
        parts={Array.from({ length: 21 }, (_, i) => [
          (i % 7) * 0.11 - 0.33,
          0.075,
          0.41 + Math.floor(i / 7) * 0.08,
          0.085,
          0.012,
          0.055,
        ])}
      />
    </group>
  );
}

function Server({ position, label }) {
  return (
    <group position={position}>
      <Block
        size={[0.96, 0.08, 0.84]}
        position={[0, 0.05, 0]}
        color="#18181b"
      />
      <Block size={[0.86, 1.24, 0.76]} position={[0, 0.7, 0]} color="#3f3f46" />
      <Block
        size={[0.74, 1.1, 0.035]}
        position={[0, 0.7, 0.39]}
        color="#18181b"
      />
      <group position={[0, 1.05, 0.39]} scale={[0.66, 0.42, 0.3]}>
        <Screen label={label} color={palette.cyan} />
      </group>
      {[0.3, 0.5, 0.7].map((y) => (
        <group key={y}>
          <Block
            size={[0.63, 0.155, 0.055]}
            position={[0, y, 0.42]}
            color="#3f3f46"
            radius={0.012}
          />
          <Block
            size={[0.4, 0.025, 0.022]}
            position={[-0.04, y, 0.46]}
            color="#18181b"
            radius={0.006}
          />
        </group>
      ))}
      <Details
        color={palette.cyan}
        glow
        parts={[
          [0, 1.25, 0.415, 0.63, 0.018, 0.012],
          ...[0.3, 0.5, 0.7].map((y) => [0.26, y, 0.453, 0.022, 0.022, 0.008]),
        ]}
      />
      <Details
        color="#18181b"
        parts={Array.from({ length: 9 }, (_, i) => [
          -0.28 + i * 0.07,
          1.324,
          -0.05,
          0.025,
          0.009,
          0.42,
        ])}
      />
      <Block
        size={[0.022, 0.14, 0.23]}
        position={[-0.44, 0.18, 0]}
        color="#18181b"
        radius={0.005}
      />
    </group>
  );
}

function PortLights({ state, direction }) {
  const mesh = useRef();
  const colors = useMemo(
    () => [new Color("#203027"), new Color(palette.lime), new Color("#f5b971")],
    [],
  );

  useLayoutEffect(() => {
    const light = new Object3D();

    for (let i = 0; i < 16; i++) {
      const side = i < 8 ? -1 : 1;
      const port = Math.floor((i % 8) / 2);
      light.position.set(
        side * 0.582,
        0.365,
        -0.54 + port * 0.36 + (i % 2 ? 0.087 : -0.087),
      );
      light.updateMatrix();
      mesh.current.setMatrixAt(i, light.matrix);
      mesh.current.setColorAt(i, colors[0]);
    }

    mesh.current.instanceMatrix.needsUpdate = true;
  }, [colors]);

  useFrame(() => {
    const snapshot = state.current;

    for (let i = 0; i < 16; i++) {
      const side = i < 8 ? -1 : 1;
      const port = Math.floor((i % 8) / 2);
      const access = side === (direction ? 1 : -1);
      const connected = access || port === 1;
      const on =
        connected && portLedOn(snapshot, direction, access ? port : 4, i % 2);
      mesh.current.setColorAt(i, colors[on ? (i % 2 ? 2 : 1) : 0]);
    }

    mesh.current.instanceColor.needsUpdate = true;
  });

  return (
    <instancedMesh ref={mesh} args={[null, null, 16]}>
      <boxGeometry args={[0.022, 0.025, 0.035]} />
      <meshBasicMaterial toneMapped={false} />
    </instancedMesh>
  );
}

function Buffer({ state, direction }) {
  const mesh = useRef();
  const previous = useRef(-1);
  const colors = useMemo(
    () => [new Color("#27272a"), new Color(palette.lavender)],
    [],
  );

  useLayoutEffect(() => {
    const cell = new Object3D();

    for (let i = 0; i < network.queuePackets; i++) {
      cell.position.set(
        ((i % 10) - 4.5) * 0.07,
        0.46,
        (Math.floor(i / 10) - 4.5) * 0.12,
      );
      cell.updateMatrix();
      mesh.current.setMatrixAt(i, cell.matrix);
      mesh.current.setColorAt(i, colors[0]);
    }

    mesh.current.instanceMatrix.needsUpdate = true;
    mesh.current.instanceColor.needsUpdate = true;
  }, [colors]);

  useFrame(() => {
    const count = state.current.queues[direction];

    if (count === previous.current) return;

    for (let i = 0; i < network.queuePackets; i++) {
      mesh.current.setColorAt(i, colors[i < count ? 1 : 0]);
    }

    mesh.current.instanceColor.needsUpdate = true;
    previous.current = count;
  });

  return (
    <instancedMesh ref={mesh} args={[null, null, network.queuePackets]}>
      <boxGeometry args={[0.048, 0.026, 0.075]} />
      <meshBasicMaterial />
    </instancedMesh>
  );
}

function Switch({ x, state, direction }) {
  const ports = [-0.54, -0.18, 0.18, 0.54];

  return (
    <group position={[x, 0, 0]}>
      <Block size={[1.2, 0.09, 1.73]} position={[0, 0.08, 0]} color="#18181b" />
      <Block
        size={[1.12, 0.34, 1.64]}
        position={[0, 0.275, 0]}
        color="#52525b"
      />
      <Details
        color="#18181b"
        parts={[-1, 1].flatMap((side) =>
          ports.map((z) => [side * 0.566, 0.27, z, 0.018, 0.16, 0.25]),
        )}
      />
      <Details
        color="#a1a1aa"
        parts={[-1, 1].flatMap((side) =>
          ports.flatMap((z) =>
            Array.from({ length: 8 }, (_, i) => -0.0875 + i * 0.025).map(
              (pin) => [side * 0.578, 0.225, z + pin, 0.018, 0.018, 0.012],
            ),
          ),
        )}
      />
      <PortLights state={state} direction={direction} />
      <Buffer state={state} direction={direction} />
      <Details
        color={palette.lavender}
        glow
        parts={[[0.43, 0.448, 0, 0.025, 0.012, 1.3]]}
      />
    </group>
  );
}

function Cable({ curve, bottleneck = false }) {
  return (
    <mesh>
      <tubeGeometry args={[curve, 32, bottleneck ? 0.032 : 0.019, 6, false]} />
      <meshStandardMaterial
        color={bottleneck ? palette.lavender : "#71717a"}
        roughness={0.65}
        metalness={0.15}
      />
    </mesh>
  );
}

function LinkTraffic({ curve, state }) {
  const forward = useRef();
  const reverse = useRef();

  useFrame(() => {
    const active = state.current.active;
    forward.current.visible = active.some(
      ({ packet, stage }) => stage === "link" && !packet.reverse,
    );
    reverse.current.visible = active.some(
      ({ packet, stage }) => stage === "link" && packet.reverse,
    );
  });

  return (
    <group>
      <mesh ref={forward} position={[0, 0.035, -0.025]}>
        <tubeGeometry args={[curve, 32, 0.012, 5, false]} />
        <meshBasicMaterial color={palette.lime} />
      </mesh>
      <mesh ref={reverse} position={[0, 0.035, 0.025]}>
        <tubeGeometry args={[curve, 32, 0.012, 5, false]} />
        <meshBasicMaterial color={palette.cyan} />
      </mesh>
    </group>
  );
}

function Packets({ links, state }) {
  const mesh = useRef();
  const marker = useRef(new Object3D());
  const direction = useRef(new Vector3());
  const axis = useMemo(() => new Vector3(1, 0, 0), []);
  const colors = useMemo(
    () => ({
      data: new Color(palette.lime),
      ack: new Color(palette.cyan),
      drop: new Color(palette.rose),
    }),
    [],
  );

  useFrame(() => {
    if (!mesh.current) return;

    let count = 0;

    state.current.active.forEach(({ packet, stage, progress }) => {
      if (stage === "link") return;

      const i = count++;
      const link = links[packet.flow];
      let curve;
      let amount;

      if (stage === "drop") {
        curve = packet.reverse ? link.right : link.left;
        amount = packet.reverse ? 0 : 1;
      } else {
        const left = (stage === "in") !== packet.reverse;
        curve = left ? link.left : link.right;
        amount = packet.reverse ? 1 - progress : progress;
      }

      curve.getPoint(amount, marker.current.position);
      curve.getTangent(amount, direction.current);

      if (packet.reverse) direction.current.negate();

      marker.current.position.y += packet.reverse ? 0.1 : 0.045;
      marker.current.quaternion.setFromUnitVectors(axis, direction.current);
      marker.current.scale.setScalar(packet.reverse ? 0.65 : 1);

      if (stage === "drop") {
        marker.current.position.x += (packet.reverse ? 1 : -1) * progress * 0.3;
        marker.current.position.z += progress * 0.5;
        marker.current.position.y += Math.sin(progress * Math.PI) * 0.25;
        marker.current.scale.multiplyScalar(1 - progress);
      }

      marker.current.updateMatrix();
      mesh.current.setMatrixAt(i, marker.current.matrix);
      mesh.current.setColorAt(
        i,
        colors[stage === "drop" ? "drop" : packet.reverse ? "ack" : "data"],
      );
    });

    mesh.current.count = count;
    mesh.current.instanceMatrix.needsUpdate = true;
    if (mesh.current.instanceColor)
      mesh.current.instanceColor.needsUpdate = true;
  });

  return (
    <instancedMesh
      ref={mesh}
      args={[null, null, network.maxVisible]}
      frustumCulled={false}
    >
      <roundedBoxGeometry args={[0.17, 0.09, 0.09, 1, 0.025]} />
      <meshBasicMaterial />
    </instancedMesh>
  );
}

function Network({ running, status, reset }) {
  const controls = useRef();
  const transition = useRef(null);
  const resetValue = useRef(reset);
  const damping = useRef(running);
  const time = useRef(0);
  const previous = useRef(null);
  const traffic = useMemo(() => createTraffic(), []);
  const initial = useMemo(() => trafficAt(traffic, 0), [traffic]);
  const state = useRef(initial);
  const size = useThree((state) => state.size);
  const get = useThree((state) => state.get);
  const links = useMemo(
    () =>
      [-2.4, -0.8, 0.8, 2.4].map((z, i) => {
        const port = -0.54 + i * 0.36;

        return {
          z,
          left: new CubicBezierCurve3(
            new Vector3(-3.86, 0.12, z),
            new Vector3(-3.05, 0.07, z),
            new Vector3(-2.8, 0.07, port),
            new Vector3(-2.17, 0.27, port),
          ),
          right: new CubicBezierCurve3(
            new Vector3(2.17, 0.27, port),
            new Vector3(2.8, 0.07, port),
            new Vector3(3.05, 0.07, z),
            new Vector3(4.02, 0.18, z),
          ),
        };
      }),
    [],
  );
  const bridge = useMemo(
    () =>
      new CubicBezierCurve3(
        new Vector3(-1.03, 0.27, -0.18),
        new Vector3(-0.5, 0.07, -0.18),
        new Vector3(0.5, 0.07, -0.18),
        new Vector3(1.03, 0.27, -0.18),
      ),
    [],
  );

  useEffect(() => {
    const { camera, gl, invalidate } = get();
    const orbit = new OrbitControls(camera, gl.domElement);
    orbit.target.set(0, 0.15, 0);
    orbit.enablePan = false;
    orbit.enableDamping = true;
    orbit.dampingFactor = 0.08;
    orbit.rotateSpeed = 0.6;
    orbit.zoomSpeed = 0.75;
    orbit.minPolarAngle = 0.2;
    orbit.maxPolarAngle = Math.PI * 0.47;
    orbit.addEventListener("change", invalidate);
    controls.current = orbit;
    gl.domElement.tabIndex = 0;
    gl.domElement.setAttribute("role", "img");
    gl.domElement.setAttribute(
      "aria-label",
      "3D network. Drag or use W A S D to rotate. Scroll, pinch, or use plus and minus to zoom.",
    );

    function cancelReset() {
      transition.current = null;
      orbit.enableDamping = damping.current;
    }

    function onKey(event) {
      const key = event.key.toLowerCase();

      if (!["a", "d", "w", "s", "+", "=", "-"].includes(key)) return;

      cancelReset();

      if (key === "a") orbit.rotateLeft(0.08);
      else if (key === "d") orbit.rotateLeft(-0.08);
      else if (key === "w") orbit.rotateUp(0.08);
      else if (key === "s") orbit.rotateUp(-0.08);
      else if (key === "+" || key === "=") orbit.dollyIn(0.9);
      else if (key === "-") orbit.dollyOut(0.9);

      event.preventDefault();
      orbit.update();
      invalidate();
    }

    orbit.addEventListener("start", cancelReset);
    gl.domElement.addEventListener("keydown", onKey);

    return () => {
      gl.domElement.removeEventListener("keydown", onKey);
      orbit.removeEventListener("start", cancelReset);
      orbit.removeEventListener("change", invalidate);
      transition.current = null;
      orbit.dispose();
    };
  }, [get]);

  useEffect(() => {
    const { camera, invalidate } = get();
    transition.current = null;
    controls.current.enableDamping = false;
    controls.current.update();
    camera.zoom = Math.min(size.width / 14.2, size.height / 8.2);
    camera.position.set(8.5, 9.5, 14);
    camera.lookAt(0, 0.15, 0);
    camera.updateProjectionMatrix();
    controls.current.minZoom = camera.zoom * 0.7;
    controls.current.maxZoom = camera.zoom * 3;
    controls.current.update();
    controls.current.enableDamping = damping.current;
    invalidate();
  }, [get, size.width, size.height]);

  useEffect(() => {
    if (reset === resetValue.current) return;

    resetValue.current = reset;
    const { camera, size, invalidate } = get();
    const orbit = controls.current;
    const position = camera.position.clone();
    const zoom = camera.zoom;
    orbit.enableDamping = false;
    orbit.update();
    camera.position.copy(position);
    camera.zoom = zoom;
    camera.updateProjectionMatrix();
    orbit.update();
    const from = new Spherical().setFromVector3(position.sub(orbit.target));
    const to = new Spherical().setFromVector3(
      new Vector3(8.5, 9.5, 14).sub(orbit.target),
    );
    to.theta =
      from.theta +
      Math.atan2(
        Math.sin(to.theta - from.theta),
        Math.cos(to.theta - from.theta),
      );
    transition.current = {
      start: performance.now(),
      from,
      to,
      zoom,
      homeZoom: Math.min(size.width / 14.2, size.height / 8.2),
    };
    invalidate();
  }, [get, reset]);

  useEffect(() => {
    previous.current = null;
    damping.current = running;
    controls.current.enableDamping = running && !transition.current;
  }, [running]);

  useFrame(() => {
    const now = performance.now();

    if (running && previous.current !== null) {
      time.current += (now - previous.current) / network.slowdown;
    }

    previous.current = now;
    state.current = trafficAt(traffic, time.current);

    if (transition.current) {
      const { camera, invalidate } = get();
      const { start, from, to, zoom, homeZoom } = transition.current;
      const progress = window.matchMedia("(prefers-reduced-motion: reduce)")
        .matches
        ? 1
        : Math.min(1, (now - start) / 700);
      const amount = progress * progress * (3 - 2 * progress);
      camera.position
        .setFromSphericalCoords(
          from.radius + (to.radius - from.radius) * amount,
          from.phi + (to.phi - from.phi) * amount,
          from.theta + (to.theta - from.theta) * amount,
        )
        .add(controls.current.target);
      camera.zoom = zoom + (homeZoom - zoom) * amount;
      camera.updateProjectionMatrix();

      if (progress === 1) {
        transition.current = null;
        controls.current.enableDamping = damping.current;
      } else {
        invalidate();
      }
    }

    controls.current?.update();
    updateTrafficStatus(status, state.current);
  }, -1);

  return (
    <group>
      <Block
        size={[11.7, 0.12, 6.8]}
        position={[0, -0.09, 0.15]}
        color="#141416"
        radius={0.06}
      />
      {links.map((link, i) => (
        <group key={link.z}>
          <Cable curve={link.left} />
          <Cable curve={link.right} />
          <Host
            position={[-4.45, 0, link.z]}
            color={palette.lime}
            label={`h${i + 1}`}
          />
          <Server position={[4.45, 0, link.z]} label={`h${i + 5}`} />
        </group>
      ))}
      <Cable curve={bridge} bottleneck />
      <LinkTraffic curve={bridge} state={state} />
      <Switch x={-1.6} state={state} direction={0} />
      <Switch x={1.6} state={state} direction={1} />
      <Packets links={links} state={state} />
    </group>
  );
}

export default function NetworkScene({ running, status, reset }) {
  return (
    <Canvas
      shadows="percentage"
      orthographic
      dpr={[1, 1.5]}
      camera={{ position: [8.5, 9.5, 14], zoom: 45, near: 0.1, far: 80 }}
      frameloop={running ? "always" : "demand"}
      gl={{ antialias: true, alpha: true }}
      fallback={
        <div className="canvas-fallback">
          4 senders → 10 Mbps bottleneck → 4 receivers
        </div>
      }
    >
      <hemisphereLight args={["#f4f4f5", "#27272a", 1.4]} />
      <directionalLight
        position={[-4, 10, 6]}
        intensity={3}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-9}
        shadow-camera-right={9}
        shadow-camera-top={7}
        shadow-camera-bottom={-7}
        shadow-camera-near={0.5}
        shadow-camera-far={30}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
        shadow-radius={3}
        shadow-intensity={0.6}
      />
      <directionalLight position={[5, 4, -6]} intensity={2} color="#d4d4d8" />
      <Network running={running} status={status} reset={reset} />
    </Canvas>
  );
}
