import { Link } from 'react-router-dom';
import { BrandLogo } from '../common/BrandLogo.jsx';

export function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="no-print border-t border-slate-200 bg-white transition-colors dark:border-slate-800 dark:bg-slate-900">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
          <div>
            <BrandLogo showSubtitle />
            <p className="mt-2.5 max-w-md text-sm text-slate-500 dark:text-slate-400">
              An independent educational certificate verification platform built with original
              branding and verifiable credential identifiers.
            </p>
          </div>

          <nav aria-label="Footer Navigation" className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <Link
              to="/verify"
              className="text-sm font-medium text-slate-600 transition hover:text-blue-600 dark:text-slate-300 dark:hover:text-blue-400"
            >
              Verify
            </Link>
            <Link
              to="/about"
              className="text-sm font-medium text-slate-600 transition hover:text-blue-600 dark:text-slate-300 dark:hover:text-blue-400"
            >
              About
            </Link>
            <Link
              to="/contact"
              className="text-sm font-medium text-slate-600 transition hover:text-blue-600 dark:text-slate-300 dark:hover:text-blue-400"
            >
              Contact
            </Link>
            <Link
              to="/privacy"
              className="text-sm font-medium text-slate-600 transition hover:text-blue-600 dark:text-slate-300 dark:hover:text-blue-400"
            >
              Privacy
            </Link>
            <Link
              to="/terms"
              className="text-sm font-medium text-slate-600 transition hover:text-blue-600 dark:text-slate-300 dark:hover:text-blue-400"
            >
              Terms
            </Link>
          </nav>
        </div>

        <div className="mt-8 flex flex-col justify-between gap-3 border-t border-slate-100 pt-6 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400 sm:flex-row sm:items-center">
          <p>&copy; {currentYear} CertVerify Educational Project. All demonstration records are fictional.</p>
          <p>Independent verification platform — not affiliated with any third-party MOOC provider.</p>
        </div>
      </div>
    </footer>
  );
}
