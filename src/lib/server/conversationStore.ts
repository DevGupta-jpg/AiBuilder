import { Conversation } from "@/types/chat";
import { getAdminDb } from "@/lib/firebaseAdmin";

const globalForConvs = globalThis as unknown as {
  __aiVideoConversations?: Map<string, Conversation>;
};
const convMap =
  globalForConvs.__aiVideoConversations ?? new Map<string, Conversation>();
globalForConvs.__aiVideoConversations = convMap;

export async function saveConversationRecord(conv: Conversation): Promise<void> {
  convMap.set(conv.id, conv);
  const db = await getAdminDb();
  if (db) {
    try {
      await db.collection("conversations").doc(conv.id).set(conv, { merge: true });
    } catch {
      // Do not fail request if Firestore is unavailable
    }
  }
}

export async function listConversationRecords(userId: string): Promise<Conversation[]> {
  const db = await getAdminDb();
  if (db) {
    try {
      const snap = await db
        .collection("conversations")
        .where("userId", "==", userId)
        .limit(50)
        .get();
      if (!snap.empty) {
        const items = snap.docs.map((d) => d.data() as Conversation);
        items.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
        for (const c of items) convMap.set(c.id, c);
        return items;
      }
    } catch {
      // Fall back to in-memory
    }
  }

  return Array.from(convMap.values())
    .filter((c) => c.userId === userId)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function getConversationRecord(id: string): Promise<Conversation | null> {
  const mem = convMap.get(id);
  if (mem) return mem;

  const db = await getAdminDb();
  if (db) {
    try {
      const doc = await db.collection("conversations").doc(id).get();
      if (doc.exists) {
        const conv = doc.data() as Conversation;
        convMap.set(id, conv);
        return conv;
      }
    } catch {
      // Ignore
    }
  }
  return null;
}

export async function deleteConversationRecord(id: string): Promise<void> {
  convMap.delete(id);
  const db = await getAdminDb();
  if (db) {
    try {
      await db.collection("conversations").doc(id).delete();
    } catch {
      // Ignore
    }
  }
}
