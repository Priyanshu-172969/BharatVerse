import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useParams } from 'react-router-dom';
import { BookmarkProvider } from './context/BookmarkContext';
import { ToastProvider } from './context/ToastContext';
import PageShell from './components/layout/PageShell';
import Footer from './components/layout/Footer';

const HomePage = lazy(() => import('./pages/HomePage'));
const ExplorePage = lazy(() => import('./pages/ExplorePage'));
const TimelinePage = lazy(() => import('./pages/TimelinePage'));
const EventPage = lazy(() => import('./pages/EventPage'));
const PersonalitiesPage = lazy(() => import('./pages/PersonalitiesPage'));
const PersonalityDetailPage = lazy(() => import('./pages/PersonalityDetailPage'));
const DynastiesPage = lazy(() => import('./pages/DynastiesPage'));
const DynastyDetailPage = lazy(() => import('./pages/DynastyDetailPage'));
const ErasPage = lazy(() => import('./pages/ErasPage'));
const PlacesPage = lazy(() => import('./pages/PlacesPage'));
const CollectionsPage = lazy(() => import('./pages/CollectionsPage'));
const SavedPage = lazy(() => import('./pages/SavedPage'));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'));

function LegacyEventRedirect() {
  const { id } = useParams();
  return <Navigate to={`/events/${id ?? ''}`} replace />;
}

function RouteFallback() {
  return (
    <div className="container-content py-20">
      <div className="skeleton mb-6 h-10 w-64" />
      <div className="skeleton h-64 w-full" />
    </div>
  );
}

function App() {
  return (
    <BookmarkProvider>
      <ToastProvider>
        <BrowserRouter>
          <PageShell>
            <Suspense fallback={<RouteFallback />}>
              <Routes>
                <Route path="/" element={<HomePage />} />
                <Route path="/explore" element={<ExplorePage />} />
                <Route path="/timeline" element={<TimelinePage />} />
                <Route path="/events/:slug" element={<EventPage />} />
                <Route path="/people" element={<PersonalitiesPage />} />
                <Route path="/people/:slug" element={<PersonalityDetailPage />} />
                <Route path="/dynasties" element={<DynastiesPage />} />
                <Route path="/dynasties/:slug" element={<DynastyDetailPage />} />
                <Route path="/eras" element={<ErasPage />} />
                <Route path="/eras/:slug" element={<ErasPage />} />
                <Route path="/places" element={<PlacesPage />} />
                <Route path="/collections" element={<CollectionsPage />} />
                <Route path="/collections/:slug" element={<CollectionsPage />} />
                <Route path="/saved" element={<SavedPage />} />

                {/* Backward-compatible route redirects */}
                <Route path="/event/:id" element={<LegacyEventRedirect />} />
                <Route path="/personalities" element={<Navigate to="/people" replace />} />
                <Route path="/maps" element={<Navigate to="/places" replace />} />
                <Route path="/bookmarks" element={<Navigate to="/saved" replace />} />
                <Route path="/dashboard" element={<Navigate to="/saved" replace />} />

                <Route path="*" element={<NotFoundPage />} />
              </Routes>
            </Suspense>
            <Footer />
          </PageShell>
        </BrowserRouter>
      </ToastProvider>
    </BookmarkProvider>
  );
}

export default App;
