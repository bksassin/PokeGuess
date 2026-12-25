import { existsSync, readdirSync } from 'node:fs';
import { expect, it } from 'vitest';
import { REGIONS } from './game/dex';
import { nextSong, songsFor } from './soundtrack';
import { SOUNDTRACK } from './soundtrack.config';

const track = { volume: 0.2, menu: ['m'], play: ['a', 'b', 'c'], regions: { Kanto: ['k'], Johto: [] } };

it('lists only songs that are in the project, for regions that exist', () => {
  const songs = [...SOUNDTRACK.menu, ...SOUNDTRACK.play, ...Object.values(SOUNDTRACK.regions).flat()];
  expect(songs.filter((s) => !existsSync(s.startsWith('/sounds/') ? `public${s}` : decodeURI(`.${s}`)))).toEqual([]);
  expect(Object.keys(SOUNDTRACK.regions)).toEqual(REGIONS.map((r) => r.name));
});

it('plays every file in the background music folder', () => {
  const files = readdirSync('src/background-music').filter((f) => /\.(mp3|m4a|ogg|wav)$/i.test(f));
  expect(SOUNDTRACK.play).toHaveLength(files.length);
});

it('uses a region\'s own songs, or the usual ones when it has none that work', () => {
  expect(songsFor('Kanto', new Set(), track)).toEqual(['k']);
  expect(songsFor('Johto', new Set(), track)).toEqual(['a', 'b', 'c']);
  expect(songsFor('Kanto', new Set(['k', 'b']), track)).toEqual(['a', 'c']);
  expect(songsFor('menu', new Set(['m']), track)).toEqual([]);
});

it('plays every song once before one comes back, and never one twice in a row', () => {
  for (let run = 0; run < 200; run++) {
    let played: string[] = [];
    const order: string[] = [];
    for (let i = 0; i < 9; i++) {
      const song = nextSong(track.play, played)!;
      played = played.includes(song) ? [song] : [...played, song];
      order.push(song);
    }
    expect(new Set(order.slice(0, 3)).size).toBe(3);
    expect(order.some((s, i) => s === order[i - 1])).toBe(false);
  }
  expect(nextSong(['a'], ['a'])).toBe('a');
  expect(nextSong([], [])).toBe(null);
});
