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
  name:string;
  images: {
    small: string;
  };
  types: string[];
  supertype: string;
}

const HARDCODED_POKEMON: PokemonTCGCard[] = [
    {
      id: 'g1-22',
      name: 'Misty\'s Amazing Magikarp',
      images: { small: 'https://images.pokemontcg.io/g1/22_hires.png' },
      types: ['Water'],
      supertype: 'Pokémon',
    },
    {
      id: 'g1-32',
      name: 'Slowpoke',
      images: { small: 'https://images.pokemontcg.io/g1/32_hires.png' },
      types: ['Psychic'],
      supertype: 'Pokémon',
    },
    {
      id: 'g1-17',
      name: 'Blastoise EX',
      images: { small: 'https://images.pokemontcg.io/g1/17_hires.png' },
      types: ['Water'],
      supertype: 'Pokémon',
    },
    {
      id: 'swsh1-205',
      name: 'Stonjourner VMAX',
      images: { small: 'https://images.pokemontcg.io/swsh1/205_hires.png' },
      types: ['Fighting'],
      supertype: 'Pokémon',
    },
  ];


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
 * Uses a hardcoded list of 4 Pokémon cards, shuffles them, and creates a question.
 * One is chosen as the correct answer, and the names of all four are used as choices.
 * @returns A promise that resolves to a Question object.
 */
export async function getNewQuestion(): Promise<Question> {
  // Get four unique random cards from the hardcoded list
  const fourPokemon = shuffle([...HARDCODED_POKEMON]);
  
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
