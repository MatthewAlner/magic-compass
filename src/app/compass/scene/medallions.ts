import * as THREE from 'three';

import type { ParkStop } from '../park-stops';

import { ENGRAVING_PIXELS, engrave, findChangedStops } from './engraving';

export const RING_RADIUS = 10.6;

const CHOSEN_EXTRA_RADIUS = 1.1;
const SCALE = 0.95;
const CHOSEN_EXTRA_SCALE = 0.6;
const DISC_RADIUS = 1.6;
const DISC_HEIGHT = 0.25;
const SETT_COUNT = 34;
const SETT_RING_RADIUS = 1.78;
const STAR_REACH = 3.5;
const STAR_WAIST = 1.9;
/** A little beyond the disc, so it's easy to tap. */
const TAP_RADIUS = 2;

interface Medallion {
  group: THREE.Group;
  picture: CanvasRenderingContext2D;
  heights: CanvasRenderingContext2D;
  textures: THREE.Texture[];
}

/** The ring of brass medallions, lying at z = 0 around the origin. They move round it without ever turning. */
export class Medallions {
  readonly group = new THREE.Group();

  private readonly medallions: Medallion[] = [];
  private stops: readonly ParkStop[] = [];

  private readonly discGeometry = new THREE.CircleGeometry(DISC_RADIUS, 64);
  private readonly edgeGeometry = new THREE.CylinderGeometry(DISC_RADIUS, DISC_RADIUS, DISC_HEIGHT, 64, 1, true)
    .rotateX(Math.PI / 2)
    .translate(0, 0, DISC_HEIGHT / 2);
  private readonly settGeometry = new THREE.BoxGeometry(0.24, 0.29, 0.14);
  private readonly lightStarGeometry = createStarHalf(1);
  private readonly darkStarGeometry = createStarHalf(-1);
  private readonly edgeMaterial = new THREE.MeshStandardMaterial({ color: '#a57a3c', metalness: 0.85, roughness: 0.4 });
  private readonly settMaterial = new THREE.MeshStandardMaterial({ color: '#4d5158', roughness: 0.8 });
  private readonly lightStoneMaterial = new THREE.MeshStandardMaterial({ color: '#cbbda6', roughness: 0.85 });
  private readonly darkStoneMaterial = new THREE.MeshStandardMaterial({ color: '#8f7f70', roughness: 0.85 });

  /** Returns whether anything looks different now. */
  setStops(stops: readonly ParkStop[]): boolean {
    while (this.medallions.length < stops.length) {
      const medallion = this.createMedallion();
      this.medallions.push(medallion);
      this.group.add(medallion.group);
    }
    const changedStops = findChangedStops(this.stops, stops);
    for (const index of changedStops) {
      const { picture, heights, textures } = this.medallions[index];
      engrave(picture, heights, stops[index]);
      for (const texture of textures) {
        texture.needsUpdate = true;
      }
    }
    this.stops = stops;
    return changedStops.length > 0;
  }

  /** Puts the stop at this position at the bottom, larger than the rest. Later stops follow anticlockwise. */
  setPosition(position: number): void {
    const count = this.medallions.length;
    this.medallions.forEach(({ group }, i) => {
      const offset = i - position;
      const stopsAway = Math.abs(offset - Math.round(offset / count) * count);
      const chosenShare = THREE.MathUtils.smoothstep(1 - stopsAway, 0, 1);
      const angle = (offset / count) * Math.PI * 2 - Math.PI / 2;
      const radius = RING_RADIUS + CHOSEN_EXTRA_RADIUS * chosenShare;
      group.position.set(Math.cos(angle) * radius, Math.sin(angle) * radius, 0);
      group.scale.setScalar(SCALE + CHOSEN_EXTRA_SCALE * chosenShare);
    });
  }

  findStop(x: number, y: number): number | null {
    const index = this.medallions.findIndex(
      ({ group }) => Math.hypot(x - group.position.x, y - group.position.y) < TAP_RADIUS * group.scale.x,
    );
    return index === -1 ? null : index;
  }

  private createMedallion(): Medallion {
    const picture = createContext();
    const heights = createContext();
    const pictureTexture = new THREE.CanvasTexture(picture.canvas);
    pictureTexture.colorSpace = THREE.SRGBColorSpace;
    pictureTexture.anisotropy = 4;
    const heightTexture = new THREE.CanvasTexture(heights.canvas);

    const disc = new THREE.Mesh(
      this.discGeometry,
      new THREE.MeshStandardMaterial({
        map: pictureTexture,
        bumpMap: heightTexture,
        bumpScale: 3,
        metalness: 0.7,
        roughness: 0.42,
      }),
    );
    disc.position.z = DISC_HEIGHT;
    const edge = new THREE.Mesh(this.edgeGeometry, this.edgeMaterial);
    const lightStar = new THREE.Mesh(this.lightStarGeometry, this.lightStoneMaterial);
    const darkStar = new THREE.Mesh(this.darkStarGeometry, this.darkStoneMaterial);
    lightStar.position.z = darkStar.position.z = 0.1;

    const group = new THREE.Group().add(disc, edge, lightStar, darkStar, this.createSetts());
    group.traverse(object => (object.receiveShadow = true));
    edge.castShadow = true;
    return { group, picture, heights, textures: [pictureTexture, heightTexture] };
  }

  private createSetts(): THREE.InstancedMesh {
    const setts = new THREE.InstancedMesh(this.settGeometry, this.settMaterial, SETT_COUNT);
    const sett = new THREE.Object3D();
    for (let i = 0; i < SETT_COUNT; i++) {
      const angle = (i / SETT_COUNT) * Math.PI * 2;
      sett.position.set(Math.cos(angle) * SETT_RING_RADIUS, Math.sin(angle) * SETT_RING_RADIUS, 0.09);
      sett.rotation.z = angle;
      sett.updateMatrix();
      setts.setMatrixAt(i, sett.matrix);
    }
    return setts;
  }
}

function createContext(): CanvasRenderingContext2D {
  const canvas = document.createElement('canvas');
  canvas.width = ENGRAVING_PIXELS;
  canvas.height = ENGRAVING_PIXELS;
  const context = canvas.getContext('2d');
  if (!context) {
    throw new Error('Could not draw the medallions');
  }
  return context;
}

/** One side of each of the star's four points. In two shades of stone, the halves look folded. */
function createStarHalf(side: 1 | -1): THREE.BufferGeometry {
  const corners: number[] = [];
  for (let i = 0; i < 4; i++) {
    const tipAngle = (i * Math.PI) / 2;
    const waistAngle = tipAngle + (side * Math.PI) / 4;
    const tip = [Math.cos(tipAngle) * STAR_REACH, Math.sin(tipAngle) * STAR_REACH, 0];
    const waist = [Math.cos(waistAngle) * STAR_WAIST, Math.sin(waistAngle) * STAR_WAIST, 0];
    // Anticlockwise, so that both halves face up.
    corners.push(0, 0, 0, ...(side === 1 ? [...tip, ...waist] : [...waist, ...tip]));
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(corners, 3));
  geometry.computeVertexNormals();
  return geometry;
}
