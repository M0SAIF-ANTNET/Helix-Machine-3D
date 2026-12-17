import { useContext, useMemo, useRef, createContext, type ReactNode } from "react";
import { useFrame } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import * as THREE from "three";
import { M, type PartId, type PanelMode, PARTS, mm, estimates } from "@/lib/helix/spec";
import { createChainGuard, createHelicalFlight } from "@/lib/helix/geometry";

const NO_CLIP: THREE.Plane[] = [];

const COLOR = {
  steel: "#3c4146",
  ss: "#c3c7cc",
  paint: "#d8d4cc",
  dark: "#2a2e32",
  rubber: "#17181a",
  green: "#2c6842",
  pu: "#3a3e3a",
  tote: "#c4b39a",
  brass: "#8a7344",
} as const;

type Finish = keyof typeof COLOR;

const METAL: Record<Finish, number> = {
  steel: 0.72,
  ss: 0.86,
  paint: 0.04,
  dark: 0.55,
  rubber: 0.02,
  green: 0.08,
  pu: 0.12,
  tote: 0.02,
  brass: 0.7,
};

const ROUGH: Record<Finish, number> = {
  steel: 0.38,
  ss: 0.28,
  paint: 0.62,
  dark: 0.45,
  rubber: 0.9,
  green: 0.5,
  pu: 0.72,
  tote: 0.84,
  brass: 0.35,
};

type Ctx = {
  selected: PartId | null;
  onSelect: (id: PartId | null) => void;
  planes: THREE.Plane[];
  solo: boolean;
  panelMode: PanelMode;
};

const MachineCtx = createContext<Ctx | null>(null);

function useMachine() {
  const value = useContext(MachineCtx);
  if (!value) throw new Error("HELIX machine context missing");
  return value;
}

function useLook(id: PartId, clip: boolean) {
  const { selected, solo, planes } = useMachine();
  const hot = selected === id;
  const dim = solo && selected !== null && !hot;
  return {
    emissive: hot ? "#143d24" : "#000000",
    emissiveIntensity: hot ? 0.85 : 0,
    transparent: dim,
    opacity: dim ? 0.06 : 1,
    depthWrite: !dim,
    clippingPlanes: clip ? planes : NO_CLIP,
    clipShadows: clip,
  };
}

function Box({
  id,
  pos,
  size,
  finish,
  rot,
  clip = false,
  cast = true,
}: {
  id: PartId;
  pos: [number, number, number];
  size: [number, number, number];
  finish: Finish;
  rot?: [number, number, number];
  clip?: boolean;
  cast?: boolean;
}) {
  const look = useLook(id, clip);
  return (
    <mesh position={pos} rotation={rot} castShadow={cast} receiveShadow>
      <boxGeometry args={size} />
      <meshStandardMaterial
        color={COLOR[finish]}
        metalness={METAL[finish]}
        roughness={ROUGH[finish]}
        {...look}
      />
    </mesh>
  );
}

function Cyl({
  id,
  pos,
  args,
  finish,
  rot,
  clip = false,
  open = false,
  cast = true,
  pass = false,
}: {
  id: PartId;
  pos: [number, number, number];
  args: [number, number, number, number?];
  finish: Finish;
  rot?: [number, number, number];
  clip?: boolean;
  open?: boolean;
  cast?: boolean;
  pass?: boolean;
}) {
  const look = useLook(id, clip);
  const segs = args[3] ?? 28;
  return (
    <mesh position={pos} rotation={rot} castShadow={cast} receiveShadow raycast={pass ? noopRaycast : undefined}>
      <cylinderGeometry args={[args[0], args[1], args[2], segs, 1, open]} />
      <meshStandardMaterial
        color={COLOR[finish]}
        metalness={METAL[finish]}
        roughness={ROUGH[finish]}
        side={open || clip ? THREE.DoubleSide : THREE.FrontSide}
        {...look}
      />
    </mesh>
  );
}

function Hit({ id, children }: { id: PartId; children: ReactNode }) {
  const { onSelect } = useMachine();
  return (
    <group
      onClick={(event) => {
        event.stopPropagation();
        onSelect(id);
      }}
    >
      {children}
    </group>
  );
}

const noopRaycast = () => {};

