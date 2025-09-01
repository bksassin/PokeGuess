'use server';
/**
 * @fileOverview A Genkit flow for syncing Pokémon TCG card data to Firestore.
 *
 * This file defines a Genkit flow responsible for fetching card data from the
 * Pokémon TCG API and populating a Firestore collection with it. This serves as
 * a server-side data synchronization mechanism.
 * - syncCards - The main flow function to trigger the sync process.
 */

import { ai } from '@/ai/genkit';
import { syncCardsToFirestore } from '@/services/pokemon';
import { z } from 'zod';

export const syncCards = ai.defineFlow(
  {
    name: 'syncCards',
    inputSchema: z.void(),
    outputSchema: z.object({
      success: z.boolean(),
      message: z.string(),
      cardsSynced: z.number().optional(),
    }),
  },
  async () => {
    try {
      console.log('Starting card sync process...');
      const count = await syncCardsToFirestore();
      console.log(`Successfully synced ${count} cards.`);
      return {
        success: true,
        message: `Successfully synced ${count} cards to Firestore.`,
        cardsSynced: count,
      };
    } catch (error: any) {
      console.error('Error syncing cards to Firestore:', error);
      return {
        success: false,
        message: error.message || 'An unknown error occurred during sync.',
      };
    }
  }
);
