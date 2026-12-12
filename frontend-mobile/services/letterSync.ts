import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_BASE_URL, fetchAccount } from './api';
import type { ReflectionEntry } from '../screens/ReflectionDiaryScreen';

export const getLetterStorageKey = (email: string) => `userReflections_${email || 'guest'}`;
export const getPendingDeletionKey = (email: string) => `pendingReflectionDeletes_${email}`;
export const getLetterSyncId = (entry: ReflectionEntry) => /^reflection_[0-9]+_[a-z0-9]+$/.test(entry.id) ? entry.id : entry.date;

export async function readPendingDeletions(email: string): Promise<string[]> {
    const raw = await AsyncStorage.getItem(getPendingDeletionKey(email));
    try {
        const dates = JSON.parse(raw ?? '[]');
        return Array.isArray(dates) ? dates.filter((date): date is string => typeof date === 'string') : [];
    } catch {
        return [];
    }
}

export async function deleteSyncedReflection(email: string, id: string): Promise<void> {
    const result = await fetchAccount(
        `${API_BASE_URL}/reflections/${encodeURIComponent(email)}/${encodeURIComponent(id)}`,
        { method: 'DELETE' }, 5000
    );
    if (!result.ok) throw new Error('Cloud deletion failed');
}

export async function syncReflection(email: string, entry: ReflectionEntry): Promise<void> {
    const { pendingSync, ...letter } = entry;
    const response = await fetchAccount(
        `${API_BASE_URL}/reflections/${encodeURIComponent(email)}/${encodeURIComponent(getLetterSyncId(entry))}`,
        { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(letter) },
        5000
    );
    if (!response.ok || (await response.json()).status !== 'success') throw new Error('Cloud save failed');
}

export async function retryPendingLetters(email: string, letters: ReflectionEntry[], pendingDeletes: string[]) {
    const remainingDeletes: string[] = [];
    for (const id of pendingDeletes) {
        try {
            await deleteSyncedReflection(email, id);
        } catch {
            remainingDeletes.push(id);
        }
    }
    if (remainingDeletes.length !== pendingDeletes.length) {
        await AsyncStorage.setItem(getPendingDeletionKey(email), JSON.stringify(remainingDeletes));
    }

    const entries = letters.filter(letter => !pendingDeletes.includes(getLetterSyncId(letter)));
    const pending = entries.filter(letter => letter.pendingSync);
    const synced = new Set<string>();
    for (let index = 0; index < pending.length; index += 4) {
        await Promise.all(pending.slice(index, index + 4).map(async letter => {
            try {
                await syncReflection(email, letter);
                synced.add(getLetterSyncId(letter));
            } catch {
                // Leave the local letter pending for the next retry.
            }
        }));
    }
    const updated = entries.map(letter => synced.has(getLetterSyncId(letter)) ? { ...letter, pendingSync: undefined } : letter);
    if (synced.size || entries.length !== letters.length) {
        await AsyncStorage.setItem(getLetterStorageKey(email), JSON.stringify(updated));
    }
    return updated;
}

let openLetterScreens = 0;
let backgroundRetry: Promise<void> | undefined;

export function enterLetterScreen() {
    openLetterScreens += 1;
    return () => { openLetterScreens -= 1; };
}

export async function waitForBackgroundLetterRetry() {
    await backgroundRetry?.catch(() => {});
}

export async function flushStoredLetters() {
    if (openLetterScreens || backgroundRetry) return;
    backgroundRetry = (async () => {
        const email = await AsyncStorage.getItem('userEmail');
        if (!email || openLetterScreens) return;
        const raw = await AsyncStorage.getItem(getLetterStorageKey(email));
        const entries: ReflectionEntry[] = JSON.parse(raw ?? '[]');
        const pendingDeletes = await readPendingDeletions(email);
        if (pendingDeletes.length || entries.some(entry => entry.pendingSync)) {
            await retryPendingLetters(email, entries, pendingDeletes);
        }
    })();
    try {
        await backgroundRetry;
    } finally {
        backgroundRetry = undefined;
    }
}
