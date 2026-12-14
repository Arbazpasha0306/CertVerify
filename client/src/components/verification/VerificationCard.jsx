import { useState } from 'react';
import {
  Award,
  Building2,
  Calendar,
  Check,
  Clock,
  Copy,
  Download,
  ExternalLink,
  FileBadge2,
  Hash,
  LayoutList,
  Printer,
  Share2,
  ShieldCheck,
  User,
} from 'lucide-react';
import { StatusBadge } from '../common/StatusBadge.jsx';
import { StatusMotionIcon } from '../common/StatusMotionIcon.jsx';
import { useToast } from '../../context/ToastContext.jsx';

function formatDate(dateString) {
  if (!dateString) return 'N/A';
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return String(dateString);
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

function formatVerificationTimestamp(isoString) {
  if (!isoString) return 'Just now';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return String(isoString);
  return date.toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZoneName: 'short',
  });
}

function buildLinkedInCertUrl(certificate) {
  const params = new URLSearchParams({
    startTask: 'CERTIFICATION_NAME',
    name: certificate.certificate_name || '',
    organizationName: certificate.issuing_organization || '',
    certId: certificate.credential_id || '',
    certUrl: certificate.verification_url || window.location.href,
  });

  if (certificate.completion_date) {
    const parsed = new Date(certificate.completion_date);
    if (!Number.isNaN(parsed.getTime())) {
      params.set('issueYear', String(parsed.getUTCFullYear()));
      params.set('issueMonth', String(parsed.getUTCMonth() + 1));
    }
  }

  return `https://www.linkedin.com/profile/add?${params.toString()}`;
}

