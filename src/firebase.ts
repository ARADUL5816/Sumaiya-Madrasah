import { getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from 'firebase/firestore';

export const firebaseConfig = {
  apiKey: 'AIzaSyAuXUIRAP4Zv329VzqYq_UpVtkaT2wH7Jw',
  authDomain: 'sumaiya-madrasah.firebaseapp.com',
  projectId: 'sumaiya-madrasah',
  storageBucket: 'sumaiya-madrasah.firebasestorage.app',
  messagingSenderId: '125202996763',
  appId: '1:125202996763:web:2f22375c7c115093d822be',
  measurementId: 'G-29GVB9ZQQ1',
};

const app: FirebaseApp =
  getApps().length > 0 ? getApps()[0]! : initializeApp(firebaseConfig);

let firestoreDb: Firestore;
let persistenceActive = false;

try {
  firestoreDb = initializeFirestore(app, {
    localCache: persistentLocalCache({
      tabManager: persistentMultipleTabManager(),
    }),
  });
  persistenceActive = true;
} catch {
  // Fallback if IndexedDB is blocked (private browsing / restricted iframe)
  firestoreDb = getFirestore(app);
  persistenceActive = false;
}

export { app };
export const db: Firestore = firestoreDb;
export const isOfflinePersistenceEnabled = persistenceActive;
