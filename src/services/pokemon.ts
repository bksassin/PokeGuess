
'use server';

import { db } from '@/lib/firebase';
import type { PokemonTCGCard } from '@/app/actions';
import { CollectionReference, collection, getDocs, limit, orderBy, startAt, query, writeBatch, doc,getCountFromServer } from 'firebase/firestore';
import fetch from 'node-fetch';

const POKEMON_COLLECTION = 'cards';
const POKEMON_TCG_API_KEY = '1a448a51-2888-4346-80eb-34cdc740a044';
const POKEMON_TCG_API_URL = 'https://api.pokemontcg.io/v2/cards';

const cardsRef = collection(db, POKEMON_COLLECTION) as CollectionReference<PokemonTCGCard>;

/**
 * Fetches a specified number of random cards with unique Pokémon names from the Firestore collection.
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
            const randomOffset = Math.floor(Math.random() * (totalCount - count + 1));
            
            const offsetQuery = query(cardsRef, orderBy('__name__'), limit(randomOffset));
            const offsetSnapshot = await getDocs(offsetQuery);
            const lastVisible = offsetSnapshot.docs[offsetSnapshot.docs.length - 1];

            const q = query(
                cardsRef,
                orderBy('__name__'),
                startAt(lastVisible),
                limit(count * 2) // Fetch more cards to increase chances of finding unique ones
            );

            const querySnapshot = await getDocs(q);
            const fetchedCards = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as PokemonTCGCard));

            for (const card of fetchedCards) {
                if (!uniqueCards.has(card.name) && uniqueCards.size < count) {
                    uniqueCards.set(card.name, card);
                }
            }
        }
        
        if (uniqueCards.size < count) {
            console.warn(`Could only find ${uniqueCards.size} unique cards after ${maxAttempts} attempts. The card pool might have many duplicates.`);
            // As a fallback, just return what we have, or fetch more from the beginning
            const wrapAroundQuery = query(cardsRef, orderBy('__name__'), limit(count * 2));
            const additionalSnapshot = await getDocs(wrapAroundQuery);
            const additionalResults = additionalSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as PokemonTCGCard));
            for (const card of additionalResults) {
                 if (!uniqueCards.has(card.name) && uniqueCards.size < count) {
                    uniqueCards.set(card.name, card);
                }
            }
        }


        return Array.from(uniqueCards.values()).slice(0, count);

    } catch (error) {
        console.error("Error getting random documents, falling back to a simple limit query:", error);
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


/**
 * Fetches card data from the Pokémon TCG API and syncs it to Firestore.
 * This function fetches up to 250 cards and writes them to the 'cards' collection.
 * It uses batched writes for efficiency.
 *
 * @returns A promise that resolves to the number of cards synced.
 */
export async function syncCardsToFirestore(): Promise<number> {
    const BATCH_SIZE = 250; // Firestore write batch limit, matches API page size
    const headers = { 'X-Api-Key': POKEMON_TCG_API_KEY };
    const q = 'supertype:pokemon'; // We only want actual Pokémon cards

    console.log(`Starting fetch from Pokémon TCG API for ${BATCH_SIZE} cards...`);

    const response = await fetch(`${POKEMON_TCG_API_URL}?q=${q}&pageSize=${BATCH_SIZE}&page=1`, { headers });
    
    if (!response.ok) {
        const errorText = await response.text();
        console.error(`API request failed with status ${response.status}: ${errorText}`);
        throw new Error(`API request failed with status ${response.status}`);
    }

    const data = await response.json() as any;
    const cardsToSync = data.data;

    if (!cardsToSync || cardsToSync.length === 0) {
        console.log("No cards returned from API.");
        return 0;
    }
    
    console.log(`Fetched ${cardsToSync.length} cards from API. Starting Firestore sync.`);

    const batch = writeBatch(db);
    cardsToSync.forEach((card: any) => {
        // Ensure the card has an ID and basic data before adding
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
        }
    });

    await batch.commit();
    console.log(`Committed batch of ${cardsToSync.length} cards.`);
    
    return cardsToSync.length;
}
