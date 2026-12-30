/** A square canvas to draw a texture on. */
export function createCanvasContext(pixels: number): CanvasRenderingContext2D {
  const canvas = document.createElement('canvas');
  canvas.width = pixels;
  canvas.height = pixels;
  const context = canvas.getContext('2d');
  if (!context) {
    throw new Error('Could not draw a texture');
  }
  return context;
}
