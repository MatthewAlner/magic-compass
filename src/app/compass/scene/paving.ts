import * as THREE from 'three';

import { createCanvasContext } from './canvas-context';
import { RING_RADIUS } from './medallions';
import { createRandom } from './random';
import type { Slab } from './slab-layout';
import { layOutSlabs } from './slab-layout';

/** The smallest slab, in proportion to the slate setts. */
const CELL_SIZE = 0.9;
const CELLS_PER_TILE = 24;
const TILE_REPEATS = 6;
const TILE_PIXELS = 2048;
const CELL_PIXELS = TILE_PIXELS / CELLS_PER_TILE;
const JOINT_PIXELS = 6;
const GRAIN_COUNT = 60_000;

const SLATE_ROWS = 6;
const SLATE_HALF_WIDTH = 1.5;
const SLATE_JOINT = 0.08;
/** The same as a row's width, so the setts are square. */
const SLATE_SETT_LENGTH = (SLATE_HALF_WIDTH * 2) / SLATE_ROWS;
/** Low enough to look set into the paving. */
const SLATE_HEIGHT = 0.06;

/** A patchwork of large and small slabs of pink stone, like the plaza's, lying flat at z = 0. */
export function createPaving(): THREE.Mesh {
  const colour = createCanvasContext(TILE_PIXELS);
  const height = createCanvasContext(TILE_PIXELS);
  const random = createRandom(7);
  fill(colour, '#968d85');
  fill(height, '#606060');

  for (const slab of layOutSlabs(CELLS_PER_TILE, random)) {
    const slabColour = `hsl(${10 + random() * 6} ${13 + random() * 5}% ${50 + random() * 6}%)`;
    const slabHeight = 175 + Math.round(random() * 30);
    drawSlab(colour, slab, slabColour);
    drawSlab(height, slab, `rgb(${slabHeight} ${slabHeight} ${slabHeight})`);
  }
  for (let i = 0; i < GRAIN_COUNT; i++) {
    const x = random() * TILE_PIXELS;
    const y = random() * TILE_PIXELS;
    const size = 1 + random() * 3.5;
    const shade = random() < 0.5 ? '40 20 15' : '255 240 230';
    colour.fillStyle = `rgb(${shade} / ${random() * 0.13})`;
    colour.fillRect(x, y, size, size);
    height.fillStyle = `rgb(0 0 0 / ${random() * 0.2})`;
    height.fillRect(x, y, size, size);
  }

  const colourMap = createTexture(colour);
  colourMap.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.MeshStandardMaterial({
    map: colourMap,
    bumpMap: createTexture(height),
    bumpScale: 2,
    roughness: 0.85,
  });
  const size = CELL_SIZE * CELLS_PER_TILE * TILE_REPEATS;
  const paving = new THREE.Mesh(new THREE.PlaneGeometry(size, size), material);
  paving.receiveShadow = true;
  return paving;
}

/** The band of small slate setts the medallions sit on, lying at z = 0 around the origin. */
export function createSlateRing(): THREE.Group {
  const random = createRandom(11);
  const innerRadius = RING_RADIUS - SLATE_HALF_WIDTH;
  const outerRadius = RING_RADIUS + SLATE_HALF_WIDTH;
  const rowWidth = (outerRadius - innerRadius) / SLATE_ROWS;
  const joints = new THREE.Mesh(
    new THREE.RingGeometry(innerRadius, outerRadius, 128),
    new THREE.MeshStandardMaterial({ color: '#8d8b87', roughness: 1 }),
  );
  joints.position.z = 0.02;
  joints.receiveShadow = true;
  const ring = new THREE.Group().add(joints);

  const material = new THREE.MeshStandardMaterial({ roughness: 0.75 });
  const colour = new THREE.Color();
  const sett = new THREE.Object3D();
  for (let row = 0; row < SLATE_ROWS; row++) {
    const radius = innerRadius + (row + 0.5) * rowWidth;
    const settCount = Math.round((Math.PI * 2 * radius) / SLATE_SETT_LENGTH);
    const length = (Math.PI * 2 * radius) / settCount - SLATE_JOINT;
    const setts = new THREE.InstancedMesh(
      new THREE.BoxGeometry(rowWidth - SLATE_JOINT, length, SLATE_HEIGHT),
      material,
      settCount,
    );
    for (let i = 0; i < settCount; i++) {
      // Each row is offset by half a sett, so the joints don't line up.
      const angle = ((i + (row % 2) / 2) / settCount) * Math.PI * 2;
      sett.position.set(Math.cos(angle) * radius, Math.sin(angle) * radius, SLATE_HEIGHT / 2);
      // Cut by hand, so no two are quite alike.
      sett.rotation.z = angle + (random() - 0.5) * 0.08;
      sett.scale.set(0.93 + random() * 0.1, 0.93 + random() * 0.1, 1);
      sett.updateMatrix();
      setts.setMatrixAt(i, sett.matrix);
      setts.setColorAt(i, colour.setHSL(0.6, 0.06, 0.08 + random() * 0.07));
    }
    setts.receiveShadow = true;
    ring.add(setts);
  }
  return ring;
}

function fill(context: CanvasRenderingContext2D, colour: string): void {
  context.fillStyle = colour;
  context.fillRect(0, 0, TILE_PIXELS, TILE_PIXELS);
}

function drawSlab(context: CanvasRenderingContext2D, slab: Slab, colour: string): void {
  const width = slab.columns * CELL_PIXELS - JOINT_PIXELS;
  const height = slab.rows * CELL_PIXELS - JOINT_PIXELS;
  context.fillStyle = colour;
  // Drawn again a whole tile back, for the part that carries on over the edge.
  for (const column of [slab.column, slab.column - CELLS_PER_TILE]) {
    for (const row of [slab.row, slab.row - CELLS_PER_TILE]) {
      context.beginPath();
      context.roundRect(
        column * CELL_PIXELS + JOINT_PIXELS / 2,
        row * CELL_PIXELS + JOINT_PIXELS / 2,
        width,
        height,
        4,
      );
      context.fill();
    }
  }
}

function createTexture(context: CanvasRenderingContext2D): THREE.CanvasTexture {
  const texture = new THREE.CanvasTexture(context.canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(TILE_REPEATS, TILE_REPEATS);
  texture.anisotropy = 4;
  return texture;
}
