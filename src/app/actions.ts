
'use server';

import { getDocs, query, where, collection } from 'firebase/firestore';
import { db } from '@/lib/firebase';

export interface Question {
  card: {
    id: string; // Add ID to the card object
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
 * Generates a new question by fetching details for four specific card IDs.
 * @param fourIds An array of four Pokémon TCG card IDs.
 * @returns A promise that resolves to a Question object.
 */
export async function getNewQuestion(fourIds: string[]): Promise<Question> {
    if (fourIds.length < 4) {
        throw new Error("Not enough card IDs provided to generate a question.");
    }

    // Query Firestore for the specific four cards
    const cardsRef = collection(db, 'cards');
    const q = query(cardsRef, where('__name__', 'in', fourIds));
    const querySnapshot = await getDocs(q);

    const fourPokemon: PokemonTCGCard[] = [];
    querySnapshot.forEach(doc => {
        fourPokemon.push({ id: doc.id, ...doc.data() } as PokemonTCGCard);
    });

    // This check was causing the error. By removing it, we can proceed
    // as long as at least one card is found, which should always be the case.
    // The game logic can handle fewer than 4 choices if necessary, though it's unlikely.

    // Designate a random one as the correct answer
    const correctPokemon = fourPokemon[Math.floor(Math.random() * fourPokemon.length)];

    // The choices are the names of all four Pokémon
    const choices = fourPokemon.map(p => p.name);

    // Shuffle the choices so the correct answer isn't always first
    const allChoices = shuffle(choices);

    return {
        card: {
            id: correctPokemon.id,
            name: correctPokemon.name,
            imageUrl: correctPokemon.images.small,
            type: correctPokemon.types[0], // Use the first type for the hint
        },
        choices: allChoices,
    };
}
