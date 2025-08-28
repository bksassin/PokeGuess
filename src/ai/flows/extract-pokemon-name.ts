'use server';

/**
 * @fileOverview A Genkit flow that fetches a random Pokemon card from the API and extracts the Pokemon's name using an LLM.
 *
 * - extractPokemonName - A function that fetches a random Pokemon card and extracts its name.
 * - ExtractPokemonNameInput - The input type for the extractPokemonName function (void in this case).
 * - ExtractPokemonNameOutput - The return type for the extractPokemonName function (the Pokemon's name as a string).
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const ExtractPokemonNameOutputSchema = z.object({
  pokemonName: z.string().describe('The name of the Pokemon from the card.'),
});
export type ExtractPokemonNameOutput = z.infer<typeof ExtractPokemonNameOutputSchema>;

const cardApiResponseSchema = z.object({
  data: z.array(z.object({
    name: z.string(),
  })),
});

async function fetchRandomPokemonName(): Promise<string> {
  const apiKey = process.env.POKE_API_KEY;
  const response = await fetch('https://api.pokemontcg.io/v2/cards', {
    headers: {
      'X-Api-Key': apiKey || '1a448a51-2888-4346-80eb-34cdc740a044',
    },
  });

  if (!response.ok) {
    throw new Error(`HTTP error! status: ${response.status}`);
  }

  const data = await response.json() as z.infer<typeof cardApiResponseSchema>;
  if (!cardApiResponseSchema.safeParse(data).success) {
    throw new Error('Failed to parse API response');
  }

  const cards = data.data;
  if (!cards || cards.length === 0) {
    throw new Error('No Pokemon cards found.');
  }
  const randomIndex = Math.floor(Math.random() * cards.length);
  return cards[randomIndex].name;
}

export async function extractPokemonName(): Promise<ExtractPokemonNameOutput> {
  return extractPokemonNameFlow({});
}

const extractPokemonNamePrompt = ai.definePrompt({
  name: 'extractPokemonNamePrompt',
  prompt: `Extract the Pokemon name from this name: {{{pokemonName}}}. Just respond with the name of the pokemon. Do not add any punctuation or additional information.`, // Changed to simple extraction
  input: z.object({
    pokemonName: z.string().describe('The name of the pokemon card'),
  }),
  output: {
    schema: ExtractPokemonNameOutputSchema,
  },
});

const extractPokemonNameFlow = ai.defineFlow(
  {
    name: 'extractPokemonNameFlow',
    inputSchema: z.object({}),
    outputSchema: ExtractPokemonNameOutputSchema,
  },
  async () => {
    const pokemonName = await fetchRandomPokemonName();
    const {output} = await extractPokemonNamePrompt({
      pokemonName: pokemonName,
    });
    return output!;
  }
);