function Boom({
  explode,
  offset,
  reduced,
  children,
}: {
  explode: number;
  offset: [number, number, number];
  reduced: boolean;
  children: ReactNode;
}) {
  const ref = useRef<THREE.Group>(null);
  useFrame((_, delta) => {
    const group = ref.current;
    if (!group) return;
    const tx = offset[0] * explode;
    const ty = offset[1] * explode;
    const tz = offset[2] * explode;
    if (reduced) {
      group.position.set(tx, ty, tz);
      return;
    }
    const k = 1 - Math.exp(-7 * Math.min(delta, 0.1));
    group.position.x += (tx - group.position.x) * k;
    group.position.y += (ty - group.position.y) * k;
    group.position.z += (tz - group.position.z) * k;
  });
  return <group ref={ref}>{children}</group>;
}

function DrumMotion({
  spin,
  indexTick,
  reduced,
  children,
}: {
  spin: boolean;
  indexTick: number;
  reduced: boolean;
  children: ReactNode;
}) {
  const ref = useRef<THREE.Group>(null);
  const indexing = useRef(false);
  const prev = useRef(indexTick);
  useFrame((_, delta) => {
    const group = ref.current;
    if (!group) return;
    if (indexTick !== prev.current) {
      prev.current = indexTick;
      indexing.current = true;
    }
    const d = Math.min(delta, 0.1);
    if (indexing.current) {
      let deltaA = ((0 - group.rotation.x) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI;
      if (reduced || Math.abs(deltaA) < 0.02) {
        group.rotation.x = 0;
        indexing.current = false;
        return;
      }
      group.rotation.x += deltaA * Math.min(1, d * 3.2);
      return;
    }
    if (spin) group.rotation.x += d * 0.62;
  });
  return <group ref={ref}>{children}</group>;
}

function Pinion({
  spin,
  indexTick,
  reduced,
}: {
  spin: boolean;
  indexTick: number;
  reduced: boolean;
}) {
  const ref = useRef<THREE.Group>(null);
  const indexing = useRef(false);
  const prev = useRef(indexTick);
  useFrame((_, delta) => {
    const group = ref.current;
    if (!group) return;
    if (indexTick !== prev.current) {
      prev.current = indexTick;
      indexing.current = true;
    }
    const d = Math.min(delta, 0.1);
    if (indexing.current) {
      if (reduced || Math.abs(group.rotation.x) < 0.05) {
        group.rotation.x = 0;
        indexing.current = false;
        return;
      }
      group.rotation.x += (0 - group.rotation.x) * Math.min(1, d * 3.2);
      return;
    }
    if (spin) group.rotation.x -= d * 0.62 * (M.sprocketR / M.pinionR);
  });
  return (
    <group ref={ref} position={[M.sprocketX, M.axisY - M.driveDrop, 0]}>
      <Sprocket id="drive" radius={M.pinionR} teeth={10} thickness={0.018} />
    </group>
  );
}

function Sprocket({
  id,
  radius,
  teeth,
  thickness,
}: {
  id: PartId;
  radius: number;
  teeth: number;
  thickness: number;
}) {
  const look = useLook(id, false);
  return (
    <group>
      <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[radius * 0.78, radius * 0.78, thickness, 32]} />
        <meshStandardMaterial color={COLOR.steel} metalness={0.74} roughness={0.36} {...look} />
      </mesh>
      <mesh rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[radius * 0.22, radius * 0.22, thickness * 1.4, 16]} />
        <meshStandardMaterial color={COLOR.dark} metalness={0.6} roughness={0.4} {...look} />
      </mesh>
      {Array.from({ length: teeth }, (_, i) => {
        const a = (i / teeth) * Math.PI * 2;
        const r = radius * 0.9;
        return (
          <mesh key={i} position={[0, Math.cos(a) * r, Math.sin(a) * r]} rotation={[a, 0, 0]}>
            <boxGeometry args={[thickness, radius * 0.2, radius * 0.09]} />
            <meshStandardMaterial color={COLOR.dark} metalness={0.7} roughness={0.4} {...look} />
          </mesh>
        );
      })}
    </group>
  );
}

