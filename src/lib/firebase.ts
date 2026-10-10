import { initializeApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';

// The configuration is injected automatically by the platform, but we can also fetch it from firebase-applet-config.json
import firebaseConfig from '../../firebase-applet-config.json';

export const app = initializeApp(firebaseConfig);
const databaseId = (firebaseConfig as { firestoreDatabaseId?: string }).firestoreDatabaseId;
export const db = databaseId ? getFirestore(app, databaseId) : getFirestore(app);

