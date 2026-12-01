import { initializeApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: 'AIzaSyBwEgQXsj6HiN4ZuTUcd8KtDcvwR0efFZE',
  authDomain: 'openloop-2bc9d.firebaseapp.com',
  projectId: 'openloop-2bc9d',
  storageBucket: 'openloop-2bc9d.firebasestorage.app',
  messagingSenderId: '297569968275',
  appId: '1:297569968275:web:caaaf769007a382ce06d66',
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
