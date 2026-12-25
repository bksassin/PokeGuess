import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { nameProblem } from './accounts';
import { SPECIES } from './dex';
import { ANYWHERE, isRude, WORDS } from './names';

it('refuses rude names, also when disguised', () => {
  const rude = ['fuck', 'FuckYou', 'F_u_c_k', 'fuuuck', 'Xfuckx99', 'sh1t', 'Shithead', 'bullshit', 'Sh_it', 'a55', 'big_ass', 'BigAss', 'ass69', 'N1gger', 'nigga', 'fagg0t', 'B1tch', 'cunt', 'Hitler88', 'nazi', 'N4zi', 'p0rn', 'Pornhub', 'sexy', 'pen15', 'rapist', 'dick', 'kkk', 'whore', '5lut', 'Pussy1', 'KYS'];
  expect(rude.filter((n) => !isRude(n))).toEqual([]);
  expect(nameProblem('fuck')).toMatch(/different name/);
});

it('leaves innocent names alone', () => {
  const fine = ['Ash', 'Sassin95', 'bksassin', 'Assassin', 'Grass', 'Bassist', 'Class1c', 'Yoshitaka', 'Yoshi7', 'Toshi77', 'Ashita', 'Shitake', 'Niger1a', 'Nigel', 'Nightfury', 'Dickson', 'Peacock', 'Hancock', 'Grape', 'Scraper', 'Therapist', 'Titan', 'Raccoon', 'Tycoon', 'Spicy', 'Torpedo', 'Popcorn', 'Cumulus', 'Document', 'Essex', 'PrincessToad', 'OpenIsland', 'Fukuoka', 'Analyst', 'Homonym', 'Japan', 'Pokemaster61', 'Caradarling', 'Flareon', 'jrpribs', 'Misty_1998'];
  expect(fine.filter(isRude)).toEqual([]);
});

it('allows every Pokémon', () => {
  expect(SPECIES.length).toBe(1025);
  expect(SPECIES.map(String).filter(isRude)).toEqual([]);
});

it('checks the same in the database rules', () => {
  const rules = readFileSync('firestore.rules', 'utf8');
  expect(rules).toContain(`'.*(${ANYWHERE}).*'`);
  expect(rules).toContain(`'.*(${WORDS}).*'`);
});
