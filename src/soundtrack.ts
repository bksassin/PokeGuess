import { SOUNDTRACK, type RegionName } from './soundtrack.config';

/** The menu and its pages, a run, or a Generation run in one region. */
export type Place = 'menu' | 'play' | RegionName;

/** The songs for a place, without those that failed to load. */
export function songsFor(place: Place, broken: ReadonlySet<string> = new Set(), track = SOUNDTRACK): string[] {
  const works = (songs: string[] = []) => songs.filter((s) => !broken.has(s));
  if (place === 'menu') return works(track.menu);
  const own = place === 'play' ? [] : works(track.regions[place]);
  return own.length ? own : works(track.play);
}

/** Picks what comes after the songs in `played`, oldest first. Never the same twice in a row if there is a choice. */
export function nextSong(songs: string[], played: string[], random = Math.random): string | null {
  const fresh = songs.filter((s) => !played.includes(s));
  const others = songs.filter((s) => s !== played.at(-1));
  const pool = fresh.length ? fresh : others.length ? others : songs;
  return pool[Math.floor(random() * pool.length)] ?? null;
}
