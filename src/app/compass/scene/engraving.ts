import type { ParkStop } from '../park-stops';

export const ENGRAVING_PIXELS = 512;

const CENTRE = ENGRAVING_PIXELS / 2;
const MAX_TEXT_WIDTH = 400;
const FONT_NAME = 'IM Fell English SC';
const FONT_FAMILY = `"${FONT_NAME}", serif`;

interface Colours {
  metal: string;
  engraving: string;
}

/** The second set makes a height map, where darker is deeper. */
const PICTURE: Colours = { metal: '#b98d4b', engraving: '#2b1a08' };
const HEIGHTS: Colours = { metal: '#c0c0c0', engraving: '#202020' };

/** Text drawn before the font arrives would stay in the wrong font. If it never arrives, any serif will do. */
export async function loadEngravingFont(): Promise<void> {
  try {
    await document.fonts.load(`64px "${FONT_NAME}"`);
  } catch (error) {
    console.error('Could not load the engraving font', error);
  }
}

/** Finds the medallions that need engraving again, because that's slow and distances change while walking. */
export function findChangedStops(before: readonly ParkStop[], after: readonly ParkStop[]): number[] {
  return after.flatMap((stop, i) => {
    const old = before[i];
    const isSame = old?.title === stop.title && old.distance === stop.distance && old.nearestName === stop.nearestName;
    return isSame ? [] : [i];
  });
}

export function engrave(picture: CanvasRenderingContext2D, heights: CanvasRenderingContext2D, stop: ParkStop): void {
  drawMedallion(picture, stop, PICTURE);
  drawMedallion(heights, stop, HEIGHTS);
}

function drawMedallion(context: CanvasRenderingContext2D, stop: ParkStop, { metal, engraving }: Colours): void {
  context.fillStyle = metal;
  context.fillRect(0, 0, ENGRAVING_PIXELS, ENGRAVING_PIXELS);
  context.fillStyle = engraving;
  context.strokeStyle = engraving;
  drawRim(context);
  drawStar(context, CENTRE, 112, 58);

  context.textAlign = 'center';
  context.textBaseline = 'middle';
  const lines = [stop.title, stop.nearestName, stop.distance].filter(line => line !== null);
  const [title, ...details] = lines;
  drawText(context, title, details.length === 0 ? 280 : 240, 104);
  details.forEach((detail, i) => drawText(context, detail, 330 + i * 72, 72));
}

function drawRim(context: CanvasRenderingContext2D): void {
  for (const [radius, width] of [
    [240, 8],
    [224, 3],
  ]) {
    context.lineWidth = width;
    context.beginPath();
    context.arc(CENTRE, CENTRE, radius, 0, Math.PI * 2);
    context.stroke();
  }
}

/** Our own star: four long points and four short ones. */
function drawStar(context: CanvasRenderingContext2D, x: number, y: number, size: number): void {
  context.beginPath();
  for (let i = 0; i < 16; i++) {
    const radius = i % 4 === 0 ? size : i % 2 === 0 ? size * 0.6 : size * 0.24;
    const angle = (i / 16) * Math.PI * 2 - Math.PI / 2;
    context.lineTo(x + Math.cos(angle) * radius, y + Math.sin(angle) * radius);
  }
  context.closePath();
  context.fill();
}

function drawText(context: CanvasRenderingContext2D, text: string, y: number, size: number): void {
  context.font = `${size}px ${FONT_FAMILY}`;
  const fit = Math.min(1, MAX_TEXT_WIDTH / context.measureText(text).width);
  context.font = `${size * fit}px ${FONT_FAMILY}`;
  context.fillText(text, CENTRE, y);
}