function Frame() {
  const x0 = M.frameX0;
  const x1 = M.frameX1;
  const len = x1 - x0;
  const mid = (x0 + x1) / 2;
  const z = M.railZ;
  const y = M.railY;
  const s = M.rail;
  const posts = [-1.05, -0.4, 0.4, 1.05];
  return (
    <Hit id="frame">
      {([-z, z] as const).map((rz) => (
        <Box key={rz} id="frame" pos={[mid, y, rz]} size={[len, s, s]} finish="steel" />
      ))}
      {posts.map((x) => (
        <Box key={x} id="frame" pos={[x, y, 0]} size={[s, s, z * 2]} finish="steel" />
      ))}
      {posts.flatMap((x) =>
        ([-z, z] as const).map((rz) => (
          <group key={`${x}-${rz}`}>
            <Box id="frame" pos={[x, y * 0.55, rz]} size={[s, y - 0.08, s]} finish="steel" />
            <Cyl id="frame" pos={[x, 0.07, rz]} args={[0.016, 0.016, 0.14, 12]} finish="dark" cast={false} />
            <Box id="frame" pos={[x, 0.012, rz]} size={[0.12, 0.02, 0.12]} finish="dark" cast={false} />
          </group>
        )),
      )}
      {([-0.55, 0.55] as const).map((x) => (
        <group key={x} position={[x, 0.2, 0]}>
          <Box id="frame" pos={[0, -0.04, 0]} size={[0.2, 0.008, 1.35]} finish="steel" />
          <Box id="frame" pos={[0, 0.04, 0]} size={[0.2, 0.008, 1.35]} finish="steel" />
          <Box id="frame" pos={[-0.09, 0, 0]} size={[0.008, 0.08, 1.35]} finish="steel" />
          <Box id="frame" pos={[0.09, 0, 0]} size={[0.008, 0.08, 1.35]} finish="steel" />
        </group>
      ))}
    </Hit>
  );
}

function RollerSupports() {
  const dist = M.ringR + M.rollerR;
  const dy = -Math.cos(M.rollerAng) * dist;
  const dz = Math.sin(M.rollerAng) * dist;
  const stations = [-M.ringX, M.ringX];
  return (
    <Hit id="support">
      {stations.map((x) =>
        ([-1, 1] as const).map((side) => {
          const y = M.axisY + dy;
          const z = side * dz;
          return (
            <group key={`${x}-${side}`}>
              <Cyl
                id="support"
                pos={[x, y, z]}
                rot={[0, 0, Math.PI / 2]}
                args={[M.rollerR, M.rollerR, 0.07, 22]}
                finish="pu"
              />
              <Cyl
                id="support"
                pos={[x, y, z]}
                rot={[0, 0, Math.PI / 2]}
                args={[0.018, 0.018, 0.16, 12]}
                finish="steel"
                cast={false}
              />
              <Box id="support" pos={[x - 0.07, y - 0.04, z]} size={[0.04, 0.08, 0.05]} finish="dark" />
              <Box id="support" pos={[x + 0.07, y - 0.04, z]} size={[0.04, 0.08, 0.05]} finish="dark" />
              <Box
                id="support"
                pos={[x, (y - 0.08 + M.railY) / 2, z]}
                size={[0.05, y - 0.08 - M.railY, 0.05]}
                finish="steel"
              />
            </group>
          );
        }),
      )}
      <Cyl
        id="support"
        pos={[M.ringX, M.axisY, M.ringR + 0.03]}
        rot={[Math.PI / 2, 0, 0]}
        args={[0.028, 0.028, 0.04, 14]}
        finish="pu"
      />
      <Box id="support" pos={[M.ringX, M.axisY, M.ringR + 0.08]} size={[0.06, 0.08, 0.06]} finish="steel" />
    </Hit>
  );
}

