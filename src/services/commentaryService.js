import { collection, getDocs, query, where } from 'firebase/firestore';
import { getDownloadURL, ref } from 'firebase/storage';
import { getActiveDb, getActiveStorage } from '../firebase';
import { getChapterCommentary, saveChapterCommentary } from '../utils/offlineDb';

/**
 * Lists all published Bible commentaries from Firestore.
 */
export async function fetchPublishedCommentaries() {
  try {
    const activeDb = getActiveDb();
    if (!activeDb) return [];
    const q = query(
      collection(activeDb, 'commentaryVersions'),
      where('status', '==', 'published')
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  } catch (err) {
    console.warn('Unable to fetch commentary catalog:', err?.message || err);
    return [];
  }
}

/**
 * Fetches normalized study notes for a single chapter (e.g. `GEN.1`).
 * Checks IndexedDB first, then Firebase Storage, and caches the result locally.
 */
export async function fetchChapterCommentary(commentaryId, passageId) {
  if (!commentaryId || !passageId) return null;

  const cached = await getChapterCommentary(commentaryId, passageId);
  if (cached) return cached;

  try {
    const activeStorage = getActiveStorage();
    if (!activeStorage) return null;
    const fileRef = ref(activeStorage, `commentaries/${commentaryId}/chapters/${passageId}.json`);
    const url = await getDownloadURL(fileRef);
    const response = await fetch(url);
    if (!response.ok) return null;

    const data = await response.json();
    await saveChapterCommentary(commentaryId, passageId, data);
    return data;
  } catch (err) {
    if (err?.code === 'storage/object-not-found') {
      return { commentaryId, passageId, notes: [] };
    }
    console.warn(`Failed to fetch commentary ${commentaryId}/${passageId}:`, err?.message || err);
    return null;
  }
}
