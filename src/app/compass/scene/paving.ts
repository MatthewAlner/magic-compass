import * as THREE from 'three';

const SLAB_SIZE = 5;
const SLABS_PER_TILE = 8;
const TILE_REPEATS = 3;
const TILE_PIXELS = 2048;
const SLAB_PIXELS = TILE_PIXELS / SLABS_PER_TILE;
const JOINT_PIXELS = 5;
const GRAIN_COUNT = 30_000;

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
