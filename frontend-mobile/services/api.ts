/**
 * Dynamic Backend API Configuration & Network Wrapper
 *
 * Production Backend: https://mydeendiary.onrender.com
 */
import * as SecureStore from 'expo-secure-store';

// Live Render.com production backend URL
export const RENDER_BACKEND_URL = 'https://mydeendiary.onrender.com';

export const API_BASE_URL =
    process.env.EXPO_PUBLIC_API_URL ||
    RENDER_BACKEND_URL ||
    'https://mydeendiary.onrender.com';

// Extended timeout (45s) for cloud backends (handles Render free tier cold-starts)
const isCloudBackend =
    API_BASE_URL.includes('onrender.com') ||
    API_BASE_URL.startsWith('https://');

export const NETWORK_TIMEOUT_MS = isCloudBackend ? 45000 : 8000;
export const NETWORK_ERROR_MESSAGE = 'No internet connection. Please check your connection and try again.';

export interface FetchOptions extends RequestInit {
    timeout?: number;
}

/**
 * Strict fetch wrapper with timeout.
 * - Local Wi-Fi: 8s timeout to fail fast on incorrect subnet.
 * - Render / Cloud: 45s timeout to gracefully allow Render free tier instances to spin up.
 */
export async function fetchWithTimeout(
    url: string,
    options: FetchOptions = {},
    customTimeoutMs?: number
): Promise<Response> {
    const timeoutMs = customTimeoutMs || options.timeout || NETWORK_TIMEOUT_MS;
    const controller = new AbortController();
    const abort = () => controller.abort();
    if (options.signal?.aborted) abort();
    options.signal?.addEventListener('abort', abort, { once: true });
    const timeoutId = setTimeout(() => {
        controller.abort();
    }, timeoutMs);

    try {
        const response = await fetch(url, {
            ...options,
            signal: controller.signal,
        });
        return response;
    } catch (error: any) {
        if (error.name === 'AbortError' || error.message?.includes('aborted')) {
            throw new Error(NETWORK_ERROR_MESSAGE);
        }
        throw new Error(NETWORK_ERROR_MESSAGE);
    } finally {
        clearTimeout(timeoutId);
        options.signal?.removeEventListener('abort', abort);
    }
}

type FirebaseSessionTokens = { idToken: string; refreshToken: string; expiresIn: string | number };
type AccountSession = Omit<FirebaseSessionTokens, 'expiresIn'> & { email: string; expiresAt: number };

export class IncompleteAccountSessionError extends Error {
    constructor() {
        super('The sign-in server did not return a complete session. Please update the server and try again.');
        this.name = 'IncompleteAccountSessionError';
    }
}

const SESSION_KEY = 'myDeenDiary.firebaseSession';
let sessionVersion = 0;
let sessionWrite = Promise.resolve();
let refreshInFlight: { version: number; promise: Promise<AccountSession | null> } | undefined;
const expiredSessionListeners = new Set<() => void>();

function writeSession(session: AccountSession | null): Promise<void> {
    const write = sessionWrite.then(() => session
        ? SecureStore.setItemAsync(SESSION_KEY, JSON.stringify(session))
        : SecureStore.deleteItemAsync(SESSION_KEY));
    sessionWrite = write.catch(() => {});
    return write;
}

async function readSession(): Promise<AccountSession | null> {
    await sessionWrite;
    const raw = await SecureStore.getItemAsync(SESSION_KEY);
    if (!raw) return null;
    try {
        const session = JSON.parse(raw) as AccountSession;
        return session.email && session.idToken && session.refreshToken && Number.isFinite(session.expiresAt)
            ? session : null;
    } catch {
        return null;
    }
}

function sessionFromTokens(email: string, tokens: Partial<FirebaseSessionTokens> | null): AccountSession {
    const seconds = Number(tokens?.expiresIn);
    if (!tokens?.idToken || !tokens.refreshToken || !Number.isFinite(seconds) || seconds <= 0) {
        throw new IncompleteAccountSessionError();
    }
    return {
        email: email.trim().toLowerCase(),
        idToken: tokens.idToken,
        refreshToken: tokens.refreshToken,
        expiresAt: Date.now() + seconds * 1000,
    };
}

export async function storeAccountSession(email: string, tokens: Partial<FirebaseSessionTokens> | null): Promise<void> {
    const session = sessionFromTokens(email, tokens);
    sessionVersion += 1;
    await writeSession(session);
}

export async function clearAccountSession(): Promise<void> {
    sessionVersion += 1;
    await writeSession(null);
}

export async function hasAccountSession(email: string): Promise<boolean> {
    return (await readSession())?.email === email.trim().toLowerCase();
}

export function onAccountSessionExpired(listener: () => void): () => void {
    expiredSessionListeners.add(listener);
    return () => { expiredSessionListeners.delete(listener); };
}

function refreshAccountSession(session: AccountSession, version: number): Promise<AccountSession | null> {
    if (refreshInFlight?.version === version) return refreshInFlight.promise;
    const promise = (async () => {
        const current = await readSession();
        if (!current || sessionVersion !== version) return null;
        if (current.idToken !== session.idToken) return current;
        const response = await fetchWithTimeout(`${API_BASE_URL}/auth/refresh-session`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ refreshToken: session.refreshToken }),
        });
        if (sessionVersion !== version) return null;
        if (response.status === 401) {
            await clearAccountSession();
            if (sessionVersion === version + 1) expiredSessionListeners.forEach(listener => listener());
            return null;
        }
        if (!response.ok) throw new Error('Could not refresh your session.');
        const renewed = sessionFromTokens(session.email, await response.json());
        if (sessionVersion !== version) return null;
        await writeSession(renewed);
        return sessionVersion === version ? renewed : null;
    })().finally(() => {
        if (refreshInFlight?.promise === promise) refreshInFlight = undefined;
    });
    refreshInFlight = { version, promise };
    return promise;
}

export async function fetchAccount(url: string, options: FetchOptions = {}, timeout?: number): Promise<Response> {
    if (!url.startsWith(`${API_BASE_URL}/`)) throw new Error('Invalid account request URL.');
    const version = sessionVersion;
    let session = await readSession();
    if (session && Date.now() >= session.expiresAt - 60_000 && sessionVersion === version) {
        session = await refreshAccountSession(session, version);
    }
    const signInRequired = () => new Response(null, { status: 401 });
    if (!session || sessionVersion !== version) return signInRequired();
    const send = (idToken: string) => {
        const headers = new Headers(options.headers);
        headers.set('Authorization', `Bearer ${idToken}`);
        return fetchWithTimeout(url, { ...options, headers }, timeout);
    };
    const response = await send(session.idToken);
    if (sessionVersion !== version) return signInRequired();
    if (response.status !== 401) return response;
    const renewed = await refreshAccountSession(session, version);
    return renewed && sessionVersion === version ? send(renewed.idToken) : signInRequired();
}
