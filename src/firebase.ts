import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
import { getDatabase } from "firebase/database";
import { getAuth } from "firebase/auth";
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