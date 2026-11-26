import { createRoot } from 'react-dom/client';
import '@fontsource-variable/geist/wght.css';
import './app/globals.css';
import { AppProviders } from '@/src/app/providers';

// SPA entry scaffolded ahead of the Vinext cutover (plans/06 §8). Routes land
// here with the TanStack Router port in the next step; Vinext keeps serving
// the app until then, so only spa.html references this file.
const container = document.getElementById('root');
if (!container) throw new Error('Missing #root element');

createRoot(container).render(<AppProviders>{null}</AppProviders>);
