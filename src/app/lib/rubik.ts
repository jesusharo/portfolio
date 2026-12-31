/** A 3x3x3 color cube. Axes: x to the right, y up and z to the viewer. */
export type Vec = [number, number, number];
/** Nine numbers, row by row. */
export type Matrix = number[];
export interface Sticker { normal: Vec; color: number }
export interface Piece { at: Vec; stickers: Sticker[] }
/** A turn of the layer at -1, 0 or 1 of an axis, in counterclockwise quarters seen from its positive end. */
export interface Move { axis: 0 | 1 | 2; layer: -1 | 0 | 1; quarters: number }

export interface Game {
  pieces: Piece[];
  /** ready: nobody shuffled it. playing: shuffled. solved: finished after a shuffle. */
  status: 'ready' | 'playing' | 'solved';
  turns: number;
  /** Milliseconds since the first turn, without the time away from the page. */
  time: number;
}

/** Right, left, up, down, front and back. */
export const COLORS = ['#d23b4a', '#f08a34', '#f1f1ee', '#f2cd3f', '#2fa365', '#2f62d0'];

const RANGE = [-1, 0, 1] as const;

export function solvedPieces(): Piece[] {
  const pieces: Piece[] = [];
  for (const x of RANGE) for (const y of RANGE) for (const z of RANGE) {
    const at: Vec = [x, y, z];
    const stickers: Sticker[] = [];
    for (let axis = 0; axis < 3; axis += 1) {
      if (!at[axis]) continue;
      const normal: Vec = [0, 0, 0];
      normal[axis] = at[axis];
      stickers.push({ normal, color: axis * 2 + (at[axis] > 0 ? 0 : 1) });
    }
    if (stickers.length) pieces.push({ at, stickers });
  }
  return pieces;
}

export const newGame = (): Game => ({ pieces: solvedPieces(), status: 'ready', turns: 0, time: 0 });

export function rotation(axis: number, angle: number): Matrix {
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  if (axis === 0) return [1, 0, 0, 0, c, -s, 0, s, c];
  if (axis === 1) return [c, 0, s, 0, 1, 0, -s, 0, c];
  return [c, -s, 0, s, c, 0, 0, 0, 1];
}

export const apply = (m: Matrix, v: Vec): Vec => [
  m[0] * v[0] + m[1] * v[1] + m[2] * v[2],
  m[3] * v[0] + m[4] * v[1] + m[5] * v[2],
  m[6] * v[0] + m[7] * v[1] + m[8] * v[2],
];

export const multiply = (a: Matrix, b: Matrix): Matrix =>
  Array.from({ length: 9 }, (_, i) => a[i - (i % 3)] * b[i % 3] + a[i - (i % 3) + 1] * b[(i % 3) + 3] + a[i - (i % 3) + 2] * b[(i % 3) + 6]);

export const transpose = (m: Matrix): Matrix => [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]];

/** The way of facing the viewer straight on that is closest to a rotation. */
export function nearestFacing(m: Matrix): Matrix {
  let best: Matrix = rotation(0, 0);
  let closest = -Infinity;
  for (let i = 0; i < 64; i += 1) {
    const facing = multiply(rotation(0, (i & 3) * Math.PI / 2), multiply(rotation(1, ((i >> 2) & 3) * Math.PI / 2), rotation(2, (i >> 4) * Math.PI / 2)));
    const likeness = facing.reduce((sum, value, index) => sum + value * m[index], 0);
    if (likeness > closest + 1e-6) [best, closest] = [facing.map(Math.round), likeness];
  }
  return best;
}

/** Part of the way between two rotations, straight from one to the other. */
export function between(from: Matrix, to: Matrix, part: number): Matrix {
  const d = multiply(transpose(from), to);
  const angle = Math.acos(Math.max(-1, Math.min(1, (d[0] + d[4] + d[8] - 1) / 2)));
  if (angle < 1e-4) return to;
  const size = 2 * Math.sin(angle);
  const [x, y, z] = [(d[7] - d[5]) / size, (d[2] - d[6]) / size, (d[3] - d[1]) / size];
  const [c, s] = [Math.cos(angle * part), Math.sin(angle * part)];
  const k = 1 - c;
  return multiply(from, [
    c + x * x * k, x * y * k - z * s, x * z * k + y * s,
    y * x * k + z * s, c + y * y * k, y * z * k - x * s,
    z * x * k - y * s, z * y * k + x * s, c + z * z * k,
  ]);
}

export function turnPieces(pieces: Piece[], { axis, layer, quarters }: Move): Piece[] {
  const matrix = rotation(axis, (quarters * Math.PI) / 2);
  const turn = (v: Vec) => apply(matrix, v).map(value => Math.round(value) || 0) as Vec;
  return pieces.map(piece => piece.at[axis] !== layer ? piece : {
    at: turn(piece.at),
    stickers: piece.stickers.map(({ normal, color }) => ({ normal: turn(normal), color })),
  });
}

/** Every side has a single color. The cube may have ended up facing any way. */
export function isSolved(pieces: Piece[]) {
  const sides = new Map<string, number>();
  return pieces.every(piece => piece.stickers.every(({ normal, color }) => {
    const side = normal.join();
    if (!sides.has(side)) sides.set(side, color);
    return sides.get(side) === color;
  }));
}

export function shuffleMoves(count = 22): Move[] {
  const moves: Move[] = [];
  while (moves.length < count) {
    const move: Move = {
      axis: Math.floor(Math.random() * 3) as Move['axis'],
      layer: RANGE[Math.floor(Math.random() * 3)],
      quarters: Math.random() < 0.5 ? 1 : -1,
    };
    // Turning again around the same axis could undo the last turn.
    if (moves.length && moves[moves.length - 1].axis === move.axis) continue;
    moves.push(move);
  }
  return moves;
}

const KEY = 'cube_game';
let current: Game | null = null;

/** The game goes on where it was, also after closing the page. */
export function loadGame(): Game {
  if (current) return current;
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Game | null;
    if (saved && saved.pieces.length === 26 && saved.status === 'playing') return (current = saved);
  } catch { /* Without storage, or with something else in it, a new game starts. */ }
  return (current = newGame());
}

export function saveGame(game: Game) {
  current = game;
  try { localStorage.setItem(KEY, JSON.stringify(game)); } catch { /* It lasts until the page is closed. */ }
}
