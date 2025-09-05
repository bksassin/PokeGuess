
import { doc, setDoc, getDoc, serverTimestamp, updateDoc, collection, query, orderBy, limit, getDocs, increment, where } from 'firebase/firestore';
import { db, auth } from '@/lib/firebase';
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
 * If the user is new and signs in with Google, their Google display name is used.
 * @param user The user object from Firebase Auth.
 * @returns {Promise<boolean>} A promise that resolves to true if a new user was created, and false if the user already existed.
 */
export const getOrCreateUser = async (user: FirebaseUser): Promise<boolean> => {
  const userRef = doc(db, 'users', user.uid);
  const userSnap = await getDoc(userRef);

  if (!userSnap.exists()) {
    // User is new, create a new document.
    // If the provider is Google and they have a display name, use it. Otherwise, prompt for one.
    const displayName = user.providerData.some(p => p.providerId === 'google.com') ? user.displayName : null;
    
    const newUser: UserProfile = {
      uid: user.uid,
      email: user.email,
      displayName: displayName,
      photoURL: user.photoURL,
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
    // User exists, just update last login time and photoURL if it has changed.
    try {
      await setDoc(userRef, { 
        lastLogin: serverTimestamp(),
        photoURL: user.photoURL 
      }, { merge: true });
      return false; // User already existed
    } catch (error) {
        console.error('Error updating user last login:', error);
        return false;
    }
  }
};


export async function updateUserDisplayName(uid: string, newName: string): Promise<{ success: boolean; message: string; }> {
    if (!uid) return { success: false, message: 'User not found.' };

    if (/\s/.test(newName)) {
        return { success: false, message: 'Trainer Name cannot contain spaces.' };
    }

    const usernameExists = await checkUsernameTaken(newName);
    if (usernameExists) {
        return { success: false, message: 'This Trainer Name is already taken.' };
    }
    
    const userRef = doc(db, 'users', uid);
    const currentUser = auth.currentUser;

    if (!currentUser || currentUser.uid !== uid) {
         return { success: false, message: 'Authentication error.' };
    }

    try {
        // Update Firebase Auth profile
        await updateProfile(currentUser, { displayName: newName });
        // Update Firestore document
        await updateDoc(userRef, { displayName: newName });
        
        return { success: true, message: 'Trainer Name updated successfully.' };
    } catch (error: any) {
        console.error("Error updating display name: ", error);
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

    