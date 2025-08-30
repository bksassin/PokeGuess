
import { doc, setDoc, getDoc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { User as FirebaseUser } from 'firebase/auth';

export interface UserProfile {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  createdAt: any;
  lastLogin: any;
  highScore?: number;
  roundsPlayed?: number;
  badges?: string[];
}

/**
 * Creates a user document in Firestore if one doesn't already exist.
 * Updates the last login time if the user already exists.
 * @param user The user object from Firebase Auth.
 */
export const getOrCreateUser = async (user: FirebaseUser): Promise<void> => {
  const userRef = doc(db, 'users', user.uid);
  const userSnap = await getDoc(userRef);

  if (!userSnap.exists()) {
    // User is new, create a new document
    const newUser: UserProfile = {
      uid: user.uid,
      email: user.email,
      displayName: user.displayName,
      photoURL: user.photoURL,
      createdAt: serverTimestamp(),
      lastLogin: serverTimestamp(),
      highScore: 0,
      roundsPlayed: 0,
      badges: ['Rookie'],
    };
    try {
      await setDoc(userRef, newUser);
    } catch (error) {
      console.error('Error creating user document:', error);
    }
  } else {
    // User exists, update last login time
    try {
      await setDoc(userRef, { lastLogin: serverTimestamp() }, { merge: true });
    } catch (error) {
      console.error('Error updating user last login:', error);
    }
  }
};

/**
 * Fetches a user's profile from Firestore.
 * @param uid The user's ID.
 * @returns The user profile object or null if not found.
 */
export const getUserProfile = async (uid: string): Promise<UserProfile | null> => {
    const userRef = doc(db, 'users', uid);
    const userSnap = await getDoc(userRef);
    if (userSnap.exists()) {
        return userSnap.data() as UserProfile;
    } else {
        return null;
    }
}

/**
 * Updates the user's score if the new score is higher.
 * @param uid The user's ID.
 * @param newScore The new score to check.
 * @param rounds The number of rounds played to achieve the score.
 */
export const updateUserScore = async (uid: string, newScore: number, rounds: number): Promise<void> => {
    const userRef = doc(db, 'users', uid);
    try {
        const userSnap = await getDoc(userRef);
        if (userSnap.exists()) {
            const currentHighScore = userSnap.data().highScore || 0;
            const currentRoundsPlayed = userSnap.data().roundsPlayed || 0;
            if (newScore > currentHighScore) {
                await updateDoc(userRef, {
                    highScore: newScore,
                    roundsPlayed: currentRoundsPlayed + rounds,
                });
            } else {
                await updateDoc(userRef, {
                    roundsPlayed: currentRoundsPlayed + rounds,
                });
            }
        }
    } catch (error) {
        console.error('Error updating user score:', error);
    }
};
