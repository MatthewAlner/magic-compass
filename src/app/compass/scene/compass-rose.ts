import * as THREE from 'three';

import type { StarShape } from './star';
import { createStarHalf, createStarTip, matchTextureToSize } from './star';
import type { StarMaterials } from './star-stone';

/** In proportion to the plaza's, inside the slate ring. */
const MAIN_STAR: StarShape = { reach: 8.3, waist: 3.1, hasCurvedSides: true };
const DIAGONAL_STAR: StarShape = { reach: 6.9, waist: 2.75, hasCurvedSides: false };
const HUB_RADIUS = 1.93;
const HUB_INNER_RADIUS = 1.5;
const HUB_SEGMENTS = 8;
const DIAMOND_RADIUS = 0.55;

/** The large star at the middle of the plaza, lying at z = 0. The compass covers most of it. */
export function createCompassRose(materials: StarMaterials): THREE.Group {
  const rose = new THREE.Group();
  const addLayer = (geometry: THREE.BufferGeometry, material: THREE.Material, height: number, angle = 0) => {
    const layer = new THREE.Mesh(geometry, material);
    layer.position.z = height;
    layer.rotation.z = angle;
    layer.receiveShadow = true;
    rose.add(layer);
  };

  addLayer(createStarHalf(DIAGONAL_STAR, 1), materials.light, 0.02, Math.PI / 4);
  addLayer(createStarHalf(DIAGONAL_STAR, -1), materials.slate, 0.02, Math.PI / 4);
  addLayer(createStarHalf(MAIN_STAR, 1), materials.light, 0.03);
  addLayer(createStarHalf(MAIN_STAR, -1), materials.slate, 0.03);
  const tip = createStarTip(MAIN_STAR);
  for (let i = 0; i < 4; i++) {
    addLayer(tip, materials.brass, 0.04, (i * Math.PI) / 2);
  }

  const segmentAngle = (Math.PI * 2) / HUB_SEGMENTS;
  const segment = matchTextureToSize(new THREE.RingGeometry(HUB_INNER_RADIUS, HUB_RADIUS, 12, 1, 0, segmentAngle));
  for (let i = 0; i < HUB_SEGMENTS; i++) {
    addLayer(segment, i % 2 === 0 ? materials.slate : materials.light, 0.05, i * segmentAngle);
  }
  addLayer(matchTextureToSize(new THREE.CircleGeometry(HUB_INNER_RADIUS, 48)), materials.light, 0.05);
  addLayer(new THREE.CircleGeometry(DIAMOND_RADIUS, 4), materials.brass, 0.06);
  return rose;
}
