
'use server';

import { getRandomCardsFromFirestore } from '@/services/pokemon';

export interface Question {
  card: {
    name: string;
    imageUrl: string;
    type: string;
  };
  choices: string[];
}

export interface PokemonTCGCard {
  id: string;
  name:string;
  images: {
    small: string;
  };
  types: string[];
  supertype: string;
}

/**
 * Shuffles an array in place using the Fisher-Yates algorithm.
 * @param array The array to shuffle.
 * @returns The shuffled array.
 */
function shuffle<T>(array: T[]): T[] {
  for (let i = array.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
  return array;
}

/**
 * Generates a new question by fetching one correct card and three distractor cards from Firestore.
 * @returns A promise that resolves to a Question object.
 */
export async function getNewQuestion(): Promise<Question> {
    // Fetch 4 unique cards: 1 for the answer, 3 for distractors
    const fourPokemon = await getRandomCardsFromFirestore(4);
    if (fourPokemon.length < 4) {
        throw new Error("Not enough cards in the database to generate a question.");
    }
    
    // Designate the first one as the correct answer
    const correctPokemon = fourPokemon[0];

    // The choices are the names of all four Pokémon
    const choices = fourPokemon.map(p => p.name);

    // Shuffle the choices so the correct answer isn't always first
    const allChoices = shuffle(choices);

    return {
        card: {
        name: correctPokemon.name,
        imageUrl: correctPokemon.images.small,
        type: correctPokemon.types[0], // Use the first type for the hint
        },
        choices: allChoices,
    };
}
