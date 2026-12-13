import { initializeApp, getApps, getApp } from "firebase/app";
import {
  GoogleAuthProvider,
  browserLocalPersistence,
  getAuth,
  setPersistence,
  signInWithPopup,
  signOut,
} from "firebase/auth";
import firebaseConfig from "../../firebase-applet-config.json";

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
export const firebaseAuth = getAuth(app);

// Keep Firebase Google auth persisted in browser localStorage until explicit logout
void setPersistence(firebaseAuth, browserLocalPersistence).catch(() => {
  // Fallback to default persistence if restricted by browser privacy mode
});

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({
  prompt: "select_account",
});

export async function signInWithGooglePopup(): Promise<{
  idToken: string;
  uid: string;
  email: string;
  displayName: string;
  photoURL: string;
}> {
  const result = await signInWithPopup(firebaseAuth, googleProvider);
  const user = result.user;
  const idToken = await user.getIdToken(true);
  return {
    idToken,
    uid: user.uid,
    email: user.email || "",
    displayName: user.displayName || "",
    photoURL: user.photoURL || "",
  };
}

export async function signOutFirebaseGoogle(): Promise<void> {
  try {
    await signOut(firebaseAuth);
  } catch {
    // Ignore signout error if already signed out
  }
}
