// Chunk: a 16 x WORLD_HEIGHT x 16 column of blocks plus its rendered meshes.
// Meshing culls hidden faces between adjacent solid blocks and merges all
// visible faces into a few BufferGeometry meshes (opaque / transparent / water).
import * as THREE from 'three';
import { BLOCK, isAir, isOpaque, isLiquid, isClimbable, tileFor, tileUV, climbWallDir } from './blocks.js';

export const CHUNK_SIZE = 16;
export const WORLD_HEIGHT = 128; // tall world for the vertical parkour course

// Face definitions: direction offset, the 4 corner positions (unit cube) and
// the outward normal. Corner order pairs with UV order [(0,0)(1,0)(1,1)(0,1)].
const FACES = [
  { dir: [1, 0, 0], normal: [1, 0, 0], corners: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]] }, // +X
  { dir: [-1, 0, 0], normal: [-1, 0, 0], corners: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]] }, // -X
  { dir: [0, 1, 0], normal: [0, 1, 0], corners: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]] }, // +Y top
  { dir: [0, -1, 0], normal: [0, -1, 0], corners: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]] }, // -Y bottom
  { dir: [0, 0, 1], normal: [0, 0, 1], corners: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]] }, // +Z
  { dir: [0, 0, -1], normal: [0, 0, -1], corners: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]] }, // -Z
];

const UV_ORDER = [[0, 0], [1, 0], [1, 1], [0, 1]];

export class Chunk {
  constructor(cx, cz) {
    this.cx = cx;
    this.cz = cz;
    this.data = new Uint8Array(CHUNK_SIZE * CHUNK_SIZE * WORLD_HEIGHT);
    this.group = new THREE.Group();
    this.group.position.set(cx * CHUNK_SIZE, 0, cz * CHUNK_SIZE);
    this.meshes = { opaque: null, transparent: null, water: null };
    this.needsMesh = true;
  }

  static index(x, y, z) {
    return (y * CHUNK_SIZE + z) * CHUNK_SIZE + x;
  }

  // Local getter (0..15 for x/z). Returns AIR for out-of-range Y.
  getLocal(x, y, z) {
    if (y < 0 || y >= WORLD_HEIGHT) return BLOCK.AIR;
    return this.data[Chunk.index(x, y, z)];
  }

  setLocal(x, y, z, id) {
    if (y < 0 || y >= WORLD_HEIGHT) return;
    this.data[Chunk.index(x, y, z)] = id;
  }

  // Whether a face between `self` and `neighbor` should be rendered.
  static shouldRenderFace(self, neighbor) {
    if (isAir(neighbor)) return true;
    if (isOpaque(neighbor)) return false;
    // Neighbour is transparent/liquid: render unless it's the same block type,
    // so adjacent water/glass/leaves don't draw redundant internal faces.
    return neighbor !== self;
  }

