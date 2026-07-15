// Firebase configuration
// Replace the values below with your own Firebase project credentials.
// You can find these in the Firebase Console:
// https://console.firebase.google.com/ → Your project → Project settings → Your apps → SDK setup and configuration

const firebaseConfig = {
  apiKey: "AIzaSyCZBfc36MzmypxXr6aW6oKB-Cd6Kel8DLA",
  authDomain: "eventos-fotos-9c74e.firebaseapp.com",
  databaseURL: "https://eventos-fotos-9c74e-default-rtdb.firebaseio.com",
  projectId: "eventos-fotos-9c74e",
  storageBucket: "eventos-fotos-9c74e.firebasestorage.app",
  messagingSenderId: "66052190399",
  appId: "1:66052190399:web:e6e1127c7e778b404bd60a",
};

// Moldura (frame) configuration per event.
// Key   → event ID used in the URL  (e.g. /foto/casamento-2025)
// value → public URL of the PNG frame stored in Firebase Storage
//
// How to upload a moldura:
//  1. Go to Firebase Console → Storage → Upload the PNG file
//  2. Copy the public download URL
//  3. Add the entry below

const eventFrames = {
  // "casamento-2025": "https://firebasestorage.googleapis.com/v0/b/YOUR_PROJECT_ID.appspot.com/o/molduras%2Fcasamento-2025.png?alt=media",
  // "festa-joao":     "https://firebasestorage.googleapis.com/v0/b/YOUR_PROJECT_ID.appspot.com/o/molduras%2Ffesta-joao.png?alt=media",
  // Add more events here ...
  "aniversario-joao": "https://firebasestorage.googleapis.com/v0/b/eventos-fotos-9c74e.firebasestorage.app/o/Moldura%2FC%C3%B3pia%20de%20FILTROS%20%20I.A%20DM%20CONVITES%20(3).png?alt=media&token=eb0887c7-5787-4d84-9e4d-934b08aeb839",

  // Fallback demo frame (a built-in CSS border) – used when no PNG is defined for an event.
  default: null,
};
