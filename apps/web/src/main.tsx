import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import '@fontsource-variable/geist/wght.css';
import './app/globals.css';
import { AppProviders } from './app/providers';
import { Auth } from './components/Auth';
import { AccountPage } from './features/account/AccountPage';
import { ProjectsPage } from './features/projects/ProjectsPage';
import Workspace from './features/workspace/Workspace';

createRoot(document.getElementById('root')!).render(
  <BrowserRouter>
    <AppProviders>
      <Routes>
        <Route path="/" element={null} />
        <Route path="/sign-in" element={<Auth />} />
        <Route path="/week" element={<Workspace />} />
        <Route path="/someday" element={<Workspace />} />
        <Route path="/projects" element={<ProjectsPage />} />
        <Route path="/projects/:projectId" element={<Workspace />} />
        <Route path="/writing" element={<Workspace writing />} />
        <Route path="/account" element={<AccountPage />} />
        <Route path="*" element={<Navigate to="/week" replace />} />
      </Routes>
    </AppProviders>
  </BrowserRouter>,
);
