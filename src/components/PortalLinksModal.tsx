import { useEffect } from 'react';
import { ExternalLink, GraduationCap, ShieldCheck, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { NOTEBASE_CONFIG } from '../config/notebaseConfig';
import { BrandLogo } from './BrandLogo';

interface PortalLinksModalProps {
  open: boolean;
  onClose: () => void;
}

const PORTALS = [
  {
    id: 'student',
    title: 'Student Portal',
    subtitle: 'Notes, PYQs, Lab Manual & Video Lectures — free, no login',
    url: NOTEBASE_CONFIG.webAppUrl,
    Icon: GraduationCap,
  },
  {
    id: 'coordinator',
    title: 'Coordinator Portal',
    subtitle: 'Upload and manage subject notes, PYQs, lab manuals & lectures',
    url: NOTEBASE_CONFIG.coordinatorPortalUrl,
    Icon: ShieldCheck,
  },
] as const;

export function PortalLinksModal({ open, onClose }: PortalLinksModalProps) {
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKey);
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={onClose}
          role="dialog"
          aria-modal="true"
          aria-labelledby="portal-links-modal-title"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="relative w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-3xl bg-white p-5 sm:p-7 border border-slate-200/90 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={onClose}
              className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111827] transition-colors cursor-pointer"
              aria-label="Close portal links modal"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="flex items-center gap-4">
              <BrandLogo size="lg" />
              <div>
                <h2
                  id="portal-links-modal-title"
                  className="font-display text-xl font-bold text-[#0F172A]"
                >
                  {NOTEBASE_CONFIG.appName} Portal Links
                </h2>
                <p className="text-xs text-[#475569] mt-0.5">
                  Choose Student or Coordinator web portal
                </p>
              </div>
            </div>

            <div className="mt-5 flex flex-col gap-3">
              {PORTALS.map(({ id, title, subtitle, url, Icon }) => (
                <a
                  key={id}
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={onClose}
                  className="group nb-card-sheen flex items-start justify-between gap-3 rounded-2xl bg-[#F8FAFC] p-4 border border-slate-200/80 hover:bg-white hover:border-[#111827] hover:-translate-y-0.5 hover:shadow-md active:scale-[0.99] transition-all duration-200"
                >
                  <div className="relative z-10 flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white border border-slate-200/80 text-[#0F172A] group-hover:bg-[#111827] group-hover:text-white group-hover:border-[#111827] group-hover:scale-110 group-hover:-rotate-3 transition-all duration-200">
                      <Icon className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-[#0F172A]">{title}</p>
                      <p className="mt-0.5 text-xs text-[#475569] leading-relaxed">
                        {subtitle}
                      </p>
                    </div>
                  </div>
                  <ExternalLink className="relative z-10 h-4 w-4 shrink-0 text-slate-400 group-hover:text-[#0F172A] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 mt-1 transition-all duration-200" />
                </a>
              ))}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
