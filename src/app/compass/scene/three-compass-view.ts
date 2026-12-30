import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';

import type { ParkStop } from '../park-stops';
import type { Tilt } from '../tilt-source';

import type { Lean } from './compass-lean';
import { CompassLean, liftToClear } from './compass-lean';
import { createCompassRose } from './compass-rose';
import type { CompassView, CreateCompassView } from './compass-view';
import { loadEngravingFont } from './engraving';
import { Medallions } from './medallions';
import { createPaving, createSlateRing } from './paving';
import { RingMotion } from './ring-motion';
import type { Spring } from './spring';
import { NEEDLE_FEEL, stepAngleSpring, withoutWobble } from './spring';
import { createStarMaterials } from './star-stone';

/** Sizes are listed because servers don't always send them. They only drive the progress bar, so near enough is fine. */
const MODEL_FILE = { path: 'assets/compass/compass.glb', bytes: 2_486_124 };
const LIGHTING_FILE = { path: 'assets/compass/evening-light.hdr', bytes: 1_440_400 };

const FIELD_OF_VIEW = 30;
const HALF_VIEW_SLOPE = Math.tan(THREE.MathUtils.degToRad(FIELD_OF_VIEW / 2));
/** Half the width and height that must always be in view, in the model's units. The casing's radius is about 7.5. */
const HALF_WIDTH_IN_VIEW = 9.4;
const HALF_HEIGHT_IN_VIEW = 15;
const COMPASS_ABOVE_CENTRE = 2;
const PAVING_DEPTH = 3.4;
/** A little more than the casing, so its edge is easy to catch. */
const COMPASS_RADIUS = 7.6;
/** The lowest any part of the compass may dip, leaving a gap above the paving. */
const LOWEST_DIP = -2.4;
/** Checking every vertex would be slow, and neighbours are close enough together. */
const OUTLINE_STEP = 3;
/** Reflections move a little more than the compass, and its surroundings a little, for a sense of depth. */
const LIGHTING_SHARE = 1.2;
const SURROUNDINGS_SHARE = 0.2;
const MAX_PIXEL_RATIO = 2;
/** Movement too small to see isn't worth the battery it takes to draw. */
const VISIBLE_TURN = 0.0005;

export const createThreeCompassView: CreateCompassView = async canvas => new ThreeCompassView(canvas);

/** The compass lies at the origin facing +Z, towards the camera, with +Y up the screen. */
class ThreeCompassView implements CompassView {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(FIELD_OF_VIEW, 1, 1, 400);
  private readonly downloads = new AbortController();
  private readonly resizeObserver = new ResizeObserver(() => this.fitToContainer());

  /** The paving and the compass, which lean together a little. */
  private readonly surroundings = new THREE.Group();
  private readonly compass = new THREE.Group();
  private readonly lean = new CompassLean();
  private currentLean: Lean = { x: 0, y: 0 };
  private drawnLean: Lean = { x: 0, y: 0 };
  private outline: THREE.Vector3[] = [];

  private readonly starMaterials = createStarMaterials();
  private readonly medallions = new Medallions(this.starMaterials);
  private stops: readonly ParkStop[] = [];
  private ring = new RingMotion(0, 0);
  private drawnRingPosition = 0;
  private stopAtBottom = 0;
  private onSettled: (index: number) => void = () => undefined;
  private onPassed: () => void = () => undefined;

  private needle: THREE.Object3D | null = null;
  private needleSpring: Spring = { value: 0, speed: 0 };
  private needleTarget = 0;
  private needleFeel = NEEDLE_FEEL;
  private drawnNeedleAngle = 0;

