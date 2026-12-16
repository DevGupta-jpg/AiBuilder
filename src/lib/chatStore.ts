import {
  Conversation,
  DEFAULT_USER_PREFERENCES,
  UserPreferences,
} from "@/types/chat";
import { doc, setDoc, deleteDoc, collection, query, where, getDocs } from "firebase/firestore";
import { getFirebaseDb, isFirebaseClientConfigured } from "./firebaseClient";

const CONVS_KEY = "ai_video_studio_conversations_v2";
const ACTIVE_CONV_KEY = "ai_video_studio_active_conv_v2";
const PREFS_KEY = "ai_video_studio_prefs_v2";

export function loadLocalConversations(): Conversation[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(CONVS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLocalConversations(convs: Conversation[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(CONVS_KEY, JSON.stringify(convs));
  } catch {
    // Ignore storage quota errors
  }
}

export function getActiveConversationId(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(ACTIVE_CONV_KEY);
}

export function setActiveConversationId(id: string | null): void {
  if (typeof window === "undefined") return;
  if (id) window.localStorage.setItem(ACTIVE_CONV_KEY, id);
  else window.localStorage.removeItem(ACTIVE_CONV_KEY);
}

export function loadPreferences(): UserPreferences {
  if (typeof window === "undefined") return DEFAULT_USER_PREFERENCES;
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_USER_PREFERENCES;
    return { ...DEFAULT_USER_PREFERENCES, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_USER_PREFERENCES;
  }
}

export function savePreferences(prefs: UserPreferences): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore
  }
}

export async function syncConversationToServerAndFirebase(
  conv: Conversation,
  firebaseUid?: string | null
): Promise<void> {
  // 1. Server API persistence
  fetch("/api/conversations", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ conversation: conv }),
  }).catch(() => {});

  // 2. Client Firestore persistence when signed in
  if (firebaseUid && isFirebaseClientConfigured()) {
    const db = getFirebaseDb();
    if (db) {
      try {
        await setDoc(doc(db, "conversations", conv.id), {
          ...conv,
          userId: firebaseUid,
        });
      } catch {
        // Ignore rule/offline errors
      }
    }
  }
}

export async function loadRemoteConversations(
  userId: string,
  isFirebaseUser: boolean
): Promise<Conversation[]> {
  if (isFirebaseUser && isFirebaseClientConfigured()) {
    const db = getFirebaseDb();
    if (db) {
      try {
        const q = query(
          collection(db, "conversations"),
          where("userId", "==", userId)
        );
        const snap = await getDocs(q);
        if (!snap.empty) {
          const list = snap.docs.map((d) => d.data() as Conversation);
          return list.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
        }
      } catch {
        // Fall through to server API
      }
    }
  }

  try {
    const res = await fetch(`/api/conversations?userId=${encodeURIComponent(userId)}`);
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data.conversations)) {
        return data.conversations;
      }
    }
  } catch {
    // Ignore
  }
  return [];
}

export async function deleteRemoteConversation(
  id: string,
  isFirebaseUser: boolean
): Promise<void> {
  fetch(`/api/conversations/${id}`, { method: "DELETE" }).catch(() => {});
  if (isFirebaseUser && isFirebaseClientConfigured()) {
    const db = getFirebaseDb();
    if (db) {
      deleteDoc(doc(db, "conversations", id)).catch(() => {});
    }
  }
}
