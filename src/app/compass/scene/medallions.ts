import * as THREE from 'three';

import type { ParkStop } from '../park-stops';

import { createCanvasContext } from './canvas-context';
import { ENGRAVING_PIXELS, engrave, findChangedStops } from './engraving';
import type { StarShape } from './star';
import { createStarHalf, createStarTip, createStarTrim } from './star';
import type { StarMaterials } from './star-stone';

export const RING_RADIUS = 10.6;

const CHOSEN_EXTRA_RADIUS = 1.1;
const SCALE = 0.95;
const CHOSEN_EXTRA_SCALE = 0.6;
const DISC_RADIUS = 1.6;
const DISC_HEIGHT = 0.25;
const SETT_COUNT = 34;
const SETT_RING_RADIUS = 1.78;
const STAR: StarShape = { reach: 3.7, waist: 2, hasCurvedSides: true };
const TRIM_WIDTH = 0.05;
const STAR_HEIGHT = 0.1;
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
  private readonly settGeometry = new THREE.BoxGeometry(0.24, 0.25, 0.14);
  private readonly mortarGeometry = new THREE.RingGeometry(DISC_RADIUS, STAR.waist - TRIM_WIDTH, 64);
  private readonly rimGeometry = new THREE.RingGeometry(STAR.waist - TRIM_WIDTH, STAR.waist, 64);
  private readonly lightStarGeometry = createStarHalf(STAR, 1);
  private readonly darkStarGeometry = createStarHalf(STAR, -1);
  private readonly trimGeometry = createStarTrim(STAR, TRIM_WIDTH);
  private readonly tipGeometry = createStarTip(STAR).rotateZ(Math.PI / 2);
  private readonly settMaterial = new THREE.MeshStandardMaterial({ color: '#34383f', roughness: 0.8 });
  private readonly mortarMaterial = new THREE.MeshStandardMaterial({ color: '#a5a29c', roughness: 1 });

  constructor(private readonly starMaterials: StarMaterials) {}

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
    const picture = createCanvasContext(ENGRAVING_PIXELS);
    const heights = createCanvasContext(ENGRAVING_PIXELS);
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
    const edge = new THREE.Mesh(this.edgeGeometry, this.starMaterials.brass);
    const group = new THREE.Group().add(disc, edge, ...this.createStar(), this.createSetts());
    group.traverse(object => (object.receiveShadow = true));
    edge.castShadow = true;
    return { group, picture, heights, textures: [pictureTexture, heightTexture] };
  }

  private createStar(): THREE.Mesh[] {
    const { light, dark, trim, brass } = this.starMaterials;
    const layers = [
      { geometry: this.lightStarGeometry, material: light, height: STAR_HEIGHT },
      { geometry: this.darkStarGeometry, material: dark, height: STAR_HEIGHT },
      { geometry: this.trimGeometry, material: trim, height: STAR_HEIGHT },
      { geometry: this.tipGeometry, material: brass, height: STAR_HEIGHT + 0.01 },
      { geometry: this.mortarGeometry, material: this.mortarMaterial, height: STAR_HEIGHT + 0.01 },
      { geometry: this.rimGeometry, material: trim, height: STAR_HEIGHT + 0.02 },
    ];
    return layers.map(({ geometry, material, height }) => {
      const layer = new THREE.Mesh(geometry, material);
      layer.position.z = height;
      return layer;
    });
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
