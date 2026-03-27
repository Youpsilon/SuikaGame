import {
    doc,
    getDoc,
    setDoc,
    updateDoc,
    deleteDoc,
    collection,
    query,
    where,
    getDocs,
    serverTimestamp,
    Timestamp,
} from 'firebase/firestore';
import { db } from '../config/firebase';

export type UserDoc = {
    id: string;
    email: string;
    password: string;
    displayName: string;
    avatarUrl: string;
    createdAt: Timestamp | null;
    highscore: number;
    gamesPlayed: number;
    highestFruit: { name: string; emoji: string; level: number };
};

// Génère une URL d'avatar aléatoire via DiceBear (Bottts style)
export function generateAvatar(seed?: string): string {
    const randomSeed = seed || Math.random().toString(36).substring(2, 10);
    return `https://api.dicebear.com/7.x/bottts/png?seed=${randomSeed}&backgroundColor=ffdfbf,ffd5dc,d1d4f9,c0aede,b6e3f4`;
}

// Crée un nouveau document utilisateur dans /users
export async function createUserDoc(
    email: string,
    password: string,
    displayName: string
): Promise<UserDoc> {
    // Vérifie si l'email est déjà utilisé
    const q = query(collection(db, 'users'), where('email', '==', email));
    const snap = await getDocs(q);
    if (!snap.empty) {
        throw new Error('Cet email est déjà utilisé.');
    }

    const avatarUrl = generateAvatar(displayName);

    const newDoc: Omit<UserDoc, 'id'> = {
        email,
        password,
        displayName,
        avatarUrl,
        createdAt: null,
        highscore: 0,
        gamesPlayed: 0,
        highestFruit: { name: 'Cerise', emoji: '🍒', level: 0 },
    };

    const ref = doc(collection(db, 'users'));
    await setDoc(ref, { ...newDoc, createdAt: serverTimestamp() });
    return { id: ref.id, ...newDoc };
}

// Connexion : cherche email + password dans Firestore
export async function signInUser(
    email: string,
    password: string
): Promise<UserDoc> {
    const q = query(
        collection(db, 'users'),
        where('email', '==', email),
        where('password', '==', password)
    );
    const snap = await getDocs(q);
    if (snap.empty) {
        throw new Error('Email ou mot de passe incorrect.');
    }
    const docSnap = snap.docs[0];
    const data = docSnap.data() as Omit<UserDoc, 'id'>;
    // Migration : si l'utilisateur n'a pas encore d'avatar, en générer un
    if (!data.avatarUrl) {
        const avatarUrl = generateAvatar(data.displayName);
        await updateDoc(docSnap.ref, { avatarUrl });
        return { id: docSnap.id, ...data, avatarUrl };
    }
    return { id: docSnap.id, ...data };
}

// Récupère les stats d'un utilisateur
export async function getUserStats(userId: string): Promise<UserDoc | null> {
    const ref = doc(db, 'users', userId);
    const snap = await getDoc(ref);
    if (!snap.exists()) return null;
    return { id: snap.id, ...(snap.data() as Omit<UserDoc, 'id'>) };
}

// Met à jour le profil (pseudo et/ou avatar)
export async function updateUserProfile(
    userId: string,
    updates: { displayName?: string; avatarUrl?: string }
): Promise<void> {
    const ref = doc(db, 'users', userId);
    await updateDoc(ref, updates);
}

// Régénère un avatar aléatoire pour un utilisateur
export async function refreshAvatar(userId: string): Promise<string> {
    const avatarUrl = generateAvatar();
    const ref = doc(db, 'users', userId);
    await updateDoc(ref, { avatarUrl });
    return avatarUrl;
}

// Supprime le compte utilisateur
export async function deleteUserAccount(userId: string): Promise<void> {
    const ref = doc(db, 'users', userId);
    await deleteDoc(ref);
    const lbRef = doc(db, 'leaderboard', userId);
    await deleteDoc(lbRef);
}

// Met à jour le highscore et gamesPlayed
export async function updateStats(
    userId: string,
    newScore: number,
    highestFruit: { name: string; emoji: string; level: number },
    currentHighscore: number
): Promise<void> {
    const ref = doc(db, 'users', userId);
    const updates: Record<string, any> = {
        gamesPlayed: (await getDoc(ref)).data()?.gamesPlayed + 1 || 1,
    };

    if (newScore > currentHighscore) {
        updates.highscore = newScore;
    }

    // Met à jour le plus gros fruit si meilleur
    const snap = await getDoc(ref);
    const currentHighestFruit = snap.data()?.highestFruit;
    if (!currentHighestFruit || highestFruit.level > currentHighestFruit.level) {
        updates.highestFruit = highestFruit;
    }

    await updateDoc(ref, updates);
}
