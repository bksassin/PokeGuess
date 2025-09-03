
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
