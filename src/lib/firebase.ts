import { initializeApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';

// The configuration is injected automatically by the platform, but we can also fetch it from firebase-applet-config.json
import firebaseConfig from '../../firebase-applet-config.json';

export const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
