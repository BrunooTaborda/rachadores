// Dados publicos do projeto Firebase. Quem protege os grupos sao as regras (firestore.rules).
const firebaseConfig = {
  apiKey: "AIzaSyD9CF9RC4qgwujlu2cyjjauKGK7x6ySCnw",
  authDomain: "rachadores-d1db8.firebaseapp.com",
  projectId: "rachadores-d1db8",
  storageBucket: "rachadores-d1db8.firebasestorage.app",
  messagingSenderId: "212069487097",
  appId: "1:212069487097:web:ea7a1ddca72b544c292d28"
};

// Servidor de avisos no Cloudflare (codigo em avisos/worker.js). Vazio = sem avisos.
const avisosUrl = 'https://rachadores-avisos.rachadores.workers.dev';
