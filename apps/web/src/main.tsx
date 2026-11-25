import { lazy, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Outlet, Route, Routes } from 'react-router';
import '@fontsource-variable/inter/standard.css';
import '@fontsource-variable/inter/standard-italic.css';
import './app/globals.css';
import { AppProviders } from './app/providers';
import { Auth } from './components/Auth';
import { AccountPage } from './features/account/AccountPage';
import { ProjectsPage } from './features/projects/ProjectsPage';
import Workspace from './features/workspace/Workspace';

const DevComponentsPage = import.meta.env.DEV
  ? lazy(() => import('./features/dev/ComponentsPage'))
  : null;

createRoot(document.getElementById('root')!).render(
  <BrowserRouter>
    <Routes>
      {DevComponentsPage && (
        <Route
          path="/dev/components"
          element={
            <Suspense fallback={<output>Loading components…</output>}>
              <DevComponentsPage />
            </Suspense>
          }
        />
      )}
      <Route
        element={
          <AppProviders>
            <Outlet />
          </AppProviders>
        }
      >
        <Route path="/" element={null} />
        <Route path="/sign-in" element={<Auth />} />
        <Route path="/week" element={<Workspace />} />
        <Route path="/someday" element={<Workspace />} />
        <Route path="/projects" element={<ProjectsPage />} />
        <Route path="/projects/:projectId" element={<Workspace />} />
        <Route path="/account" element={<AccountPage />} />
        <Route path="*" element={<Navigate to="/week" replace />} />
      </Route>
    </Routes>
  </BrowserRouter>,
);