function DrumBody() {
  const R = M.drumR;
  const L = M.drumL;
  const { section } = useSection();
  return (
    <Hit id="drum">
      <Cyl
        id="drum"
        pos={[0, 0, 0]}
        rot={[0, 0, Math.PI / 2]}
        args={[R, R, L, 48]}
        finish="ss"
        open
        clip
        pass={section}
      />
      {([-1, 1] as const).map((side) => (
        <group key={side}>
          <mesh position={[side * (L / 2 + 0.004), 0, 0]} rotation={[0, side * Math.PI / 2, 0]} castShadow>
            <ringGeometry args={[side < 0 ? 0.075 : 0.04, R - 0.008, 40]} />
            <EndMat />
          </mesh>
          <Cyl
            id="drum"
            pos={[side * (L / 2 - 0.012), 0, 0]}
            rot={[0, 0, Math.PI / 2]}
            args={[R + 0.012, R + 0.012, 0.028, 40]}
            finish="ss"
            open
            clip
          />
          {Array.from({ length: 8 }, (_, i) => {
            const a = (i / 8) * Math.PI * 2;
            return (
              <mesh
                key={i}
                position={[side * (L / 2 + 0.012), Math.cos(a) * 0.42, Math.sin(a) * 0.42]}
                rotation={[0, 0, Math.PI / 2]}
              >
                <cylinderGeometry args={[0.01, 0.01, 0.012, 6]} />
                <meshStandardMaterial color={COLOR.dark} metalness={0.7} roughness={0.4} />
              </mesh>
            );
          })}
        </group>
      ))}
      {([-M.ringX, M.ringX] as const).map((x) => (
        <Cyl
          key={x}
          id="drum"
          pos={[x, 0, 0]}
          rot={[0, 0, Math.PI / 2]}
          args={[M.ringR, M.ringR, M.ringW, 40]}
          finish="steel"
          open
          clip
        />
      ))}
      <mesh position={[-0.15, R + 0.012, 0]} castShadow>
        <boxGeometry args={[0.44, 0.028, 0.32]} />
        <meshStandardMaterial color={COLOR.ss} metalness={0.8} roughness={0.32} />
      </mesh>
      <mesh position={[-0.15, R + 0.034, 0]} castShadow>
        <boxGeometry args={[0.48, 0.016, 0.36]} />
        <meshStandardMaterial color={COLOR.paint} metalness={0.08} roughness={0.55} />
      </mesh>
      <mesh position={[-0.15, R + 0.022, 0]}>
        <boxGeometry args={[0.4, 0.006, 0.28]} />
        <meshStandardMaterial color={COLOR.rubber} roughness={0.9} />
      </mesh>
      <Cyl
        id="drum"
        pos={[-0.36, R + 0.04, 0.12]}
        rot={[Math.PI / 2, 0, 0]}
        args={[0.012, 0.012, 0.08, 8]}
        finish="dark"
        cast={false}
      />
      <mesh position={[0.55, -(R + 0.02), 0]} castShadow>
        <boxGeometry args={[0.28, 0.04, 0.22]} />
        <meshStandardMaterial color={COLOR.ss} metalness={0.8} roughness={0.32} />
      </mesh>
      <mesh position={[0.55, -(R + 0.05), 0]}>
        <boxGeometry args={[0.16, 0.02, 0.08]} />
        <meshStandardMaterial color={COLOR.dark} metalness={0.5} roughness={0.45} />
      </mesh>
      <Box id="drum" pos={[0.2, R - 0.004, 0.02]} size={[L * 0.7, 0.006, 0.01]} finish="dark" cast={false} />
    </Hit>
  );
}

function EndMat() {
  const look = useLook("drum", true);
  return (
    <meshStandardMaterial
      color={COLOR.ss}
      metalness={METAL.ss}
      roughness={ROUGH.ss}
      side={THREE.DoubleSide}
      {...look}
    />
  );
}

function Flights() {
  const geo = useMemo(() => createHelicalFlight(0.1, 0.42, 1.26, 3.15, 0.006), []);
  const look = useLook("flights", false);
  const paddles = [0, 1, 2, 3, 4, 5];
  return (
    <Hit id="flights">
      <mesh geometry={geo} castShadow>
        <meshStandardMaterial
          color={COLOR.ss}
          metalness={0.8}
          roughness={0.34}
          side={THREE.DoubleSide}
          {...look}
        />
      </mesh>
      {paddles.map((i) => {
        const a = (i / 6) * Math.PI * 2 + 0.5;
        return (
          <mesh key={i} position={[-0.42 + (i % 3) * 0.38, 0, 0]} rotation={[a, 0, 0]}>
            <mesh position={[0, 0.45, 0]}>
              <boxGeometry args={[0.1, 0.055, 0.04]} />
              <meshStandardMaterial color={COLOR.ss} metalness={0.78} roughness={0.36} {...look} />
            </mesh>
          </mesh>
        );
      })}
    </Hit>
  );
}

