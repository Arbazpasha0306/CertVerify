import { AlertTriangle, Clock, ShieldOff } from 'lucide-react';

/**
 * Calm, distinct status animations rendered only after server confirmation:
 * - valid: emerald ripple + drawn SVG checkmark
 * - expired: calm amber clock fade-in
 * - revoked: calm rose shield-off nudge
 * - notFound: calm rose alert X nudge
 * - partial: calm amber warning fade-in
 */
export function StatusMotionIcon({ variant = 'valid', size = 'lg' }) {
  const boxSize = size === 'md' ? 'h-12 w-12 rounded-2xl' : 'h-14 w-14 rounded-2xl';
  const iconSize = size === 'md' ? 'h-6 w-6' : 'h-8 w-8';

  if (variant === 'valid') {
    return (
      <div className="relative flex shrink-0 items-center justify-center">
        <span
          aria-hidden="true"
          className={`cv-status-ripple absolute inset-0 bg-emerald-400/35 dark:bg-emerald-500/30 ${boxSize}`}
        />
        <div
          className={`cv-status-pop relative flex items-center justify-center bg-emerald-600 text-white shadow-md shadow-emerald-600/20 ${boxSize}`}
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            className={iconSize}
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="9.5" stroke="currentColor" strokeOpacity="0.3" strokeWidth="1.75" />
            <path
              d="M7.5 12.5L10.6 15.6L16.8 9.2"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="cv-check-draw"
            />
          </svg>
        </div>
      </div>
    );
  }

  if (variant === 'expired') {
    return (
      <div
        className={`cv-calm-warn flex shrink-0 items-center justify-center bg-amber-100 text-amber-700 ring-1 ring-amber-200 dark:bg-amber-950/70 dark:text-amber-300 dark:ring-amber-800/70 ${boxSize}`}
      >
        <Clock className={iconSize} aria-hidden="true" />
      </div>
    );
  }

  if (variant === 'revoked') {
    return (
      <div
        className={`cv-calm-nudge flex shrink-0 items-center justify-center bg-rose-100 text-rose-700 ring-1 ring-rose-200 dark:bg-rose-950/70 dark:text-rose-300 dark:ring-rose-800/70 ${boxSize}`}
      >
        <ShieldOff className={iconSize} aria-hidden="true" />
      </div>
    );
  }

  if (variant === 'partial') {
    return (
      <div
        className={`cv-calm-warn flex shrink-0 items-center justify-center bg-amber-600 text-white shadow-sm ${boxSize}`}
      >
        <AlertTriangle className={iconSize} aria-hidden="true" />
      </div>
    );
  }

  // Calm, distinct Not Found icon animation
  return (
    <div
      className={`cv-calm-nudge flex shrink-0 items-center justify-center bg-rose-50 text-rose-600 ring-1 ring-rose-200 dark:bg-rose-950/60 dark:text-rose-400 dark:ring-rose-800/70 ${boxSize}`}
    >
      <svg viewBox="0 0 24 24" fill="none" className={iconSize} aria-hidden="true">
        <circle cx="12" cy="12" r="9.5" stroke="currentColor" strokeOpacity="0.35" strokeWidth="1.75" />
        <path
          d="M9 9L15 15M15 9L9 15"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          className="cv-check-draw"
        />
      </svg>
    </div>
  );
}
