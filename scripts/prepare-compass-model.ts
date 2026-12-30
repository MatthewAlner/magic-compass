import type { Document, Material, Node, Primitive, mat4 } from '@gltf-transform/core';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, KHRMaterialsTransmission } from '@gltf-transform/extensions';
import { dedup, joinPrimitives, prune, textureCompress, transformMesh } from '@gltf-transform/functions';
import { existsSync } from 'node:fs';
import { stat } from 'node:fs/promises';
import { join } from 'node:path';
import sharp from 'sharp';

const PROJECT_FOLDER = join(import.meta.dirname, '..');
const ORIGINAL_FILE = join(PROJECT_FOLDER, 'reference_images/fantasy_compass_4k.glb');
const OUTPUT_FILE = join(PROJECT_FOLDER, 'src/assets/compass/compass.glb');

/** The original holds three colour versions. This is in the name of every mesh node in the brass one. */
const BRASS_VERSION = 'low.002_';
const BRASS_PART_COUNT = 24;
/**
 * How the names of the parts left out begin: the cables, their sockets, their leather wrap and a side knob. The steel
 * plates on the rim have to stay, because the brass under them is painted black.
 */
const LEFT_OUT_PARTS = ['Cable_', 'Slot_', 'Material_', 'handle_0_'];
const LEFT_OUT_PART_COUNT = 7;
const OUTPUT_NODES = ['Casing', 'Glass', 'Needle'];
const TEXTURE_SIZE = 2048;
const TEXTURE_QUALITY = 85;
const MAX_OUTPUT_BYTES = 8_000_000;

/**
 * Turns the artist's original into the small model the app ships. The result has three root nodes, Casing, Glass and
 * Needle, centred on the casing with +Z out of the dial and the dial's N at +Y.
 */
class PrepareCompassModel {
  private readonly files = new NodeIO().registerExtensions(ALL_EXTENSIONS);

  async run(): Promise<void> {
    const document = await this.readOriginal();
    this.removeAnimations(document);
    this.arrangeParts(document, this.findBrassParts(document));
    await this.shrink(document);
    await this.files.write(OUTPUT_FILE, document);
    await this.checkOutput();
  }

  private async readOriginal(): Promise<Document> {
    if (!existsSync(ORIGINAL_FILE)) {
      throw new Error(
        'Download the 4K GLB from https://skfb.ly/oU9Hv and save it as reference_images/fantasy_compass_4k.glb',
      );
    }
    return this.files.read(ORIGINAL_FILE);
  }

  private removeAnimations(document: Document): void {
    for (const animation of document.getRoot().listAnimations()) {
      // Pruning leaves these behind, along with their data, once their animation is gone.
      for (const animationPart of [...animation.listChannels(), ...animation.listSamplers()]) {
        animationPart.dispose();
      }
      animation.dispose();
    }
  }

  private findBrassParts(document: Document): Node[] {
    const parts = document
      .getRoot()
      .listNodes()
      .filter(node => node.getMesh() && node.getName().includes(BRASS_VERSION));
    if (parts.length !== BRASS_PART_COUNT) {
      throw new Error(`Expected ${BRASS_PART_COUNT} brass parts in the original, but found ${parts.length}`);
    }
    return parts;
  }

  /** Replaces the scene's contents with the three output nodes. */
  private arrangeParts(document: Document, parts: Node[]): void {
    const root = document.getRoot();
    const oldNodes = root.listNodes();
    const core = this.findPart(parts, 'Core_');
    const glass = this.findPart(parts, 'Glass_');
    const needle = this.findPart(parts, 'Pointer_');
    const toCasingSpace = this.invert(core.getWorldMatrix());
    const leftOut = this.findLeftOutParts(parts);
    const matrices = new Map(parts.map(part => [part, this.multiply(toCasingSpace, part.getWorldMatrix())]));

    const casingPrimitives = parts
      .filter(part => part !== glass && part !== needle && !leftOut.includes(part))
      .flatMap(part => this.bakePosition(part, matrices.get(part)!));
    const casingMesh = document.createMesh('Casing').addPrimitive(joinPrimitives(casingPrimitives));
    const casingNode = document.createNode('Casing').setMesh(casingMesh);

    const glassPrimitives = this.bakePosition(glass, matrices.get(glass)!);
    const glassNode = document.createNode('Glass').setMesh(glass.getMesh());

    // The needle keeps its own origin, because that's the point it turns about.
    const needleNode = document.createNode('Needle').setMesh(needle.getMesh()).setMatrix(matrices.get(needle)!);

    for (const primitive of [...casingMesh.listPrimitives(), ...needle.getMesh()!.listPrimitives()]) {
      // The original is marked as see-through, which makes parts draw in the wrong order.
      primitive.getMaterial()!.setAlphaMode('OPAQUE').setDoubleSided(false);
    }
    const glassMaterial = this.createGlassMaterial(document);
    for (const primitive of glassPrimitives) {
      primitive.setMaterial(glassMaterial);
    }

    for (const node of oldNodes) {
      node.dispose();
    }
    const scene = root.getDefaultScene() ?? root.listScenes()[0];
    scene.addChild(casingNode).addChild(glassNode).addChild(needleNode);
  }

