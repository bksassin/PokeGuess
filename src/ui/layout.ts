import { useLayoutEffect, useState, type RefObject } from 'react';

/** Size of the Pokédex in px. Portrait screens open it downwards, wide ones sideways. */
export interface Layout {
  portrait: boolean;
  /** A phone on its side with the browser's bars showing: every pixel of height counts. */
  short: boolean;
  width: number;
  height: number;
  /** Header height beside the lens, and on the far side of the slanted step. */
  low: number;
  high: number;
  hinge: number;
  unit: number;
  /** While shut the device sits lower (and smaller on wide screens), under the title. */
  shutShift: number;
  shutScale: number;
  title: { top: number; height: number };
}

/** How large the Pokédex is during the opening scene, leaving room for cards around it. */
export const bootScale = (portrait: boolean) => (portrait ? 0.74 : 0.66);

const clamp = (min: number, value: number, max: number) => Math.max(min, Math.min(max, value));

export function measure(w: number, h: number): Layout {
  const portrait = h > w;
  const margin = Math.min(w, h) < 600 ? 8 : 24;
  const hinge = clamp(10, Math.min(w, h) * 0.03, 22);
  if (portrait) {
    const headerGuess = clamp(56, h * 0.075, 96);
    const high = Math.max(48, Math.round(headerGuess * 0.74));
    const height = Math.min((h - margin * 2 - hinge + high) / 2, 720);
    const width = Math.min(w - margin * 2, height * 1.12);
    const space = (h - height) / 2;
    const shutShift = Math.min(space * 0.5, 130);
    // The card fan pokes out this far above the device.
    const free = space + shutShift - Math.max(0, width * 0.32 - height * 0.04);
    const titleHeight = clamp(36, Math.min(free - 20, width * 0.27), 150);
    return {
      portrait, short: false, width, height, low: headerGuess, high, hinge, unit: Math.min(width / 100, height / 118),
      shutShift, shutScale: 1, title: { top: Math.max(6, (free - titleHeight) / 2), height: titleHeight },
    };
  }
  const short = h < 365;
  const height = Math.min(h - margin * 2, 780);
  if (short) {
    // As wide as fits, and full size while shut: the title moves beside it.
    const width = Math.min((w - margin * 2 - hinge) / 2, height * 1.5);
    return {
      portrait, short, width, height, low: 48, high: 42, hinge, unit: Math.min(width / 100, height / 125),
      shutShift: 0, shutScale: 1, title: { top: 8, height: Math.min(44, ((w - width) / 2 - 16) / 5.03) },
    };
  }
  const low = clamp(56, height * 0.135, 104);
  const high = Math.max(48, Math.round(low * 0.72));
  const width = Math.min((w - margin * 2 - hinge) / 2, Math.max(height * 0.76, Math.min(height * 1.15, 460)));
  const shutScale = 0.84;
  const zone = h - margin - height * shutScale;
  const titleHeight = zone * 0.76;
  return {
    portrait, short, width, height, low, high, hinge, unit: Math.min(width / 100, height / 125),
    shutShift: h / 2 - margin - (height * shutScale) / 2, shutScale,
    title: { top: (zone - titleHeight) / 2, height: titleHeight },
  };
}

export function useLayout(ref: RefObject<HTMLElement | null>): Layout | null {
  const [layout, setLayout] = useState<Layout | null>(null);
  useLayoutEffect(() => {
    const el = ref.current!;
    const update = () => {
      const css = getComputedStyle(el);
      const w = el.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight);
      const h = el.clientHeight - parseFloat(css.paddingTop) - parseFloat(css.paddingBottom);
      if (w > 0 && h > 0) setLayout(measure(w, h));
    };
    update();
    const watcher = new ResizeObserver(update);
    watcher.observe(el);
    return () => watcher.disconnect();
  }, [ref]);
  return layout;
}

type Point = [x: number, y: number];

/** A closed path through the points, with every corner rounded. */
export function roundedPath(points: Point[], radius: number): string {
  return points.map((p, i) => {
    const prev = points.at(i - 1)!;
    const next = points[(i + 1) % points.length];
    const towards = (q: Point): Point => {
      const length = Math.hypot(q[0] - p[0], q[1] - p[1]);
      const k = Math.min(radius, length / 2) / length;
      return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k];
    };
    const [a, b] = [towards(prev), towards(next)];
    return `${i ? 'L' : 'M'}${a[0]} ${a[1]}Q${p[0]} ${p[1]} ${b[0]} ${b[1]}`;
  }).join('') + 'Z';
}

/** The cover's outline as seen from outside when shut: a slanted step leaves room for the lens. */
export function coverPoints({ width: w, height, low, high }: Layout): Point[] {
  const h = height - high;
  const step = low - high;
  return [[0, step], [w * 0.5, step], [w * 0.5 + step * 1.3, 0], [w, 0], [w, h], [0, h]];
}
