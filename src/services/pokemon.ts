
'use server';

import { db } from '@/lib/firebase';
import type { PokemonTCGCard } from '@/app/actions';
import { CollectionReference, collection, getDocs, limit, orderBy, startAfter, query, writeBatch, doc, getCountFromServer, where } from 'firebase/firestore';
import fetch from 'node-fetch';

const POKEMON_COLLECTION = 'cards';

const cardsRef = collection(db, POKEMON_COLLECTION) as CollectionReference<PokemonTCGCard>;

/**
 * Fetches a specified number of random cards with unique Pokémon names from the Firestore collection.
 * This implementation is optimized for large collections by selecting random start points within the first 1000 documents.
 *
 * @param count The number of unique cards to fetch.
 * @returns A promise that resolves to an array of PokemonTCGCard objects.
 */
export async function getRandomCardsFromFirestore(count: number): Promise<PokemonTCGCard[]> {
    // We limit the random selection to a smaller, more manageable pool to ensure performance and avoid query errors.
    const queryConstraint = 1000;

    const uniqueCards = new Map<string, PokemonTCGCard>();
    const maxAttempts = 20; // Prevent an infinite loop
    let attempts = 0;

    while (uniqueCards.size < count && attempts < maxAttempts) {
        attempts++;
        const randomOffset = Math.floor(Math.random() * (queryConstraint - count));
        
        const q = query(cardsRef, orderBy('__name__'), limit(randomOffset + count));
        const snapshot = await getDocs(q);
        const docs = snapshot.docs.slice(randomOffset); // Get the docs from the random offset
        
        for (const cardDoc of docs) {
            if (uniqueCards.size >= count) break;
            const card = { id: cardDoc.id, ...cardDoc.data() } as PokemonTCGCard;
            if (card.name && !uniqueCards.has(card.name)) {
                uniqueCards.set(card.name, card);
            }
        }
    }
    
    if (uniqueCards.size < count) {
         throw new Error(`Failed to fetch enough unique cards. Found only ${uniqueCards.size}. Please try again.`);
    }

    return Array.from(uniqueCards.values());
}


interface GitHubFile {
    name: string;
    path: string;
    sha: string;
    size: number;
    url: string;
    html_url: string;
    git_url: string;
    download_url: string | null;
    type: 'file' | 'dir';
}

/**
 * Fetches card data from the pokemon-tcg-data GitHub repository and syncs it to Firestore.
 * This function fetches all JSON files from the repository's /cards/en directory.
 * It uses batched writes for efficiency.
 *
 * @returns A promise that resolves to the number of cards synced.
 */
export async function syncCardsToFirestore(): Promise<number> {
    const GITHUB_API_URL = 'https://api.github.com/repos/PokemonTCG/pokemon-tcg-data/contents/cards/en';
    const BATCH_SIZE = 400; // Firestore write batch limit is 500

    console.log('Fetching card set list from GitHub...');
    const repoResponse = await fetch(GITHUB_API_URL);
    if (!repoResponse.ok) {
        throw new Error(`Failed to fetch repository contents: ${repoResponse.statusText}`);
    }
    const files = (await repoResponse.json()) as GitHubFile[];

    const jsonFiles = files.filter(file => file.name.endsWith('.json') && file.download_url);
    console.log(`Found ${jsonFiles.length} card set files. Starting download and processing...`);

    let totalCardsSynced = 0;
    let batch = writeBatch(db);
    let currentBatchSize = 0;

    for (const file of jsonFiles) {
        try {
            console.log(`- Processing ${file.name}...`);
            const setDataResponse = await fetch(file.download_url!);
            if (!setDataResponse.ok) {
                console.warn(`  Could not fetch ${file.name}. Skipping.`);
                continue;
            }
            const setCards = (await setDataResponse.json()) as any[];

            const pokemonCards = setCards.filter(card => card.supertype === 'Pokémon');

            for (const card of pokemonCards) {
                if (card.id && card.name && card.images?.small && card.types) {
                    const cardRef = doc(db, POKEMON_COLLECTION, card.id);
                    const cardData = {
                        name: card.name,
                        types: card.types,
                        supertype: card.supertype,
                        images: {
                            small: card.images.small,
                        },
                    };
                    batch.set(cardRef, cardData);
                    currentBatchSize++;
                    totalCardsSynced++;

                    if (currentBatchSize === BATCH_SIZE) {
                        console.log(`  Committing batch of ${currentBatchSize} cards...`);
                        await batch.commit();
                        batch = writeBatch(db); // Start a new batch
                        currentBatchSize = 0;
                    }
                }
            }
        } catch (error) {
            console.error(`  Error processing file ${file.name}:`, error);
        }
    }

    // Commit any remaining cards in the last batch
    if (currentBatchSize > 0) {
        console.log(`Committing final batch of ${currentBatchSize} cards...`);
        await batch.commit();
    }
    
    console.log(`Finished sync. Total cards synced: ${totalCardsSynced}`);
    return totalCardsSynced;
}