  private findPart(parts: Node[], namePrefix: string): Node {
    const part = parts.find(node => node.getName().startsWith(namePrefix));
    if (!part) {
      throw new Error(`The original has no part named ${namePrefix}`);
    }
    return part;
  }

  private findLeftOutParts(parts: Node[]): Node[] {
    const leftOut = parts.filter(part => LEFT_OUT_PARTS.some(namePrefix => part.getName().startsWith(namePrefix)));
    if (leftOut.length !== LEFT_OUT_PART_COUNT) {
      throw new Error(`Expected to leave out ${LEFT_OUT_PART_COUNT} parts, but found ${leftOut.length}`);
    }
    return leftOut;
  }

  private bakePosition(part: Node, matrix: mat4): Primitive[] {
    const mesh = part.getMesh()!;
    transformMesh(mesh, matrix);
    return mesh.listPrimitives();
  }

  /** The original's glass bends light, which needs an extra drawing pass that is slow on phones. */
  private createGlassMaterial(document: Document): Material {
    return document
      .createMaterial('Glass')
      .setAlphaMode('BLEND')
      .setBaseColorFactor([1, 1, 1, 0.13])
      .setRoughnessFactor(0.03)
      .setMetallicFactor(0);
  }

  private async shrink(document: Document): Promise<void> {
    // Before pruning, so the texture it uses goes too.
    document.disposeExtension(KHRMaterialsTransmission.EXTENSION_NAME);
    await document.transform(
      prune(),
      dedup(),
      textureCompress({
        encoder: sharp,
        targetFormat: 'webp',
        resize: [TEXTURE_SIZE, TEXTURE_SIZE],
        quality: TEXTURE_QUALITY,
      }),
    );
  }

  private async checkOutput(): Promise<void> {
    const root = (await this.files.read(OUTPUT_FILE)).getRoot();
    const nodes = root.listScenes().flatMap(scene => scene.listChildren());
    const names = nodes.map(node => node.getName()).sort();
    if (names.join() !== OUTPUT_NODES.join() || root.listNodes().length !== OUTPUT_NODES.length) {
      throw new Error(`Expected the nodes ${OUTPUT_NODES.join(', ')}, but got ${names.join(', ')}`);
    }
    if (root.listAnimations().length > 0) {
      throw new Error('The output still has animations');
    }
    const [x, y, z] = nodes.find(node => node.getName() === 'Needle')!.getRotation();
    if (Math.hypot(x, y, z) > 0.001) {
      throw new Error('The needle is rotated, so it would not turn about its own axis');
    }
    const { size } = await stat(OUTPUT_FILE);
    if (size >= MAX_OUTPUT_BYTES) {
      throw new Error(
        `The output is ${this.toMegabytes(size)}, over the limit of ${this.toMegabytes(MAX_OUTPUT_BYTES)}`,
      );
    }
    console.log(`${names.join(', ')}: ${this.toMegabytes(size)}`);
  }

  private toMegabytes(bytes: number): string {
    return `${(bytes / 1_000_000).toFixed(1)} MB`;
  }

  /** Only works for a matrix that moves, turns and scales evenly, which is all the original uses. */
  private invert(matrix: mat4): mat4 {
    const squaredScale = matrix[0] ** 2 + matrix[1] ** 2 + matrix[2] ** 2;
    const inverse: mat4 = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
    for (let column = 0; column < 3; column++) {
      for (let row = 0; row < 3; row++) {
        inverse[column * 4 + row] = matrix[row * 4 + column] / squaredScale;
      }
    }
    for (let row = 0; row < 3; row++) {
      inverse[12 + row] = -(inverse[row] * matrix[12] + inverse[4 + row] * matrix[13] + inverse[8 + row] * matrix[14]);
    }
    return inverse;
  }

  private multiply(left: mat4, right: mat4): mat4 {
    return left.map((_value, i) => {
      const row = i % 4;
      const column = i - row;
      return [0, 1, 2, 3].reduce((sum, step) => sum + left[step * 4 + row] * right[column + step], 0);
    }) as mat4;
  }
}

await new PrepareCompassModel().run();
