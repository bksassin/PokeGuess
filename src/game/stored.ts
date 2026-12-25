/**
 * The cards kept with the game in public/cards, made by `npm run cards`: a short list of
 * all of them to pick from, and one file per set with everything printed on its cards.
 */
import type { Card } from './rules';
import { setById, setIdOf } from './sets';

/** One card in a file. The picture is only there when its address isn't the usual one. */
export type Row = [id: string, name: string, dex: number, types: string, stage: string, hp: string, rarity: string, artist: string, flavor: string, image?: string];
/** Per set: number, name, Pokémon and types of each card. */
export type Index = Record<string, [number: string, name: string, dex: number, types: string][]>;

export const usualPicture = (id: string) => `https://images.pokemontcg.io/${setIdOf(id)}/${id.slice(setIdOf(id).length + 1)}.png`;
export const largePicture = (image: string) => image.replace(/\.png$/, '_hires.png').replace(/\/small$/, '/large');

export function unpack([id, name, dex, types, stage, hp, rarity, artist, flavor, other]: Row): Card {
  const set = setById(setIdOf(id));
  const image = other ?? usualPicture(id);
  return { id, name, dex, types: types.split('/'), stage, hp, rarity, artist, flavor, set: set?.name ?? '', year: set?.year ?? '', image, imageLarge: largePicture(image) };
}
