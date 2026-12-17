import { Suspense, useEffect, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer, OrbitControls } from "@react-three/drei";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import * as THREE from "three";
import { HelixMachine } from "@/components/helix/machine";
import { VIEW_CAM, type PanelMode, type PartId, type ViewId } from "@/lib/helix/spec";

function Rig({ view, reduced }: { view: ViewId; reduced: boolean }) {
  const camera = useThree((state) => state.camera);
  const controls = useThree((state) => state.controls) as OrbitControlsImpl | null;
  const last = useRef(view);
  const t = useRef(1);
  const fromP = useRef(new THREE.Vector3());
  const toP = useRef(new THREE.Vector3());
  const fromT = useRef(new THREE.Vector3(0, 0.9, 0));
  const toT = useRef(new THREE.Vector3());

  useEffect(() => {
    if (!controls) return;
    const stop = () => {
      t.current = 1;
    };
    controls.addEventListener("start", stop);
    return () => controls.removeEventListener("start", stop);
  }, [controls]);

  useFrame((_, delta) => {
    if (view !== last.current) {
      last.current = view;
      const preset = VIEW_CAM[view];
      fromP.current.copy(camera.position);
      toP.current.set(...preset.pos);
      if (controls) fromT.current.copy(controls.target);
      toT.current.set(...preset.target);
      if (reduced) {
        camera.position.copy(toP.current);
        controls?.target.copy(toT.current);
        controls?.update();
        t.current = 1;
      } else {
        t.current = 0;
      }
    }
    if (t.current >= 1 || !controls) return;
    t.current = Math.min(1, t.current + Math.min(delta, 0.1) * 1.45);
    const k = t.current * t.current * (3 - 2 * t.current);
    camera.position.lerpVectors(fromP.current, toP.current, k);
    controls.target.lerpVectors(fromT.current, toT.current, k);
    controls.update();
  });

  return null;
}

export function Scene({
  view,
  reduced,
  explode,
  spin,
  indexTick,
  section,
  panelMode,
  selected,
  onSelect,
  solo,
  callouts,
}: {
  view: ViewId;
  reduced: boolean;
  explode: number;
  spin: boolean;
  indexTick: number;
  section: boolean;
  panelMode: PanelMode;
  selected: PartId | null;
  onSelect: (id: PartId | null) => void;
  solo: boolean;
  callouts: boolean;
}) {
  return (
    <Canvas
      className="stage-canvas"
      shadows
      dpr={[1, 1.6]}
      camera={{ position: VIEW_CAM.iso.pos, fov: 30, near: 0.05, far: 40 }}
      gl={{ antialias: true, localClippingEnabled: true }}
      onPointerMissed={() => onSelect(null)}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.08;
        gl.localClippingEnabled = true;
      }}
    >
      <color attach="background" args={["#c5c0b6"]} />
      <hemisphereLight args={["#f4f1ea", "#6a645c", 0.62]} />
      <ambientLight intensity={0.2} />
      <directionalLight
        position={[5.5, 8, 4]}
        intensity={2.5}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-near={0.4}
        shadow-camera-far={26}
        shadow-camera-left={-4.5}
        shadow-camera-right={4.5}
        shadow-camera-top={4.5}
        shadow-camera-bottom={-4.5}
      />
      <directionalLight position={[-4, 3.2, -2]} intensity={0.5} color="#d7deea" />
      <Suspense fallback={null}>
        <Environment resolution={128}>
          <Lightformer form="rect" intensity={2} position={[0, 3.6, 2.2]} scale={[8, 3, 1]} />
          <Lightformer form="rect" intensity={1} position={[-4, 2, -2]} scale={[4, 2, 1]} color="#e6edf5" />
          <Lightformer form="rect" intensity={0.45} position={[3.2, 1.4, 4]} scale={[3, 2, 1]} />
        </Environment>
      </Suspense>
      <HelixMachine
        explode={explode}
        spin={spin}
        indexTick={indexTick}
        section={section}
        panelMode={panelMode}
        selected={selected}
        onSelect={onSelect}
        solo={solo}
        callouts={callouts}
        reduced={reduced}
      />
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
        onClick={(event) => {
          event.stopPropagation();
          onSelect(null);
        }}
      >
        <circleGeometry args={[8, 48]} />
        <meshStandardMaterial color="#b7b2a8" roughness={0.97} metalness={0} />
      </mesh>
      <ContactShadows position={[0, 0.002, 0]} opacity={0.38} scale={12} blur={2.4} far={3.2} />
      <Rig view={view} reduced={reduced} />
      <OrbitControls
        makeDefault
        enableDamping
        dampingFactor={0.08}
        maxPolarAngle={1.48}
        minDistance={1.35}
        maxDistance={9}
        target={[0, 0.9, 0]}
      />
    </Canvas>
  );
}
