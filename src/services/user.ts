
import { doc, setDoc, getDoc, serverTimestamp, updateDoc, collection, query, orderBy, limit, getDocs, increment } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { User as FirebaseUser } from 'firebase/auth';

export interface Badge {
  name: string;
  rounds: number;
  color: string;
}

export const BADGE_TIERS: Badge[] = [
    { name: 'Fan', rounds: 10, color: 'text-[#cd7f32] border-[#cd7f32]/50 bg-[#cd7f32]/10' },
    { name: 'Collector', rounds: 25, color: 'text-[#c0c0c0] border-[#c0c0c0]/50 bg-[#c0c0c0]/10' },
    { name: 'Trainer', rounds: 50, color: 'text-[#ffd700] border-[#ffd700]/50 bg-[#ffd700]/10' },
    { name: 'Gym Leader', rounds: 100, color: 'text-[#e5e4e2] border-[#e5e4e2]/50 bg-[#e5e4e2]/10' },
    { name: 'Elite 8 Member', rounds: 250, color: 'text-[#c3b1e1] border-[#c3b1e1]/50 bg-[#c3b1e1]/10' },
    { name: 'Pokémon Master', rounds: 500, color: 'text-[#c3b1e1] border-[#c3b1e1]/50 bg-[#c3b1e1]/10' },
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
 * Calculates the highest badge a user has earned based on rounds played.
 * @param roundsPlayed The total number of rounds the user has played.
 * @returns An array containing only the user's highest badge, or an empty array if none are earned.
 */
const getBadgesForRounds = (roundsPlayed: number): Badge[] => {
    const earnedTiers = BADGE_TIERS.filter(tier => roundsPlayed >= tier.rounds);
    if (earnedTiers.length === 0) {
        return [];
    }
    // Return an array with only the last (highest) earned badge
    return [earnedTiers[earnedTiers.length - 1]];
};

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
            const currentBestRounds = currentProfile.roundsPlayed || 0;
            
            const newBestRounds = Math.max(currentBestRounds, rounds);
            const newBadges = getBadgesForRounds(newBestRounds);

            const updateData: { 
                roundsPlayed?: number;
                highScore?: number;
                badges: Badge[];
            } = {
                badges: newBadges,
            };

            if (newScore > currentHighScore) {
                updateData.highScore = newScore;
            }

            if (newBestRounds > currentBestRounds) {
                updateData.roundsPlayed = newBestRounds;
            }


            // Only update if there's something to change
            if (updateData.highScore || updateData.roundsPlayed) {
                 await updateDoc(userRef, updateData);
            }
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
