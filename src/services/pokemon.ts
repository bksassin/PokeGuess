
'use server';

import { db } from '@/lib/firebase';
import type { PokemonTCGCard } from '@/app/actions';
import { CollectionReference, collection, getDocs, limit, orderBy, startAfter, query, writeBatch, doc, getCountFromServer } from 'firebase/firestore';
import fetch from 'node-fetch';

const POKEMON_COLLECTION = 'cards';

const cardsRef = collection(db, POKEMON_COLLECTION) as CollectionReference<PokemonTCGCard>;

/**
 * Fetches a specified number of random cards with unique Pokémon names from the Firestore collection.
 * This implementation is optimized for large collections by selecting random start points.
 *
 * @param count The number of unique cards to fetch.
 * @returns A promise that resolves to an array of PokemonTCGCard objects.
 */
export async function getRandomCardsFromFirestore(count: number): Promise<PokemonTCGCard[]> {
    const snapshot = await getCountFromServer(cardsRef);
    const totalCount = snapshot.data().count;

    if (totalCount < count) {
        throw new Error("Not enough cards in the database to fetch the requested count.");
    }

    const uniqueCards = new Map<string, PokemonTCGCard>();
    const maxAttempts = 20; // Prevent an infinite loop if we can't find enough unique cards
    let attempts = 0;

    // Keep track of offsets we've already tried to avoid re-querying the same spot
    const usedOffsets = new Set<number>();

    while (uniqueCards.size < count && attempts < maxAttempts) {
        attempts++;
        const randomOffset = Math.floor(Math.random() * totalCount);
        
        if (usedOffsets.has(randomOffset)) {
            continue; // Skip if we've already tried this offset
        }
        usedOffsets.add(randomOffset);

        let randomCardQuery;
        if (randomOffset === 0) {
            // If the offset is 0, just get the first document
            randomCardQuery = query(cardsRef, orderBy('__name__'), limit(1));
        } else {
             // To get the document at a random offset, we first need to get the document *before* it to use as a cursor.
            const cursorQuery = query(cardsRef, orderBy('__name__'), limit(randomOffset));
            const cursorSnapshot = await getDocs(cursorQuery);
            const lastVisible = cursorSnapshot.docs[cursorSnapshot.docs.length - 1];

            // Now, query for the single document that comes after our cursor.
            randomCardQuery = query(cardsRef, orderBy('__name__'), startAfter(lastVisible), limit(1));
        }

        const querySnapshot = await getDocs(randomCardQuery);
        
        if (!querySnapshot.empty) {
            const cardDoc = querySnapshot.docs[0];
            const card = { id: cardDoc.id, ...cardDoc.data() } as PokemonTCGCard;

            if (card.name && !uniqueCards.has(card.name)) {
                uniqueCards.set(card.name, card);
            }
        }
    }
    
    if (uniqueCards.size < count) {
        // Fallback or error if we can't find enough unique cards
        console.warn(`Could only find ${uniqueCards.size} unique cards after ${maxAttempts} attempts. The card pool might have many duplicates.`);
        // To prevent the game from breaking, we can try to fill the rest with any random cards.
        if (uniqueCards.size > 0) {
             const fallbackQuery = query(cardsRef, limit(count * 2)); // fetch a few extra
             const fallbackSnapshot = await getDocs(fallbackQuery);
             fallbackSnapshot.forEach(doc => {
                 if (uniqueCards.size < count) {
                     const card = { id: doc.id, ...doc.data() } as PokemonTCGCard;
                     if (card.name && !uniqueCards.has(card.name)) {
                         uniqueCards.set(card.name, card);
                     }
                 }
             });
        }
    }

    if (uniqueCards.size < count) {
         throw new Error(`Failed to fetch enough unique cards. Found only ${uniqueCards.size}.`);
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
