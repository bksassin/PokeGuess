
'use server';

import { db } from '@/lib/firebase';
import { collection, query, where, getDocs, limit } from 'firebase/firestore';

const usersRef = collection(db, 'users');

/**
 * Checks if a given username (Trainer Name) is already taken in the Firestore database.
 * @param username The username to check.
 * @returns A promise that resolves to true if the username is taken, false otherwise.
 */
export async function isUsernameTaken(username: string): Promise<boolean> {
  // Firestore queries are case-sensitive. To ensure uniqueness, we could store usernames in lowercase.
  // For now, we'll do a case-sensitive check.
  const q = query(usersRef, where('displayName', '==', username), limit(1));
  try {
    const querySnapshot = await getDocs(q);
    return !querySnapshot.empty;
  } catch (error) {
    console.error("Error checking username:", error);
    // In case of an error, we might want to prevent username creation to be safe.
    return true;
  }
}

    