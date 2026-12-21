import React from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/great-vibes/latin-400.css';
import '@fontsource/poppins/latin-400.css';
import '@fontsource/poppins/latin-500.css';
import '@fontsource/poppins/latin-600.css';
import './theme.css';
import { AppProvider } from './lib/app.jsx';
import App from './App.jsx';

document.documentElement.style.setProperty('--hero-img', `url("${new URL(import.meta.env.BASE_URL + 'hero.jpg', window.location.href).href}")`);

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <AppProvider><App /></AppProvider>
  </React.StrictMode>,
);
