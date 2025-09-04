
'use server';

import { db } from '@/lib/firebase';
import { collection, addDoc, serverTimestamp, query, where, getDocs, doc, setDoc, getDoc, orderBy, limit } from 'firebase/firestore';
import type { User as FirebaseUser } from 'firebase/auth';

export interface Event {
    id: string;
    name: string;
    startDate: string; 
    endDate: string; 
    active: boolean;
}

export interface EventScore {
    uid: string;
    displayName: string | null;
    photoURL: string | null;
    score: number;
    roundsPlayed: number;
    submittedAt: string; // Changed to string
}

/**
 * Creates a test event in the 'events' collection with a specific ID.
 * @returns The ID of the newly created event.
 */
export async function createTestEvent(): Promise<string> {
    const eventName = "September Card Show";
    const eventRef = doc(db, 'events', eventName);
    
    const startDate = new Date();
    const endDate = new Date();
    endDate.setDate(startDate.getDate() + 30); // Set end date to 30 days from now

    // The object to be stored in Firestore, with Date objects
    const newEventData = {
        name: eventName,
        startDate: startDate,
        endDate: endDate, 
        active: true,
    };
    await setDoc(eventRef, newEventData);
    return eventRef.id;
}


/**
 * Submits a user's score to all currently active events.
 * It will only update the score if the new score is higher than the user's previous score for that event.
 * @param user The Firebase user object.
 * @param score The score achieved in the game.
 * @param roundsPlayed The number of rounds played.
 */
export async function submitScoreToActiveEvents(user: FirebaseUser, score: number, roundsPlayed: number) {
    if (!user) return;

    const eventsRef = collection(db, 'events');
    const q = query(eventsRef, where("active", "==", true));

    const activeEventsSnapshot = await getDocs(q);

    if (activeEventsSnapshot.empty) {
        console.log("No active events found.");
        return;
    }

    for (const eventDoc of activeEventsSnapshot.docs) {
        const eventId = eventDoc.id;
        const scoresSubcollectionRef = collection(db, 'events', eventId, 'scores');
        const userScoreRef = doc(scoresSubcollectionRef, user.uid);

        const userScoreSnap = await getDoc(userScoreRef);

        const scoreData = {
            uid: user.uid,
            displayName: user.displayName,
            photoURL: user.photoURL,
            score: score,
            roundsPlayed: roundsPlayed,
            submittedAt: serverTimestamp()
        };

        if (userScoreSnap.exists()) {
            // User has a score for this event, check if new one is higher
            const currentScore = userScoreSnap.data().score || 0;
            if (score > currentScore) {
                // New high score for this event, update it
                await setDoc(userScoreRef, scoreData, { merge: true });
            }
        } else {
            // No score for this event yet, create a new one
            await setDoc(userScoreRef, scoreData);
        }
    }
}


/**
 * Fetches the high scores for the first active event found.
 * @returns An object containing the event details and an array of EventScore objects.
 */
export async function getActiveEventDetails(): Promise<{ event: Event | null; scores: EventScore[] }> {
    const eventsRef = collection(db, 'events');
    const activeEventsQuery = query(eventsRef, where("active", "==", true), limit(1));
    const activeEventsSnapshot = await getDocs(activeEventsQuery);

    if (activeEventsSnapshot.empty) {
        console.log("No active events found.");
        return { event: null, scores: [] };
    }

    const eventDoc = activeEventsSnapshot.docs[0];
    const eventData = eventDoc.data();

    // Convert Timestamps to ISO strings to make them serializable
    const serializableEvent: Event = {
        id: eventDoc.id,
        name: eventData.name,
        startDate: eventData.startDate.toDate().toISOString(),
        endDate: eventData.endDate.toDate().toISOString(),
        active: eventData.active,
    };

    const scoresRef = collection(db, 'events', serializableEvent.id, 'scores');
    const scoresQuery = query(scoresRef, orderBy('score', 'desc'), limit(10));
    
    const scoresSnapshot = await getDocs(scoresQuery);
    const scores = scoresSnapshot.docs.map(doc => {
        const data = doc.data();
        return {
            ...data,
            submittedAt: data.submittedAt?.toDate ? data.submittedAt.toDate().toISOString() : new Date().toISOString(),
        } as EventScore;
    });

    return { event: serializableEvent, scores };
}

/**
 * Fetches a single user's score for a specific event.
 * @param eventId The ID of the event.
 * @param uid The user's ID.
 * @returns The user's EventScore for that event, or null if they haven't played.
 */
export async function getEventScoreForUser(eventId: string, uid: string): Promise<EventScore | null> {
    if (!eventId || !uid) return null;

    try {
        const scoreRef = doc(db, 'events', eventId, 'scores', uid);
        const scoreSnap = await getDoc(scoreRef);

        if (scoreSnap.exists()) {
            const data = scoreSnap.data();
            return {
                ...data,
                submittedAt: data.submittedAt?.toDate ? data.submittedAt.toDate().toISOString() : new Date().toISOString(),
            } as EventScore;
        } else {
            return null;
        }
    } catch (error) {
        console.error("Error fetching user's event score:", error);
        return null;
    }
}
