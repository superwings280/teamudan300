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

export const FIREBASE_PROJECT_ID = firebaseConfig.projectId || "";

export class FirebaseUnauthorizedDomainError extends Error {
  readonly code = "auth/unauthorized-domain";
  readonly hostname: string;
  readonly projectId: string;

  constructor(hostname: string, projectId: string) {
    super(
      `Domain "${hostname}" is not yet authorized in Firebase Authentication. Add this domain under Firebase Console -> Authentication -> Settings -> Authorized domains.`
    );
    this.name = "FirebaseUnauthorizedDomainError";
    this.hostname = hostname;
    this.projectId = projectId;
  }
}

export async function signInWithGooglePopup(): Promise<{
  idToken: string;
  uid: string;
  email: string;
  displayName: string;
  photoURL: string;
}> {
  try {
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
  } catch (err) {
    const code =
      typeof err === "object" && err !== null && "code" in err
        ? String((err as { code?: unknown }).code || "")
        : "";
    if (code === "auth/unauthorized-domain") {
      const hostname =
        typeof window !== "undefined" && window.location?.hostname
          ? window.location.hostname
          : "current domain";
      throw new FirebaseUnauthorizedDomainError(hostname, FIREBASE_PROJECT_ID);
    }
    throw err;
  }
}

export async function getSavedFirebaseIdToken(forceRefresh = false): Promise<string | null> {
  try {
    await firebaseAuth.authStateReady();
    const user = firebaseAuth.currentUser;
    if (!user) return null;
    return await user.getIdToken(forceRefresh);
  } catch {
    return null;
  }
}

export async function signOutFirebaseGoogle(): Promise<void> {
  try {
    await signOut(firebaseAuth);
  } catch {
    // Ignore signout error if already signed out
  }
}
