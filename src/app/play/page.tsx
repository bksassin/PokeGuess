import { getFourPokemon } from '../actions';
import PokemonGame from './game';

export default async function PlayPage() {
  // Fetch the initial, un-shuffled list of Pokémon on the server.
  const initialPokemonList = await getFourPokemon();

  // Pass this server-fetched data to the client component.
  return <PokemonGame initialPokemonList={initialPokemonList} />;
}