function Drive({
  spin,
  indexTick,
  reduced,
}: {
  spin: boolean;
  indexTick: number;
  reduced: boolean;
}) {
  const y = M.axisY - M.driveDrop;
  const guard = useMemo(() => createChainGuard(M.driveDrop, M.sprocketR, M.pinionR), []);
  const look = useLook("drive", false);
  return (
    <Hit id="drive">
      <mesh geometry={guard} position={[M.sprocketX - 0.03, M.axisY, 0]} castShadow>
        <meshStandardMaterial color={COLOR.paint} metalness={0.06} roughness={0.58} {...look} />
      </mesh>
      <Box id="drive" pos={[-0.98, y, -0.02]} size={[0.24, 0.18, 0.2]} finish="dark" />
      <Cyl
        id="drive"
        pos={[-0.98, y, -0.24]}
        rot={[Math.PI / 2, 0, 0]}
        args={[0.072, 0.072, 0.28, 24]}
        finish="dark"
      />
      {Array.from({ length: 6 }, (_, i) => (
        <Cyl
          key={i}
          id="drive"
          pos={[-0.98, y, -0.14 - i * 0.035]}
          rot={[Math.PI / 2, 0, 0]}
          args={[0.088, 0.088, 0.008, 20]}
          finish="steel"
          cast={false}
        />
      ))}
      <Box id="drive" pos={[-0.98, y + 0.06, -0.32]} size={[0.08, 0.06, 0.07]} finish="dark" cast={false} />
      <Box id="drive" pos={[-0.98, 0.4, -0.02]} size={[0.32, 0.04, 0.26]} finish="steel" />
      <Box id="drive" pos={[-0.98, 0.36, -0.02]} size={[0.08, 0.08, 0.08]} finish="steel" />
      <Cyl
        id="drive"
        pos={[-0.86, y, 0]}
        rot={[0, 0, Math.PI / 2]}
        args={[0.022, 0.022, 0.12, 14]}
        finish="steel"
        cast={false}
      />
      <Pinion spin={spin} indexTick={indexTick} reduced={reduced} />
    </Hit>
  );
}

function Inlet() {
  return (
    <Hit id="inlet">
      <Cyl
        id="inlet"
        pos={[0, M.axisY, 0]}
        rot={[0, 0, Math.PI / 2]}
        args={[0.03, 0.03, 1.7, 18]}
        finish="ss"
      />
      {Array.from({ length: 12 }, (_, i) => (
        <mesh key={i} position={[-0.55 + i * 0.09, M.axisY - 0.03, 0]} rotation={[0, 0, 0]}>
          <cylinderGeometry args={[0.006, 0.006, 0.008, 8]} />
          <meshStandardMaterial color={COLOR.rubber} />
        </mesh>
      ))}
      <Cyl
        id="inlet"
        pos={[-0.98, M.axisY, 0]}
        rot={[0, 0, Math.PI / 2]}
        args={[0.078, 0.078, 0.16, 20]}
        finish="dark"
      />
      <Box id="inlet" pos={[-1.16, M.axisY, 0]} size={[0.07, 0.2, 0.2]} finish="paint" />
      <Box id="inlet" pos={[-1.2, M.axisY, 0]} size={[0.02, 0.16, 0.16]} finish="dark" />
      {[0.08, -0.08, 0.14].map((z, i) => (
        <Cyl
          key={z}
          id="inlet"
          pos={[-0.64, M.axisY, z]}
          rot={[0, 0, Math.PI / 2]}
          args={[0.006, 0.006, 0.32 + i * 0.08, 8]}
          finish={i === 2 ? "brass" : "ss"}
          cast={false}
        />
      ))}
      <Box id="inlet" pos={[-0.9, M.axisY + 0.14, 0.16]} size={[0.06, 0.08, 0.08]} finish="steel" />
    </Hit>
  );
}

