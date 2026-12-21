import { Service } from '@angular/core';
import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getDatabase } from 'firebase/database';
import { environment } from '../environments/environment';

const firebaseConfig = {
  ...environment.firebaseConfig,
  databaseURL:
    (environment.firebaseConfig as { databaseURL?: string }).databaseURL ||
    `https://${environment.firebaseConfig.projectId}-default-rtdb.firebaseio.com`,
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const database = getDatabase(app);

@Service()
export class FirebaseService {}
