import * as THREE from 'three';

import { createCanvasContext } from './canvas-context';
import { createRandom } from './random';

const TEXTURE_PIXELS = 512;
/** How much of a star one copy of the texture covers. */
const TEXTURE_SIZE = 4;
const CHIP_COUNT = 1400;

/** The stars' materials, shared by the medallions and the compass rose. */
export interface StarMaterials {
  light: THREE.Material;
  dark: THREE.Material;
  slate: THREE.Material;
  trim: THREE.Material;
  brass: THREE.Material;
}

export function createStarMaterials(): StarMaterials {
  const chips = createChips();
  return {
    light: new THREE.MeshStandardMaterial({ color: '#d6cab4', map: chips, roughness: 0.85 }),
    dark: new THREE.MeshStandardMaterial({ color: '#a3978a', map: chips, roughness: 0.85 }),
    slate: new THREE.MeshStandardMaterial({ color: '#4a4f58', map: chips, roughness: 0.8 }),
    trim: new THREE.MeshStandardMaterial({ color: '#8b8d90', metalness: 0.6, roughness: 0.5 }),
    brass: new THREE.MeshStandardMaterial({ color: '#a57a3c', metalness: 0.85, roughness: 0.4 }),
  };
}

/** Chips of darker stone set in pale concrete. The material's colour tints it. */
function createChips(): THREE.Texture {
  const context = createCanvasContext(TEXTURE_PIXELS);
  const random = createRandom(23);
  context.fillStyle = '#fff';
  context.fillRect(0, 0, TEXTURE_PIXELS, TEXTURE_PIXELS);
  for (let i = 0; i < CHIP_COUNT; i++) {
    const size = 1 + random() ** 3 * 4;
    context.fillStyle = `rgb(60 45 35 / ${0.15 + random() * 0.45})`;
    context.beginPath();
    context.ellipse(
      random() * TEXTURE_PIXELS,
      random() * TEXTURE_PIXELS,
      size,
      size * (0.5 + random() * 0.5),
      random() * Math.PI,
      0,
      Math.PI * 2,
    );
    context.fill();
  }
  const texture = new THREE.CanvasTexture(context.canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.setScalar(1 / TEXTURE_SIZE);
  texture.anisotropy = 4;
  return texture;
}
