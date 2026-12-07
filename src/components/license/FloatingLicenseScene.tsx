// ** React/Next.js Imports
import React, { Suspense, useEffect, useMemo, useRef, useState } from "react";

// ** Third-Party Imports
import {
  Environment,
  Float,
  Lightformer,
  OrbitControls,
  useTexture,
} from "@react-three/drei";
import { Canvas, useFrame } from "@react-three/fiber";
import * as THREE from "three";

// ** Local Imports
import { CANVAS_PAD } from "./scene-config";

/** Card size in scene units. 5:8, like the DOM card. */
export const CARD_W = 1.6;
export const CARD_H = 2.56;
const DEPTH = 0.03;
const RADIUS = 0.09; // 5.6% of width, the DOM card's corner
const FOV = 32;
const DISTANCE =
  (CARD_H * (1 + 2 * CANVAS_PAD)) / 2 / Math.tan((FOV * Math.PI) / 360);

function roundedRect(w: number, h: number, r: number) {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

/**
 * A flat rounded face whose UVs span 0..1 over the card. The back mesh is
 * turned half a turn, which already shows its texture the right way round.
 */
function faceGeometry() {
  const g = new THREE.ShapeGeometry(roundedRect(CARD_W, CARD_H, RADIUS), 12);
  const pos = g.attributes.position;
  const uv = g.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const u = (pos.getX(i) + CARD_W / 2) / CARD_W;
    uv.setXY(i, u, (pos.getY(i) + CARD_H / 2) / CARD_H);
  }
  uv.needsUpdate = true;
  return g;
}

type CardProps = {
  frontUrl: string;
  backUrl: string;
  edge: string;
  flipped: boolean;
  onReady?: () => void;
};

function Card({ frontUrl, backUrl, edge, flipped, onReady }: CardProps) {
  const [front, back] = useTexture([frontUrl, backUrl], (loaded) => {
    for (const t of Array.isArray(loaded) ? loaded : [loaded]) {
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
    }
  });
  const group = useRef<THREE.Group>(null);
  // Start on whichever side the DOM card was showing, so the swap is seamless.
  const [startY] = useState(() => (flipped ? Math.PI : 0));

  const geo = useMemo(() => {
    const body = new THREE.ExtrudeGeometry(
      roundedRect(CARD_W, CARD_H, RADIUS),
      { depth: DEPTH, bevelEnabled: false, curveSegments: 12 }
    );
    body.translate(0, 0, -DEPTH / 2);
    return { body, front: faceGeometry(), back: faceGeometry() };
  }, []);
  useEffect(() => () => Object.values(geo).forEach((g) => g.dispose()), [geo]);

  useEffect(() => onReady?.(), [onReady]);

  // Ease toward the flip target; drei's Float handles the idle drift.
  useFrame((_, dt) => {
    const g = group.current;
    if (!g) return;
    const target = flipped ? Math.PI : 0;
    g.rotation.y += (target - g.rotation.y) * Math.min(1, dt * 6);
  });

  // Laminate: a clearcoat with a little iridescence, so the foil shifts as the
  // card turns under the light. emissiveMap keeps the print readable in shadow.
  const face = (map: THREE.Texture) => (
    <meshPhysicalMaterial
      map={map}
      emissiveMap={map}
      emissive='#ffffff'
      emissiveIntensity={0.3}
      roughness={0.38}
      metalness={0}
      clearcoat={1}
      clearcoatRoughness={0.12}
      iridescence={0.7}
      iridescenceIOR={1.35}
      iridescenceThicknessRange={[120, 420]}
      transparent
      alphaTest={0.5}
    />
  );

  return (
    <group ref={group} rotation-y={startY}>
      <mesh geometry={geo.body}>
        <meshStandardMaterial color={edge} roughness={0.6} />
      </mesh>
      <mesh geometry={geo.front} position-z={DEPTH / 2 + 0.0005}>
        {face(front)}
      </mesh>
      <mesh
        geometry={geo.back}
        position-z={-DEPTH / 2 - 0.0005}
        rotation-y={Math.PI}
      >
        {face(back)}
      </mesh>
    </group>
  );
}

/**
 * OrbitControls claims every touch. Hand vertical swipes back to the page so a
 * phone can still scroll past the card; horizontal drags still spin it.
 */
function TouchScroll({ el }: { el: HTMLElement }) {
  useEffect(() => {
    const id = requestAnimationFrame(() => (el.style.touchAction = "pan-y"));
    return () => cancelAnimationFrame(id);
  }, [el]);
  return null;
}

export type FloatingLicenseSceneProps = Omit<CardProps, "edge"> & {
  accent: string;
  paper: string;
  /**
   * The element that takes drags: the card-sized box, not the padded canvas,
   * so the overhang never covers buttons next to the card.
   */
  surface: HTMLElement;
};

/** The issued license as an object: thickness, drift, foil, drag to spin. */
const FloatingLicenseScene = ({
  accent,
  paper,
  surface,
  ...card
}: FloatingLicenseSceneProps) => (
  <Canvas
    camera={{ position: [0, 0, DISTANCE], fov: FOV }}
    dpr={[1, 2]}
    // No tone mapping: the print should match the 2D card and share image.
    flat
    eventSource={surface}
    gl={{ antialias: true, alpha: true }}
    style={{ background: "transparent" }}
  >
    <ambientLight intensity={0.5} />
    <directionalLight position={[2.5, 3, 4]} intensity={1.1} />
    <Environment resolution={128}>
      <Lightformer
        form='rect'
        intensity={2.2}
        position={[0, 3, 3]}
        scale={[6, 1.2, 1]}
      />
      <Lightformer
        form='rect'
        color={accent}
        intensity={1.6}
        position={[-4, 0, 2]}
        rotation-y={Math.PI / 2}
        scale={[4, 4, 1]}
      />
      <Lightformer
        form='ring'
        intensity={1.2}
        position={[3, -1, 2]}
        scale={1.5}
      />
    </Environment>
    <Float speed={1.4} rotationIntensity={0.45} floatIntensity={0.5}>
      <Suspense fallback={null}>
        <Card {...card} edge={paper} />
      </Suspense>
    </Float>
    <OrbitControls
      domElement={surface}
      makeDefault
      enableZoom={false}
      enablePan={false}
      enableDamping
      rotateSpeed={0.7}
      minPolarAngle={Math.PI / 2 - 0.5}
      maxPolarAngle={Math.PI / 2 + 0.5}
    />
    <TouchScroll el={surface} />
  </Canvas>
);

export default FloatingLicenseScene;
