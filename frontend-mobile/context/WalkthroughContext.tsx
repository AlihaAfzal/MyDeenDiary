import React, { createContext, useContext, useRef, useCallback, useEffect } from 'react';

export interface WalkthroughContextValue {
    registerTarget: (key: string, ref: React.RefObject<any>) => void;
    unregisterTarget: (key: string) => void;
    getTargetRef: (key: string) => React.RefObject<any> | undefined;
}

const WalkthroughContext = createContext<WalkthroughContextValue>({
    registerTarget: () => {},
    unregisterTarget: () => {},
    getTargetRef: () => undefined,
});

export const WalkthroughProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const registryRef = useRef<Record<string, React.RefObject<any>>>({});

    const registerTarget = useCallback((key: string, ref: React.RefObject<any>) => {
        if (key && ref) {
            registryRef.current[key] = ref;
        }
    }, []);

    const unregisterTarget = useCallback((key: string) => {
        if (key && registryRef.current[key]) {
            delete registryRef.current[key];
        }
    }, []);

    const getTargetRef = useCallback((key: string) => {
        return registryRef.current[key];
    }, []);

    return (
        <WalkthroughContext.Provider value={{ registerTarget, unregisterTarget, getTargetRef }}>
            {children}
        </WalkthroughContext.Provider>
    );
};

export const useWalkthrough = () => useContext(WalkthroughContext);

/**
 * Convenience hook to create and automatically register a target ref
 * for the dynamic Walkthrough Target Registry.
 */
export function useWalkthroughTarget(key: string): React.RefObject<any> {
    const ref = useRef<any>(null);
    const { registerTarget, unregisterTarget } = useWalkthrough();

    useEffect(() => {
        registerTarget(key, ref);
        return () => unregisterTarget(key);
    }, [key, registerTarget, unregisterTarget]);

    return ref;
}
