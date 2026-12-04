import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BoxBatch } from './boxBatch';
import type { TexturedMaterialKey } from './texturedMaterials';

/** One mesh of a textured prop or of the set: geometry plus the surface it uses. */
export interface PropPart<K extends string = TexturedMaterialKey> {
  geometry: THREE.BufferGeometry;
  material: K;
}

/**
 * Reduces a geometry to the attributes every part shares (position, normal, uv)
 * and gives it an index, so boxes, lathes and cylinders can be merged together.
 */
function normalizeGeometry(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  const position = geometry.getAttribute('position');
  const normal = geometry.getAttribute('normal');
  const uv = geometry.getAttribute('uv');
  if (!position || !normal || !uv) {
    throw new Error('Textured parts need position, normal and uv attributes.');
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', position);
  out.setAttribute('normal', normal);
  out.setAttribute('uv', uv);
  const index = geometry.getIndex();
  if (index) {
    out.setIndex(index);
  } else {
    const count = position.count;
    const generated = new Uint32Array(count);
    for (let i = 0; i < count; i += 1) generated[i] = i;
    out.setIndex(new THREE.BufferAttribute(generated, 1));
  }
  return out;
}

/**
 * Rescales a geometry's UVs in place, e.g. to give a cylinder or a lathed part
 * grain at world scale instead of stretching the texture once around it.
 */
export function scaleGeometryUv(
  geometry: THREE.BufferGeometry,
  scaleU: number,
  scaleV: number,
): void {
  const uv = geometry.getAttribute('uv');
  for (let i = 0; i < uv.count; i += 1) {
    uv.setXY(i, uv.getX(i) * scaleU, uv.getY(i) * scaleV);
  }
}

/**
 * Collects geometry per surface and merges each surface into a single mesh, so
 * a detailed prop still costs one draw call per material. Parts can be built
 * from boxes (`boxes`) or from any three geometry (`add`); the returned
 * geometry can still be rotated or moved before `build()` merges it.
 */
export class PartBuilder<K extends string = TexturedMaterialKey> {
  private readonly groups = new Map<K, THREE.BufferGeometry[]>();

  add(material: K, geometry: THREE.BufferGeometry): THREE.BufferGeometry {
    const normalized = normalizeGeometry(geometry);
    const list = this.groups.get(material);
    if (list) list.push(normalized);
    else this.groups.set(material, [normalized]);
    return normalized;
  }

  boxes(
    material: K,
    build: (batch: BoxBatch) => void,
  ): THREE.BufferGeometry {
    const batch = new BoxBatch();
    build(batch);
    return this.add(material, batch.build());
  }

  build(): PropPart<K>[] {
    const parts: PropPart<K>[] = [];
    for (const [material, list] of this.groups) {
      const merged = list.length === 1 ? list[0] : mergeGeometries(list, false);
      if (!merged) throw new Error('Could not merge the parts for surface ' + material);
      merged.computeBoundingSphere();
      parts.push({ geometry: merged, material });
    }
    return parts;
  }
}
