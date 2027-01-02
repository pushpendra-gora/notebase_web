/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Component, ReactNode, Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { ArrowUp } from 'lucide-react';
import { AnimatePresence, motion, useScroll, useSpring } from 'motion/react';
import { DownloadModal } from './components/DownloadModal';
import { Footer } from './components/Footer';
import { HomeView } from './components/HomeView';
import { LaunchSplash } from './components/LaunchSplash';
import { LiveBackground } from './components/LiveBackground';
import { Navbar } from './components/Navbar';
import { DownloadModalTarget, PageId } from './config/notebaseConfig';
import { useNearViewport, wakeScrollTasks } from './hooks/usePartScrollProgress';

function DeferredSection({
  id,
  className,
  minHeightClass = 'min-h-[480px]',
  eager = false,
  children,
}: {
  id: string;
  className: string;
  minHeightClass?: string;
  eager?: boolean;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const near = useNearViewport(ref, '300px 0px');
  const shouldMount = eager || near;
  return (
    <div id={id} ref={ref} className={className}>
      {shouldMount ? (
        <Suspense fallback={<div className={minHeightClass} />}>{children}</Suspense>
      ) : (
        <div className={minHeightClass} />
      )}
    </div>
  );
}

const FeaturesView = lazy(() =>
  import('./components/FeaturesView').then((mod) => ({ default: mod.FeaturesView })),
);
const AboutView = lazy(() =>
  import('./components/AboutView').then((mod) => ({ default: mod.AboutView })),
);
const PortalLinksModal = lazy(() =>
  import('./components/PortalLinksModal').then((mod) => ({ default: mod.PortalLinksModal })),
);
const AdminModal = lazy(() =>
  import('./components/AdminModal').then((mod) => ({ default: mod.AdminModal })),
);

const VALID_PAGES: PageId[] = ['home', 'features', 'about'];

function readHashPage(): PageId {
  const hash = window.location.hash.replace('#', '').toLowerCase() as PageId;
  return VALID_PAGES.includes(hash) ? hash : 'home';
}

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

class AppErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch() {
    // Error handled gracefully by fallback UI
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex flex-1 flex-col items-center justify-center px-6 py-24 text-center">
          <h1 className="font-display text-2xl font-extrabold text-[#0F172A]">
            Something went wrong
          </h1>
          <p className="mt-2 max-w-md text-sm text-slate-600">
            Please reload the page to restore NoteBase.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-6 rounded-xl bg-[#0F172A] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1E293B] transition-colors cursor-pointer"
          >
            Reload Page
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  const [activePage, setActivePage] = useState<PageId>(() => readHashPage());
  const [scrollSection, setScrollSection] = useState<PageId>('home');
  const [downloadModalOpen, setDownloadModalOpen] = useState(false);
  const [downloadTarget, setDownloadTarget] = useState<DownloadModalTarget>('android');
  const [portalModalOpen, setPortalModalOpen] = useState(false);
  const [portalModalLoaded, setPortalModalLoaded] = useState(false);
  const [adminModalOpen, setAdminModalOpen] = useState(false);
  const [adminModalLoaded, setAdminModalLoaded] = useState(false);
  const [showSplash, setShowSplash] = useState(true);
  const [firstPageLoaded, setFirstPageLoaded] = useState(false);
  const [featuresLoadReady, setFeaturesLoadReady] = useState(false);
  const [aboutLoadReady, setAboutLoadReady] = useState(false);
  const [showBackToTop, setShowBackToTop] = useState(false);
  const launchReady = !showSplash;

  const handleSplashComplete = useCallback(() => {
    setShowSplash(false);
  }, []);

  const handleFirstPageLoaded = useCallback(() => {
    setFirstPageLoaded(true);
  }, []);

  const openDownloadModal = useCallback((target: DownloadModalTarget = 'android') => {
    setDownloadTarget(target);
    setDownloadModalOpen(true);
  }, []);

  const openPortalModal = useCallback(() => {
    setPortalModalLoaded(true);
    setPortalModalOpen(true);
  }, []);

  const openAdminModal = useCallback(() => {
    setAdminModalLoaded(true);
    setAdminModalOpen(true);
  }, []);

  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 180,
    damping: 30,
    restDelta: 0.001,
  });

  const navigate = useCallback(
    (page: PageId) => {
      if (page === activePage) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      setActivePage(page);
      setScrollSection(page);
      if (window.location.hash !== `#${page}`) {
        window.history.pushState(null, '', `#${page}`);
      }
      window.scrollTo({ top: 0, behavior: 'auto' });
    },
    [activePage],
  );

  useEffect(() => {
    const onRouteChange = () => {
      const next = readHashPage();
      setActivePage(next);
      setScrollSection(next);
      window.scrollTo({ top: 0, behavior: 'auto' });
    };
    window.addEventListener('hashchange', onRouteChange);
    window.addEventListener('popstate', onRouteChange);
    return () => {
      window.removeEventListener('hashchange', onRouteChange);
      window.removeEventListener('popstate', onRouteChange);
    };
  }, []);

  // Live Scroll-Spy on Home so the top Navbar pill glides automatically across Home -> Features -> About
  useEffect(() => {
    if (activePage !== 'home') {
      setScrollSection(activePage);
      return;
    }

    let rafId = 0;
    const sectionOrder: Array<{ id: string; page: PageId }> = [
      { id: 'home-hero', page: 'home' },
      { id: 'home-features', page: 'features' },
      { id: 'home-about', page: 'about' },
    ];

    const syncActiveSection = () => {
      rafId = 0;
      const triggerY = Math.min(window.innerHeight * 0.38, 280);
      let current: PageId = 'home';

      for (const item of sectionOrder) {
        const el = document.getElementById(item.id);
        if (!el) continue;
        if (el.getBoundingClientRect().top <= triggerY) {
          current = item.page;
        }
      }

      if (
        window.scrollY > 120 &&
        window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 40
      ) {
        current = 'about';
      }

      setScrollSection((prev) => (prev === current ? prev : current));
    };

    const handleScroll = () => {
      if (!rafId) {
        rafId = requestAnimationFrame(syncActiveSection);
      }
    };

    syncActiveSection();
    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('resize', handleScroll, { passive: true });

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', handleScroll);
    };
  }, [activePage, launchReady]);

  useEffect(() => {
    wakeScrollTasks();
    const timer = window.setTimeout(wakeScrollTasks, 220);
    return () => window.clearTimeout(timer);
  }, [activePage, launchReady]);

  // As soon as 1st page finishes loading (Desktop: full 1st page; Mobile: text + mobile 3D),
  // automatically start loading Features & About below without waiting for scroll
  useEffect(() => {
    if (!launchReady) return;

    let t1 = 0;
    let t2 = 0;
    let fallbackTimer = 0;

    const startBelowSections = () => {
      void import('./components/FeaturesView');
      void import('./components/AboutView');
      void import('./components/PortalLinksModal');
      void import('./components/AdminModal');
      t1 = window.setTimeout(() => setFeaturesLoadReady(true), 40);
      t2 = window.setTimeout(() => setAboutLoadReady(true), 240);
    };

    if (firstPageLoaded) {
      startBelowSections();
    } else {
      fallbackTimer = window.setTimeout(() => {
        setFirstPageLoaded(true);
      }, 2200);
    }

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(fallbackTimer);
    };
  }, [launchReady, firstPageLoaded]);

  useEffect(() => {
    const onScrollTopToggle = () => {
      const next = window.scrollY > 420;
      setShowBackToTop((prev) => (prev === next ? prev : next));
    };
    onScrollTopToggle();
    window.addEventListener('scroll', onScrollTopToggle, { passive: true });
    return () => window.removeEventListener('scroll', onScrollTopToggle);
  }, []);

  const navActivePage: PageId = activePage === 'home' ? scrollSection : activePage;

  return (
    <div className="relative min-h-screen flex flex-col bg-[#FBFAFE] text-[#0F172A]">
      {/* Scroll-independent GPU Live Studio Background */}
      <LiveBackground />

      {/* Fast 60fps Studio Launch Curtain */}
      <AnimatePresence>
        {showSplash && <LaunchSplash onComplete={handleSplashComplete} />}
      </AnimatePresence>

      {/* Subtle 2.5px Studio Scroll Progress Bar */}
      <motion.div
        aria-hidden="true"
        style={{
          scaleX,
          background: 'linear-gradient(90deg, var(--nb-accent), var(--nb-accent-2))',
        }}
        className="fixed top-0 left-0 right-0 z-50 h-[2.5px] origin-left pointer-events-none"
      />

      <Navbar
        activePage={navActivePage}
        onNavigate={navigate}
        launchReady={launchReady}
      />

      <main className="relative z-10 flex-1 flex flex-col justify-center">
        <AppErrorBoundary>
          <AnimatePresence mode="wait">
          <motion.div
            key={activePage}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="w-full"
          >
            {activePage === 'home' && (
              <div className="w-full">
                <div id="home-hero">
                  <HomeView
                    launchReady={launchReady}
                    onNavigate={navigate}
                    onOpenAndroidDownload={() => openDownloadModal('android')}
                    onOpenWindowsDownload={() => openDownloadModal('windows')}
                    onOpenPortals={openPortalModal}
                    onFirstPageLoaded={handleFirstPageLoaded}
                  />
                </div>

                {launchReady && (
                  <>
                    <DeferredSection
                      id="home-features"
                      className="border-t border-slate-200/75 bg-transparent"
                      minHeightClass="min-h-[680px]"
                      eager={featuresLoadReady}
                    >
                      <FeaturesView
                        launchReady={launchReady}
                        eagerLoad={featuresLoadReady}
                        asSection
                      />
                    </DeferredSection>

                    <DeferredSection
                      id="home-about"
                      className="border-t border-slate-200/75 bg-transparent"
                      minHeightClass="min-h-[680px]"
                      eager={aboutLoadReady}
                    >
                      <AboutView
                        launchReady={launchReady}
                        eagerLoad={aboutLoadReady}
                        asSection
                      />
                    </DeferredSection>
                  </>
                )}
              </div>
            )}

            {activePage === 'features' && (
              <Suspense fallback={null}>
                <FeaturesView launchReady={launchReady} />
              </Suspense>
            )}

            {activePage === 'about' && (
              <Suspense fallback={null}>
                <AboutView launchReady={launchReady} />
              </Suspense>
            )}
          </motion.div>
          </AnimatePresence>
        </AppErrorBoundary>
      </main>

      <Footer
        activePage={navActivePage}
        onNavigate={navigate}
        onOpenDownload={openDownloadModal}
        onOpenAdmin={openAdminModal}
      />

      <DownloadModal
        open={downloadModalOpen}
        target={downloadTarget}
        onClose={() => setDownloadModalOpen(false)}
      />

      {portalModalLoaded && (
        <Suspense fallback={null}>
          <PortalLinksModal
            open={portalModalOpen}
            onClose={() => setPortalModalOpen(false)}
          />
        </Suspense>
      )}

      {adminModalLoaded && (
        <Suspense fallback={null}>
          <AdminModal
            open={adminModalOpen}
            onClose={() => setAdminModalOpen(false)}
          />
        </Suspense>
      )}

      {/* Floating Back-to-Top Quick Action */}
      <AnimatePresence>
        {launchReady && showBackToTop && (
          <motion.button
            type="button"
            initial={{ opacity: 0, scale: 0.85, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.85, y: 12 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.94 }}
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            aria-label="Scroll back to top"
            className="fixed bottom-5 right-5 sm:bottom-7 sm:right-7 z-30 flex h-11 w-11 items-center justify-center rounded-full bg-[#111827] text-white border border-white/15 shadow-[0_14px_30px_-8px_rgba(15,23,42,0.45)] hover:bg-[#1E293B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5] focus-visible:ring-offset-2 cursor-pointer"
          >
            <ArrowUp className="h-4 w-4 stroke-[2.4]" />
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}
