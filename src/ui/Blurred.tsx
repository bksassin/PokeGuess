import { useLayoutEffect, useRef } from 'react';

/** Size of the blurred picture in pixels, and how much around it is blurred along, so the edges stay full. */
const W = 72, H = 100, PAD = 16;
/** Blur as a part of the card's width: at first, after a miss, and over the name at the top. */
const FIRST = 0.0424, MISSED = 0.0233, NAME = 0.072;

const sheet = () => {
  const canvas = document.createElement('canvas');
  canvas.width = W + 2 * PAD; canvas.height = H + 2 * PAD;
  // Kept in plain memory: a phone may throw away what is on its graphics chip.
  return canvas.getContext('2d', { willReadFrequently: true })!;
};

/** Smears a picture out by drawing it over itself, shifted. Unlike a canvas filter this works in every browser. */
function smear(from: HTMLCanvasElement, sigma: number, dx: number, dy: number) {
  const to = sheet();
  const reach = Math.ceil(sigma * 2.5);
  let sum = 0;
  for (let i = -reach; i <= reach; i++) {
    const weight = Math.exp(-(i * i) / (2 * sigma * sigma));
    sum += weight;
    // Drawing each copy with its share of the total so far leaves the weighted average.
    to.globalAlpha = weight / sum;
    to.drawImage(from, i * dx, i * dy);
  }
  return to.canvas;
}

function blurred(img: HTMLImageElement, part: number, scale: number) {
  const c = sheet(), { width, height } = c.canvas;
  c.imageSmoothingQuality = 'high';
  c.drawImage(img, 0, 0, width, height);
  c.drawImage(img, width / 2 - (W * scale) / 2, height / 2 - (H * scale) / 2, W * scale, H * scale);
  return smear(smear(c.canvas, part * W, 1, 0), part * W, 0, 1);
}

function paint(to: HTMLCanvasElement, img: HTMLImageElement, part: number) {
  const name = blurred(img, NAME, 1.2).getContext('2d')!;
  const fade = name.createLinearGradient(0, PAD + H * 0.09, 0, PAD + H * 0.3);
  fade.addColorStop(0, '#000'); fade.addColorStop(1, 'transparent');
  name.globalAlpha = 1;
  name.globalCompositeOperation = 'destination-in';
  name.fillStyle = fade;
  name.fillRect(0, 0, name.canvas.width, name.canvas.height);
  const c = to.getContext('2d', { willReadFrequently: true })!;
  c.drawImage(blurred(img, part, 1.06), -PAD, -PAD);
  c.drawImage(name.canvas, -PAD, -PAD);
}

/**
 * A card nobody can read. The picture itself is made blurry, so there is no sharp one on the
 * page for a slow or full phone to show by accident.
 */
export function Blurred({ src, missed }: { src: string; missed: boolean }) {
  const first = useRef<HTMLCanvasElement>(null), second = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    let live = true;
    const img = new Image();
    const draw = () => {
      if (!live) return;
      live = false;
      paint(first.current!, img, FIRST);
      paint(second.current!, img, MISSED);
    };
    img.onload = draw;
    img.src = src;
    if (img.complete && img.naturalWidth) draw();
    return () => { live = false; };
  }, [src]);
  return (
    <>
      <canvas ref={first} width={W} height={H} role="img" aria-label="Blurred Pokémon card" />
      <canvas ref={second} width={W} height={H} className="card-missed" data-on={missed} aria-hidden="true" />
    </>
  );
}
