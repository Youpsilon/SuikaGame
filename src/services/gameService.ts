import {
    collection,
    addDoc,
    getDocs,
    query,
    orderBy,
    limit,
    doc,
    setDoc,
    serverTimestamp,
} from 'firebase/firestore';
import { db } from '../config/firebase';

export type GameRecord = {
    score: number;
    highestFruit: { name: string; emoji: string; level: number };
    playedAt: any;
};

// Sauvegarde une partie terminée dans /users/{userId}/games/
export async function saveGame(
    userId: string,
    score: number,
    highestFruit: { name: string; emoji: string; level: number }
): Promise<void> {
    const gamesRef = collection(db, 'users', userId, 'games');
    await addDoc(gamesRef, {
        score,
        highestFruit,
        playedAt: serverTimestamp(),
    });
}

// Récupère les 10 dernières parties d'un utilisateur
export async function getGameHistory(userId: string): Promise<GameRecord[]> {
    const gamesRef = collection(db, 'users', userId, 'games');
    const q = query(gamesRef, orderBy('playedAt', 'desc'), limit(10));
    const snap = await getDocs(q);
    return snap.docs.map(d => d.data() as GameRecord);
}

// Met à jour le leaderboard global si meilleur score
export async function updateLeaderboard(
    userId: string,
    displayName: string,
    avatarUrl: string,
    score: number,
    currentHighscore: number
): Promise<void> {
    if (score <= currentHighscore) return;
    const ref = doc(db, 'leaderboard', userId);
    await setDoc(ref, {
        displayName,
        avatarUrl,
        highscore: score,
        updatedAt: serverTimestamp(),
    });
}

// Récupère le top 10 du leaderboard
export async function getLeaderboard(): Promise<
    { id: string; displayName: string; avatarUrl: string; highscore: number }[]
> {
    const q = query(
        collection(db, 'leaderboard'),
        orderBy('highscore', 'desc'),
        limit(10)
    );
    const snap = await getDocs(q);
    return snap.docs.map(d => ({
        id: d.id,
        ...(d.data() as { displayName: string; avatarUrl: string; highscore: number }),
    }));
}
