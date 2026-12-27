/** Which file each drawn cosmetic is in, so a player only loads the ones in sight. */
import type { Frame, Skin } from './kit';

export interface Group { skins?: Skin[]; frames?: Frame[] }
const group = (ids: string, load: () => Promise<Group>) => ({ ids: ids.split(' '), load });
export const GROUPS = [
  group('skin:hive skin:dunes skin:dojo skin:quilt skin:eclipse', () => import('./types').then((m) => ({ skins: m.TYPE_SKINS }))),
  group('skin:cotton frame:cotton', () => import('./cotton').then((m) => ({ skins: m.COTTON_SKINS, frames: m.COTTON_FRAMES }))),
  group('skin:ruby skin:sapphire skin:emerald skin:amethyst skin:topaz skin:rosegold skin:bronze skin:titanium skin:turquoise skin:obsidian', () => import('./gems').then((m) => ({ skins: m.GEMS }))),
  group('skin:balls skin:camo skin:tiger skin:leopard skin:scales skin:checkers skin:dots skin:retro skin:carbon skin:marble', () => import('./patterns').then((m) => ({ skins: m.DEVICES }))),
  group('skin:blaze skin:thunder skin:dragon skin:galaxy', () => import('./polished').then((m) => ({ skins: m.POLISHED_SKINS }))),
  group('skin:splash skin:boulder skin:mind skin:wings skin:shadow skin:crystal', () => import('./polished2').then((m) => ({ skins: m.POLISHED2_SKINS }))),
  group('skin:vines skin:ice skin:gears skin:fairy skin:slime skin:gold', () => import('./kept').then((m) => ({ skins: m.KEPT_SKINS }))),
];