function Discharge() {
  return (
    <Hit id="discharge">
      <Box id="discharge" pos={[0.58, 0.46, 0]} size={[0.42, 0.02, 0.36]} finish="ss" />
      <Box id="discharge" pos={[0.42, 0.62, 0]} size={[0.02, 0.26, 0.36]} finish="ss" />
      <Box id="discharge" pos={[0.74, 0.62, 0]} size={[0.02, 0.26, 0.36]} finish="ss" />
      <Box id="discharge" pos={[0.58, 0.58, 0.2]} size={[0.16, 0.16, 0.28]} finish="ss" />
      <Box id="discharge" pos={[0.58, 0.42, 0.42]} size={[0.18, 0.16, 0.22]} finish="ss" />
      <Box id="discharge" pos={[0.58, 0.2, 0.78]} size={[0.62, 0.32, 0.42]} finish="tote" />
      <Box id="discharge" pos={[0.58, 0.37, 0.78]} size={[0.56, 0.02, 0.36]} finish="dark" cast={false} />
    </Hit>
  );
}

function Vent() {
  return (
    <Hit id="vent">
      <Cyl
        id="vent"
        pos={[0.2, 1.36, -0.78]}
        rot={[Math.PI / 2, 0, 0]}
        args={[0.1, 0.1, 0.12, 20]}
        finish="dark"
      />
      <Box id="vent" pos={[0.2, 1.5, -0.55]} size={[0.12, 0.1, 0.36]} finish="steel" />
      <Box id="vent" pos={[0.2, 0.95, -0.86]} size={[0.12, 0.7, 0.12]} finish="steel" />
      <Box id="vent" pos={[0.2, 0.58, -0.9]} size={[0.5, 0.46, 0.32]} finish="paint" />
      <Box id="vent" pos={[0.2, 0.82, -0.9]} size={[0.42, 0.012, 0.24]} finish="green" cast={false} />
      <Cyl
        id="vent"
        pos={[0.38, 0.7, -1.02]}
        rot={[Math.PI / 2, 0, 0]}
        args={[0.025, 0.025, 0.04, 12]}
        finish="dark"
        cast={false}
      />
    </Hit>
  );
}

function Housing({ explode, reduced }: { explode: number; reduced: boolean }) {
  const { panelMode, planes } = useMachine();
  const plate = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 220;
    const g = canvas.getContext("2d");
    if (!g) return null;
    g.fillStyle = "#2a2e28";
    g.fillRect(0, 0, 512, 220);
    g.strokeStyle = "#2c6842";
    g.lineWidth = 10;
    g.strokeRect(12, 12, 488, 196);
    g.fillStyle = "#e7ece4";
    g.font = "600 84px sans-serif";
    g.fillText("HELIX", 36, 112);
    g.fillStyle = "#9aaf9a";
    g.font = "500 26px sans-serif";
    g.fillText("WASTE  →  FERTILIZER", 40, 158);
    const texture = new THREE.CanvasTexture(canvas);
    texture.anisotropy = 8;
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }, []);
  if (panelMode === "off") return null;
  const ghost = panelMode === "ghost";
  const y = (M.housingY0 + M.housingY1) / 2;
  const h = M.housingY1 - M.housingY0;
  const panels: {
    pos: [number, number, number];
    size: [number, number, number];
    slide: [number, number, number];
  }[] = [
    { pos: [0, y, M.housingZ], size: [M.housingX * 2, h, 0.012], slide: [0, 0, 1] },
    { pos: [0, y, -M.housingZ], size: [M.housingX * 2, h, 0.012], slide: [0, 0, -1] },
    { pos: [-M.housingX, y, 0], size: [0.012, h, M.housingZ * 2], slide: [-1, 0, 0] },
    { pos: [M.housingX, y, 0], size: [0.012, h, M.housingZ * 2], slide: [1, 0, 0] },
    { pos: [0.42, M.housingY1, 0], size: [1.28, 0.012, M.housingZ * 2 - 0.04], slide: [0, 1, 0] },
  ];
  return (
    <group>
      {panels.map((panel, i) => (
        <PanelShell
          key={i}
          explode={explode}
          reduced={reduced}
          ghost={ghost}
          planes={planes}
          pos={panel.pos}
          size={panel.size}
          slide={panel.slide}
          gain={0.7}
        />
      ))}
      <PanelShell
        explode={explode}
        reduced={reduced}
        ghost={ghost}
        planes={planes}
        pos={[0.05, 1.0, M.housingZ + 0.012]}
        size={[0.82, 0.9, 0.012]}
        slide={[0, 0, 1]}
        gain={1.15}
      />
      <PanelShell
        explode={explode}
        reduced={reduced}
        ghost={ghost}
        planes={planes}
        pos={[-0.32, M.housingY1 + 0.03, 0]}
        size={[0.62, 0.02, 0.5]}
        slide={[0, 1, 0]}
        gain={1.15}
      />
      <PanelShell
        explode={explode}
        reduced={reduced}
        ghost={ghost}
        planes={planes}
        pos={[0, 1.5, M.housingZ + 0.02]}
        size={[1.7, 0.02, 0.008]}
        slide={[0, 0, 1]}
        gain={0.7}
        finish="green"
      />
      {plate && (
        <PanelShell
          explode={explode}
          reduced={reduced}
          ghost={ghost}
          planes={planes}
          pos={[0.05, 1.02, M.housingZ + 0.026]}
          size={[0.36, 0.16, 0.006]}
          slide={[0, 0, 1]}
          gain={1.15}
          map={plate}
        />
      )}
    </group>
  );
}

