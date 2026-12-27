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
  /** The Wanted poster and the Battle sign: how wide they are, and where their middles are from the middle of the screen. */
  signs: { width: number; x: number; y: number };
}

/** How tall a sign is for its width. */
export const SIGN = 0.8;

/** How large the Pokédex is during the opening scene, leaving room for cards around it. */
export const bootScale = (portrait: boolean) => (portrait ? 0.74 : 0.66);

const clamp = (min: number, value: number, max: number) => Math.max(min, Math.min(max, value));

export function measure(w: number, h: number): Layout {
  const portrait = h > w;
  const margin = Math.min(w, h) < 600 ? 8 : 24;
  const hinge = clamp(10, Math.min(w, h) * 0.03, 22);
  if (portrait) {
    // The buttons need 44 px, and room around them for the drawn edges.
    const headerGuess = clamp(h < 600 ? 60 : 68, h * 0.075, 96);
    const high = Math.max(h < 600 ? 52 : 56, Math.round(headerGuess * 0.74));
    const height = Math.min((h - margin * 2 - hinge + high) / 2, 720);
    const width = Math.min(w - margin * 2, height * 1.12);
    const space = (h - height) / 2;
    // The card fan pokes out this far above the device, and the signs hang below it. The title gets what is left.
    const fan = Math.max(0, width * 0.32 - height * 0.04);
    const sign = clamp(96, (space * 2 - fan - 70) / SIGN, Math.min(width * 0.43, 220));
    const shutShift = Math.min(space * 0.4, 130, space - sign * SIGN - 4);
    const free = space + shutShift - fan;
    const titleHeight = clamp(36, Math.min(free - 20, width * 0.27), 150);
    return {
      portrait, short: false, width, height, low: headerGuess, high, hinge, unit: Math.min(width / 100, height / 118),
      shutShift, shutScale: 1, title: { top: Math.max(6, (free - titleHeight) / 2), height: titleHeight },
      signs: { width: sign, x: width * 0.25, y: shutShift + height / 2 + (sign * SIGN) / 2 - 10 },
    };
  }
  /** On wide screens the signs hang on the sides, near the bottom. */
  const beside = (across: number, tall: number, shift: number) => {
    const width = Math.min(((w - across) / 2) * 0.86, tall * 0.48, 230);
    return { width, x: across / 2 + width * 0.42, y: shift + tall / 2 - (width * SIGN) / 2 - 12 };
  };
  const short = h < 365;
  const height = Math.min(h - margin * 2, 780);
  if (short) {
    // As wide as fits, and full size while shut: the title moves beside it.
    const width = Math.min((w - margin * 2 - hinge) / 2, height * 1.5);
    return {
      portrait, short, width, height, low: 56, high: 50, hinge, unit: Math.min(width / 100, height / 125),
      shutShift: 0, shutScale: 1, title: { top: 8, height: Math.min(44, ((w - width) / 2 - 16) / 5.03) },
      signs: beside(width, height, 0),
    };
  }
  const low = clamp(72, height * 0.135, 104);
  const high = Math.max(62, Math.round(low * 0.72));
  const width = Math.min((w - margin * 2 - hinge) / 2, Math.max(height * 0.76, Math.min(height * 1.15, 460)));
  const shutScale = 0.84;
  const zone = h - margin - height * shutScale;
  const titleHeight = zone * 0.76;
  const shutShift = h / 2 - margin - (height * shutScale) / 2;
  return {
    portrait, short, width, height, low, high, hinge, unit: Math.min(width / 100, height / 125),
    shutShift, shutScale, signs: beside(width * shutScale, height * shutScale, shutShift),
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
