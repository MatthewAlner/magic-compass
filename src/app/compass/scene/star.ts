import * as THREE from 'three';

/** A star with four points, the first along +X. */
export interface StarShape {
  /** From the centre to a tip. */
  reach: number;
  /** From the centre to the edge midway between two tips. */
  waist: number;
  hasCurvedSides: boolean;
}

const POINT_COUNT = 4;
const CURVE_STEPS = 12;
/** How far along the curve from one tip to the next the brass runs. */
const TIP_SHARE = 0.07;

/** One side of each of the star's points. In two shades of stone, the halves look folded. */
export function createStarHalf(shape: StarShape, side: 1 | -1): THREE.BufferGeometry {
  const edge = createEdge(shape);
  const corners: THREE.Vector2[] = [];
  for (let i = 0; i < edge.length - 1; i++) {
    corners.push(new THREE.Vector2(), edge[i], edge[i + 1]);
  }
  return createFlatGeometry(repeatForPoints(side === 1 ? corners : mirror(corners)));
}

/** A thin strip along the outside of the star. */
export function createStarTrim(shape: StarShape, width: number): THREE.BufferGeometry {
  const edge = createEdge(shape);
  const outerEdge = edge.map((position, i) => {
    const along = edge[Math.min(i + 1, edge.length - 1)].clone().sub(edge[Math.max(i - 1, 0)]);
    return new THREE.Vector2(along.y, -along.x).setLength(width).add(position);
  });
  const corners: THREE.Vector2[] = [];
  for (let i = 0; i < edge.length - 1; i++) {
    corners.push(edge[i], outerEdge[i], outerEdge[i + 1], edge[i], outerEdge[i + 1], edge[i + 1]);
  }
  return createFlatGeometry(repeatForPoints([...corners, ...mirror(corners)]));
}

/** The brass end of the point along +X. */
export function createStarTip(shape: StarShape): THREE.BufferGeometry {
  const tip = new THREE.Vector2(shape.reach, 0);
  const side = createSideCurve(shape).getPoint(TIP_SHARE);
  const back = new THREE.Vector2(side.x - (shape.reach - side.x) / 3, 0);
  const corners = [back, tip, side];
  return createFlatGeometry([...corners, ...mirror(corners)]);
}

/** From the tip along +X, anticlockwise to the waist. */
function createEdge(shape: StarShape): THREE.Vector2[] {
  if (!shape.hasCurvedSides) {
    const waist = shape.waist * Math.SQRT1_2;
    return [new THREE.Vector2(shape.reach, 0), new THREE.Vector2(waist, waist)];
  }
  const curve = createSideCurve(shape);
  return Array.from({ length: CURVE_STEPS + 1 }, (_, i) => curve.getPoint(i / CURVE_STEPS / 2));
}

/** From the tip along +X to the tip along +Y, passing through the waist halfway. */
function createSideCurve({ reach, waist }: StarShape): THREE.QuadraticBezierCurve {
  const pull = Math.SQRT2 * waist - reach / 2;
  return new THREE.QuadraticBezierCurve(
    new THREE.Vector2(reach, 0),
    new THREE.Vector2(pull, pull),
    new THREE.Vector2(0, reach),
  );
}

/** Flips triangles over the X axis, and reverses their corners so that they still face up. */
function mirror(corners: THREE.Vector2[]): THREE.Vector2[] {
  return corners.map(({ x, y }) => new THREE.Vector2(x, -y)).reverse();
}

function repeatForPoints(corners: THREE.Vector2[]): THREE.Vector2[] {
  const centre = new THREE.Vector2();
  return Array.from({ length: POINT_COUNT }, (_, i) =>
    corners.map(corner => corner.clone().rotateAround(centre, (i / POINT_COUNT) * Math.PI * 2)),
  ).flat();
}

/** Lays textures out in the same units as a flat shape, so that stone has the same grain at any size. */
export function matchTextureToSize(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  const positions = geometry.getAttribute('position');
  const textureCorners = Array.from({ length: positions.count }, (_, i) => [positions.getX(i), positions.getY(i)]);
  return geometry.setAttribute('uv', new THREE.Float32BufferAttribute(textureCorners.flat(), 2));
}

function createFlatGeometry(corners: THREE.Vector2[]): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  const positions = corners.flatMap(({ x, y }) => [x, y, 0]);
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return matchTextureToSize(geometry);
}
