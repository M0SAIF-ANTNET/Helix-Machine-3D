import * as THREE from "three";

/** Radial flight centered on X. Normals are computed; render double-sided. */
export function createHelicalFlight(
  innerR: number,
  outerR: number,
  length: number,
  turns: number,
  thickness: number,
): THREE.BufferGeometry {
  const steps = Math.max(48, Math.round(turns * 72));
  const positions: number[] = [];
  const indices: number[] = [];
  const half = thickness / 2;

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const ang = t * turns * Math.PI * 2;
    const x = (t - 0.5) * length;
    const c = Math.cos(ang);
    const s = Math.sin(ang);
    const ty = -s;
    const tz = c;
    for (const r of [innerR, outerR]) {
      for (const side of [-1, 1] as const) {
        positions.push(x, c * r + ty * half * side, s * r + tz * half * side);
      }
    }
  }

  const quad = (a: number, b: number, c: number, d: number) => {
    indices.push(a, b, c, a, c, d);
  };

  for (let i = 0; i < steps; i++) {
    const a = i * 4;
    const b = (i + 1) * 4;
    quad(a + 1, b + 1, b + 3, a + 3);
    quad(a + 2, b + 2, b, a);
    quad(a + 3, b + 3, b + 2, a + 2);
    quad(a, b, b + 1, a + 1);
  }

  const last = steps * 4;
  quad(0, 1, 3, 2);
  quad(last + 2, last + 3, last + 1, last);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Open belt around two circles stacked on Y (same Z).
 * Returns [z, y] samples, y1 above y2, both radii positive, r1 > r2.
 */
export function externalBeltYZ(y1: number, r1: number, y2: number, r2: number, steps = 28): [number, number][] {
  const d = y1 - y2;
  const arg = Math.min(1, Math.max(-1, -(r1 - r2) / d));
  const a = Math.acos(arg);
  const points: [number, number][] = [];

  for (let i = 0; i <= steps; i++) {
    const t = -a + (2 * a * i) / steps;
    points.push([Math.sin(t) * r1, y1 + Math.cos(t) * r1]);
  }
  const sweep = Math.PI * 2 - 2 * a;
  for (let i = 1; i <= steps; i++) {
    const t = a + (sweep * i) / steps;
    points.push([Math.sin(t) * r2, y2 + Math.cos(t) * r2]);
  }
  return points;
}

export function createChainGuard(drop: number, r1: number, r2: number): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, r1 + 0.045, Math.PI / 2, -Math.PI / 2, true);
  shape.absarc(-drop, 0, r2 + 0.045, -Math.PI / 2, Math.PI / 2, true);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.01,
    bevelEnabled: false,
    curveSegments: 18,
  });
  geo.applyMatrix4(
    new THREE.Matrix4().makeBasis(
      new THREE.Vector3(0, 1, 0),
      new THREE.Vector3(0, 0, 1),
      new THREE.Vector3(1, 0, 0),
    ),
  );
  geo.computeVertexNormals();
  return geo;
}
