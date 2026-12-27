import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/inter';
import '@fontsource/barlow-condensed/700.css';
import '@fontsource/instrument-serif/400.css';
import '@fontsource/instrument-serif/400-italic.css';
import './index.css';
import { App } from './App';
import { STORAGE_KEY, useDB } from './store/db';
import { captureSource } from './lib/source';
import { PREVIEW } from './lib/config';
import { startPublic } from './store/sync';

captureSource();

if (PREVIEW) {
  // The sample data is generated on the first visit. Save it straight away so ids,
  // customer links and other tabs all see the same records after a reload.
  try {
    if (!localStorage.getItem(STORAGE_KEY)) useDB.setState({});
  } catch {
    // Storage is blocked (private mode): the preview still runs, in memory only.
  }

  // Keep tabs in sync: an enquiry sent from the website tab shows up at once in an open admin tab.
  window.addEventListener('storage', (e) => {
    if (e.key === STORAGE_KEY) void useDB.persist.rehydrate();
  });
} else if (!window.location.pathname.startsWith('/admin')) {
  // With the backend: the website content comes from the server. The admin panel loads its own
  // data after sign-in.
  void startPublic();
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