export function VerificationCard({ certificate, verifiedAt }) {
  const [viewMode, setViewMode] = useState('record');
  const [copiedId, setCopiedId] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const { showToast } = useToast();

  const handleDownloadPdf = async () => {
    const { downloadVerificationPdf } = await import('../../utils/pdfGenerator.js');
    downloadVerificationPdf(certificate, verifiedAt);
    showToast(`Downloaded verification PDF for ${certificate.credential_id}`);
  };

  const handleCopyId = async () => {
    try {
      await navigator.clipboard.writeText(certificate.credential_id);
      setCopiedId(true);
      showToast(`Copied credential ID ${certificate.credential_id}`);
      setTimeout(() => setCopiedId(false), 2000);
    } catch {
      showToast('Clipboard access unavailable', 'error');
    }
  };

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(certificate.verification_url);
      setCopiedUrl(true);
      showToast('Copied verification URL to clipboard');
      setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      showToast('Clipboard access unavailable', 'error');
    }
  };

  const handleShare = async () => {
    const shareUrl = certificate.verification_url || window.location.href;
    const shareText = `Verified Credential: ${certificate.certificate_name} awarded to ${certificate.recipient_name} (${certificate.credential_id})`;

    if (navigator.share) {
      try {
        await navigator.share({
          title: `${certificate.certificate_name} — CertVerify`,
          text: shareText,
          url: shareUrl,
        });
        return;
      } catch {
        // User cancelled or share failed; fall back to clipboard
      }
    }

    try {
      await navigator.clipboard.writeText(`${shareText}\n${shareUrl}`);
      showToast('Copied shareable verification summary to clipboard');
    } catch {
      showToast('Unable to share right now', 'error');
    }
  };

  const skills =
    Array.isArray(certificate.skillsList) && certificate.skillsList.length > 0
      ? certificate.skillsList
      : String(certificate.skills || '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);

  const statusKey =
    certificate?.status === 'revoked'
      ? 'revoked'
      : certificate?.status === 'expired'
        ? 'expired'
        : 'valid';

  return (
    <article className="print-card cv-enter overflow-hidden rounded-3xl border border-slate-200 bg-white/95 shadow-lg shadow-slate-200/60 backdrop-blur-sm dark:border-slate-800 dark:bg-slate-900/95 dark:shadow-black/30">
      {/* Verification Status Header */}
      <div className="border-b border-emerald-200/80 bg-gradient-to-r from-emerald-50 via-teal-50/70 to-white px-6 py-6 dark:border-emerald-900/60 dark:from-emerald-950/50 dark:via-teal-950/30 dark:to-slate-900 sm:px-8">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div className="flex items-start gap-4">
            <StatusMotionIcon variant={statusKey} />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-extrabold text-slate-900 dark:text-white sm:text-2xl">
                  Certificate Verified
                </h2>
                <StatusBadge variant="verified">Authentic Record</StatusBadge>
                {certificate.is_demo_data && (
                  <StatusBadge variant="demo">Demonstration Data</StatusBadge>
                )}
              </div>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                This credential was matched against the CertVerify registry on{' '}
                <span className="font-semibold text-slate-800 dark:text-white">
                  {formatVerificationTimestamp(verifiedAt)}
                </span>
                .
              </p>
            </div>
          </div>

          <div className="no-print flex shrink-0 flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadPdf}
              className="inline-flex min-h-[42px] whitespace-nowrap items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:from-blue-700 hover:to-indigo-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>Download PDF</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex min-h-[42px] whitespace-nowrap items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Printer className="h-4 w-4" aria-hidden="true" />
              <span>Print</span>
            </button>
            <button
              type="button"
              onClick={handleShare}
              aria-label="Share verification"
              className="inline-flex min-h-[42px] whitespace-nowrap items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Share2 className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Share</span>
            </button>
          </div>
        </div>

        {/* View Toggle Bar */}
        <div className="no-print mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-emerald-200/60 pt-4 dark:border-emerald-900/40">
          <div
            role="tablist"
            aria-label="Credential display mode"
            className="inline-flex rounded-xl border border-slate-200/90 bg-white/80 p-1 dark:border-slate-700 dark:bg-slate-800/80"
          >
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'record'}
              onClick={() => setViewMode('record')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                viewMode === 'record'
                  ? 'bg-slate-900 text-white shadow-sm dark:bg-blue-600'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              <LayoutList className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Registry Record</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'diploma'}
              onClick={() => setViewMode('diploma')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                viewMode === 'diploma'
                  ? 'bg-slate-900 text-white shadow-sm dark:bg-blue-600'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              <FileBadge2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Certificate Preview</span>
            </button>
          </div>

          <a
            href={buildLinkedInCertUrl(certificate)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50/80 px-3 py-1.5 text-xs font-semibold text-blue-700 transition hover:bg-blue-100 dark:border-blue-800/80 dark:bg-blue-950/60 dark:text-blue-300 dark:hover:bg-blue-900/60"
          >
            <span>Add to LinkedIn Profile</span>
            <ExternalLink className="h-3 w-3" aria-hidden="true" />
          </a>
        </div>
      </div>

      {viewMode === 'diploma' ? (
        /* Authentic Framable Certificate Preview */
        <div className="p-5 sm:p-8">
          <div className="bg-diploma-pattern relative overflow-hidden rounded-2xl border-2 border-slate-300 bg-white p-6 text-slate-900 shadow-inner dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 sm:p-10">
            <div className="pointer-events-none absolute inset-3 rounded-xl border border-blue-600/20 dark:border-blue-400/20" />
            <div className="relative flex flex-col items-center text-center">
              <div className="flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1 text-xs font-bold uppercase tracking-widest text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                <span>Verified Digital Credential</span>
              </div>

              <p className="mt-6 text-xs font-semibold uppercase tracking-[0.22em] text-slate-500 dark:text-slate-400">
                {certificate.issuing_organization}
              </p>

              <p className="mt-4 text-sm font-medium text-slate-600 dark:text-slate-300">
                This certifies that
              </p>

              <h3 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-4xl">
                {certificate.recipient_name}
              </h3>

              <div className="mt-3 h-0.5 w-24 rounded-full bg-gradient-to-r from-blue-600 to-emerald-500" />

              <p className="mt-5 text-sm font-medium text-slate-600 dark:text-slate-300">
                has successfully fulfilled the requirements for
              </p>

              <p className="mt-2 max-w-2xl text-xl font-extrabold text-blue-700 dark:text-blue-400 sm:text-2xl">
                {certificate.certificate_name}
              </p>

              <p className="mt-4 max-w-xl text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                {certificate.description}
              </p>

              {skills.length > 0 && (
                <div className="mt-6 flex flex-wrap justify-center gap-2">
                  {skills.map((skill, idx) => (
                    <span
                      key={`${skill}-${idx}`}
                      className="rounded-full border border-slate-200 bg-white/90 px-3 py-1 text-xs font-semibold text-slate-700 shadow-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              )}

              <div className="mt-10 grid w-full max-w-2xl grid-cols-1 gap-6 border-t border-slate-200 pt-6 dark:border-slate-800 sm:grid-cols-3">
                <div className="text-center sm:text-left">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Completion Date
                  </p>
                  <p className="mt-1 text-sm font-bold text-slate-900 dark:text-white">
                    {formatDate(certificate.completion_date)}
                  </p>
                </div>

                <div className="flex flex-col items-center justify-center">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-emerald-500/40 bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
                    <Award className="h-6 w-6" aria-hidden="true" />
                  </div>
                  <span className="mt-1 text-[10px] font-bold uppercase tracking-widest text-emerald-700 dark:text-emerald-400">
                    Registry Sealed
                  </span>
                </div>

                <div className="text-center sm:text-right">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Credential ID
                  </p>
                  <p className="mt-1 font-mono text-sm font-bold text-blue-700 dark:text-blue-400">
                    {certificate.credential_id}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* Main Credential Summary */
        <div className="p-6 sm:p-8">
          <div className="flex flex-col justify-between gap-6 border-b border-slate-100 pb-6 dark:border-slate-800 lg:flex-row lg:items-start">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                <Award className="h-4 w-4" aria-hidden="true" />
                <span>Issued Certificate</span>
              </div>
              <h3 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
                {certificate.certificate_name}
              </h3>
              <p className="mt-2 text-base text-slate-600 dark:text-slate-300">
                Awarded to{' '}
                <span className="font-bold text-slate-900 dark:text-white">
                  {certificate.recipient_name}
                </span>
              </p>
            </div>

            {/* Official Seal Visual */}
            <div className="flex shrink-0 items-center gap-3 rounded-2xl border border-blue-100 bg-blue-50/60 px-4 py-3 dark:border-blue-900/60 dark:bg-blue-950/40">
              <ShieldCheck className="h-8 w-8 text-blue-600 dark:text-blue-400" aria-hidden="true" />
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Credential ID
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-base font-bold text-slate-900 dark:text-white">
                    {certificate.credential_id}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyId}
                    aria-label="Copy credential ID"
                    className="no-print inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition hover:bg-blue-100 hover:text-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:text-slate-400 dark:hover:bg-blue-900/60 dark:hover:text-blue-300"
                  >
                    {copiedId ? (
                      <Check className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <Copy className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Metadata Grid */}
          <dl className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/50">
              <dt className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <User className="h-4 w-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                <span>Recipient Name</span>
              </dt>
              <dd className="mt-1.5 text-sm font-semibold text-slate-900 dark:text-white">
                {certificate.recipient_name}
              </dd>
            </div>

            <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/50">
              <dt className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <Building2 className="h-4 w-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                <span>Issuing Organization</span>
              </dt>
              <dd className="mt-1.5 text-sm font-semibold text-slate-900 dark:text-white">
                {certificate.issuing_organization}
              </dd>
            </div>

            <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/50">
              <dt className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <Calendar className="h-4 w-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                <span>Completion Date</span>
              </dt>
              <dd className="mt-1.5 text-sm font-semibold text-slate-900 dark:text-white">
                {formatDate(certificate.completion_date)}
              </dd>
            </div>

            <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/50">
              <dt className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <Clock className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                <span>Verification Date</span>
              </dt>
              <dd className="mt-1.5 text-sm font-semibold text-slate-900 dark:text-white">
                {formatVerificationTimestamp(verifiedAt)}
              </dd>
            </div>
          </dl>

          {/* Description & Skills */}
          <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-3">
            <div className="lg:col-span-2">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Description &amp; Scope
              </h4>
              <p className="mt-2.5 leading-relaxed text-slate-700 dark:text-slate-300">
                {certificate.description}
              </p>
            </div>

            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Verified Skills
              </h4>
              <div className="mt-3 flex flex-wrap gap-2">
                {skills.map((skill, index) => (
                  <span
                    key={`${skill}-${index}`}
                    className="inline-flex items-center rounded-lg border border-blue-200/80 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-800 dark:border-blue-800/70 dark:bg-blue-950/60 dark:text-blue-300"
                  >
                    {skill}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Canonical Verification URL */}
          <div className="mt-8 flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3.5 dark:border-slate-800 dark:bg-slate-950/70 sm:flex-row sm:items-center">
            <div className="flex items-center gap-2.5 text-sm text-slate-600 dark:text-slate-300">
              <Hash className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
              <span className="font-medium text-slate-700 dark:text-slate-200">
                Verification URL:
              </span>
              <span className="break-all font-mono text-xs text-slate-600 dark:text-slate-400 sm:text-sm">
                {certificate.verification_url}
              </span>
            </div>
            <div className="no-print flex shrink-0 items-center gap-3">
              <button
                type="button"
                onClick={handleCopyUrl}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                {copiedUrl ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Copy URL</span>
                  </>
                )}
              </button>
              <a
                href={certificate.verification_url}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
              >
                <span>Direct Link</span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </div>
          </div>
        </div>
      )}
    </article>
  );
}
