import React, { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, useLocation } from 'react-router-dom';
import { Web3Provider } from './contexts/Web3Context';
import { ThemeProvider } from './contexts/ThemeContext';
import Header from './components/Header';
import Footer from './components/Footer';
import MoltenGround from './components/ui/MoltenGround';
import SkipToContent from './components/SkipToContent';
import ErrorBoundary from './components/ErrorBoundary';
import LoadingSpinner from './components/LoadingSpinner';
import { useNetworkTheme } from './hooks/useNetworkTheme';

// Code-split route components for better performance
const Home = lazy(() => import('./pages/Home'));
const About = lazy(() => import('./pages/About'));
const Analytics = lazy(() => import('./pages/Analytics'));
const NotFound = lazy(() => import('./pages/NotFound'));

const AppContent: React.FC = () => {
  const { pathname } = useLocation();
  useNetworkTheme();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <div className="relative min-h-screen">
      <MoltenGround />

      <div className="relative flex min-h-screen flex-col">
        <SkipToContent />
        <Header />
        <main id="main-content" tabIndex={-1} className="flex flex-1 flex-col">
          <ErrorBoundary
            onError={(error, errorInfo) => {
              // Log errors in development
              if (import.meta.env.DEV) {
                console.error('Application Error:', error);
                console.error('Error Info:', errorInfo);
              }
              // In production, send to error tracking service
              // Example: Sentry.captureException(error, { extra: errorInfo });
            }}
            onReset={() => {
              // Optional: Clear error state or perform cleanup
              console.log('Error boundary reset');
            }}
          >
            <Suspense
              fallback={
                <div className="sheet flex flex-1 items-center justify-center py-32">
                  <LoadingSpinner size="lg" message="Loading page..." variant="blockchain" />
                </div>
              }
            >
              <Routes>
                <Route path="/" element={<Home />} />
                <Route path="/about" element={<About />} />
                <Route path="/analytics" element={<Analytics />} />
                {/* 404 Not Found - Catch all unmatched routes */}
                <Route path="*" element={<NotFound />} />
              </Routes>
            </Suspense>
          </ErrorBoundary>
        </main>
        <Footer />
      </div>
    </div>
  );
};

function App() {
  return (
    <ThemeProvider>
      <Web3Provider>
        <Router>
          <AppContent />
        </Router>
      </Web3Provider>
    </ThemeProvider>
  );
}

export default App;
