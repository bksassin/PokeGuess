
'use server';

import { db } from '@/lib/firebase';
import type { PokemonTCGCard } from '@/app/actions';
import { CollectionReference, collection, getDocs, limit, orderBy, startAt, query, writeBatch, doc, getCountFromServer } from 'firebase/firestore';
import fetch from 'node-fetch';

const POKEMON_COLLECTION = 'cards';

const cardsRef = collection(db, POKEMON_COLLECTION) as CollectionReference<PokemonTCGCard>;

/**
 * Fetches a specified number of random cards with unique Pokémon names from the Firestore collection.
 * This implementation is optimized for large collections.
 *
 * @param count The number of unique cards to fetch.
 * @returns A promise that resolves to an array of PokemonTCGCard objects.
 */
export async function getRandomCardsFromFirestore(count: number): Promise<PokemonTCGCard[]> {
    try {
        const snapshot = await getCountFromServer(cardsRef);
        const totalCount = snapshot.data().count;

        if (totalCount < count) {
            console.warn("Not enough cards in the database to fetch the requested count.");
            const allDocsSnapshot = await getDocs(cardsRef);
            return allDocsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as PokemonTCGCard));
        }

        const uniqueCards = new Map<string, PokemonTCGCard>();
        const maxAttempts = 20; // Prevent an infinite loop if we can't find enough unique cards
        let attempts = 0;

        while (uniqueCards.size < count && attempts < maxAttempts) {
            attempts++;
            // Fetch from a random starting point. We subtract `count` to ensure we don't go past the end.
            const randomOffset = Math.floor(Math.random() * Math.max(0, totalCount - count));
            
            // Query to find the document to start *after* for the random offset.
            const offsetQuery = query(cardsRef, orderBy('__name__'), limit(randomOffset));
            const offsetSnapshot = await getDocs(offsetQuery);
            
            let finalQuery;
            if (offsetSnapshot.docs.length > 0) {
                 const lastVisible = offsetSnapshot.docs[offsetSnapshot.docs.length - 1];
                 // The main query starts after the random offset and fetches a batch of cards.
                 finalQuery = query(
                    cardsRef,
                    orderBy('__name__'),
                    startAt(lastVisible),
                    limit(count * 2) // Fetch more cards to increase chances of finding unique ones
                );
            } else {
                 // This handles the case where the random offset is 0.
                 finalQuery = query(
                    cardsRef,
                    orderBy('__name__'),
                    limit(count * 2)
                );
            }
            

            const querySnapshot = await getDocs(finalQuery);
            const fetchedCards = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as PokemonTCGCard));

            // Add unique cards to our map until we have enough
            for (const card of fetchedCards) {
                if (card.name && !uniqueCards.has(card.name) && uniqueCards.size < count) {
                    uniqueCards.set(card.name, card);
                }
            }
        }
        
        if (uniqueCards.size < count) {
            console.warn(`Could only find ${uniqueCards.size} unique cards after ${maxAttempts} attempts. The card pool might have many duplicates.`);
        }

        return Array.from(uniqueCards.values());

    } catch (error) {
        console.error("Error getting random documents, falling back to a simple limit query:", error);
        // Fallback in case of any errors with the complex query
        try {
            const fallbackQuery = query(cardsRef, limit(count));
            const snapshot = await getDocs(fallbackQuery);
             if (snapshot.empty) {
                console.warn("Cards collection is empty.");
                return [];
            }
            return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as PokemonTCGCard));
        } catch (fallbackError) {
             console.error("Fallback fetch also failed:", fallbackError);
             return [];
        }
    }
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
