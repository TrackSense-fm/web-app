import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
import { getDatabase } from "firebase/database";
import { getAuth, signInAnonymously, type User } from "firebase/auth";
import { getStorage } from "firebase/storage";
import { getFunctions } from "firebase/functions";

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyAua63fYNK3gQzZ1pWU6-I3XKahFJNmsls",
  authDomain: "resonate-ra.firebaseapp.com",
  databaseURL: "https://resonate-ra-default-rtdb.firebaseio.com",
  projectId: "resonate-ra",
  storageBucket: "resonate-ra.firebasestorage.app",
  messagingSenderId: "611148157309",
  appId: "1:611148157309:web:46b9f7744f7f2aed79fc14",
  measurementId: "G-X3YP3Z4NL9"
};

export const app = initializeApp(firebaseConfig);
export const analytics = getAnalytics(app);
export const database = getDatabase(app);
export const auth = getAuth(app);
export const storage = getStorage(app);
export const functions = getFunctions(app);

let anonymousSignIn: Promise<User> | null = null;

// Resolves to the signed-in user, signing in anonymously if no one is. Waits
// for a persisted session to rehydrate first, so it never replaces a real
// sign-in, and shares one in-flight sign-in so concurrent callers can't each
// create a different anonymous user.
export async function ensureSignedIn(): Promise<User> {
  await auth.authStateReady();
  if (auth.currentUser) return auth.currentUser;
  anonymousSignIn ??= signInAnonymously(auth)
    .then(cred => cred.user)
    .finally(() => { anonymousSignIn = null; });
  return anonymousSignIn;
}

// ID token for the HTTP Cloud Functions that require a signed-in caller.
export async function getIdToken(): Promise<string> {
  return (await ensureSignedIn()).getIdToken();
}
