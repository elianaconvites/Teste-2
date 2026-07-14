// Firebase configuration
// Replace the values below with your own Firebase project credentials.
// You can find these in the Firebase Console:
// https://console.firebase.google.com/ → Your project → Project settings → Your apps → SDK setup and configuration

const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_PROJECT_ID.firebaseapp.com",
  databaseURL: "https://YOUR_PROJECT_ID-default-rtdb.firebaseio.com",
  projectId: "YOUR_PROJECT_ID",
  storageBucket: "YOUR_PROJECT_ID.appspot.com",
  messagingSenderId: "YOUR_MESSAGING_SENDER_ID",
  appId: "YOUR_APP_ID",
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

  // Fallback demo frame (a built-in CSS border) – used when no PNG is defined for an event.
  default: null,
};
