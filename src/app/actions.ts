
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
export function shuffle<T>(array: T[]): T[] {
  for (let i = array.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
  return array;
}
