/**
 * Outline of the plastic behind the stickers, as a CSS image: a rounded square with a small triangular
 * notch on the edge wherever two pieces meet, like in the real puzzle.
 */
export function faceShape({ size, cell, gap, columns, fill }: { size: number; cell: number; gap: number; columns: number; fill: string }) {
  const corner = cell * 0.09 + gap;
  const half = gap * 1.25;
  const depth = gap * 1.35;
  const soft = gap * 0.45;
  const n = (value: number) => value.toFixed(2);
  const seams = Array.from({ length: columns - 1 }, (_, index) => gap / 2 + (index + 1) * (cell + gap));
  // One side, from corner to corner; the other three are the same one turned around the center.
  const point = (turn: number, x: number, y: number) => {
    const at = [[x, y], [size - y, x], [size - x, size - y], [y, size - x]][turn];
    return `${n(at[0])} ${n(at[1])}`;
  };
  let path = '';
  for (let turn = 0; turn < 4; turn += 1) {
    const p = (x: number, y: number) => point(turn, x, y);
    path += turn ? '' : `M${p(corner, 0)}`;
    for (const seam of seams) {
      path += `L${p(seam - half - soft, 0)}Q${p(seam - half, 0)} ${p(seam - half + soft * 0.7, soft * 0.7)}L${p(seam, depth)}`
        + `L${p(seam + half - soft * 0.7, soft * 0.7)}Q${p(seam + half, 0)} ${p(seam + half + soft, 0)}`;
    }
    path += `L${p(size - corner, 0)}Q${p(size, 0)} ${p(size, corner)}`;
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}"><path fill="${fill}" d="${path}Z"/></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}