  private frameRequest = 0;
  private lastFrameTime: number | null = null;
  private isLoaded = false;
  private isDestroyed = false;
  private needsDrawing = true;

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.scene.environmentIntensity = 0.75;
    this.surroundings.add(this.compass);
    this.scene.add(this.createSunlight(), this.surroundings);
  }

  async load(reportProgress: (fraction: number) => void): Promise<void> {
    const [modelData, lightingData] = await this.download(reportProgress);
    const [model, lighting] = await Promise.all([
      new GLTFLoader().parseAsync(modelData, ''),
      this.readLighting(lightingData),
      loadEngravingFont(),
    ]);
    if (this.isDestroyed) {
      lighting.dispose();
      this.disposeOf(model.scene);
      return;
    }

    this.scene.environment = lighting;
    this.addCompass(model.scene);
    const plaza = new THREE.Group().add(
      createPaving(),
      createCompassRose(this.starMaterials),
      createSlateRing(),
      this.medallions.group,
    );
    plaza.position.z = -PAVING_DEPTH;
    this.surroundings.add(plaza);
    this.medallions.setStops(this.stops);

    this.fitToContainer();
    await this.renderer.compileAsync(this.scene, this.camera);
    if (this.isDestroyed) {
      return;
    }
    this.isLoaded = true;
    this.draw();
    this.resizeObserver.observe(this.canvas.parentElement!);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    this.canvas.addEventListener('webglcontextrestored', this.onContextRestored);
    this.startDrawing();
  }

  setPointer(degrees: number | null): void {
    if (degrees !== null) {
      // The pointer goes clockwise, and rotation about +Z goes anticlockwise.
      this.needleTarget = -THREE.MathUtils.degToRad(degrees);
    }
  }

  setTilt(tilt: Tilt | null): void {
    this.lean.setPhoneTilt(tilt);
  }

  pressCompass(x: number, y: number): boolean {
    const point = this.findPoint(x, y, 0);
    if (!this.isLoaded || Math.hypot(point.x, point.y) > COMPASS_RADIUS) {
      return false;
    }
    this.lean.press();
    return true;
  }

  dragCompass(right: number, down: number): void {
    this.lean.drag(right, down);
  }

  releaseCompass(): void {
    this.lean.release();
  }

  setStops(stops: readonly ParkStop[]): void {
    this.stops = stops;
    // Engraving has to wait for the font, which loads with everything else.
    if (this.isLoaded && this.medallions.setStops(stops)) {
      this.needsDrawing = true;
    }
  }

  goToStop(index: number): void {
    if (this.isLoaded) {
      this.ring.goTo(index);
      return;
    }
    const { isMotionReduced } = this.ring;
    this.ring = new RingMotion(this.stops.length, index);
    this.ring.isMotionReduced = isMotionReduced;
    this.stopAtBottom = index;
  }

  onStopSettled(listener: (index: number) => void): void {
    this.onSettled = listener;
  }

  onStopPassed(listener: () => void): void {
    this.onPassed = listener;
  }

  pressRing(): void {
    this.ring.press();
  }

  dragRing(right: number): void {
    this.ring.drag(right);
  }

  releaseRing(screenWidthsPerSecond: number): void {
    this.ring.release(screenWidthsPerSecond);
  }

  findStop(x: number, y: number): number | null {
    const point = this.findPoint(x, y, -PAVING_DEPTH);
    return this.isLoaded ? this.medallions.findStop(point.x, point.y) : null;
  }

  setReducedMotion(isReduced: boolean): void {
    this.lean.isMotionReduced = isReduced;
    this.ring.isMotionReduced = isReduced;
    this.needleFeel = isReduced ? withoutWobble(NEEDLE_FEEL) : NEEDLE_FEEL;
  }

  destroy(): void {
    if (this.isDestroyed) {
      return;
    }
    this.isDestroyed = true;
    this.downloads.abort();
    this.stopDrawing();
    this.resizeObserver.disconnect();
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    this.canvas.removeEventListener('webglcontextrestored', this.onContextRestored);
    this.scene.environment?.dispose();
    this.disposeOf(this.scene);
    this.renderer.dispose();
  }

  /** Where a canvas pixel falls on the flat surface at this height. */
  private findPoint(x: number, y: number, z: number): { x: number; y: number } {
    const { clientWidth: width, clientHeight: height } = this.canvas;
    const unitsPerPixel = (2 * HALF_VIEW_SLOPE * (this.camera.position.z - z)) / height;
    return { x: (x - width / 2) * unitsPerPixel, y: (height / 2 - y) * unitsPerPixel - COMPASS_ABOVE_CENTRE };
  }

  private createSunlight(): THREE.DirectionalLight {
    const sunlight = new THREE.DirectionalLight('#ffe2b8', 2.6);
    sunlight.position.set(-14, 20, 26);
    sunlight.castShadow = true;
    sunlight.shadow.mapSize.set(2048, 2048);
    sunlight.shadow.radius = 5;
    sunlight.shadow.normalBias = 0.03;
    const shadowCamera = sunlight.shadow.camera;
    shadowCamera.left = shadowCamera.bottom = -17;
    shadowCamera.right = shadowCamera.top = 17;
    shadowCamera.near = 5;
    shadowCamera.far = 70;
    return sunlight;
  }

  private async download(reportProgress: (fraction: number) => void): Promise<ArrayBuffer[]> {
    const files = [MODEL_FILE, LIGHTING_FILE];
    const totalBytes = files.reduce((sum, file) => sum + file.bytes, 0);
    let loadedBytes = 0;
    const buffers = await Promise.all(
      files.map(file =>
        this.downloadFile(file.path, byteCount => {
          loadedBytes += byteCount;
          reportProgress(Math.min(loadedBytes / totalBytes, 0.99));
        }),
      ),
    );
    reportProgress(1);
    return buffers;
  }

  private async downloadFile(path: string, onBytes: (byteCount: number) => void): Promise<ArrayBuffer> {
    const response = await fetch(new URL(path, document.baseURI), { signal: this.downloads.signal });
    if (!response.ok || !response.body) {
      throw new Error(`Could not load ${path}: ${response.status}`);
    }
    const countBytes = new TransformStream<Uint8Array<ArrayBuffer>, Uint8Array<ArrayBuffer>>({
      transform: (chunk, controller) => {
        onBytes(chunk.byteLength);
        controller.enqueue(chunk);
      },
    });
    return new Response(response.body.pipeThrough(countBytes)).arrayBuffer();
  }

  private async readLighting(data: ArrayBuffer): Promise<THREE.Texture> {
    const url = URL.createObjectURL(new Blob([data]));
    try {
      const lighting = await new HDRLoader().loadAsync(url);
      lighting.mapping = THREE.EquirectangularReflectionMapping;
      return lighting;
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  private addCompass(model: THREE.Object3D): void {
    this.needle = this.findPart(model, 'Needle');
    for (const part of [this.findPart(model, 'Casing'), this.needle]) {
      part.castShadow = true;
      part.receiveShadow = true;
    }
    this.outline = this.findOutline(model);
    this.compass.add(model);
  }

  private findOutline(model: THREE.Object3D): THREE.Vector3[] {
    const outline: THREE.Vector3[] = [];
    model.updateMatrixWorld(true);
    model.traverse(object => {
      if (object instanceof THREE.Mesh) {
        const positions = object.geometry.getAttribute('position');
        for (let i = 0; i < positions.count; i += OUTLINE_STEP) {
          outline.push(new THREE.Vector3().fromBufferAttribute(positions, i).applyMatrix4(object.matrixWorld));
        }
      }
    });
    return outline;
  }

  private findPart(model: THREE.Object3D, name: string): THREE.Object3D {
    const part = model.getObjectByName(name);
    if (!part) {
      throw new Error(`The compass model has no part named ${name}`);
    }
    return part;
  }

  private fitToContainer(): void {
    const { clientWidth: width, clientHeight: height } = this.canvas.parentElement!;
    if (width === 0 || height === 0) {
      return;
    }
    const aspect = width / height;
    this.camera.aspect = aspect;
    this.camera.position.set(
      0,
      -COMPASS_ABOVE_CENTRE,
      Math.max(HALF_WIDTH_IN_VIEW / (HALF_VIEW_SLOPE * aspect), HALF_HEIGHT_IN_VIEW / HALF_VIEW_SLOPE),
    );
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO));
    this.renderer.setSize(width, height, false);
    // Resizing clears the canvas, so drawing straight away avoids a blank frame.
    if (this.isLoaded) {
      this.draw();
    }
  }

  private readonly onVisibilityChange = () => {
    if (document.hidden) {
      this.stopDrawing();
    } else {
      this.startDrawing();
    }
  };

  private readonly onContextRestored = () => {
    this.needsDrawing = true;
  };

  private startDrawing(): void {
    this.stopDrawing();
    this.needsDrawing = true;
    if (!document.hidden) {
      this.frameRequest = requestAnimationFrame(this.onFrame);
    }
  }

  private stopDrawing(): void {
    cancelAnimationFrame(this.frameRequest);
    this.lastFrameTime = null;
  }

  private readonly onFrame = (time: number) => {
    const seconds = this.lastFrameTime === null ? 0 : (time - this.lastFrameTime) / 1000;
    this.lastFrameTime = time;
    this.needleSpring = stepAngleSpring(this.needleSpring, this.needleTarget, this.needleFeel, seconds);
    this.currentLean = this.lean.step(seconds);
    this.stepRing(seconds);
    if (this.needsDrawing || this.hasVisiblyMoved()) {
      this.draw();
    }
    this.frameRequest = requestAnimationFrame(this.onFrame);
  };

  private stepRing(seconds: number): void {
    const settledStop = this.ring.step(seconds);
    const stopAtBottom = THREE.MathUtils.euclideanModulo(Math.round(this.ring.position), this.stops.length);
    if (stopAtBottom !== this.stopAtBottom) {
      this.stopAtBottom = stopAtBottom;
      this.onPassed();
    }
    if (settledStop !== null) {
      this.onSettled(settledStop);
    }
  }

  private hasVisiblyMoved(): boolean {
    return (
      Math.abs(this.ring.position - this.drawnRingPosition) > VISIBLE_TURN ||
      Math.abs(this.needleSpring.value - this.drawnNeedleAngle) > VISIBLE_TURN ||
      Math.hypot(this.currentLean.x - this.drawnLean.x, this.currentLean.y - this.drawnLean.y) > VISIBLE_TURN
    );
  }

  private draw(): void {
    this.needsDrawing = false;
    this.drawnNeedleAngle = this.needleSpring.value;
    this.needle!.rotation.z = this.needleSpring.value;

    this.drawnRingPosition = this.ring.position;
    this.medallions.setPosition(this.ring.position);

    const { x, y } = this.currentLean;
    this.drawnLean = this.currentLean;
    this.compass.rotation.set(x, y, 0);
    this.compass.position.z = liftToClear(this.outline, this.currentLean, LOWEST_DIP);
    this.surroundings.rotation.set(x * SURROUNDINGS_SHARE, y * SURROUNDINGS_SHARE, 0);
    this.scene.environmentRotation.set(x * LIGHTING_SHARE, y * LIGHTING_SHARE, 0);
    this.renderer.render(this.scene, this.camera);
  }

  private disposeOf(root: THREE.Object3D): void {
    root.traverse(object => {
      if (object instanceof THREE.Light || object instanceof THREE.InstancedMesh) {
        object.dispose();
      }
      if (!(object instanceof THREE.Mesh)) {
        return;
      }
      object.geometry.dispose();
      for (const material of [object.material].flat() as THREE.Material[]) {
        for (const value of Object.values(material)) {
          if (value instanceof THREE.Texture) {
            value.dispose();
          }
        }
        material.dispose();
      }
    });
  }
}
