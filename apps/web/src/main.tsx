import { lazy, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Outlet, Route, Routes } from 'react-router';
import '@fontsource-variable/inter/standard.css';
import '@fontsource-variable/inter/standard-italic.css';
import './app/globals.css';
import { AppProviders } from './app/providers';
import { Auth } from './components/Auth';
import { AccountPage } from './features/account/AccountPage';
import Workspace from './features/workspace/Workspace';
import {
  archivedProjectsPath,
  defaultWorkspacePath,
  newProjectPath,
  taskListPaths,
} from './features/workspace/routes';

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
        {Object.values(taskListPaths).map((path) => (
          <Route key={path} path={path} element={<Workspace />} />
        ))}
        <Route
          path="/projects"
          element={<Navigate to={defaultWorkspacePath} replace />}
        />
        <Route path={archivedProjectsPath} element={<Workspace />} />
        <Route path={newProjectPath} element={<Workspace />} />
        <Route path="/projects/:projectId" element={<Workspace />} />
        <Route path="/account" element={<AccountPage />} />
        <Route
          path="*"
          element={<Navigate to={defaultWorkspacePath} replace />}
        />
      </Route>
    </Routes>
  </BrowserRouter>,
);
