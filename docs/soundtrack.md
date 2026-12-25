# The game's music

Every music setting is in [`src/soundtrack.config.ts`](../src/soundtrack.config.ts). The code that plays the songs never needs to change.

| Setting | Plays |
| --- | --- |
| `menu` | on the menu and its pages |
| `play` | during Classic, Daily and Sets runs |
| `regions` | during a Generation run in that region; an empty list uses `play` |
| `volume` | how loud the music is, from 0 to 1 |

A list with several songs plays them in a random order. Each one plays once before any comes back, and none plays twice in a row. A single song repeats. A file that is missing or won't load is skipped. Songs start by themselves after the first tap, as browsers block sound before that.

## Add a song

1. Put the MP3 in `public/sounds`. Use a simple name without spaces, like `forest-walk.mp3`. About 2 to 3 MB or less keeps the game quick on phones.
2. Add its address to a list, in quotes and with a comma between songs:

   ```ts
   play: ['/sounds/background1.mp3', '/sounds/forest-walk.mp3'],
   ```

The same file can be in more than one list.

## Remove a song

Take its address out of every list, then delete the file from `public/sounds`. If no list has a song for a place, that place is silent.

## Replace a song

Add the new file under a new name and change the address in the list. Phones keep sound files for a day, so a new file under the old name may not be heard right away.

## Check it

Run `npm test`. It fails if a list names a file that isn't there. Then run `npm run dev` and listen.

## Only use music the game may use

Everything in `public/sounds` is shared with every visitor. Add only songs you made, or whose license allows use in a published game, and note the source and license here:

| File | Source | License |
| --- | --- | --- |
