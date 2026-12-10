import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getDatabase } from "firebase/database";

const firebaseConfig = {
  apiKey: "AIzaSyCNL_MgYkwjaor-J_dUA7yQkRiu2nBwlxI",
  authDomain: "glyph-with-friends.firebaseapp.com",
  databaseURL: "https://glyph-with-friends-default-rtdb.firebaseio.com",
  projectId: "glyph-with-friends",
  storageBucket: "glyph-with-friends.firebasestorage.app",
  messagingSenderId: "936635811885",
  appId: "1:936635811885:web:8aa3b89f5cb43a7b3450a4",
};

export const app = initializeApp(firebaseConfig);
export const database = getDatabase(app);
export const auth = getAuth(app);
