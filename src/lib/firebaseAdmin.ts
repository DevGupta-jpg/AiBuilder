import type { App } from "firebase-admin/app";
import type { Firestore } from "firebase-admin/firestore";
import type { Storage } from "firebase-admin/storage";

export function isFirebaseAdminConfigured(): boolean {
  return Boolean(
    process.env.FIREBASE_PROJECT_ID &&
      process.env.FIREBASE_CLIENT_EMAIL &&
      process.env.FIREBASE_PRIVATE_KEY
  );
}

let cachedAdminApp: App | null = null;

export async function getAdminApp(): Promise<App | null> {
  if (!isFirebaseAdminConfigured()) return null;
  if (cachedAdminApp) return cachedAdminApp;

  try {
    const { cert, getApps, initializeApp } = await import("firebase-admin/app");
    if (getApps().length > 0) {
      cachedAdminApp = getApps()[0];
      return cachedAdminApp;
    }

    const rawKey = process.env.FIREBASE_PRIVATE_KEY!.trim().replace(/^"|"$/g, "");
    const privateKey = rawKey.replace(/\\n/g, "\n");
    cachedAdminApp = initializeApp({
      credential: cert({
        projectId: process.env.FIREBASE_PROJECT_ID!,
        clientEmail: process.env.FIREBASE_CLIENT_EMAIL!,
        privateKey,
      }),
      storageBucket: process.env.FIREBASE_STORAGE_BUCKET,
    });
    return cachedAdminApp;
  } catch {
    return null;
  }
}

export async function getAdminDb(): Promise<Firestore | null> {
  try {
    const app = await getAdminApp();
    if (!app) return null;
    const { getFirestore } = await import("firebase-admin/firestore");
    return getFirestore(app);
  } catch {
    return null;
  }
}

export async function getAdminStorage(): Promise<Storage | null> {
  try {
    const app = await getAdminApp();
    if (!app) return null;
    const { getStorage } = await import("firebase-admin/storage");
    return getStorage(app);
  } catch {
    return null;
  }
}
