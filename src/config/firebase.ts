import { initializeApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
    apiKey: "AIzaSyD_T_sjXp8QQisr50JhMmkCEVH2zhVdQZ0",
    authDomain: "suikiagame.firebaseapp.com",
    projectId: "suikiagame",
    storageBucket: "suikiagame.firebasestorage.app",
    messagingSenderId: "661937769536",
    appId: "1:661937769536:web:d2bbd91d596365aaa6a3a5"
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
