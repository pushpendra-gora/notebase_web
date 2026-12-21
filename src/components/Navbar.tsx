import { useEffect, useState } from 'react';
import { Menu, Palette, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { NOTEBASE_CONFIG, PageId } from '../config/notebaseConfig';
import { THEME_OPTIONS, useTheme } from '../hooks/useTheme';
import { BrandLogo } from './BrandLogo';

interface NavbarProps {
  activePage: PageId;
  onNavigate: (page: PageId) => void;
  launchReady?: boolean;
}

const NAV_ITEMS: Array<{ id: PageId; label: string }> = [
  { id: 'home', label: 'Home' },
  { id: 'features', label: 'Features' },
  { id: 'download', label: 'Download' },
  { id: 'about', label: 'About' },
];

export function Navbar({
  activePage,
  onNavigate,
  launchReady = true,
}: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { theme, cycleTheme, currentTheme } = useTheme();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    const onResize = () => {
      if (window.innerWidth >= 768) setMobileOpen(false);
    };
    const onRouteChange = () => setMobileOpen(false);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', onResize, { passive: true });
    window.addEventListener('hashchange', onRouteChange);
    window.addEventListener('popstate', onRouteChange);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('hashchange', onRouteChange);
      window.removeEventListener('popstate', onRouteChange);
    };
  }, [mobileOpen]);

  const handleSelect = (page: PageId) => {
    onNavigate(page);
    setMobileOpen(false);
  };

  return (
    <motion.header
      initial={{ opacity: 0, y: -10 }}
      animate={launchReady ? { opacity: 1, y: 0 } : { opacity: 0, y: -10 }}
      transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
      className={`sticky top-0 z-40 border-b transition-[background-color,box-shadow,border-color] duration-200 ${
        scrolled
          ? 'bg-white border-slate-200/90 shadow-[0_10px_30px_-18px_rgba(15,23,42,0.16)]'
          : 'bg-white/95 border-slate-200/70'
      }`}
    >
      <div className="mx-auto grid h-[66px] sm:h-[74px] max-w-6xl grid-cols-2 md:grid-cols-3 items-center px-4 sm:px-8">
        {/* Left: Custom Logo + Solid Black NoteBase Wordmark */}
        <div className="flex items-center justify-start">
          <motion.button
            type="button"
            initial={{ opacity: 0, scale: 0.96 }}
            animate={launchReady ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.96 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            onClick={() => handleSelect('home')}
            className="flex items-center gap-2.5 shrink-0 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111827] rounded-xl cursor-pointer group"
          >
            <BrandLogo
              size="md"
              className="transition-transform duration-300 group-hover:scale-105 group-hover:-rotate-6"
            />
            <span className="font-display text-xl font-extrabold tracking-[-0.03em] text-[#0F172A]">
              {NOTEBASE_CONFIG.appName}
            </span>
          </motion.button>
        </div>

        {/* Center: Smooth Sliding Indicator Navigation */}
        <nav
          aria-label="Primary Navigation"
          className="hidden md:flex items-center justify-center gap-1 rounded-full bg-slate-100/80 p-1 border border-slate-200/70 justify-self-center"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activePage === item.id;
            return (
              <motion.button
                key={item.id}
                type="button"
                whileTap={{ scale: 0.96 }}
                onClick={() => handleSelect(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative px-4 py-1.5 rounded-full text-sm font-semibold transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111827] ${
                  isActive ? 'text-[#0F172A]' : 'text-slate-500 hover:text-[#0F172A]'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="navbar-active-indicator"
                    transition={{ type: 'spring', stiffness: 360, damping: 32 }}
                    className="absolute inset-0 rounded-full bg-white shadow-[0_2px_8px_-2px_rgba(15,23,42,0.12)] ring-1 ring-slate-200/80"
                  />
                )}
                <span className="relative z-10">{item.label}</span>
              </motion.button>
            );
          })}
        </nav>

        {/* Right: 4-Theme Toggle Pill & Mobile Drawer Toggle */}
        <div className="flex items-center justify-end gap-2">
          <motion.button
            type="button"
            whileTap={{ scale: 0.94 }}
            onClick={cycleTheme}
            title={`Switch theme (Current: ${currentTheme.label})`}
            aria-label={`Switch theme, current theme is ${currentTheme.label}`}
            className="group nb-btn-sheen inline-flex items-center gap-2 rounded-full bg-slate-100/80 px-3 py-1.5 text-xs font-semibold text-[#0F172A] border border-slate-200/80 shadow-2xs transition-all duration-200 hover:bg-white hover:border-indigo-200 hover:-translate-y-0.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5]"
          >
            <Palette className="h-3.5 w-3.5 shrink-0 text-[#4F46E5] transition-transform duration-300 group-hover:rotate-12" />
            <span className="hidden sm:inline-block min-w-[52px] text-left">
              {currentTheme.label}
            </span>
            <span className="flex items-center gap-1" aria-hidden="true">
              {THEME_OPTIONS.map((opt) => {
                const isSelected = opt.id === theme;
                return (
                  <span
                    key={opt.id}
                    style={{ backgroundColor: opt.dotColor }}
                    className={`rounded-full transition-all duration-200 ${
                      isSelected
                        ? 'h-2.5 w-2.5 ring-2 ring-white shadow-xs scale-110'
                        : 'h-1.5 w-1.5 opacity-45 group-hover:opacity-75'
                    }`}
                  />
                );
              })}
            </span>
          </motion.button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="flex md:hidden h-10 w-10 items-center justify-center rounded-xl text-[#0F172A] hover:bg-slate-100 transition-colors cursor-pointer"
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Animated Mobile Dropdown Navigation */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.nav
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            aria-label="Mobile Navigation"
            className="md:hidden overflow-hidden border-t border-slate-200/70 bg-white shadow-lg"
          >
            <div className="flex flex-col gap-1 px-5 py-4">
              {NAV_ITEMS.map((item) => {
                const isActive = activePage === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelect(item.id)}
                    aria-current={isActive ? 'page' : undefined}
                    className={`w-full text-left px-4 py-3 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-[#EFF6FF] text-[#2563EB]'
                        : 'text-slate-600 hover:bg-slate-50 hover:text-[#0F172A]'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </motion.header>
  );
}
