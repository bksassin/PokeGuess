
import { doc, setDoc, getDoc, serverTimestamp, updateDoc, collection, query, orderBy, limit, getDocs, increment } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { User as FirebaseUser } from 'firebase/auth';

export interface Badge {
  name: string;
  rounds: number;
  color: string;
}

export const BADGE_TIERS: Badge[] = [
    { name: 'Pokémon Fan', rounds: 10, color: 'bg-green-500 text-white' },
    { name: 'Trainer', rounds: 50, color: 'bg-blue-500 text-white' },
    { name: 'Gym Leader', rounds: 100, color: 'bg-purple-600 text-white' },
    { name: 'Elite Four Member', rounds: 250, color: 'bg-yellow-500 text-black' },
    { name: 'Pokémon Master', rounds: 500, color: 'bg-red-600 text-white' },
];

export interface UserProfile {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  createdAt: any;
  lastLogin: any;
  highScore: number;
  roundsPlayed: number;
  badges: Badge[];
}

// A version of the profile that includes the badge objects
export interface UserProfileWithBadges extends Omit<UserProfile, 'badges'> {
    badges: Badge[];
}

/**
 * Calculates which badges a user has earned based on rounds played.
 * @param roundsPlayed The total number of rounds the user has played.
 * @returns An array of badge objects.
 */
const getBadgesForRounds = (roundsPlayed: number): Badge[] => {
    return BADGE_TIERS
        .filter(tier => roundsPlayed >= tier.rounds)
        .map(tier => ({ name: tier.name, rounds: tier.rounds, color: tier.color }));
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
 * Fetches a user's profile from Firestore and enriches it with badge data.
 * @param uid The user's ID.
 * @returns The enriched user profile object or null if not found.
 */
export const getUserProfile = async (uid: string): Promise<UserProfileWithBadges | null> => {
    const userRef = doc(db, 'users', uid);
    const userSnap = await getDoc(userRef);
    if (userSnap.exists()) {
        const profileData = userSnap.data() as UserProfile;
        return {
            ...profileData,
            badges: getBadgesForRounds(profileData.roundsPlayed || 0),
        };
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
            // Note: rounds in the game context is 'cards played in a session', so we just add 1 for the game session.
            const totalRoundsPlayed = (currentProfile.roundsPlayed || 0) + rounds;
            
            const newBadges = getBadgesForRounds(totalRoundsPlayed);

            const updateData: { 
                roundsPlayed: number;
                highScore?: number;
                badges: Badge[]; // Store the full badge object
            } = {
                roundsPlayed: totalRoundsPlayed,
                badges: newBadges,
            };

            if (newScore > currentHighScore) {
                updateData.highScore = newScore;
            }

            await updateDoc(userRef, updateData as any);
        }
    } catch (error) {
        console.error('Error updating user score:', error);
    }
};

/**
 * Fetches the top 10 users by high score and enriches their profiles with badge data.
 * @returns An array of UserProfileWithBadges objects.
 */
export const getHighScores = async (): Promise<UserProfileWithBadges[]> => {
    const usersRef = collection(db, 'users');
    const q = query(usersRef, orderBy('highScore', 'desc'), limit(10));
    try {
        const querySnapshot = await getDocs(q);
        const highScores: UserProfileWithBadges[] = [];
        querySnapshot.forEach((doc) => {
            const profileData = doc.data() as UserProfile;
            highScores.push({
                 ...profileData,
                 badges: getBadgesForRounds(profileData.roundsPlayed || 0),
            });
        });
        return highScores;
    } catch (error) {
        console.error("Error getting high scores: ", error);
        return [];
    }
};

    