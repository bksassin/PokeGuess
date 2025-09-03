
'use server';

import { getDocs, query, where, collection } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { createTestEvent as createTestEventInDb, submitScoreToActiveEvents } from '@/services/events';
import type { User as FirebaseUser } from 'firebase/auth';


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

export async function createEventAction() {
  try {
    const eventId = await createTestEventInDb();
    return { success: true, message: `Event 'September Card Show' created with ID: ${eventId}` };
  } catch (error: any) {
    return { success: false, message: error.message };
  }
}

export async function submitScoreAction(user: FirebaseUser, score: number, roundsPlayed: number) {
    if (!user) return;
    try {
        await submitScoreToActiveEvents(user, score, roundsPlayed);
    } catch (error) {
        console.error("Failed to submit score to events", error);
        // We don't want to throw an error to the user for this
    }
}
