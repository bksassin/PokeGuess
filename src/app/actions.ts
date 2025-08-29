'use server';

// Type definition for the question object returned to the client
export interface Question {
  card: {
    name: string;
    imageUrl: string;
    type: string;
  };
  choices: string[];
}

interface PokemonTCGCard {
  id: string;
  name: string;
  images: {
    small: string;
  };
  types: string[];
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
 * Fetches a list of random Pokémon cards from the Pokémon TCG API.
 * @returns A promise that resolves to an array of four unique Pokémon cards.
 */
async function getFourUniquePokemonFromAPI(): Promise<PokemonTCGCard[]> {
  try {
    const apiKey = process.env.POKEMON_TCG_API_KEY;
    if (!apiKey || apiKey === 'your_api_key_here') {
      throw new Error("Pokémon TCG API key is not configured. Please add it to your .env file.");
    }

    // Fetch a random page of cards. Let's assume there are around 15000 cards and we get 250 per page.
    // That gives us 60 pages. We'll pick a random page number.
    const randomPage = Math.floor(Math.random() * 60) + 1;
    const response = await fetch(`https://api.pokemontcg.io/v2/cards?page=${randomPage}&pageSize=250`, {
        headers: {
            'X-Api-Key': apiKey,
        },
    });

    if (!response.ok) {
        throw new Error(`Failed to fetch cards from API: ${response.statusText}`);
    }

    const { data }: { data: PokemonTCGCard[] } = await response.json();

    // Get 4 unique cards from the fetched data
    const shuffled = shuffle([...data]);
    return shuffled.slice(0, 4);
  } catch (error) {
    console.error("Error fetching from Pokémon TCG API:", error);
    // As a fallback, you could use a static list here, but for now, we'll re-throw.
    throw error;
  }
}

/**
 * Fetches a new Pokémon question. It selects four unique Pokémon from the API.
 * One is chosen as the correct answer, and the names of all four are used as choices.
 * @returns A promise that resolves to a Question object.
 */
export async function getNewQuestion(): Promise<Question> {
  // Get four unique random cards from the API
  const fourPokemon = await getFourUniquePokemonFromAPI();
  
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
