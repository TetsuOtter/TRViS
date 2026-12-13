import { getApps, initializeApp } from 'firebase/app';
import { firebaseConfig } from './firebase-config';

export function getFirebaseApp() {
  return getApps().find(app => app.name === '[DEFAULT]') ?? initializeApp(firebaseConfig);
}
