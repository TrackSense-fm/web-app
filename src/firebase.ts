// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
import { getDatabase } from "firebase/database";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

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

// Initialize Firebase
export const app = initializeApp(firebaseConfig);
export const analytics = getAnalytics(app);
export const database = getDatabase(app);