
import { doc, setDoc, getDoc, serverTimestamp } from 'firebase/firestore';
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
