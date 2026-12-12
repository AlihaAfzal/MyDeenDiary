import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_BASE_URL, fetchAccount } from './api';

type ProgressUpdate = {
    email: string;
    date_str: string;
    [field: string]: string | number | boolean;
};

const prefixFor = (email: string) => `pendingProgress_${encodeURIComponent(email.trim().toLowerCase())}_`;
let storageUpdates = Promise.resolve();
let flushing: Promise<void> | undefined;

function updateStorage(operation: () => Promise<void>): Promise<void> {
    const update = storageUpdates.then(operation);
    storageUpdates = update.catch(() => {});
    return update;
}

export async function queueProgressSync(update: ProgressUpdate): Promise<void> {
    const key = prefixFor(update.email) + update.date_str;
    await updateStorage(async () => {
        const existing = await AsyncStorage.getItem(key);
        await AsyncStorage.setItem(key, JSON.stringify({ ...JSON.parse(existing ?? '{}'), ...update }));
    });
    void flushProgressSync().catch(() => {});
}

export async function queueQazaSync(email: string, counts: Record<string, number>, waitForSync = false): Promise<boolean> {
    const key = prefixFor(email) + 'qaza';
    await updateStorage(() => AsyncStorage.setItem(key, JSON.stringify({ email, ...counts })));
    if (!waitForSync) {
        void flushProgressSync().catch(() => {});
        return false;
    }
    await flushing;
    await flushProgressSync();
    return await AsyncStorage.getItem(key) === null;
}

export function flushProgressSync(): Promise<void> {
    if (flushing) return flushing;
    flushing = (async () => {
        await storageUpdates;
        const email = await AsyncStorage.getItem('userEmail');
        if (!email) return;
        const keys = (await AsyncStorage.getAllKeys()).filter(key => key.startsWith(prefixFor(email)));
        for (const [key, body] of await AsyncStorage.multiGet(keys)) {
            if (!body) continue;
            if (await AsyncStorage.getItem('userEmail') !== email) break;
            const endpoint = key === prefixFor(email) + 'qaza' ? '/qaza/save' : '/save-progress';
            const response = await fetchAccount(API_BASE_URL + endpoint, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body,
            }, 5000).catch(() => null);
            if (!response) break;
            if (!response.ok) continue;
            await updateStorage(async () => {
                if (await AsyncStorage.getItem(key) === body) await AsyncStorage.removeItem(key);
            });
        }
    })().finally(() => { flushing = undefined; });
    return flushing;
}
