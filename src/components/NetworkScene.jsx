import { Canvas, extend, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import {
    CanvasTexture,
    Color,
    CubicBezierCurve3,
    Object3D,
    Shape,
    Spherical,
    SRGBColorSpace,
    Vector3,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { palette } from "@/lib/chapters";
import { network, createTraffic, trafficAt } from "@/lib/traffic";
import { dropAt } from "@/lib/drops";
import { portLedOn } from "./Traffic";

extend({ RoundedBoxGeometry });

const towerAngle = -Math.PI / 8;

function Block({
    size,
    position,
    color = "#3f3f46",
    radius = 0.04,
    metalness = 0.25,
    roughness = 0.65,
}) {
    return (
        <mesh position={position} castShadow receiveShadow>
            <roundedBoxGeometry args={[...size, 2, radius]} />
            <meshStandardMaterial color={color} roughness={roughness} metalness={metalness} />
        </mesh>
    );
}

function Enclosure({
    size: [width, height, depth],
    position,
    color,
    radius,
    metalness = 0.4,
    roughness = 0.4,
}) {
    const bevel = Math.min(height / 4, 0.012);
    const shape = useMemo(() => {
        const outline = new Shape();
        const x = width / 2 - bevel;
        const z = depth / 2 - bevel;
        const corner = radius - bevel;
        outline.absarc(x - corner, -z + corner, corner, -Math.PI / 2, 0);
        outline.absarc(x - corner, z - corner, corner, 0, Math.PI / 2);
        outline.absarc(-x + corner, z - corner, corner, Math.PI / 2, Math.PI);
        outline.absarc(-x + corner, -z + corner, corner, Math.PI, Math.PI * 1.5);
        outline.closePath();

        return outline;
    }, [width, depth, radius, bevel]);

    return (
        <mesh
            position={[position[0], position[1] - height / 2 + bevel, position[2]]}
            rotation={[-Math.PI / 2, 0, 0]}
            castShadow
            receiveShadow
        >
            <extrudeGeometry
                args={[
                    shape,
                    {
                        depth: height - bevel * 2,
                        steps: 1,
                        curveSegments: 24,
                        bevelEnabled: true,
                        bevelThickness: bevel,
                        bevelSize: bevel,
                        bevelSegments: 3,
                    },
                ]}
            />
            <meshStandardMaterial color={color} metalness={metalness} roughness={roughness} />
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

function Screen({ label, color, size = [0.94, 0.58], position = [0, 0, 0.076] }) {
    const texture = useMemo(() => {
        const canvas = document.createElement("canvas");
        canvas.width = 640;
        canvas.height = 400;
        const context = canvas.getContext("2d");
        context.scale(2, 2);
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
        <mesh position={position}>
            <planeGeometry args={size} />
            <meshBasicMaterial map={texture} toneMapped={false} />
        </mesh>
    );
}

function Keyboard({ light = false }) {
    return (
        <Details
            color={light ? "#e0e2dc" : "#35383c"}
            parts={Array.from({ length: 44 }, (_, i) => [
                (i % 11) * 0.075 - 0.375,
                0,
                Math.floor(i / 11) * 0.068 - 0.102,
                0.061,
                0.012,
                0.05,
            ])}
        />
    );
}

function IMac({ label }) {
    return (
        <group>
            <group position={[0, 0.83, -0.08]} rotation={[-0.055, 0, 0]}>
                <Block
                    size={[1.2, 0.84, 0.055]}
                    position={[0, 0, 0]}
                    color="#8fa48b"
                    radius={0.022}
                    metalness={0.4}
                />
                <Block
                    size={[1.18, 0.82, 0.016]}
                    position={[0, 0, 0.035]}
                    color="#d3d8cd"
                    radius={0.016}
                />
                <Block
                    size={[1.18, 0.116, 0.012]}
                    position={[0, -0.352, 0.047]}
                    color="#a6b99b"
                    radius={0.006}
                />
                <Screen
                    label={label}
                    color={palette.lime}
                    size={[1.1, 0.65]}
                    position={[0, 0.045, 0.048]}
                />
                <mesh position={[0, 0.389, 0.046]}>
                    <circleGeometry args={[0.009, 12]} />
                    <meshBasicMaterial color="#27272a" />
                </mesh>
                <AppleLogo
                    position={[0, 0.05, -0.03]}
                    rotation={[0, Math.PI, 0]}
                    size={0.36}
                    color="#c7d5bf"
                />
            </group>
            <group rotation={[-0.16, 0, 0]}>
                <Block
                    size={[0.22, 0.43, 0.045]}
                    position={[0, 0.24, -0.09]}
                    color="#a5b79e"
                    radius={0.015}
                    metalness={0.4}
                />
            </group>
            <Block
                size={[0.46, 0.045, 0.3]}
                position={[0, 0.04, 0.025]}
                color="#b2bdaa"
                radius={0.015}
                metalness={0.4}
            />
            <Block
                size={[0.93, 0.035, 0.32]}
                position={[0, 0.035, 0.47]}
                color="#9ca795"
                radius={0.014}
            />
            <group position={[0, 0.06, 0.47]}>
                <Keyboard light />
            </group>
            <Block
                size={[0.145, 0.055, 0.23]}
                position={[0.58, 0.045, 0.47]}
                color="#e4e6de"
                radius={0.025}
            />
            <Block
                size={[0.2, 0.07, 0.13]}
                position={[0.27, 0.055, -0.12]}
                color="#d8dbd3"
                radius={0.02}
            />
            <Details color="#343b3e" parts={[[0.374, 0.055, -0.12, 0.007, 0.041, 0.065]]} />
        </group>
    );
}

function AppleLogo({ position, rotation, size = 0.34, color = "#161a1c", glow = false }) {
    const texture = useMemo(() => {
        const canvas = document.createElement("canvas");
        canvas.width = 640;
        canvas.height = 640;
        const context = canvas.getContext("2d");
        context.scale(2, 2);
        context.translate(58.5, -133.3);
        context.scale(14.5, 14.5);
        const apple = new Path2D(
            "m13.0729 17.6825a3.61 3.61 0 0 0 -1.7248 3.0365 3.5132 3.5132 0 0 0 2.1379 3.2223 8.394 8.394 0 0 1 -1.0948 2.2618c-.6816.9812-1.3943 1.9623-2.4787 1.9623s-1.3633-.63-2.613-.63c-1.2187 0-1.6525.6507-2.644.6507s-1.6834-.9089-2.4787-2.0243a9.7842 9.7842 0 0 1 -1.6628-5.2776c0-3.0984 2.014-4.7405 3.9969-4.7405 1.0535 0 1.9314.6919 2.5924.6919.63 0 1.6112-.7333 2.8092-.7333a3.7579 3.7579 0 0 1 3.1604 1.5802zm-3.7284-2.8918a3.5615 3.5615 0 0 0 .8469-2.22 1.5353 1.5353 0 0 0 -.031-.32 3.5686 3.5686 0 0 0 -2.3445 1.2084 3.4629 3.4629 0 0 0 -.8779 2.1585 1.419 1.419 0 0 0 .031.2892 1.19 1.19 0 0 0 .2169.0207 3.0935 3.0935 0 0 0 2.1586-1.1368z",
        );

        if (glow) {
            context.shadowColor = "#e6f5ff";
            context.shadowBlur = 34;
        }

        context.fillStyle = "#ffffff";
        context.fill(apple);
        const result = new CanvasTexture(canvas);
        result.colorSpace = SRGBColorSpace;

        return result;
    }, [glow]);

    useEffect(() => () => texture.dispose(), [texture]);

    return (
        <mesh position={position} rotation={rotation}>
            <planeGeometry args={[size, size]} />
            {glow ? (
                <meshBasicMaterial
                    map={texture}
                    color={color}
                    transparent
                    depthWrite={false}
                    toneMapped={false}
                />
            ) : (
                <meshStandardMaterial
                    map={texture}
                    color={color}
                    transparent
                    depthWrite={false}
                    roughness={0.3}
                    metalness={0.45}
                />
            )}
        </mesh>
    );
}

function MacBook({ label }) {
    return (
        <group>
            <Block
                size={[1.22, 0.085, 0.81]}
                position={[0, 0.07, 0.1]}
                color="#8a9096"
                radius={0.03}
                metalness={0.45}
                roughness={0.38}
            />
            <Block
                size={[0.98, 0.012, 0.31]}
                position={[0, 0.115, -0.065]}
                color="#101113"
                radius={0.014}
            />
            <group position={[0, 0.129, -0.065]}>
                <Keyboard />
            </group>
            <Block
                size={[0.46, 0.008, 0.205]}
                position={[0, 0.117, 0.31]}
                color="#a0a5aa"
                radius={0.013}
                metalness={0.4}
            />
            <Details
                color="#44484b"
                parts={[-1, 1].flatMap((side) =>
                    Array.from({ length: 9 }, (_, i) => [
                        side * 0.539,
                        0.115,
                        -0.2 + i * 0.032,
                        0.047,
                        0.005,
                        0.011,
                    ]),
                )}
            />
            <Block
                size={[0.19, 0.013, 0.018]}
                position={[0, 0.103, 0.503]}
                color="#555b60"
                radius={0.006}
            />
            <Block
                size={[0.017, 0.029, 0.07]}
                position={[0.615, 0.095, -0.1]}
                color="#151719"
                radius={0.008}
            />
            <group position={[0, 0.5, -0.38]} rotation={[-0.19, 0, 0]}>
                <Block
                    size={[1.2, 0.76, 0.038]}
                    position={[0, 0, 0]}
                    color="#6b7279"
                    radius={0.023}
                    metalness={0.45}
                    roughness={0.38}
                />
                <Block
                    size={[1.184, 0.744, 0.012]}
                    position={[0, 0, 0.025]}
                    color="#070809"
                    radius={0.02}
                />
                <Screen
                    label={label}
                    color={palette.lime}
                    size={[1.14, 0.7]}
                    position={[0, 0, 0.032]}
                />
                <Block
                    size={[0.1, 0.027, 0.004]}
                    position={[0, 0.312, 0.036]}
                    color="#030405"
                    radius={0.012}
                />
                <AppleLogo
                    position={[0, 0, -0.023]}
                    rotation={[0, Math.PI, 0]}
                    color="#f5faff"
                    glow
                />
            </group>
        </group>
    );
}

function MacMini() {
    return (
        <group>
            <Enclosure
                size={[0.57, 0.045, 0.57]}
                position={[0, 0.037, 0]}
                color="#303438"
                radius={0.12}
                metalness={0.25}
                roughness={0.65}
            />
            <Enclosure
                size={[0.68, 0.25, 0.68]}
                position={[0, 0.18, 0]}
                color="#b9bec3"
                radius={0.14}
            />
            <Details
                color="#24282a"
                parts={[
                    [-0.15, 0.17, 0.341, 0.065, 0.025, 0.006],
                    [-0.04, 0.17, 0.341, 0.065, 0.025, 0.006],
                    [0.1, 0.16, -0.341, 0.09, 0.08, 0.006],
                ]}
            />
            <mesh position={[0.16, 0.17, 0.344]}>
                <circleGeometry args={[0.013, 12]} />
                <meshBasicMaterial color="#24282a" />
            </mesh>
            <mesh position={[0.25, 0.15, 0.344]}>
                <circleGeometry args={[0.005, 8]} />
                <meshBasicMaterial color="#f4f4f5" />
            </mesh>
            <AppleLogo position={[0, 0.307, 0]} rotation={[-Math.PI / 2, 0, 0]} size={0.32} />
        </group>
    );
}

function Perforations() {
    const holes = useRef();
    const rims = useRef();
    const points = useMemo(
        () =>
            Array.from({ length: 10 }, (_, row) =>
                Array.from({ length: row % 2 ? 4 : 5 }, (_, column) => [
                    (column - (row % 2 ? 1.5 : 2)) * 0.107,
                    (row - 4.5) * 0.106,
                ]),
            ).flat(),
        [],
    );

    useLayoutEffect(() => {
        const hole = new Object3D();

        points.forEach(([x, y], i) => {
            hole.position.set(x, y, 0);
            hole.updateMatrix();
            holes.current.setMatrixAt(i, hole.matrix);
            hole.position.z = 0.005;
            hole.updateMatrix();
            rims.current.setMatrixAt(i, hole.matrix);
        });

        holes.current.instanceMatrix.needsUpdate = true;
        rims.current.instanceMatrix.needsUpdate = true;
    }, [points]);

    return (
        <group position={[0, 0.77, 0.538]}>
            <instancedMesh ref={holes} args={[null, null, points.length]}>
                <circleGeometry args={[0.04, 14]} />
                <meshStandardMaterial color="#3c4449" roughness={0.8} />
            </instancedMesh>
            <instancedMesh ref={rims} args={[null, null, points.length]}>
                <torusGeometry args={[0.041, 0.007, 5, 14]} />
                <meshStandardMaterial color="#b8c0c5" roughness={0.4} metalness={0.5} />
            </instancedMesh>
        </group>
    );
}

function MacPro() {
    const handles = useMemo(
        () =>
            [-0.42, 0.42].map(
                (z) =>
                    new CubicBezierCurve3(
                        new Vector3(-0.23, 1.39, z),
                        new Vector3(-0.23, 1.65, z),
                        new Vector3(0.23, 1.65, z),
                        new Vector3(0.23, 1.39, z),
                    ),
            ),
        [],
    );

    return (
        <group rotation={[0, towerAngle, 0]}>
            <Block
                size={[0.64, 1.25, 1.06]}
                position={[0, 0.77, 0]}
                color="#b9c0c5"
                radius={0.045}
                metalness={0.42}
                roughness={0.4}
            />
            <Perforations />
            {[-1, 1].map((side) => (
                <AppleLogo
                    key={side}
                    position={[side * 0.322, 0.77, 0]}
                    rotation={[0, (side * Math.PI) / 2, 0]}
                    size={0.62}
                />
            ))}
            {handles.map((curve, i) => (
                <mesh key={i} castShadow>
                    <tubeGeometry args={[curve, 18, 0.026, 8, false]} />
                    <meshStandardMaterial color="#ced4d8" metalness={0.6} roughness={0.28} />
                </mesh>
            ))}
            <Details
                color="#a4adb4"
                parts={[-1, 1].flatMap((x) =>
                    [-1, 1].map((z) => [x * 0.23, 0.095, z * 0.4, 0.048, 0.15, 0.048]),
                )}
            />
            <Details
                color="#33383d"
                parts={[-1, 1].flatMap((x) =>
                    [-1, 1].map((z) => [x * 0.23, 0.02, z * 0.4, 0.12, 0.025, 0.14]),
                )}
            />
            <Details
                color="#525b62"
                parts={[
                    ...Array.from({ length: 6 }, (_, i) => [
                        0,
                        0.54 + i * 0.092,
                        -0.535,
                        0.47,
                        0.033,
                        0.01,
                    ]),
                    [-0.2, 0.3, -0.539, 0.09, 0.085, 0.012],
                    [-0.07, 0.3, -0.539, 0.09, 0.085, 0.012],
                ]}
            />
        </group>
    );
}

function CylinderPro() {
    return (
        <group>
            <mesh position={[0, 0.58, 0]} castShadow receiveShadow>
                <cylinderGeometry args={[0.37, 0.37, 1.04, 48, 1, true]} />
                <meshStandardMaterial color="#1e2226" metalness={0.55} roughness={0.27} />
            </mesh>
            <mesh position={[0, 0.06, 0]} castShadow>
                <cylinderGeometry args={[0.365, 0.38, 0.08, 48]} />
                <meshStandardMaterial color="#181b1e" roughness={0.45} metalness={0.3} />
            </mesh>
            <mesh position={[0, 1.09, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[0.318, 0.049, 10, 48]} />
                <meshStandardMaterial color="#525a60" metalness={0.55} roughness={0.28} />
            </mesh>
            <mesh position={[0, 1.045, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                <circleGeometry args={[0.313, 48]} />
                <meshBasicMaterial color="#090b0d" />
            </mesh>
            <Block
                size={[0.018, 0.68, 0.2]}
                position={[-0.367, 0.51, 0]}
                color="#0b0d0f"
                radius={0.008}
            />
            <Details
                color="#747d83"
                parts={[
                    ...Array.from({ length: 6 }, (_, i) => [
                        -0.38,
                        0.43 + Math.floor(i / 2) * 0.09,
                        (i % 2 ? 1 : -1) * 0.049,
                        0.012,
                        0.035,
                        0.055,
                    ]),
                    [-0.38, 0.28, -0.04, 0.012, 0.08, 0.08],
                    [-0.38, 0.28, 0.055, 0.012, 0.08, 0.08],
                ]}
            />
            <AppleLogo
                position={[-0.373, 0.97, 0]}
                rotation={[0, -Math.PI / 2, 0]}
                size={0.2}
                color="#7e8589"
            />
        </group>
    );
}

function MacStudio() {
    return (
        <group>
            <Enclosure
                size={[0.79, 0.055, 0.79]}
                position={[0, 0.042, 0]}
                color="#3b4145"
                radius={0.16}
                metalness={0.25}
                roughness={0.65}
            />
            <Enclosure
                size={[0.98, 0.46, 0.98]}
                position={[0, 0.29, 0]}
                color="#bdc3c7"
                radius={0.15}
            />
            <Details
                color="#252a2d"
                parts={[
                    [-0.3, 0.25, 0.491, 0.08, 0.029, 0.008],
                    [-0.15, 0.25, 0.491, 0.08, 0.029, 0.008],
                    [0.19, 0.25, 0.491, 0.23, 0.017, 0.008],
                    [-0.22, 0.22, -0.491, 0.095, 0.085, 0.008],
                    ...Array.from({ length: 12 }, (_, i) => [
                        -0.35 + i * 0.064,
                        0.36,
                        -0.491,
                        0.022,
                        0.13,
                        0.008,
                    ]),
                ]}
            />
            <mesh position={[0.37, 0.25, 0.493]}>
                <circleGeometry args={[0.008, 10]} />
                <meshBasicMaterial color="#f4f4f5" />
            </mesh>
            <AppleLogo position={[0, 0.522, 0]} rotation={[-Math.PI / 2, 0, 0]} size={0.42} />
        </group>
    );
}

function Xserve() {
    return (
        <group>
            <Block
                size={[1.38, 0.23, 0.86]}
                position={[0, 0.16, 0]}
                color="#aeb6bc"
                radius={0.018}
                metalness={0.45}
                roughness={0.4}
            />
            <Block
                size={[1.42, 0.23, 0.025]}
                position={[0, 0.16, 0.438]}
                color="#8f999f"
                radius={0.012}
                metalness={0.4}
            />
            <AppleLogo position={[0, 0.247, 0.453]} size={0.065} color="#d6dce0" />
            {[-0.42, 0, 0.42].map((x) => (
                <group key={x}>
                    <Block
                        size={[0.36, 0.13, 0.018]}
                        position={[x, 0.16, 0.458]}
                        color="#c0c7cb"
                        radius={0.012}
                        metalness={0.4}
                    />
                    <Block
                        size={[0.25, 0.023, 0.018]}
                        position={[x, 0.16, 0.474]}
                        color="#39434b"
                        radius={0.008}
                    />
                </group>
            ))}
            <Details
                color="#59636b"
                parts={[
                    ...[-1, 1].map((side) => [side * 0.745, 0.16, 0.435, 0.08, 0.18, 0.035]),
                    [-0.29, 0.18, -0.435, 0.09, 0.075, 0.012],
                    [-0.15, 0.18, -0.435, 0.09, 0.075, 0.012],
                ]}
            />
            <Details
                color={palette.cyan}
                glow
                parts={[-0.42, 0, 0.42].map((x) => [x + 0.145, 0.18, 0.477, 0.013, 0.013, 0.004])}
            />
        </group>
    );
}

function Adapters({ z }) {
    const cords = useMemo(
        () => [
            new CubicBezierCurve3(
                new Vector3(-3.835, 0.095, z - 0.1),
                new Vector3(-3.75, 0.065, z - 0.1),
                new Vector3(-3.73, 0.065, z - 0.18),
                new Vector3(-3.61, 0.075, z - 0.18),
            ),
            new CubicBezierCurve3(
                new Vector3(-3.35, 0.075, z - 0.18),
                new Vector3(-3.27, 0.055, z - 0.18),
                new Vector3(-3.27, 0.055, z - 0.38),
                new Vector3(-3.17, 0.075, z - 0.38),
            ),
        ],
        [z],
    );

    return (
        <group>
            {cords.map((curve, i) => (
                <Cable key={i} curve={curve} color="#e1e3de" />
            ))}
            <Block
                size={[0.26, 0.09, 0.14]}
                position={[-3.48, 0.075, z - 0.18]}
                color="#e8e9e4"
                radius={0.025}
            />
            <Block
                size={[0.3, 0.1, 0.18]}
                position={[-3.02, 0.075, z - 0.38]}
                color="#e8e9e4"
                radius={0.025}
            />
            <Details
                color="#50575b"
                parts={[
                    [-3.62, 0.075, z - 0.18, 0.018, 0.038, 0.065],
                    [-3.34, 0.075, z - 0.18, 0.018, 0.038, 0.065],
                    [-3.18, 0.075, z - 0.38, 0.018, 0.04, 0.08],
                    [-2.862, 0.075, z - 0.38, 0.012, 0.065, 0.115],
                ]}
            />
            <Details
                color="#b6a179"
                parts={Array.from({ length: 8 }, (_, i) => [
                    -2.854,
                    0.055,
                    z - 0.42 + i * 0.0115,
                    0.008,
                    0.012,
                    0.004,
                ])}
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
            light.position.set(side * 0.582, 0.365, -0.54 + port * 0.36 + (i % 2 ? 0.087 : -0.087));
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
            const on = connected && portLedOn(snapshot, direction, access ? port : 4, i % 2);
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
    const colors = useMemo(() => [new Color("#27272a"), new Color(palette.lavender)], []);

    useLayoutEffect(() => {
        const cell = new Object3D();

        for (let i = 0; i < network.queuePackets; i++) {
            cell.position.set(((i % 10) - 4.5) * 0.07, 0.46, (Math.floor(i / 10) - 4.5) * 0.12);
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
            <Block size={[1.12, 0.34, 1.64]} position={[0, 0.275, 0]} color="#52525b" />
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
                        Array.from({ length: 8 }, (_, i) => -0.0875 + i * 0.025).map((pin) => [
                            side * 0.578,
                            0.225,
                            z + pin,
                            0.018,
                            0.018,
                            0.012,
                        ]),
                    ),
                )}
            />
            <PortLights state={state} direction={direction} />
            <Buffer state={state} direction={direction} />
            <Details color={palette.lavender} glow parts={[[0.43, 0.448, 0, 0.025, 0.012, 1.3]]} />
        </group>
    );
}

function Cable({ curve, bottleneck = false, color }) {
    return (
        <mesh>
            <tubeGeometry args={[curve, 32, bottleneck ? 0.032 : 0.019, 6, false]} />
            <meshStandardMaterial
                color={color ?? (bottleneck ? palette.lavender : "#71717a")}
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
        }),
        [],
    );

    useFrame(() => {
        if (!mesh.current) return;

        let count = 0;

        state.current.active.forEach(({ packet, stage, progress }) => {
            if (stage === "link" || stage === "drop") return;

            const i = count++;
            const link = links[packet.flow];
            const left = (stage === "in") !== packet.reverse;
            const curve = left ? link.left : link.right;
            const amount = packet.reverse ? 1 - progress : progress;

            curve.getPoint(amount, marker.current.position);
            curve.getTangent(amount, direction.current);

            if (packet.reverse) direction.current.negate();

            marker.current.position.y += packet.reverse ? 0.1 : 0.045;
            marker.current.quaternion.setFromUnitVectors(axis, direction.current);
            marker.current.scale.setScalar(packet.reverse ? 0.65 : 1);

            marker.current.updateMatrix();
            mesh.current.setMatrixAt(i, marker.current.matrix);
            mesh.current.setColorAt(i, colors[packet.reverse ? "ack" : "data"]);
        });

        mesh.current.count = count;
        mesh.current.instanceMatrix.needsUpdate = true;
        if (mesh.current.instanceColor) mesh.current.instanceColor.needsUpdate = true;
    });

    return (
        <instancedMesh ref={mesh} args={[null, null, network.maxVisible]} frustumCulled={false}>
            <roundedBoxGeometry args={[0.17, 0.09, 0.09, 1, 0.025]} />
            <meshBasicMaterial />
        </instancedMesh>
    );
}

function DroppedPackets({ links, state }) {
    const mesh = useRef();
    const marker = useRef(new Object3D());
    const axis = useRef(new Vector3());
    const colors = useMemo(() => new Float32Array(network.maxVisible * 4).fill(1), []);

    useFrame(() => {
        let count = 0;

        state.current.active.forEach(({ packet, stage, progress }) => {
            if (stage !== "drop") return;

            const curve = packet.reverse ? links[packet.flow].right : links[packet.flow].left;
            curve.getPoint(packet.reverse ? 0 : 1, marker.current.position);
            marker.current.position.y += packet.reverse ? 0.1 : 0.045;

            const scale = packet.reverse ? 0.65 : 1;
            const radius = 0.055 * scale;
            const floor = -0.03 + radius;
            const drop = dropAt(progress, marker.current.position.y - floor, packet.id);
            marker.current.position.x += (packet.reverse ? 1 : -1) * drop.x;
            marker.current.position.z += drop.z;
            marker.current.position.y = floor + drop.height;
            axis.current.set(
                Math.sin(drop.angle),
                0,
                (packet.reverse ? -1 : 1) * Math.cos(drop.angle),
            );
            marker.current.quaternion.setFromAxisAngle(axis.current, drop.roll / radius);
            marker.current.scale.setScalar(scale);
            marker.current.updateMatrix();
            mesh.current.setMatrixAt(count, marker.current.matrix);
            colors[count * 4 + 3] = drop.opacity;
            count++;
        });

        mesh.current.count = count;

        if (count) {
            mesh.current.instanceMatrix.needsUpdate = true;
            mesh.current.geometry.attributes.color.needsUpdate = true;
        }
    });

    return (
        <instancedMesh
            ref={mesh}
            args={[null, null, network.maxVisible]}
            frustumCulled={false}
            name="dropped-packets"
        >
            <sphereGeometry args={[0.055, 16, 12]}>
                <instancedBufferAttribute attach="attributes-color" args={[colors, 4]} />
            </sphereGeometry>
            <meshStandardMaterial
                color={palette.rose}
                emissive={palette.rose}
                emissiveIntensity={0.2}
                roughness={0.45}
                vertexColors
                transparent
                depthWrite={false}
            />
        </instancedMesh>
    );
}

function Network({ running, reset }) {
    const controls = useRef();
    const transition = useRef(null);
    const homeZoom = useRef(null);
    const resetValue = useRef(reset);
    const damping = useRef(running);
    const time = useRef(0);
    const previous = useRef(null);
    const initial = useMemo(() => {
        const model = createTraffic();

        return { model, frame: trafficAt(model, 0) };
    }, []);
    const traffic = useRef(initial.model);
    const state = useRef(initial.frame);
    const size = useThree((state) => state.size);
    const get = useThree((state) => state.get);
    const links = useMemo(
        () =>
            [-2.4, -0.8, 0.8, 2.4].map((z, i) => {
                const port = -0.54 + i * 0.36;
                const sender =
                    i < 2
                        ? [-4.075, 0.055, z - 0.12]
                        : i === 2
                          ? [-4.35, 0.16, z - 0.341]
                          : [-2.854, 0.075, z - 0.38];
                const receiver = [
                    [4.16, 0.18, z - 0.435],
                    [4.07, 0.28, z - 0.04],
                    new Vector3(-0.2, 0.3, -0.539)
                        .applyAxisAngle(new Vector3(0, 1, 0), towerAngle)
                        .add(new Vector3(4.45, 0, z))
                        .toArray(),
                    [4.23, 0.22, z - 0.491],
                ][i];

                return {
                    z,
                    left: new CubicBezierCurve3(
                        new Vector3(...sender),
                        new Vector3(i === 3 ? -2.62 : -3.05, 0.07, sender[2]),
                        new Vector3(-2.8, 0.07, port),
                        new Vector3(-2.17, 0.27, port),
                    ),
                    right: new CubicBezierCurve3(
                        new Vector3(2.17, 0.27, port),
                        new Vector3(2.8, 0.07, port),
                        new Vector3(3.05, 0.07, receiver[2] - 0.1),
                        new Vector3(...receiver),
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

    useLayoutEffect(() => {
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
            if (!orbit.enabled) return;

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
            homeZoom.current = null;
            orbit.dispose();
        };
    }, [get]);

    useLayoutEffect(() => {
        const { camera, invalidate } = get();
        const orbit = controls.current;
        const zoom = Math.min(size.width / 14.2, size.height / 8.2);
        const ratio = homeZoom.current === null ? 1 : zoom / homeZoom.current;
        orbit.enableDamping = false;
        orbit.minZoom = zoom * 0.7;
        orbit.maxZoom = zoom * 3;

        if (homeZoom.current === null) {
            camera.position.set(8.5, 9.5, 14);
            orbit.target.set(0, 0.15, 0);
            camera.zoom = zoom;
        } else {
            camera.zoom *= ratio;
        }

        if (transition.current) {
            transition.current.zoom *= ratio;
            transition.current.toZoom *= ratio;
        }

        homeZoom.current = zoom;
        camera.updateProjectionMatrix();
        orbit.update();
        orbit.enableDamping = damping.current && !transition.current;
        invalidate();
    }, [get, size.width, size.height]);

    useEffect(() => {
        if (reset === resetValue.current) return;

        resetValue.current = reset;
        traffic.current = createTraffic();
        time.current = 0;
        previous.current = null;
        state.current = trafficAt(traffic.current, 0);

        const { camera, invalidate } = get();
        const orbit = controls.current;
        transition.current = cameraTransition(
            camera,
            orbit,
            new Vector3(8.5, 9.5, 14),
            new Vector3(0, 0.15, 0),
            homeZoom.current,
        );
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
        state.current = trafficAt(traffic.current, time.current);

        if (transition.current) {
            const { camera, invalidate } = get();
            const { start, from, to, target, toTarget, zoom, toZoom } = transition.current;
            const progress = window.matchMedia("(prefers-reduced-motion: reduce)").matches
                ? 1
                : Math.min(1, (now - start) / 700);
            const amount = progress * progress * (3 - 2 * progress);
            controls.current.target.lerpVectors(target, toTarget, amount);
            camera.position
                .setFromSphericalCoords(
                    from.radius + (to.radius - from.radius) * amount,
                    from.phi + (to.phi - from.phi) * amount,
                    from.theta + (to.theta - from.theta) * amount,
                )
                .add(controls.current.target);
            camera.zoom = zoom + (toZoom - zoom) * amount;
            camera.updateProjectionMatrix();

            if (progress === 1) {
                transition.current = null;
                controls.current.enableDamping = damping.current;
            } else {
                invalidate();
            }
        }

        controls.current?.update();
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
                    <group position={[-4.45, 0, link.z]}>
                        {i < 2 ? (
                            <IMac label={`h${i + 1}`} />
                        ) : i === 2 ? (
                            <MacMini />
                        ) : (
                            <MacBook label="h4" />
                        )}
                    </group>
                    {i === 3 && <Adapters z={link.z} />}
                    <group position={[4.45, 0, link.z]}>
                        {i === 0 ? (
                            <Xserve />
                        ) : i === 1 ? (
                            <CylinderPro />
                        ) : i === 2 ? (
                            <MacPro />
                        ) : (
                            <MacStudio />
                        )}
                    </group>
                </group>
            ))}
            <Cable curve={bridge} bottleneck />
            <LinkTraffic curve={bridge} state={state} />
            <Switch x={-1.6} state={state} direction={0} />
            <Switch x={1.6} state={state} direction={1} />
            <Packets links={links} state={state} />
            <DroppedPackets links={links} state={state} />
        </group>
    );
}

function cameraTransition(camera, orbit, position, target, zoom) {
    const start = camera.position.clone();
    const fromTarget = orbit.target.clone();
    const fromZoom = camera.zoom;
    orbit.enableDamping = false;
    orbit.update();
    camera.position.copy(start);
    camera.zoom = fromZoom;
    orbit.target.copy(fromTarget);
    camera.updateProjectionMatrix();
    orbit.update();
    const from = new Spherical().setFromVector3(start.sub(fromTarget));
    const to = new Spherical().setFromVector3(position.clone().sub(target));
    to.theta =
        from.theta + Math.atan2(Math.sin(to.theta - from.theta), Math.cos(to.theta - from.theta));

    return {
        start: performance.now(),
        from,
        to,
        target: fromTarget,
        toTarget: target,
        zoom: fromZoom,
        toZoom: zoom,
    };
}

export default function NetworkScene({ running, reset }) {
    return (
        <Canvas
            shadows="percentage"
            orthographic
            dpr={3}
            camera={{ position: [8.5, 9.5, 14], zoom: 45, near: 0.1, far: 80 }}
            frameloop={running ? "always" : "demand"}
            gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
            fallback={
                <div className="canvas-fallback">4 senders → 10 Mbps bottleneck → 4 receivers</div>
            }
        >
            <hemisphereLight args={["#f4f4f5", "#27272a", 1.4]} />
            <directionalLight
                position={[-4, 10, 6]}
                intensity={3}
                castShadow
                shadow-mapSize={[2048, 2048]}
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
            <Network running={running} reset={reset} />
        </Canvas>
    );
}
