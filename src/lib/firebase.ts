// Import the functions you need from the SDKs you need
import { initializeApp, getApps, getApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyCzfH_o7YYMUvdDEXi5wI31LK7FiZ5NthQ",
  authDomain: "pokeguess-601ax.firebaseapp.com",
  projectId: "pokeguess-601ax",
  storageBucket: "pokeguess-601ax.firebasestorage.app",
  messagingSenderId: "540618351482",
  appId: "1:540618351482:web:db041477ed6d12d2396cc3"
};

// Initialize Firebase
const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();
const auth = getAuth(app);
const db = getFirestore(app);

export { app, auth, db };
