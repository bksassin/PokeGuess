import { db } from '@/lib/firebase';
import { PokemonTCGCard } from '@/app/actions';
import { CollectionReference, collection, getDocs, limit, orderBy, startAt, query, where, getCountFromServer, writeBatch, Timestamp } from 'firebase/firestore';
import fetch from 'node-fetch';

const POKEMON_COLLECTION = 'cards';
const POKEMON_TCG_API_KEY = '1a448a51-2888-4346-80eb-34cdc740a044';
const POKEMON_TCG_API_URL = 'https://api.pokemontcg.io/v2/cards';

const cardsRef = collection(db, POKEMON_COLLECTION) as CollectionReference<PokemonTCGCard>;

/**
 * Fetches a specified number of random cards from the Firestore collection.
 * This implementation is optimized for Firestore's capabilities by fetching
 * a random document and then getting the documents that follow it.
 *
 * @param count The number of random cards to fetch.
 * @returns A promise that resolves to an array of PokemonTCGCard objects.
 */
export async function getRandomCardsFromFirestore(count: number): Promise<PokemonTCGCard[]> {
    try {
        const randomId = doc(collection(db, POKEMON_COLLECTION)).id;
        
        let q = query(
            cardsRef,
            orderBy('__name__'),
            startAt(randomId),
            limit(count)
        );

        let querySnapshot = await getDocs(q);
        
        let results = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as PokemonTCGCard));

        if (results.length < count) {
            // If we didn't get enough cards, fetch from the beginning of the collection
            q = query(cardsRef, orderBy('__name__'), limit(count - results.length));
            const additionalSnapshot = await getDocs(q);
            const additionalResults = additionalSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as PokemonTCGCard));
            results = [...results, ...additionalResults];
        }

        return results.slice(0, count);

    } catch (error) {
        console.error("Error getting random documents: ", error);
        // Fallback to fetching first 4 if random fails
        try {
            const fallbackQuery = query(cardsRef, limit(4));
            const snapshot = await getDocs(fallbackQuery);
             if (snapshot.empty) {
                console.warn("Cards collection is empty.");
                return [];
            }
            return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as PokemonTCGCard));
        } catch (fallbackError) {
             console.error("Fallback fetch also failed: ", fallbackError);
             return [];
        }
    }
}

/**
 * Fetches card data from the Pokémon TCG API and syncs it to Firestore.
 * This function fetches up to 1000 cards and writes them to the 'cards' collection.
 * It uses batched writes for efficiency.
 *
 * @returns A promise that resolves to the number of cards synced.
 */
export async function syncCardsToFirestore(): Promise<number> {
    const BATCH_SIZE = 500; // Firestore write batch limit
    const TOTAL_CARDS_TO_FETCH = 1000;
    const PAGE_SIZE = 250;
    let cardsSynced = 0;

    const headers = { 'X-Api-Key': POKEMON_TCG_API_KEY };
    const q = 'supertype:pokemon'; // We only want actual Pokémon cards

    let page = 1;
    let cardsToSync: any[] = [];
    
    console.log("Starting fetch from Pokémon TCG API...");

    while (cardsToSync.length < TOTAL_CARDS_TO_FETCH) {
        const response = await fetch(`${POKEMON_TCG_API_URL}?q=${q}&pageSize=${PAGE_SIZE}&page=${page}`, { headers });
        if (!response.ok) {
            throw new Error(`API request failed with status ${response.status}: ${await response.text()}`);
        }
        const data = await response.json() as any;
        const fetchedCards = data.data;

        if (!fetchedCards || fetchedCards.length === 0) {
            break; // No more cards to fetch
        }

        cardsToSync = [...cardsToSync, ...fetchedCards];
        page++;
    }

    cardsToSync = cardsToSync.slice(0, TOTAL_CARDS_TO_FETCH);
    console.log(`Fetched ${cardsToSync.length} cards from API. Starting Firestore sync.`);

    for (let i = 0; i < cardsToSync.length; i += BATCH_SIZE) {
        const batch = writeBatch(db);
        const chunk = cardsToSync.slice(i, i + BATCH_SIZE);

        chunk.forEach(card => {
            const cardRef = doc(db, POKEMON_COLLECTION, card.id);
            // We only store the data we absolutely need to save space and cost
            const cardData = {
                name: card.name,
                types: card.types || [],
                supertype: card.supertype,
                images: {
                    small: card.images.small,
                },
            };
            batch.set(cardRef, cardData);
        });

        await batch.commit();
        cardsSynced += chunk.length;
        console.log(`Committed batch of ${chunk.length} cards. Total synced: ${cardsSynced}`);
    }

    return cardsSynced;
}


// Helper function to get a document reference by its ID.
// This is not used by the core logic but can be useful for debugging.
function doc(collectionRef: CollectionReference, id: string) {
    return new (collectionRef as any)._firestore.constructor.DocumentReference(
        (collectionRef as any)._path.append(id),
        (collectionRef as any)._firestore,
    );
}
