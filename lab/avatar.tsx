import { useEffect, useRef } from 'react';
import { drawFrame, type Frame } from '../src/cosmetics/kit';
import { play } from '../src/cosmetics/stage';
import faces from './faces.json';
/** An avatar with a frame, `size` pixels across without the frame. */
export function Avatar({ frame, size, face, reveal }: { frame?: Frame; size: number; face: number; reveal?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null), all = Math.round(size * 1.72);
  useEffect(() => (frame ? play(ref.current!, all, all, (c, m) => { c.translate(all / 2, all / 2); c.scale(size / 200, size / 200); drawFrame(c, frame, m); }, { small: size < 60, reveal }) : undefined), [frame, size]);
  return <span className="art" style={{ width: all, height: all }}><i className="pic" style={{ width: size, height: size, backgroundImage: `url(${faces[face % faces.length]})` }} /><canvas ref={ref} style={{ width: all, height: all }} /></span>;
}
