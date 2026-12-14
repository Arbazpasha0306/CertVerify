import { Link } from 'react-router-dom';
import { ArrowLeft, Search } from 'lucide-react';
import { StatusBadge } from '../common/StatusBadge.jsx';
import { StatusMotionIcon } from '../common/StatusMotionIcon.jsx';

export function NotFoundCard({ queriedId, errorMessage, onTryAnother }) {
  return (
    <div className="cv-enter rounded-3xl border border-rose-200 bg-white/95 p-8 text-center shadow-lg shadow-slate-200/50 backdrop-blur-sm dark:border-rose-900/70 dark:bg-slate-900/95 dark:shadow-black/30 sm:p-10">
      <div className="flex justify-center">
        <StatusMotionIcon variant="notFound" />
      </div>

      <div className="mt-4 flex justify-center">
        <StatusBadge variant="notFound">Verification Failed</StatusBadge>
      </div>

      <h2 className="mt-4 text-2xl font-extrabold text-slate-900 dark:text-white sm:text-3xl">
        Certificate Not Found
      </h2>

      <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-slate-600 dark:text-slate-300 sm:text-base">
        {errorMessage ||
          `We could not verify a certificate matching credential ID "${queriedId}". Please double-check the characters and hyphens, or contact the issuing organization.`}
      </p>

      {queriedId && (
        <div className="mt-5 inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-sm text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
          <span className="text-slate-500 dark:text-slate-400">Checked ID:</span>
          <code className="font-mono font-semibold text-slate-900 dark:text-white">{queriedId}</code>
        </div>
      )}

      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        {onTryAnother && (
          <button
            type="button"
            onClick={onTryAnother}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900"
          >
            <Search className="h-4 w-4" aria-hidden="true" />
            <span>Try Another ID</span>
          </button>
        )}
        <Link
          to="/"
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Return Home</span>
        </Link>
      </div>
    </div>
  );
}
