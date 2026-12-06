import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AppLayout } from './layouts/AppLayout';
import { DashboardPage } from './pages/DashboardPage';
import { LiveResearchPage } from './pages/LiveResearchPage';
import { ReportPage } from './pages/ReportPage';
import { TracePage } from './pages/TracePage';
import { SettingsPage } from './pages/SettingsPage';
import { EvaluationPage } from './pages/EvaluationPage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          <Route element={<AppLayout />}>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/research/:id" element={<LiveResearchPage />} />
            <Route path="/research/:id/report" element={<ReportPage />} />
            <Route path="/research/:id/trace" element={<TracePage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/evaluation" element={<EvaluationPage />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
}

export default App;
