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
 * Fetches a single random Pokemon card from the Pokemon TCG API.
 * This is now a two-step process:
 * 1. Get the total count of cards.
 * 2. Request a single card from a random page.
 * @returns A promise that resolves to a random PokemonCard.
 */
async function getRandomPokemonCard(): Promise<PokemonCard> {
    const apiKey = process.env.POKE_API_KEY || '1a448a51-2888-4346-80eb-34cdc740a044';

    // First, get the total count of cards to determine the random page
    const countResponse = await fetch('https://api.pokemontcg.io/v2/cards?q=supertype:pokemon&pageSize=1', {
        headers: { 'X-Api-Key': apiKey },
        cache: 'no-store',
    });

    if (!countResponse.ok) {
        console.error('Failed to fetch card count from Pokémon TCG API', { status: countResponse.status, statusText: countResponse.statusText });
        throw new Error('Could not fetch Pokémon card count.');
    }

    const countData: CardApiResponse = await countResponse.json();
    const totalCount = countData.totalCount;

    if (totalCount === 0) {
        throw new Error('No Pokémon cards found.');
    }

    const randomPage = Math.floor(Math.random() * totalCount) + 1;

    // Now, fetch the single random card
    const cardResponse = await fetch(`https://api.pokemontcg.io/v2/cards?q=supertype:pokemon&page=${randomPage}&pageSize=1`, {
        headers: { 'X-Api-Key': apiKey },
        cache: 'no-store',
    });

    if (!cardResponse.ok) {
        console.error('Failed to fetch a random Pokémon card', { status: cardResponse.status, statusText: cardResponse.statusText });
        throw new Error('Could not fetch a random Pokémon card.');
    }

    const cardData: CardApiResponse = await cardResponse.json();
    const card = cardData.data[0];

    // If for some reason the random card doesn't have an image, try again.
    if (!card?.images?.large) {
        console.warn('Random card found without a large image. Retrying...');
        return getRandomPokemonCard();
    }

    return card;
}


/**
 * Fetches a new Pokémon question, including a card image, a correct name, and three incorrect names.
 * The card fetching and incorrect name generation are done in parallel.
 * @returns A promise that resolves to a Question object.
 */
export async function getNewQuestion(): Promise<Question> {
  // Start both promises at the same time.
  const randomCardPromise = getRandomPokemonCard();

  const [randomCard] = await Promise.all([
    randomCardPromise
  ]);

  const correctName = randomCard.name;

  let incorrectNames: string[];
  try {
    // Generate incorrect names. This runs concurrently with card fetching.
    incorrectNames = await generateIncorrectNames({ correctName });
  } catch (error) {
    console.error('Failed to generate incorrect names with GenAI. Using fallback.', error);
    // Fallback: A simple list of common Pokemon names can be a robust fallback.
    const fallbackNames = ["Pikachu", "Charizard", "Bulbasaur", "Squirtle", "Jigglypuff", "Meowth", "Eevee"];
    incorrectNames = shuffle(fallbackNames.filter(name => name !== correctName)).slice(0, 3);
    
    // Ensure we have 3 names, even if the correct answer was in the fallback list
    while (incorrectNames.length < 3 && fallbackNames.length > 3) {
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
