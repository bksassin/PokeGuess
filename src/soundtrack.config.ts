/**
 * All settings for the game's music. Background music needs none: every file in src/background-music
 * is played. Other files are in public/sounds, and "/sounds/name.mp3" points to public/sounds/name.mp3.
 * How to add, remove and replace songs: docs/soundtrack.md
 */
const backgroundMusic = Object.values(import.meta.glob<string>('./background-music/*.{mp3,MP3,m4a,ogg,wav}', { eager: true, query: '?url', import: 'default' }));

export type RegionName = 'Kanto' | 'Johto' | 'Hoenn' | 'Sinnoh' | 'Unova' | 'Kalos' | 'Alola' | 'Galar' | 'Paldea';
export interface Soundtrack { volume: number; menu: string[]; play: string[]; regions: Partial<Record<RegionName, string[]>> }

export const SOUNDTRACK: Soundtrack = {
  /** From 0 (silent) to 1. Sound effects have their own volume. */
  volume: 0.2,
  /** On the menu and its pages. */
  menu: ['/sounds/landing1.mp3'],
  /** During a run: whatever is in src/background-music. */
  play: backgroundMusic,
  /** During a Generation run in that region. An empty one uses the songs in `play`. */
  regions: {
    Kanto: [],
    Johto: [],
    Hoenn: [],
    Sinnoh: [],
    Unova: [],
    Kalos: [],
    Alola: [],
    Galar: [],
    Paldea: [],
  },
};
