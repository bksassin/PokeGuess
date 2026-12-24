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

Publish with `npm run build`, then `firebase deploy --only hosting`.

## How it is put together

- `src/game/rules.ts`: scoring, lives, badges and catching, as pure functions
- `src/game/cards.ts`: cards from the [Pokémon TCG API](https://pokemontcg.io), with retries and a GitHub fallback
- `src/game/accounts.ts`: **test accounts only**, kept in the browser. Replace this with Firebase Auth and Firestore for real sign-in
- `src/ui/`: the Pokédex and its screens
- `src/sound.ts`: music and sound effects

A fan-made game, not affiliated with or endorsed by Nintendo, Creatures, GAME FREAK or The Pokémon Company.
