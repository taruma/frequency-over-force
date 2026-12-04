import * as THREE from 'three';

/** World axis a wood-grained member runs along. */
export type GrainAxis = 'x' | 'y' | 'z';

/** Texture-mapping options shared by boxes and planes. */
export interface UvOptions {
  /** Texture repeats per metre on every face (world-space UVs). */
  uvPerMeter?: number;
  /**
   * World axis the grain should follow, for textures whose grain runs along v.
   * Defaults to vertical on walls and along Z on horizontal faces.
   */
  grain?: GrainAxis;
  /** Separate repeat rates for u and v; overrides `uvPerMeter` per axis. */
  uvScale?: readonly [number, number];
  /** Offset in tile units added to the world-space UVs. */
  uvOffset?: readonly [number, number];
  /** Map the whole texture once across each face instead of using world space. */
  uvFit?: boolean;
}

/** One axis-aligned box in a batch, in metres. */
export interface BoxSpec extends UvOptions {
  /** Size along X, Y and Z. */
  w: number;
  h: number;
  d: number;
  /** Centre position. */
  x?: number;
  y?: number;
  z?: number;
}

/** Which way a single-sided plane faces. */
export type PlaneFacing = 'px' | 'nx' | 'py' | 'ny' | 'pz' | 'nz';

/** One single-sided quad in a batch, in metres. */
export interface PlaneSpec extends UvOptions {
  /** Extent along the first in-plane axis: Z for ±X faces, X otherwise. */
  w: number;
  /** Extent along the second in-plane axis: Z for ±Y faces, Y otherwise. */
  h: number;
  /** Centre position. */
  x?: number;
  y?: number;
  z?: number;
  facing: PlaneFacing;
}

type Corner = readonly [number, number, number];

interface FaceSpec {
  normal: readonly [number, number, number];
  /** Corner signs, counter-clockwise when seen from outside. */
  corners: ReadonlyArray<Corner>;
  /** 0..1 UVs for each corner when a face is mapped once (`uvFit`). */
  fit: ReadonlyArray<readonly [number, number]>;
}

const FACES: readonly FaceSpec[] = [
  {
    normal: [1, 0, 0],
    corners: [[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]],
    fit: [[0, 0], [1, 0], [1, 1], [0, 1]],
  },
  {
    normal: [-1, 0, 0],
    corners: [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]],
    fit: [[0, 0], [1, 0], [1, 1], [0, 1]],
  },
  {
    normal: [0, 1, 0],
    corners: [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]],
    fit: [[0, 0], [1, 0], [1, 1], [0, 1]],
  },
  {
    normal: [0, -1, 0],
    corners: [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]],
    fit: [[0, 0], [1, 0], [1, 1], [0, 1]],
  },
  {
    normal: [0, 0, 1],
    corners: [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]],
    fit: [[0, 0], [1, 0], [1, 1], [0, 1]],
  },
  {
    normal: [0, 0, -1],
    corners: [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]],
    fit: [[0, 0], [1, 0], [1, 1], [0, 1]],
  },
];

const FACE_BY_FACING: Readonly<Record<PlaneFacing, FaceSpec>> = {
  px: FACES[0],
  nx: FACES[1],
  py: FACES[2],
  ny: FACES[3],
  pz: FACES[4],
  nz: FACES[5],
};

interface ResolvedUv {
  ku: number;
  kv: number;
  ou: number;
  ov: number;
  fit: boolean;
  grain: GrainAxis | undefined;
}

function resolveUv(options: UvOptions): ResolvedUv {
  const base = options.uvPerMeter ?? 1;
  const scale = options.uvScale;
  const offset = options.uvOffset;
  return {
    ku: scale ? scale[0] : base,
    kv: scale ? scale[1] : base,
    ou: offset ? offset[0] : 0,
    ov: offset ? offset[1] : 0,
    fit: options.uvFit ?? false,
    grain: options.grain,
  };
}

/**
 * Collects axis-aligned boxes and single-sided planes and merges them into one
 * BufferGeometry, so a whole wall of panelling costs a single draw call. UVs are
 * derived from world position, which keeps the wood grain continuous across
 * neighbouring pieces and stops large and small pieces from stretching the same
 * texture. `uvScale` / `uvOffset` lay a whole number of tiles over a wall run,
 * and `uvFit` maps a texture once across a face (paper sheets, plates).
 *
 * Planes are how the room shell is built: each wall, the ceiling and the floor
 * face inward only, so a camera outside the room looks straight through the
 * near surfaces while a camera inside still sees a closed room.
 */
export class BoxBatch {
  private readonly positions: number[] = [];
  private readonly normals: number[] = [];
  private readonly uvs: number[] = [];
  private readonly indices: number[] = [];

  private emitFace(
    face: FaceSpec,
    cx: number,
    cy: number,
    cz: number,
    hx: number,
    hy: number,
    hz: number,
    uv: ResolvedUv,
  ): void {
    const base = this.positions.length / 3;
    // World-space UVs run u along X (Z on side faces) and v along Y (Z on
    // horizontal faces), and the wood grain follows v. A member that asks for
    // the other in-plane axis gets u and v exchanged, so its grain runs along
    // its length instead of across it.
    const swap = uv.grain !== undefined && uv.grain === (face.normal[0] !== 0 ? 'z' : 'x');
    face.corners.forEach(([sx, sy, sz], corner) => {
      const px = cx + sx * hx;
      const py = cy + sy * hy;
      const pz = cz + sz * hz;
      this.positions.push(px, py, pz);
      this.normals.push(face.normal[0], face.normal[1], face.normal[2]);
      if (uv.fit) {
        this.uvs.push(face.fit[corner][0], face.fit[corner][1]);
        return;
      }
      let u: number;
      let v: number;
      if (face.normal[0] !== 0) {
        u = pz * uv.ku + uv.ou;
        v = py * uv.kv + uv.ov;
      } else if (face.normal[1] !== 0) {
        u = px * uv.ku + uv.ou;
        v = pz * uv.kv + uv.ov;
      } else {
        u = px * uv.ku + uv.ou;
        v = py * uv.kv + uv.ov;
      }
      if (swap) this.uvs.push(v, u);
      else this.uvs.push(u, v);
    });
    this.indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }

  add(spec: BoxSpec): this {
    const hx = spec.w / 2;
    const hy = spec.h / 2;
    const hz = spec.d / 2;
    const uv = resolveUv(spec);
    for (const face of FACES) {
      this.emitFace(face, spec.x ?? 0, spec.y ?? 0, spec.z ?? 0, hx, hy, hz, uv);
    }
    return this;
  }

  addPlane(spec: PlaneSpec): this {
    const isX = spec.facing === 'px' || spec.facing === 'nx';
    const isY = spec.facing === 'py' || spec.facing === 'ny';
    this.emitFace(
      FACE_BY_FACING[spec.facing],
      spec.x ?? 0,
      spec.y ?? 0,
      spec.z ?? 0,
      isX ? 0 : spec.w / 2,
      isY ? 0 : spec.h / 2,
      isX ? spec.w / 2 : isY ? spec.h / 2 : 0,
      resolveUv(spec),
    );
    return this;
  }

  build(): THREE.BufferGeometry {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(this.normals, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(this.uvs, 2));
    geometry.setIndex(this.indices);
    geometry.computeBoundingSphere();
    return geometry;
  }
}
