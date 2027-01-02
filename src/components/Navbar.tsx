import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Menu, Palette, X } from 'lucide-react';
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
  { id: 'about', label: 'About' },
];

export function Navbar({
  activePage,
  onNavigate,
  launchReady = true,
}: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [themeMenuOpen, setThemeMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [hiddenOnScroll, setHiddenOnScroll] = useState(false);
  const themePickerRef = useRef<HTMLDivElement>(null);
  const lastScrollYRef = useRef(0);
  const { theme, setTheme, cycleTheme, currentTheme } = useTheme();

  useEffect(() => {
    if (!themeMenuOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (themePickerRef.current && !themePickerRef.current.contains(e.target as Node)) {
        setThemeMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setThemeMenuOpen(false);
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [themeMenuOpen]);

  useEffect(() => {
    lastScrollYRef.current = window.scrollY;
    const onScroll = () => {
      const currentY = Math.max(0, window.scrollY);
      setScrolled(currentY > 12);

      const delta = currentY - lastScrollYRef.current;
      if (currentY <= 8) {
        setHiddenOnScroll(false);
        lastScrollYRef.current = currentY;
        return;
      }

      if (delta >= 2) {
        setHiddenOnScroll(true);
        lastScrollYRef.current = currentY;
      } else if (delta <= -3) {
        setHiddenOnScroll(false);
        lastScrollYRef.current = currentY;
      }
    };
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

  const isNavbarHidden = hiddenOnScroll && !mobileOpen && !themeMenuOpen;

  return (
    <motion.header
      initial={{ opacity: 0, y: -10 }}
      animate={
        !launchReady
          ? { opacity: 0, y: -10 }
          : isNavbarHidden
            ? { opacity: 0, y: '-100%' }
            : { opacity: 1, y: 0 }
      }
      transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
      style={{ pointerEvents: isNavbarHidden ? 'none' : 'auto' }}
      className={`sticky top-0 z-40 border-b backdrop-blur-md transition-[background-color,box-shadow,border-color] duration-200 ${
        scrolled
          ? 'bg-white/85 border-slate-200/90 shadow-[0_12px_32px_-16px_rgba(15,23,42,0.18)]'
          : 'bg-white/85 border-slate-200/70'
      }`}
    >
      <div className="mx-auto grid h-[66px] sm:h-[74px] max-w-7xl grid-cols-2 md:grid-cols-3 items-center px-5 sm:px-8 lg:px-10 xl:px-12">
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

        {/* Right: 8-Theme Switcher (1-Click Cycle + Palette Popover) & Mobile Drawer Toggle */}
        <div className="flex items-center justify-end gap-2">
          <div ref={themePickerRef} className="relative flex items-center">
            <div className="inline-flex items-center rounded-full bg-slate-100/80 p-0.5 border border-slate-200/80 shadow-2xs">
              <motion.button
                type="button"
                whileTap={{ scale: 0.94 }}
                onClick={cycleTheme}
                title={`Switch theme (Current: ${currentTheme.label})`}
                aria-label={`Cycle theme, current theme is ${currentTheme.label}`}
                className="group nb-btn-sheen inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold text-[#0F172A] transition-colors duration-200 hover:bg-white cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5]"
              >
                <Palette className="h-3.5 w-3.5 shrink-0 text-[#4F46E5] transition-transform duration-300 group-hover:rotate-12" />
                <span
                  style={{ backgroundColor: currentTheme.dotColor }}
                  className="h-2.5 w-2.5 rounded-full ring-2 ring-white shadow-2xs shrink-0"
                  aria-hidden="true"
                />
                <span className="hidden sm:inline-block min-w-[52px] text-left">
                  {currentTheme.label}
                </span>
              </motion.button>

              <button
                type="button"
                onClick={() => setThemeMenuOpen((prev) => !prev)}
                aria-label="Open theme selector"
                aria-expanded={themeMenuOpen}
                className="flex h-6 w-6 items-center justify-center rounded-full text-slate-500 hover:bg-white hover:text-[#0F172A] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5]"
              >
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform duration-200 ${
                    themeMenuOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>
            </div>

            <AnimatePresence>
              {themeMenuOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 8, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 6, scale: 0.96 }}
                  transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                  role="menu"
                  aria-label="Choose website theme"
                  className="absolute right-0 top-full mt-2 z-50 w-56 rounded-2xl bg-white p-2 border border-slate-200/85 shadow-[0_20px_44px_-12px_rgba(15,23,42,0.22)]"
                >
                  <p className="px-2 pt-1 pb-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500">
                    Themes ({THEME_OPTIONS.length})
                  </p>
                  <div className="grid grid-cols-2 gap-1">
                    {THEME_OPTIONS.map((opt) => {
                      const isSelected = opt.id === theme;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          role="menuitemradio"
                          aria-checked={isSelected}
                          onClick={() => {
                            setTheme(opt.id);
                            setThemeMenuOpen(false);
                          }}
                          className={`flex items-center justify-between gap-1.5 rounded-xl px-2.5 py-2 text-xs font-semibold transition-all cursor-pointer ${
                            isSelected
                              ? 'bg-slate-100 text-[#0F172A] ring-1 ring-slate-200/90'
                              : 'text-slate-600 hover:bg-slate-50 hover:text-[#0F172A]'
                          }`}
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <span
                              style={{ backgroundColor: opt.dotColor }}
                              className="h-2.5 w-2.5 rounded-full shrink-0 shadow-2xs"
                            />
                            <span className="truncate">{opt.label}</span>
                          </span>
                          {isSelected && (
                            <Check className="h-3.5 w-3.5 shrink-0 text-[#4F46E5]" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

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