  // Rebuild geometry. `world` provides getBlock(globalX,y,globalZ) for
  // neighbour lookups across chunk boundaries.
  buildMesh(world, materials) {
    this.disposeMeshes();

    const buffers = {
      opaque: { pos: [], norm: [], uv: [], idx: [] },
      transparent: { pos: [], norm: [], uv: [], idx: [] },
      water: { pos: [], norm: [], uv: [], idx: [] },
    };

    const baseX = this.cx * CHUNK_SIZE;
    const baseZ = this.cz * CHUNK_SIZE;

    for (let y = 0; y < WORLD_HEIGHT; y++) {
      for (let z = 0; z < CHUNK_SIZE; z++) {
        for (let x = 0; x < CHUNK_SIZE; x++) {
          const id = this.data[Chunk.index(x, y, z)];
          if (isAir(id)) continue;

          const target = isLiquid(id) ? buffers.water : (isOpaque(id) ? buffers.opaque : buffers.transparent);
          const gx = baseX + x;
          const gz = baseZ + z;

          // Ladders/vines are a thin plane on the supporting wall, not a cube
          // the player camera would clip through.
          if (isClimbable(id)) {
            Chunk._emitClimbPlane(target, world, x, y, z, gx, gz, id);
            continue;
          }

          for (let f = 0; f < FACES.length; f++) {
            const face = FACES[f];
            const nx = gx + face.dir[0];
            const ny = y + face.dir[1];
            const nz = gz + face.dir[2];
            const neighbor = world.getBlock(nx, ny, nz);
            if (!Chunk.shouldRenderFace(id, neighbor)) continue;

            const faceName = face.dir[1] === 1 ? 'top' : face.dir[1] === -1 ? 'bottom' : 'side';
            const uv = tileUV(tileFor(id, faceName));
            const vCount = target.pos.length / 3;

            for (let c = 0; c < 4; c++) {
              const corner = face.corners[c];
              target.pos.push(x + corner[0], y + corner[1], z + corner[2]);
              target.norm.push(face.normal[0], face.normal[1], face.normal[2]);
              const [uu, vv] = UV_ORDER[c];
              target.uv.push(uu ? uv.u1 : uv.u0, vv ? uv.v1 : uv.v0);
            }
            target.idx.push(vCount, vCount + 1, vCount + 2, vCount, vCount + 2, vCount + 3);
          }
        }
      }
    }

    this.meshes.opaque = this._makeMesh(buffers.opaque, materials.opaque);
    this.meshes.transparent = this._makeMesh(buffers.transparent, materials.transparent);
    this.meshes.water = this._makeMesh(buffers.water, materials.water);

    for (const key of ['opaque', 'transparent', 'water']) {
      if (this.meshes[key]) this.group.add(this.meshes[key]);
    }
    this.needsMesh = false;
  }

  static _emitClimbPlane(target, world, lx, ly, lz, gx, gz, id) {
    const wall = climbWallDir(world, gx, ly, gz);
    const inset = 0.08;
    const pad = 0.06;
    let corners;
    let normal;
    if (wall.dx === -1) {
      const x = inset;
      corners = [[x, 0, pad], [x, 0, 1 - pad], [x, 1, 1 - pad], [x, 1, pad]];
      normal = [1, 0, 0];
    } else if (wall.dx === 1) {
      const x = 1 - inset;
      corners = [[x, 0, 1 - pad], [x, 0, pad], [x, 1, pad], [x, 1, 1 - pad]];
      normal = [-1, 0, 0];
    } else if (wall.dz === -1) {
      const z = inset;
      corners = [[1 - pad, 0, z], [pad, 0, z], [pad, 1, z], [1 - pad, 1, z]];
      normal = [0, 0, 1];
    } else {
      const z = 1 - inset;
      corners = [[pad, 0, z], [1 - pad, 0, z], [1 - pad, 1, z], [pad, 1, z]];
      normal = [0, 0, -1];
    }
    const uv = tileUV(tileFor(id, 'side'));
    const vCount = target.pos.length / 3;
    for (let c = 0; c < 4; c++) {
      const p = corners[c];
      target.pos.push(lx + p[0], ly + p[1], lz + p[2]);
      target.norm.push(normal[0], normal[1], normal[2]);
      const [uu, vv] = UV_ORDER[c];
      target.uv.push(uu ? uv.u1 : uv.u0, vv ? uv.v1 : uv.v0);
    }
    target.idx.push(vCount, vCount + 1, vCount + 2, vCount, vCount + 2, vCount + 3);
  }

  _makeMesh(buf, material) {
    if (buf.idx.length === 0) return null;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(buf.pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(buf.norm, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(buf.uv, 2));
    geo.setIndex(buf.idx);
    const mesh = new THREE.Mesh(geo, material);
    mesh.frustumCulled = true;
    return mesh;
  }

  disposeMeshes() {
    for (const key of ['opaque', 'transparent', 'water']) {
      const m = this.meshes[key];
      if (m) {
        this.group.remove(m);
        m.geometry.dispose();
        this.meshes[key] = null;
      }
    }
  }

  dispose() {
    this.disposeMeshes();
  }
}
