import { createRoot } from 'react-dom/client';
import '@fontsource-variable/geist/wght.css';
import './globals.css';
import { RouterProvider } from '@tanstack/react-router';
import { createAppRouter } from './routes';

// SPA client entry (plans/06 §3): QueryClient, Theme, Tooltip, Router,
// TaskSchedule, Toaster, and SW registration live in the root route layout.
const router = createAppRouter();

const container = document.getElementById('root');
if (!container) throw new Error('Missing #root element');

createRoot(container).render(<RouterProvider router={router} />);
