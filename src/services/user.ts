
import { doc, setDoc, getDoc, serverTimestamp, updateDoc, collection, query, orderBy, limit, getDocs, increment } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { User as FirebaseUser } from 'firebase/auth';

export interface UserProfile {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  createdAt: any;
  lastLogin: any;
  highScore: number;
  roundsPlayed: number;
  badges: string[];
}

const BADGE_TIERS = [
    { name: 'Boulder Badge', rounds: 10 },
    { name: 'Cascade Badge', rounds: 25 },
    { name: 'Thunder Badge', rounds: 50 },
    { name: 'Rainbow Badge', rounds: 100 },
];

/**
 * Calculates which badges a user has earned based on rounds played.
 * @param roundsPlayed The total number of rounds the user has played.
 * @returns An array of badge names.
 */
const getBadgesForRounds = (roundsPlayed: number): string[] => {
    return BADGE_TIERS
        .filter(tier => roundsPlayed >= tier.rounds)
        .map(tier => tier.name);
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
      badges: [], // Start with no badges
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
 * Also updates the total rounds played and recalculates badges.
 * @param uid The user's ID.
 * @param newScore The new score to check.
 * @param rounds The number of rounds played in the last game.
 */
export const updateUserScore = async (uid: string, newScore: number, rounds: number): Promise<void> => {
    const userRef = doc(db, 'users', uid);
    try {
        const userSnap = await getDoc(userRef);
        if (userSnap.exists()) {
            const currentProfile = userSnap.data() as UserProfile;
            const currentHighScore = currentProfile.highScore || 0;
            const totalRoundsPlayed = (currentProfile.roundsPlayed || 0) + rounds;
            
            const newBadges = getBadgesForRounds(totalRoundsPlayed);

            const updateData: { 
                roundsPlayed: number;
                highScore?: number;
                badges: string[];
            } = {
                roundsPlayed: totalRoundsPlayed,
                badges: newBadges,
            };

            if (newScore > currentHighScore) {
                updateData.highScore = newScore;
            }

            await updateDoc(userRef, updateData);
        }
    } catch (error) {
        console.error('Error updating user score:', error);
    }
};

/**
 * Fetches the top 10 users by high score.
 * @returns An array of UserProfile objects.
 */
export const getHighScores = async (): Promise<UserProfile[]> => {
    const usersRef = collection(db, 'users');
    const q = query(usersRef, orderBy('highScore', 'desc'), limit(10));
    try {
        const querySnapshot = await getDocs(q);
        const highScores: UserProfile[] = [];
        querySnapshot.forEach((doc) => {
            highScores.push(doc.data() as UserProfile);
        });
        return highScores;
    } catch (error) {
        console.error("Error getting high scores: ", error);
        return [];
    }
};
