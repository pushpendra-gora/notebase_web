export type PageId = 'home' | 'features' | 'download' | 'about';
export type ApkTarget = 'student' | 'coordinator';
export type AdminTarget = 'admin' | 'windows-admin';
export type WindowsTarget = 'windows-student' | 'windows-coordinator' | 'windows-admin';
export type DownloadModalTarget = 'android' | 'windows' | ApkTarget | WindowsTarget | AdminTarget;

export const NOTEBASE_CONFIG = {
  appName: 'NoteBase',
  tagline: 'Your Smart Study Companion',
  creatorName: 'Pushpendra Gora',
  contactPhone: '9983977655',
  contactEmail: 'pushpendragora88@gmail.com',
  logoPath: '/notebase-icon.png',
  webAppUrl: 'https://notebase-sigma.vercel.app/',
  coordinatorPortalUrl: 'https://notebase-sigma.vercel.app/coordinator',
  version: 'Latest',
  fileSize: '1.56 MB',
  minAndroid: 'Android 10+',
  packageName: 'NoteBase-Student.apk',
  // Hosted directly on Cloudflare Pages static CDN (unlimited free bandwidth)
  apkDownloadUrl: '/apk/NoteBase-Student.apk',
  coordinatorApk: {
    appName: 'NoteBase Coordinator',
    version: 'Latest',
    fileSize: '1.56 MB',
    minAndroid: 'Android 10+',
    packageName: 'NoteBase-Coordinator.apk',
    apkDownloadUrl: '/apk/NoteBase-Coordinator.apk',
  },
  adminApk: {
    appName: 'NoteBase Admin',
    version: 'Latest',
    fileSize: '1.56 MB',
    minAndroid: 'Android 10+',
    packageName: 'NoteBase-Admin.apk',
    apkDownloadUrl: '/apk/NoteBase-Admin.apk',
  },
  windowsExe: {
    student: {
      appName: 'NoteBase Student',
      version: 'Latest',
      fileSize: '102 KB',
      minOs: 'Windows 10+',
      packageName: 'NoteBase-Student-Setup.exe',
      downloadUrl: '/exe/NoteBase-Student-Setup.exe',
    },
    coordinator: {
      appName: 'NoteBase Coordinator',
      version: 'Latest',
      fileSize: '102 KB',
      minOs: 'Windows 10+',
      packageName: 'NoteBase-Coordinator-Setup.exe',
      downloadUrl: '/exe/NoteBase-Coordinator-Setup.exe',
    },
    admin: {
      appName: 'NoteBase Admin',
      version: 'Latest',
      fileSize: '102 KB',
      minOs: 'Windows 10+',
      packageName: 'NoteBase-Admin-Setup.exe',
      downloadUrl: '/exe/NoteBase-Admin-Setup.exe',
    },
  },
} as const;

export interface FeatureItem {
  id: string;
  title: string;
  description: string;
  iconKey: 'notes' | 'pyqs' | 'syllabus' | 'resources' | 'offline' | 'safe';
}

export const FEATURES_LIST: FeatureItem[] = [
  {
    id: 'finder',
    title: 'Quick 4-Step Finder',
    description:
      'Pick your Year, Branch or Group, Semester, and Type to open Notes, PYQs, Lab Manual, or Lectures in seconds — no account or login needed.',
    iconKey: 'notes',
  },
  {
    id: 'preview',
    title: 'Smooth Built-In Reader',
    description:
      'Read PDFs smoothly with pinch-to-zoom, open clear image notes, and watch topic-wise YouTube lectures right inside the app.',
    iconKey: 'pyqs',
  },
  {
    id: 'offline',
    title: 'Works Offline Anytime',
    description:
      'Notes and PDFs you open are saved automatically on your phone so you can keep studying even without an internet connection.',
    iconKey: 'offline',
  },
  {
    id: 'branches',
    title: 'All Years & Branches',
    description:
      'Organized subject-wise material covering 1st Year (ABCD & EFGH groups) and 2nd to 4th Year across 7 engineering branches.',
    iconKey: 'syllabus',
  },
  {
    id: 'downloads',
    title: 'One-Tap Downloads',
    description:
      'Save any note, previous year paper, or lab manual straight to your device in a single tap whenever you need it for revision.',
    iconKey: 'resources',
  },
  {
    id: 'safe',
    title: 'Ad-Free & Request Notes',
    description:
      'Enjoy a clean, distraction-free study experience and quickly report broken links or request missing notes right from the app.',
    iconKey: 'safe',
  },
];

export const ENGINEERING_BRANCHES = [
  'CSE (AI&ML)',
  'Electronics & Communication',
  'Electrical Engineering',
  'Mechanical Engineering',
  'Civil Engineering',
  'Chemical Engineering',
  'Petroleum Engineering',
] as const;

export const FIRST_YEAR_GROUPS = ['ABCD Group', 'EFGH Group'] as const;

export const PLATFORM_SPECS = [
  { label: 'Years Covered', value: '1st to 4th Year (Sem 1–8)' },
  { label: 'Study Material', value: 'Notes · PYQs · Lab Manual · Lectures' },
  { label: 'Student Access', value: '100% Free · No Login Needed' },
  { label: 'Offline Reading', value: 'Save & Revise Anytime' },
] as const;

export const INSTALLATION_STEPS = [
  {
    step: 1,
    title: 'Download the APK',
    subtitle: 'Click the Download button',
  },
  {
    step: 2,
    title: 'Enable Unknown Sources',
    subtitle: 'Allow install from browser',
  },
  {
    step: 3,
    title: 'Install & Open',
    subtitle: 'Complete installation and start studying!',
  },
] as const;