function PanelShell({
  pos,
  size,
  slide,
  explode,
  reduced,
  ghost,
  planes,
  gain,
  finish = "paint",
  map,
}: {
  pos: [number, number, number];
  size: [number, number, number];
  slide: [number, number, number];
  explode: number;
  reduced: boolean;
  ghost: boolean;
  planes: THREE.Plane[];
  gain: number;
  finish?: Finish;
  map?: THREE.Texture | null;
}) {
  const ref = useRef<THREE.Group>(null);
  const look = useLook("housing", true);
  const { section } = useSection();
  useFrame((_, delta) => {
    const group = ref.current;
    if (!group) return;
    const tx = slide[0] * explode * gain;
    const ty = slide[1] * explode * gain;
    const tz = slide[2] * explode * gain;
    if (reduced) {
      group.position.set(tx, ty, tz);
      return;
    }
    const k = 1 - Math.exp(-7 * Math.min(delta, 0.1));
    group.position.x += (tx - group.position.x) * k;
    group.position.y += (ty - group.position.y) * k;
    group.position.z += (tz - group.position.z) * k;
  });
  const { onSelect } = useMachine();
  const opaque = !ghost && look.opacity === 1;
  return (
    <group ref={ref}>
      <mesh
        position={pos}
        castShadow={opaque}
        receiveShadow
        raycast={ghost || section ? noopRaycast : undefined}
        onClick={(event) => {
          event.stopPropagation();
          onSelect("housing");
        }}
      >
        <boxGeometry args={size} />
        <meshStandardMaterial
          color={map ? "#ffffff" : COLOR[finish]}
          map={map ?? null}
          metalness={map ? 0.2 : METAL[finish]}
          roughness={map ? 0.55 : ROUGH[finish]}
          transparent={ghost || look.transparent}
          opacity={ghost ? Math.min(look.opacity, 0.28) : look.opacity}
          depthWrite={!ghost && look.depthWrite}
          emissive={look.emissive}
          emissiveIntensity={look.emissiveIntensity}
          clippingPlanes={planes}
          clipShadows
          side={ghost ? THREE.DoubleSide : THREE.FrontSide}
        />
      </mesh>
    </group>
  );
}

const SectionCtx = createContext(false);
function useSection() {
  return { section: useContext(SectionCtx) };
}

function ControlsBox() {
  return (
    <Hit id="controls">
      <Box id="controls" pos={[0.72, 0.62, 0.74]} size={[0.32, 0.4, 0.12]} finish="dark" />
      <Box id="controls" pos={[0.72, 0.66, 0.806]} size={[0.2, 0.14, 0.008]} finish="steel" cast={false} />
      <mesh position={[0.84, 0.76, 0.812]}>
        <sphereGeometry args={[0.012, 12, 12]} />
        <meshStandardMaterial color={COLOR.green} emissive={COLOR.green} emissiveIntensity={0.4} />
      </mesh>
      <Cyl
        id="controls"
        pos={[0.72, 0.38, 0.78]}
        args={[0.012, 0.012, 0.16, 8]}
        finish="dark"
        cast={false}
      />
      <Cyl
        id="controls"
        pos={[0.15, 0.36, M.railZ]}
        rot={[0, 0, Math.PI / 2]}
        args={[0.012, 0.012, 1.15, 8]}
        finish="dark"
        cast={false}
      />
      <Cyl
        id="controls"
        pos={[-0.98, 0.48, 0.28]}
        rot={[Math.PI / 2, 0, 0]}
        args={[0.012, 0.012, 0.55, 8]}
        finish="dark"
        cast={false}
      />
    </Hit>
  );
}

