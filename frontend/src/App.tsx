import * as Tooltip from '@radix-ui/react-tooltip';
import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, HashRouter, Routes, Route, Navigate } from 'react-router-dom';
import { WorkspaceLayout } from './components/workspace/WorkspaceLayout';
import { useProjectStore } from './store/useProjectStore';
import { AccessCodeGuard } from './components/shared/AccessCodeGuard';
import { DesktopTitleBar } from './components/shared/DesktopTitleBar';
import { Loading } from './components/shared/Loading';
import { ToastContainer, useToast } from './components/shared/Toast';
import { UpdateChecker, getDesktopTopInset } from './components/shared/UpdateChecker';
import { useTheme } from './hooks/useTheme';
import { isDesktop } from '@/utils';

const Router = isDesktop ? HashRouter : BrowserRouter;
const Home = lazy(() => import('./pages/Home').then(module => ({ default: module.Home })));
const Landing = lazy(() => import('./pages/Landing').then(module => ({ default: module.Landing })));
const History = lazy(() => import('./pages/History').then(module => ({ default: module.History })));
const MaterialsPage = lazy(() => import('./pages/Materials').then(module => ({ default: module.MaterialsPage })));
const SettingsPage = lazy(() => import('./pages/Settings').then(module => ({ default: module.SettingsPage })));
const OutlineEditor = lazy(() => import('./pages/OutlineEditor').then(module => ({ default: module.OutlineEditor })));
const DetailEditor = lazy(() => import('./pages/DetailEditor').then(module => ({ default: module.DetailEditor })));
const TemplateSetupPage = lazy(() => import('./pages/TemplateSetupPage').then(module => ({ default: module.TemplateSetupPage })));
const SlidePreview = lazy(() => import('./pages/SlidePreview').then(module => ({ default: module.SlidePreview })));

function App() {
  const error = useProjectStore(state => state.error);
  const setError = useProjectStore(state => state.setError);
  const { show } = useToast();
  const { effectiveTheme } = useTheme();

  useEffect(() => {
    if (error) {
      show({ message: error, type: 'error' });
      setError(null);
    }
  }, [error, setError, show]);

  return (
    <>
      <UpdateChecker />
      <ToastContainer theme={effectiveTheme} />
      <div style={isDesktop ? { paddingTop: getDesktopTopInset() } : undefined}>
        <AccessCodeGuard>
          <Tooltip.Provider delayDuration={400}>
            <Router>
              <DesktopTitleBar />
              <Suspense fallback={<Loading fullscreen />}>
                <Routes>
                  <Route element={<WorkspaceLayout />}>
                    <Route index element={<Home />} />
                    <Route path="/history" element={<History />} />
                    <Route path="/settings" element={<SettingsPage />} />
                    <Route path="/materials/generate" element={<MaterialsPage mode="generate" />} />
                    <Route path="/materials/center" element={<MaterialsPage mode="center" />} />
                  </Route>
                  <Route path="/landing" element={<Landing />} />
                  <Route path="/project/:projectId/outline" element={<OutlineEditor />} />
                  <Route path="/project/:projectId/detail" element={<DetailEditor />} />
                  <Route path="/project/:projectId/template-setup" element={<TemplateSetupPage />} />
                  <Route path="/project/:projectId/preview" element={<SlidePreview />} />
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </Suspense>
            </Router>
          </Tooltip.Provider>
        </AccessCodeGuard>
      </div>
    </>
  );
}

export default App;
