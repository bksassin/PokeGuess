'use server';

import { generateIncorrectNames } from '@/ai/flows/generate-incorrect-names';

// Type definition for a single Pokémon card from the API
interface PokemonCard {
  id: string;
  name: string;
  images: {
    small: string;
    large: string;
  };
}

// Type definition for the API response
interface CardApiResponse {
  data: PokemonCard[];
  page: number;
  pageSize: number;
  count: number;
  totalCount: number;
}

// Type definition for the question object returned to the client
export interface Question {
  card: {
    name: string;
    imageUrl: string;
  };
  choices: string[];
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
 * Fetches a random Pokemon card from the Pokemon TCG API.
 * @returns A promise that resolves to a random PokemonCard.
 */
async function getRandomPokemonCard(): Promise<PokemonCard> {
  const apiKey = process.env.POKE_API_KEY || '1a448a51-2888-4346-80eb-34cdc740a044';
  
  const randomPage = Math.floor(Math.random() * 160) + 1;

  const response = await fetch(`https://api.pokemontcg.io/v2/cards?q=supertype:pokemon&page=${randomPage}&pageSize=100`, {
    headers: {
      'X-Api-Key': apiKey,
    },
    cache: 'no-store',
  });

  if (!response.ok) {
    console.error('Failed to fetch from Pokémon TCG API', { status: response.status, statusText: response.statusText });
    throw new Error('Could not fetch Pokémon cards. Please try again later.');
  }

  const data: CardApiResponse = await response.json();
  const cards = data.data.filter(card => card.images?.large);

  if (!cards || cards.length === 0) {
    console.warn('No Pokémon cards with images found on this page. Retrying...');
    return getRandomPokemonCard(); // Recursive call to try another page
  }

  return cards[Math.floor(Math.random() * cards.length)];
}

/**
 * Fetches a new Pokémon question, including a card image, a correct name, and three incorrect names.
 * The card fetching and incorrect name generation are done in parallel.
 * @returns A promise that resolves to a Question object.
 */
export async function getNewQuestion(): Promise<Question> {
  const randomCard = await getRandomPokemonCard();
  const correctName = randomCard.name;

  let incorrectNames: string[];
  try {
    // Generate incorrect names in parallel
    incorrectNames = await generateIncorrectNames({ correctName });
  } catch (error) {
    console.error('Failed to generate incorrect names with GenAI. Using fallback.', error);
    // Fallback: If GenAI fails, we can't fetch other names easily without another API call.
    // A simple list of common Pokemon names can be a robust fallback.
    const fallbackNames = ["Pikachu", "Charizard", "Bulbasaur", "Squirtle", "Jigglypuff", "Meowth", "Eevee"];
    incorrectNames = shuffle(fallbackNames.filter(name => name !== correctName)).slice(0, 3);
    
    while (incorrectNames.length < 3) {
      // Ensure we have 3 names, even if the correct answer was in the fallback list
      const randomFallback = fallbackNames[Math.floor(Math.random() * fallbackNames.length)];
      if (!incorrectNames.includes(randomFallback) && randomFallback !== correctName) {
        incorrectNames.push(randomFallback);
      }
    }
  }

  const allChoices = shuffle([correctName, ...incorrectNames]);

  return {
    card: {
      name: correctName,
      imageUrl: randomCard.images.large,
    },
    choices: allChoices,
  };
}
