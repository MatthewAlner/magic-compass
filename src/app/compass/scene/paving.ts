import * as THREE from 'three';

import { RING_RADIUS } from './medallions';

const SLAB_SIZE = 5;
const SLABS_PER_TILE = 8;
const TILE_REPEATS = 3;
const TILE_PIXELS = 2048;
const SLAB_PIXELS = TILE_PIXELS / SLABS_PER_TILE;
const JOINT_PIXELS = 5;
const GRAIN_COUNT = 30_000;

const SLATE_ROWS = 4;
const SLATE_HALF_WIDTH = 1.5;
const SLATE_JOINT = 0.07;
const SLATE_SETT_LENGTH = 1.1;
/** Low enough to look set into the paving. */
const SLATE_HEIGHT = 0.06;

/** Large square slabs of pink stone, like the plaza's, lying flat at z = 0. */
export function createPaving(): THREE.Mesh {
  const colour = createContext();
  const height = createContext();
  const random = createRandom(7);
  fill(colour, '#6e625b');
  fill(height, '#303030');

  for (let row = 0; row < SLABS_PER_TILE; row++) {
    for (let column = 0; column < SLABS_PER_TILE; column++) {
      const slabColour = `hsl(${12 + random() * 6} ${13 + random() * 6}% ${54 + random() * 7}%)`;
      const slabHeight = 175 + Math.round(random() * 30);
      drawSlab(colour, column, row, slabColour);
      drawSlab(height, column, row, `rgb(${slabHeight} ${slabHeight} ${slabHeight})`);
    }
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
  const size = SLAB_SIZE * SLABS_PER_TILE * TILE_REPEATS;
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
    new THREE.MeshStandardMaterial({ color: '#24262a', roughness: 1 }),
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
      sett.rotation.z = angle;
      sett.updateMatrix();
      setts.setMatrixAt(i, sett.matrix);
      setts.setColorAt(i, colour.setHSL(0.6, 0.06, 0.13 + random() * 0.08));
    }
    setts.receiveShadow = true;
    ring.add(setts);
  }
  return ring;
}

function createContext(): CanvasRenderingContext2D {
  const canvas = document.createElement('canvas');
  canvas.width = TILE_PIXELS;
  canvas.height = TILE_PIXELS;
  const context = canvas.getContext('2d');
  if (!context) {
    throw new Error('Could not draw the paving');
  }
  return context;
}

function fill(context: CanvasRenderingContext2D, colour: string): void {
  context.fillStyle = colour;
  context.fillRect(0, 0, TILE_PIXELS, TILE_PIXELS);
}

function drawSlab(context: CanvasRenderingContext2D, column: number, row: number, colour: string): void {
  const size = SLAB_PIXELS - JOINT_PIXELS;
  context.fillStyle = colour;
  context.beginPath();
  context.roundRect(column * SLAB_PIXELS + JOINT_PIXELS / 2, row * SLAB_PIXELS + JOINT_PIXELS / 2, size, size, 5);
  context.fill();
}

function createTexture(context: CanvasRenderingContext2D): THREE.CanvasTexture {
  const texture = new THREE.CanvasTexture(context.canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(TILE_REPEATS, TILE_REPEATS);
  texture.anisotropy = 4;
  return texture;
}

/** The same numbers every time, so the paving looks the same on every launch. */
function createRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}
