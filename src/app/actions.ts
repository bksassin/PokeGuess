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
 * Fetches a single random Pokemon card from a small subset for faster testing.
 * This function now fetches a single page of 10 cards and picks one randomly.
 * @returns A promise that resolves to a random PokemonCard.
 */
async function getRandomPokemonCard(): Promise<PokemonCard> {
    const apiKey = process.env.POKE_API_KEY || '1a448a51-2888-4346-80eb-34cdc740a044';
    const testPageSize = 10;
    const page = Math.floor(Math.random() * 5) + 1; // get a page from 1 to 5

    // Fetch a single page of cards to act as our test set
    const cardResponse = await fetch(`https://api.pokemontcg.io/v2/cards?q=supertype:pokemon&page=${page}&pageSize=${testPageSize}`, {
        headers: { 'X-Api-Key': apiKey },
        cache: 'no-store',
    });

    if (!cardResponse.ok) {
        console.error('Failed to fetch card set from Pokémon TCG API', { status: cardResponse.status, statusText: cardResponse.statusText });
        throw new Error('Could not fetch Pokémon card set.');
    }

    const cardData: CardApiResponse = await cardResponse.json();
    
    if (!cardData.data || cardData.data.length === 0) {
        throw new Error('No Pokémon cards found in the test set.');
    }

    // Pick a random card from the fetched page
    const randomIndex = Math.floor(Math.random() * cardData.data.length);
    const card = cardData.data[randomIndex];

    // If for some reason the random card doesn't have an image, try again with a different random card from the same set.
    if (!card?.images?.large) {
        console.warn('Random card found without a large image. Retrying...');
        // To avoid infinite loops, we'll just pick another one. If that fails, it will error out.
        const anotherRandomIndex = Math.floor(Math.random() * cardData.data.length);
        return cardData.data[anotherRandomIndex];
    }

    return card;
}


/**
 * Fetches a new Pokémon question, including a card image, a correct name, and three incorrect names.
 * The card fetching and incorrect name generation are done in parallel.
 * @returns A promise that resolves to a Question object.
 */
export async function getNewQuestion(): Promise<Question> {
  // Start both API calls in parallel
  const cardPromise = getRandomPokemonCard();
  
  // We need the correct name before we can ask for incorrect ones, so we await the card first.
  const randomCard = await cardPromise;
  const correctName = randomCard.name;
  
  // Now, start the AI generation for incorrect names.
  const incorrectNamesPromise = generateIncorrectNames({ correctName });

  // Await the results of the incorrect name generation
  let incorrectNames: string[];
  try {
    incorrectNames = await incorrectNamesPromise;
  } catch (error) {
    console.error('Failed to generate incorrect names with GenAI. Using fallback.', error);
    // Fallback: A simple list of common Pokemon names can be a robust fallback.
    const fallbackNames = ["Pikachu", "Charizard", "Bulbasaur", "Squirtle", "Jigglypuff", "Meowth", "Eevee"];
    incorrectNames = shuffle(fallbackNames.filter(name => name !== correctName)).slice(0, 3);
    
    // Ensure we have 3 names, even if the correct answer was in the fallback list
    if (incorrectNames.length < 3) {
      incorrectNames.push("Gengar"); // Add more fallbacks if needed
    }
    if (incorrectNames.length < 3) {
      incorrectNames.push("Mewtwo");
    }
     if (incorrectNames.length < 3) {
      incorrectNames.push("Snorlax");
    }
  }

  // Combine and shuffle the choices
  const allChoices = shuffle([correctName, ...incorrectNames]);

  return {
    card: {
      name: correctName,
      imageUrl: randomCard.images.large,
    },
    choices: allChoices,
  };
}