function Callouts({ selected }: { selected: PartId | null }) {
  const env = estimates().envelope;
  const tags: { pos: [number, number, number]; text: string }[] = [
    { pos: [0, 0.08, 1.05], text: `${mm(env.length)} mm overall length` },
    { pos: [1.45, 0.9, 0], text: `${mm(env.height)} mm high` },
    { pos: [0, 1.72, 0], text: `Ø${mm(M.drumR * 2)} drum` },
  ];
  if (selected) {
    const name = PARTS.find((part) => part.id === selected)?.name ?? selected;
    tags.push({ pos: [0, 1.9, 0.15], text: name });
  }
  return (
    <group>
      {tags.map((tag) => (
        <Html key={tag.text} position={tag.pos} center zIndexRange={[8, 0]} style={{ pointerEvents: "none" }}>
          <span className="callout">{tag.text}</span>
        </Html>
      ))}
    </group>
  );
}

export function HelixMachine({
  explode,
  spin,
  indexTick,
  section,
  panelMode,
  selected,
  onSelect,
  solo,
  callouts,
  reduced,
}: {
  explode: number;
  spin: boolean;
  indexTick: number;
  section: boolean;
  panelMode: PanelMode;
  selected: PartId | null;
  onSelect: (id: PartId | null) => void;
  solo: boolean;
  callouts: boolean;
  reduced: boolean;
}) {
  const planes = useMemo(() => {
    if (!section) return NO_CLIP;
    return [new THREE.Plane(new THREE.Vector3(0, 0, -1), 0.01)];
  }, [section]);

  const ctx = useMemo<Ctx>(
    () => ({ selected, onSelect, planes, solo, panelMode }),
    [selected, onSelect, planes, solo, panelMode],
  );

  return (
    <MachineCtx.Provider value={ctx}>
      <SectionCtx.Provider value={section}>
        <group>
          <Boom explode={explode} offset={[0, -0.08, 0]} reduced={reduced}>
            <Frame />
          </Boom>

          <Boom explode={explode} offset={[0, 0.42, 0]} reduced={reduced}>
            <DrumMotion spin={spin} indexTick={indexTick} reduced={reduced}>
              <group position={[0, M.axisY, 0]}>
                <DrumBody />
                <Flights />
                <group position={[M.sprocketX, 0, 0]}>
                  <Sprocket id="drum" radius={M.sprocketR} teeth={28} thickness={0.02} />
                </group>
                <mesh position={[-0.8, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
                  <cylinderGeometry args={[0.09, 0.09, 0.045, 20]} />
                  <meshStandardMaterial color={COLOR.brass} metalness={0.65} roughness={0.38} />
                </mesh>
              </group>
            </DrumMotion>
          </Boom>

          <Boom explode={explode} offset={[0, -0.12, 0]} reduced={reduced}>
            <RollerSupports />
          </Boom>

          <Boom explode={explode} offset={[-0.38, 0, -0.22]} reduced={reduced}>
            <Drive spin={spin} indexTick={indexTick} reduced={reduced} />
          </Boom>

          <Boom explode={explode} offset={[-0.45, 0.28, 0]} reduced={reduced}>
            <Inlet />
          </Boom>

          <Boom explode={explode} offset={[0.28, -0.1, 0.24]} reduced={reduced}>
            <Discharge />
          </Boom>

          <Boom explode={explode} offset={[0, 0.12, -0.45]} reduced={reduced}>
            <Vent />
          </Boom>

          <Housing explode={explode} reduced={reduced} />

          <Boom explode={explode} offset={[0.1, 0, 0.4]} reduced={reduced}>
            <ControlsBox />
          </Boom>

          {callouts && <Callouts selected={selected} />}
        </group>
      </SectionCtx.Provider>
    </MachineCtx.Provider>
  );
}
