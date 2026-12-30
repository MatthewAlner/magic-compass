import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';

import type { CompassView, CreateCompassView } from './compass-view';
import { createPaving } from './paving';
import type { Spring } from './spring';
import { NEEDLE_FEEL, stepAngleSpring, withoutWobble } from './spring';

/** Sizes are listed because servers don't always send them. They only drive the progress bar, so near enough is fine. */
const MODEL_FILE = { path: 'assets/compass/compass.glb', bytes: 2_724_412 };
const LIGHTING_FILE = { path: 'assets/compass/evening-light.hdr', bytes: 1_440_400 };

const FIELD_OF_VIEW = 30;
const HALF_VIEW_SLOPE = Math.tan(THREE.MathUtils.degToRad(FIELD_OF_VIEW / 2));
/** Half the width and height that must always be in view, in the model's units. The casing's radius is about 7.5. */
const HALF_WIDTH_IN_VIEW = 9.4;
const HALF_HEIGHT_IN_VIEW = 15;
const COMPASS_ABOVE_CENTRE = 2;
const PAVING_DEPTH = 3.4;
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
    this.scene.add(this.createSunlight());
  }

  async load(reportProgress: (fraction: number) => void): Promise<void> {
    const [modelData, lightingData] = await this.download(reportProgress);
    const [model, lighting] = await Promise.all([
      new GLTFLoader().parseAsync(modelData, ''),
      this.readLighting(lightingData),
    ]);
    if (this.isDestroyed) {
      lighting.dispose();
      this.disposeOf(model.scene);
      return;
    }

    this.scene.environment = lighting;
    this.addCompass(model.scene);
    const paving = createPaving();
    paving.position.z = -PAVING_DEPTH;
    this.scene.add(paving);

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

  setReducedMotion(isReduced: boolean): void {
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
    this.scene.add(model);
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
    if (this.needsDrawing || Math.abs(this.needleSpring.value - this.drawnNeedleAngle) > VISIBLE_TURN) {
      this.draw();
    }
    this.frameRequest = requestAnimationFrame(this.onFrame);
  };

  private draw(): void {
    this.needsDrawing = false;
    this.drawnNeedleAngle = this.needleSpring.value;
    this.needle!.rotation.z = this.needleSpring.value;
    this.renderer.render(this.scene, this.camera);
  }

  private disposeOf(root: THREE.Object3D): void {
    root.traverse(object => {
      if (object instanceof THREE.Light) {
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
