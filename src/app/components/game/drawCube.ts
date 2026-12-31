import { apply, COLORS, multiply, rotation, type Matrix, type Piece, type Vec } from '../../lib/rubik';

/** Distance from the viewer to the center, in pieces: the same perspective as the project cube. */
const DISTANCE = 11.1;
const PLASTIC: Vec = [38, 38, 38];
/** Plastic of the project cube, which this one starts from, and its squares. */
const HOME_PLASTIC: Vec = [28, 28, 28];
const INSIDE: Vec = [15, 15, 15];
const LIGHT: Vec = [-0.25, 0.53, 0.81];
const GRAY: Vec = [43, 43, 43];

export interface View {
  matrix: Matrix;
  /** Pixels per piece, and center of the cube on the canvas. */
  unit: number;
  x: number;
  y: number;
}
export interface Turning { axis: number; layer: number; angle: number }
export interface Hit { at: Vec; normal: Vec; outline: [number, number][] }

const rgb = (hex: string): Vec => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)) as Vec;
const PAINT = COLORS.map(rgb);
const mix = (a: Vec, b: Vec, part: number) => a.map((value, i) => value + (b[i] - value) * part) as Vec;
const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const add = (a: Vec, b: Vec, by = 1): Vec => [a[0] + b[0] * by, a[1] + b[1] * by, a[2] + b[2] * by];

/** A point of the cube on the canvas. */
export function project(view: View, point: Vec): [number, number] {
  const [x, y, z] = apply(view.matrix, point);
  const scale = (view.unit * (DISTANCE - 1.5)) / (DISTANCE - z);
  return [view.x + x * scale, view.y - y * scale];
}

/** Layers in the order in which they cover each other, for a viewer at that point of the axis. */
const order = (viewer: number) => (viewer > 0.5 ? [-1, 0, 1] : viewer < -0.5 ? [1, 0, -1] : [-1, 1, 0]);

/**
 * Draws the cube from back to front and returns the stickers that can be grabbed, the nearest one last.
 * `colored` goes from 0, when it looks like the front of the project cube, to 1.
 */
export function drawCube(context: CanvasRenderingContext2D, pieces: Piece[], view: View, turning: Turning | null, colored: number, glow: number): Hit[] {
  const hits: Hit[] = [];
  const axis = turning?.axis ?? 0;
  const others = [0, 1, 2].filter(other => other !== axis);
  const at = new Map(pieces.map(piece => [piece.at.join(), piece]));
  // The viewer, seen from the cube.
  const viewerOf = (m: Matrix): Vec => [m[6] * DISTANCE, m[7] * DISTANCE, m[8] * DISTANCE];

  for (const layer of order(viewerOf(view.matrix)[axis])) {
    const turned = turning?.layer === layer ? rotation(axis, turning.angle) : null;
    const matrix = turned ? multiply(view.matrix, turned) : view.matrix;
    const local = { ...view, matrix };
    const viewer = viewerOf(matrix);
    for (const first of order(viewer[others[0]])) {
      for (const second of order(viewer[others[1]])) {
        const place: Vec = [0, 0, 0];
        place[axis] = layer;
        place[others[0]] = first;
        place[others[1]] = second;
        const piece = at.get(place.join());
        if (piece) drawPiece(context, piece, local, viewer, colored, glow, hits);
      }
    }
  }
  return hits;
}

function drawPiece(context: CanvasRenderingContext2D, piece: Piece, view: View, viewer: Vec, colored: number, glow: number, hits: Hit[]) {
  for (let side = 0; side < 6; side += 1) {
    const axis = side >> 1;
    const normal: Vec = [0, 0, 0];
    normal[axis] = side % 2 ? -1 : 1;
    const center = add(piece.at, normal, 0.5);
    if (dot(normal, add(viewer, center, -1)) <= 0) continue;
    const u: Vec = [0, 0, 0];
    const v: Vec = [0, 0, 0];
    u[(axis + 1) % 3] = 1;
    v[(axis + 2) % 3] = 1;
    const outline = (half: number, radius: number) => {
      const points: [number, number][] = [];
      const steps = radius ? 5 : 1;
      for (let corner = 0; corner < 4; corner += 1) {
        const [su, sv] = [[1, 1], [-1, 1], [-1, -1], [1, -1]][corner];
        for (let i = 0; i < steps; i += 1) {
          const angle = (corner + (steps > 1 ? i / (steps - 1) : 0)) * (Math.PI / 2);
          const a = su * (half - radius) + radius * Math.cos(angle);
          const b = sv * (half - radius) + radius * Math.sin(angle);
          points.push(project(view, add(add(center, u, a), v, b)));
        }
      }
      return points;
    };
    const fill = (points: [number, number][], color: Vec) => {
      context.beginPath();
      points.forEach(([x, y], index) => (index ? context.lineTo(x, y) : context.moveTo(x, y)));
      context.closePath();
      context.fillStyle = `rgb(${color.map(Math.round).join()})`;
      context.fill();
    };
    const light = 1 + colored * (-0.3 + 0.34 * Math.max(0, dot(apply(view.matrix, normal), LIGHT)));
    const lit = (color: Vec) => color.map(value => Math.min(255, value * light)) as Vec;
    const sticker = piece.stickers.find(item => item.normal.every((value, i) => value === normal[i]));
    if (!sticker) {
      fill(outline(0.5, 0), INSIDE);
      continue;
    }
    const shape = outline(0.5, 0.13);
    fill(shape, lit(mix(HOME_PLASTIC, PLASTIC, colored)));
    // The colors arrive from one corner to the opposite one.
    const delay = (piece.at[0] - piece.at[1] - piece.at[2] + 3) / 12;
    const part = Math.max(0, Math.min(1, colored * 1.5 - delay));
    const color = mix(mix(GRAY, PAINT[sticker.color], part), [255, 255, 255], glow * 0.35);
    fill(outline(0.4756 - 0.0206 * colored, 0.0855 + 0.0145 * colored), lit(color));
    hits.push({ at: piece.at, normal, outline: shape });
  }
}

/** The sticker under a point of the canvas. */
export function hitAt(hits: Hit[], x: number, y: number): Hit | null {
  for (let index = hits.length - 1; index >= 0; index -= 1) {
    const { outline } = hits[index];
    let inside = false;
    for (let i = 0, j = outline.length - 1; i < outline.length; j = i, i += 1) {
      const [[xi, yi], [xj, yj]] = [outline[i], outline[j]];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
    if (inside) return hits[index];
  }
  return null;
}
