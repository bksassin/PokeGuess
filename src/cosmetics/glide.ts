/**
 * A part of the Pokédex on its way from one size to another. Nothing is stretched: each end of a picture stays with its end
 * of the case, the middle disappears or comes free, and meanwhile the old drawing fades into the new one.
 */
export type Piece = [from: number, to: number, length: number];
/** Where the pieces of a picture of size `src` go when the part is `cur` long. `mid`: half of what stays in the middle, such as the slant. */
export function pieces(src: number, cur: number, mid = 0): Piece[] {
  const half = Math.min(src, cur) >> 1, m = Math.min(mid, half), end = Math.min(src, cur) - half - m;
  const list: Piece[] = [[0, 0, half - m], [(src >> 1) - m, (cur >> 1) - m, m * 2], [src - end, cur - end, end]];
  return list.filter((p) => p[2] > 0);
}
type C = CanvasRenderingContext2D;
function lay(c: C, pic: HTMLCanvasElement, src: number, cur: number, mid: number, tall: boolean) {
  const across = tall ? pic.width : pic.height;
  for (const [from, to, n] of pieces(src, cur, mid)) tall ? c.drawImage(pic, 0, from, across, n, 0, to, across, n) : c.drawImage(pic, from, 0, n, across, to, 0, n, across);
}
/** Draws the moment `p` (0 to 1) between two pictures. Sizes are in the canvas's own pixels, along the way it grows. */
export function compose(el: HTMLCanvasElement, a: HTMLCanvasElement, b: HTMLCanvasElement, cur: number, p: number, tall: boolean, mid = 0) {
  const c = el.getContext('2d')!, A = tall ? a.height : a.width, B = tall ? b.height : b.width;
  c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, el.width, el.height);
  c.globalCompositeOperation = 'lighter';
  c.globalAlpha = 1 - p; lay(c, a, A, cur, mid, tall);
  c.globalAlpha = p; lay(c, b, B, cur, mid, tall);
  // Where the smaller picture has nothing to show, the larger one is there in full.
  const [big, small, rest] = A > B ? [a, B, p] : [b, A, 1 - p], ends = pieces(small, cur, mid), across = tall ? el.width : el.height;
  if (cur > small && rest > 0) {
    c.save(); c.beginPath();
    ends.slice(1).forEach((q, i) => { const from = ends[i][1] + ends[i][2], n = q[1] - from; if (n > 0) tall ? c.rect(0, from, across, n) : c.rect(from, 0, n, across); });
    c.clip(); c.globalAlpha = rest; lay(c, big, Math.max(A, B), cur, mid, tall); c.restore();
  }
  c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
}
