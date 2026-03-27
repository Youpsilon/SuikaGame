import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import AsyncStorage from '../utils/storage';
import { createUserDoc, signInUser, updateUserProfile, deleteUserAccount, refreshAvatar, UserDoc } from '../services/userService';

type AuthUser = {
    id: string;
    email: string;
    displayName: string;
    avatarUrl: string;
};

type AuthContextType = {
    user: AuthUser | null;
    loading: boolean;
    signUp: (email: string, password: string, displayName: string) => Promise<void>;
    signIn: (email: string, password: string) => Promise<void>;
    signOut: () => Promise<void>;
    updateProfile: (updates: { displayName?: string; avatarUrl?: string }) => Promise<void>;
    refreshUserAvatar: () => Promise<void>;
    deleteAccount: () => Promise<void>;
};

const AuthContext = createContext<AuthContextType | null>(null);

const SESSION_KEY = 'suika_user_session';

export function AuthProvider({ children }: { children: ReactNode }) {
    const [user, setUser] = useState<AuthUser | null>(null);
    const [loading, setLoading] = useState(true);

    // Restaure la session depuis AsyncStorage au démarrage
    useEffect(() => {
        (async () => {
            try {
                const stored = await AsyncStorage.getItem(SESSION_KEY);
                if (stored) {
                    setUser(JSON.parse(stored));
                }
            } catch (e) {
                console.log('Error restoring session', e);
            } finally {
                setLoading(false);
            }
        })();
    }, []);

    const signUp = async (email: string, password: string, displayName: string) => {
        const doc = await createUserDoc(email.toLowerCase().trim(), password, displayName.trim());
        const authUser: AuthUser = {
            id: doc.id,
            email: doc.email,
            displayName: doc.displayName,
            avatarUrl: doc.avatarUrl,
        };
        await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(authUser));
        setUser(authUser);
    };

    const signIn = async (email: string, password: string) => {
        const doc = await signInUser(email.toLowerCase().trim(), password);
        const authUser: AuthUser = {
            id: doc.id,
            email: doc.email,
            displayName: doc.displayName,
            avatarUrl: doc.avatarUrl || '',
        };
        await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(authUser));
        setUser(authUser);
    };

    const signOut = async () => {
        await AsyncStorage.removeItem(SESSION_KEY);
        setUser(null);
    };

    const updateProfile = async (updates: { displayName?: string; avatarUrl?: string }) => {
        if (!user) return;
        await updateUserProfile(user.id, updates);
        const updated = { ...user, ...updates };
        await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(updated));
        setUser(updated);
    };

    const refreshUserAvatar = async () => {
        if (!user) return;
        const newAvatarUrl = await refreshAvatar(user.id);
        const updated = { ...user, avatarUrl: newAvatarUrl };
        await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(updated));
        setUser(updated);
    };

    const deleteAccount = async () => {
        if (!user) return;
        await deleteUserAccount(user.id);
        await AsyncStorage.removeItem(SESSION_KEY);
        setUser(null);
    };

    return (
        <AuthContext.Provider value={{ user, loading, signUp, signIn, signOut, updateProfile, refreshUserAvatar, deleteAccount }}>
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth(): AuthContextType {
    const ctx = useContext(AuthContext);
    if (!ctx) throw new Error('useAuth must be used within AuthProvider');
    return ctx;
}
