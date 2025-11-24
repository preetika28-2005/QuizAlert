// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyBLek-IJDIq0haFo2cfpgaO33wD3NDcYoA",
  authDomain: "quizalert-6c58c.firebaseapp.com",
  projectId: "quizalert-6c58c",
  storageBucket: "quizalert-6c58c.firebasestorage.app",
  messagingSenderId: "872304914858",
  appId: "1:872304914858:web:52d88b673d19f94f17fbd3",
  measurementId: "G-ECTHKMQ87T"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);
export default app;
