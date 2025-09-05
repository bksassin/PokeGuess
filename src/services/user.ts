import { doc, setDoc, getDoc, serverTimestamp, updateDoc, collection, query, orderBy, limit, getDocs, where } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { updateProfile, type User as FirebaseUser } from 'firebase/auth';
import { isUsernameTaken as checkUsernameTaken } from './username';


export interface Badge {
  name: string;
  rounds: number;
  color: string;
}

export const BADGE_TIERS: Badge[] = [
    { name: 'Fan', rounds: 10, color: 'bg-orange-900/20 text-orange-400 border-orange-500/50' }, // Bronze
    { name: 'Collector', rounds: 25, color: 'bg-slate-500/20 text-slate-400 border-slate-500/50' }, // Silver
    { name: 'Trainer', rounds: 50, color: 'bg-amber-400/20 text-amber-300 border-amber-400/50' }, // Gold
    { name: 'Gym Leader', rounds: 100, color: 'bg-slate-300/20 text-slate-200 border-slate-300/50' }, // Platinum
    { name: 'Elite 8 Member', rounds: 250, color: 'bg-sky-400/20 text-sky-300 border-sky-400/50' }, // Diamond
    { name: 'Pokémon Master', rounds: 500, color: 'bg-rose-500/20 text-rose-400 border-rose-500/50' }, // Ruby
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
 * Checks if a given username is already taken.
 * @param username The username to check.
 * @returns True if the username is taken, false otherwise.
 */
export async function isUsernameTaken(username: string): Promise<boolean> {
    const usersRef = collection(db, 'users');
    const q = query(usersRef, where("displayName", "==", username));
    const querySnapshot = await getDocs(q);
    return !querySnapshot.empty;
}

/**
 * Creates a user document in Firestore if one doesn't already exist.
 * Updates the last login time if the user already exists.
 * @param user The user object from Firebase Auth.
 * @returns {Promise<boolean>} A promise that resolves to true if a new user was created, and false if the user already existed.
 */
export const getOrCreateUser = async (user: FirebaseUser): Promise<boolean> => {
  const userRef = doc(db, 'users', user.uid);
  const userSnap = await getDoc(userRef);

  if (!userSnap.exists()) {
    // User is new, create a new document.
    const newUser: UserProfile = {
      uid: user.uid,
      email: user.email,
      displayName: user.displayName, // Use display name from provider if available
      photoURL: user.photoURL, // Use photo from provider if available
      createdAt: serverTimestamp(),
      lastLogin: serverTimestamp(),
      highScore: 0,
      roundsPlayed: 0,
      badges: [],
    };
    try {
      await setDoc(userRef, newUser);
      return true; // A new user was created
    } catch (error) {
      console.error('Error creating user document:', error);
      return false; // Creation failed
    }
  } else {
    // User exists, just update last login time.
    try {
      await setDoc(userRef, { 
        lastLogin: serverTimestamp(),
        // Also update email and photoURL in case they changed in the provider
        email: user.email,
        photoURL: userSnap.data().photoURL || user.photoURL, // Preserve existing photoURL if user has one, otherwise use Google's
      }, { merge: true });
      return false; // User already existed
    } catch (error) {
        console.error('Error updating user last login:', error);
        return false;
    }
  }
};


export async function updateUserProfile(user: FirebaseUser, profileData: { displayName?: string, photoURL?: string }): Promise<{ success: boolean; message: string; }> {
    if (!user) return { success: false, message: 'User not found.' };

    const { displayName, photoURL } = profileData;
    const userRef = doc(db, 'users', user.uid);
    const authUpdateData: { displayName?: string, photoURL?: string } = {};
    const firestoreUpdateData: { displayName?: string, photoURL?: string } = {};
    
    if (displayName) {
        if (/\s/.test(displayName)) {
            return { success: false, message: 'Trainer Name cannot contain spaces.' };
        }
        const userDoc = await getDoc(userRef);
        const existingName = userDoc.exists() ? userDoc.data().displayName : null;
        if (displayName !== existingName) {
            const usernameExists = await checkUsernameTaken(displayName);
            if (usernameExists) {
              return { success: false, message: 'This Trainer Name is already taken.' };
            }
        }
        authUpdateData.displayName = displayName;
        firestoreUpdateData.displayName = displayName;
    }

    if (photoURL) {
        authUpdateData.photoURL = photoURL;
        firestoreUpdateData.photoURL = photoURL;
    }

    if (Object.keys(authUpdateData).length === 0) {
        return { success: true, message: 'No changes to update.' };
    }

    try {
        // Update Firebase Auth profile
        await updateProfile(user, authUpdateData);
        // Update Firestore document
        await setDoc(userRef, firestoreUpdateData, { merge: true });
        
        return { success: true, message: 'Profile updated successfully.' };
    } catch (error: any) {
        console.error("Error updating profile: ", error);
        return { success: false, message: error.message || 'An unexpected error occurred.' };
    }
}


/**
 * Fetches a user's profile from Firestore and enriches it with badge data.
 * @param uid The user's ID.
 * @returns The enriched user profile object or null if not found.
 */
export const getUserProfile = async (uid: string): Promise<UserProfileWithBadges | null> => {
    if (!uid) return null;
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
