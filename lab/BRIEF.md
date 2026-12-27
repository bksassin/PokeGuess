# Drawing cosmetics for PokéGuess

Players unlock avatar frames and Pokédex skins. They must look like cosmetics from a professionally made mobile game:
custom-made objects, not recolors. Rare means less elaborate, never less effort.

## How it works
- `src/cosmetics/kit.ts` is the contract and the toolbox: read it first. `Frame` is drawn round an avatar (radius 100, middle at 0,0).
  `Skin` is drawn on the parts of the Pokédex: `face` (surface, under screen and buttons) and `trim` (edge, over the case).
- `node lab/shoot.mjs --file <your file> --ids a,b --s 9,10.4 --out name --costs` draws your work, frozen at those seconds, on the
  real game screens into `lab/shots/name-0.png …`. Look at the pictures with Read. `--view Computer`, `--states shut,play,prizes`,
  `--wide 720` (zoom), `--width 1540` (page width). Look at `--file current --kind skin|frame` for what exists.
- `npx tsc --noEmit` must pass (strict, no unused names).

## Where a skin is seen
Open surface: the strip above the screen (height `k.low`, x from about 0.3w to 0.62w is free, the rest holds the lens and buttons),
about 10–14 px along the sides and bottom, and the edge itself. The rest is behind the screen or behind a dark calm layer the
renderer adds itself, so put the craft in the strip, the sides and the edge. `trim` may reach 6 px outside the case (more above it when
`k.shut`) and at most 8 px inside, or it hides words. On the half with the buttons (`k.p === 'in'`) stay especially tidy.
Scale all details by `k.s`. The surface of `body` when shut is seen again on the cover, already lined up for you.

## Rules
- Quality still: it must look finished with the animation paused. Thumbnails must be recognisable by silhouette, texture or contrast.
- Motion: calm idle movement, layers with their own paces (never one shared loop, no visible reset), plus a special moment now and then through
  `special(m, every, lasts, seed)`; it also answers the preview's replay button. No rapid flashing (nothing bright more than 3 times a second), no constant
  strong pulsing, no whole artwork spinning, no generic white band over everything, no scattered white star sparkles as a default.
- Each design has its own lighting behaviour and its own structure. If two of yours would look alike in grey, redesign one.
- White and pale-mint words must stay readable; `red` (the dark case behind words) and `plate` (rim of the screen) are fixed by the pictures.
- Speed: this runs on phones. Put everything still into `baked(...)` (key names what it depends on; size is added), and move only light on top.
  Budget on the `--costs` line: a skin at most 10, a frame big at most 3, small at most 0.5. No `shadowBlur` or `filter` outside `baked`. No `Math.random`; use `rnd(seed)`.
- Original art only: no copied game assets or characters. No new packages. No network.
- Code style: compact, plain names, a short comment only where the reason isn't obvious.
- Touch only your own file. Don't edit kit.ts, git, or anything else; report what you'd need. The dev server on port 5180 belongs to someone else.
- Run one shoot at a time; the computer is shared with others doing the same.

## Fixed colors per rare skin
ruby: red #6a0a1e, plate #e9c98c
sapphire: red #12266e, plate #dfe7f2
emerald: red #0b4a2e, plate #e9c98c
amethyst: red #3c1674, plate #e3daf2
topaz: red #6e3f06, plate #f0d9a8
rosegold: red #7d4248, plate #f0cdbf
bronze: red #4e2e14, plate #c89a62
titanium: red #3a434c, plate #b9c4cd
turquoise: red #0c5a5e, plate #d8c49a
obsidian: red #15141b, plate #55525f
balls: red #8e1a27, plate #f2f4f5
camo: red #3b4826, plate #8e9169
tiger: red #7a3a08, plate #3a2618
leopard: red #6b4214, plate #e6c583
scales: red #0a4f48, plate #e0b85a
checkers: red #22262c, plate #d4342f
dots: red #8c2257, plate #fff3f8
retro: red #173f52, plate #f2e3c0
carbon: red #1a1d22, plate #49525c
marble: red #4a5560, plate #d9b55c

## Fixed colors for the creature skins (colors are in monsA.ts and monsB.ts) and Cotton Candy
cotton: red #8e4a86, plate #fff0fa

## Pokémon-themed sets (very rare)
A fan of that Pokémon must recognise it at once, also at 34 px, from its own features: colors, markings, ears, tail, flower, shell, grin, moves,
home. Draw everything yourself in code, in a style of your own: no traced or copied official artwork, logos or poses. The frame must look as if it
were made of that Pokémon (its parts frame the avatar, never cover the face: keep radius under 88 free), and the skin as a device custom-made for its
fans: its markings and materials on the strip and sides, a big feature peeking over the top edge when shut, an accessory gripping the edge.
Not a sticker on a colored ring. Special moment = one of its moves or habits.

## Lessons from the last review
Clouds of stacked circles look like grapes. Thin wavy edges look weak next to a heavy one: give edges weight. One bold shape that breaks the outline makes a
frame readable when small. Nothing may cross the clue picture, words, buttons, lives or the arrow tab in the middle of the hinge. Put the hero of a skin in the free part of
the strip, clear of the lens, the three small lights, Sign in and the round buttons. When open on a phone, anything more than 8 px above the case is cut by the top of the display: keep heads and horns below that.
