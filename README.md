# PokéGuess

A Pokémon card guessing game inside a Pokédex. A real card appears blurred: pick its name from four answers before you run out of lives.

Play it: https://pokeguess-601ax.web.app

## Run it

```
npm install
npm run dev      # http://localhost:5180, also reachable from a phone on the same Wi-Fi
npm test
npm run build
```

Sign-in and leaderboards use the Firebase emulators in development, never the real database. They need Java:

```
npm run emulators    # next to npm run dev
npm run test:rules   # tries the database rules as different players
```

Publish with `npm run build`, then `firebase deploy --only hosting`. After changing `firestore.rules` or `firestore.indexes.json`, also `firebase deploy --only firestore`.

## How it is put together

- `src/game/rules.ts`: scoring, lives, badges and catching, as pure functions
- `src/game/cards.ts`: cards from the [Pokémon TCG API](https://pokemontcg.io), with retries and a GitHub fallback
- `src/game/accounts.ts`: progress on this device, and putting two copies together
- `src/game/online.ts`: sign-in with Google or an emailed link, online saves and leaderboards
- `firestore.rules`: who may read and write what
- `src/ui/`: the Pokédex and its screens
- `src/sound.ts`: music and sound effects
- `src/soundtrack.config.ts`: which songs play where; [how to change them](docs/soundtrack.md)

A fan-made game, not affiliated with or endorsed by Nintendo, Creatures, GAME FREAK or The Pokémon Company.
