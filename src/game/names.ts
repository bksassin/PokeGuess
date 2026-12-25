/**
 * Keeps rude trainer names off the leaderboard. firestore.rules checks the same two patterns,
 * so skipping the game's form doesn't help; a test keeps both files the same.
 * No filter catches everything: it goes for clear cases and leaves innocent names alone.
 */

/** Refused anywhere in a name, also when spaced out or with letters doubled. */
export const ANYWHERE = [
  'f+u+c+k', 'p+h+u+c+k', 'c+u+n+t', 'n+i+g{2,}(e+r|a|u+h)', 'f+a+g{2,}(o+t|i+t)', 'b+i+t+c+h', 's+l+u+t', 'w+h+o+r+e',
  'p+u+s{2,}y', 'a+s{2,}h+o+l+e', 'a+r+s+e+h+o+l+e', 'd+i+c+k+h+e+a+d', 'c+o+c+k+s+u+c+k', '(blow|hand)j+o+b', 'j+i+z{2,}', 'd+i+l+d+o', 'v+a+g+i+n+a',
  '^p+o+r+n', 'p+o+r+n(o|hub|star)', 'r+e+t+a+r+d', 't+r+a+n{2,}(y|ies)', 'w+e+t+b+a+c+k', 'h+i+t+l+e+r', 's+i+e+g+h+e+i+l', 'whitepower', 'killyourself',
  // "shit" is part of many Japanese names, such as Yoshitaka.
  '^s+h+i+t+([^a]|$)', '(bull|horse|dog|holy|eat)s+h+i+t',
].join('|');

/** Refused only as a word of their own, as they are part of ordinary words too. */
export const WORDS = `(^|[^a-z])(${[
  'ass', 'asses', 'arse', 'tit', 'tits', 'titties', 'boobs?', 'cocks?', 'dicks?', 'penis', 'cum', 'cumming', 'sex', 'sexy', 'anal', 'anus', 'nudes?', 'milf', 'wank', 'wanker', 'twat', 'fuk', 'fck', 'porn',
  'fags?', 'homo', 'dyke', 'kikes?', 'chinks?', 'gooks?', 'spics?', 'coons?', 'pakis?', 'japs?', 'nazis?', 'kkk', 'heil',
  'rape', 'raper', 'raping', 'rapist', 'pedos?', 'pedophile', 'paedo', 'molester', 'incest', 'kys',
].join('|')})([^a-z]|$)`;

/** Reads digits as the letters they stand in for: sh1t, a55. */
const unmasked = (name: string) => name.replace(/0/g, 'o').replace(/1/g, 'i').replace(/3/g, 'e').replace(/4/g, 'a').replace(/5/g, 's').replace(/7/g, 't');

export function isRude(name: string): boolean {
  const low = name.toLowerCase();
  // BigAss is two words. The database can't see that, only the game does.
  const split = name.replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase();
  const words = new RegExp(WORDS);
  return new RegExp(ANYWHERE).test(unmasked(low).replace(/[_-]/g, ''))
    || [low, unmasked(low), split].some((n) => words.test(n));
}
