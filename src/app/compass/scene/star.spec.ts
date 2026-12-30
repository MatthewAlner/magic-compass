import type * as THREE from 'three';

import type { StarShape } from './star';
import { createStarHalf, createStarTip, createStarTrim } from './star';

const CURVED: StarShape = { reach: 4, waist: 2, hasCurvedSides: true };
const STRAIGHT: StarShape = { reach: 4, waist: 2, hasCurvedSides: false };

function readRadii(geometry: THREE.BufferGeometry): number[] {
  const positions = geometry.getAttribute('position');
  return Array.from({ length: positions.count }, (_, i) => Math.hypot(positions.getX(i), positions.getY(i)));
}

function measureArea(geometry: THREE.BufferGeometry): number {
  const positions = geometry.getAttribute('position');
  let area = 0;
  for (let i = 0; i < positions.count; i += 3) {
    const [startX, startY] = [positions.getX(i), positions.getY(i)];
    const [acrossX, acrossY] = [positions.getX(i + 1) - startX, positions.getY(i + 1) - startY];
    const [upX, upY] = [positions.getX(i + 2) - startX, positions.getY(i + 2) - startY];
    area += (acrossX * upY - acrossY * upX) / 2;
  }
  return area;
}

function facesUp(geometry: THREE.BufferGeometry): boolean {
  const normals = geometry.getAttribute('normal');
  return Array.from({ length: normals.count }, (_, i) => normals.getZ(i)).every(z => z > 0.99);
}

describe('star', () => {
  it('reaches its tips and narrows to its waist', () => {
    for (const shape of [CURVED, STRAIGHT]) {
      const radii = readRadii(createStarHalf(shape, 1)).filter(radius => radius > 0);
      expect(Math.max(...radii)).toBeCloseTo(4);
      expect(Math.min(...radii)).toBeCloseTo(2);
    }
  });

  it('curves inwards, so it covers less than a straight star', () => {
    expect(measureArea(createStarHalf(CURVED, 1))).toBeLessThan(measureArea(createStarHalf(STRAIGHT, 1)));
  });

  it('has matching halves', () => {
    expect(measureArea(createStarHalf(CURVED, 1))).toBeCloseTo(measureArea(createStarHalf(CURVED, -1)));
  });

  it('faces up in every part, or it would be invisible', () => {
    const parts = [
      createStarHalf(CURVED, 1),
      createStarHalf(CURVED, -1),
      createStarTrim(CURVED, 0.05),
      createStarTip(CURVED),
    ];
    expect(parts.map(facesUp)).toEqual([true, true, true, true]);
  });
});
