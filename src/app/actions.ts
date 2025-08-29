'use server';

// Static list of Pokémon data to be used instead of API calls
const POKEMON_DATA = [
    { name: 'Pikachu', imageUrl: 'https://images.pokemontcg.io/base1/4.png', type: 'Electric' },
    { name: 'Charizard', imageUrl: 'https://images.pokemontcg.io/base1/4.png', type: 'Fire' },
    { name: 'Bulbasaur', imageUrl: 'https://images.pokemontcg.io/base1/44.png', type: 'Grass' },
    { name: 'Squirtle', imageUrl: 'https://images.pokemontcg.io/base1/63.png', type: 'Water' },
    { name: 'Jigglypuff', imageUrl: 'https://images.pokemontcg.io/base2/39.png', type: 'Normal' },
    { name: 'Meowth', imageUrl: 'https://images.pokemontcg.io/base2/56.png', type: 'Normal' },
    { name: 'Eevee', imageUrl: 'https://images.pokemontcg.io/xy12/89.png', type: 'Normal' },
    { name: 'Snorlax', imageUrl: 'https://images.pokemontcg.io/xy12/77.png', type: 'Normal' },
];

// Type definition for the question object returned to the client
export interface Question {
  card: {
    name: string;
    imageUrl: string;
    type: string;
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
 * Selects four unique random Pokémon from the hardcoded list.
 * @returns A promise that resolves to an array of four unique Pokémon.
 */
async function getFourUniquePokemon(): Promise<{ name: string; imageUrl: string, type: string }[]> {
    const shuffled = shuffle([...POKEMON_DATA]);
    return shuffled.slice(0, 4);
}


/**
 * Fetches a new Pokémon question. It selects four unique Pokémon from a local list.
 * One is chosen as the correct answer, and the names of all four are used as choices.
 * @returns A promise that resolves to a Question object.
 */
export async function getNewQuestion(): Promise<Question> {
  // Get four unique random cards from our hardcoded list
  const fourPokemon = await getFourUniquePokemon();
  
  // Designate the first one as the correct answer
  const correctPokemon = fourPokemon[0];

  // The choices are the names of all four Pokémon
  const choices = fourPokemon.map(p => p.name);

  // Shuffle the choices so the correct answer isn't always first
  const allChoices = shuffle(choices);

  return {
    card: {
      name: correctPokemon.name,
      imageUrl: correctPokemon.imageUrl,
      type: correctPokemon.type,
    },
    choices: allChoices,
  };
}
