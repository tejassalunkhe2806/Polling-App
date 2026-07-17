import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider, signInWithPopup as fbSignInWithPopup, signOut as fbSignOut, onAuthStateChanged as fbOnAuthStateChanged } from "firebase/auth";

const firebaseConfig = {
  apiKey: process.env.REACT_APP_FIREBASE_API_KEY,
  authDomain: process.env.REACT_APP_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.REACT_APP_FIREBASE_PROJECT_ID,
  storageBucket: process.env.REACT_APP_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.REACT_APP_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.REACT_APP_FIREBASE_APP_ID,
  measurementId: process.env.REACT_APP_FIREBASE_MEASUREMENT_ID
};

let auth = null;
let googleProvider = null;
let isFirebaseValid = false;

// Basic validation: Check if apiKey exists and doesn't contain placeholders like "..."
if (firebaseConfig.apiKey && firebaseConfig.apiKey.length > 10 && !firebaseConfig.apiKey.includes('...')) {
  try {
    const app = initializeApp(firebaseConfig);
    auth = getAuth(app);
    googleProvider = new GoogleAuthProvider();
    googleProvider.setCustomParameters({
      prompt: 'select_account'
    });
    isFirebaseValid = true;
  } catch (e) {
    console.warn("Firebase initialization failed:", e.message);
  }
} else {
  console.warn("Firebase configuration is missing or contains placeholder keys. Auth features will be disabled.");
}

const signInWithPopup = async (authObj, providerObj) => {
  if (!isFirebaseValid) {
    alert("Authentication is currently disabled because Firebase has not been configured with valid API keys.");
    throw new Error("Firebase not configured");
  }
  return fbSignInWithPopup(authObj || auth, providerObj || googleProvider);
};

const signOut = async (authObj) => {
  if (!isFirebaseValid) return;
  return fbSignOut(authObj || auth);
};

const onAuthStateChanged = (authObj, callback) => {
  if (!isFirebaseValid) {
    // Gracefully report no user immediately and stop loading
    callback(null);
    return () => {}; // return empty unsubscribe
  }
  return fbOnAuthStateChanged(authObj, callback);
};

export { auth, googleProvider, signInWithPopup, signOut, onAuthStateChanged, isFirebaseValid };
