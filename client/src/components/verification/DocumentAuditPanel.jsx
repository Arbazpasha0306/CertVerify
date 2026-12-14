import {
  AlertTriangle,
  CheckCircle2,
  FileWarning,
  HelpCircle,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { StatusMotionIcon } from '../common/StatusMotionIcon.jsx';

const STATUS_BADGE_CONFIG = {
  match: {
    label: 'Match',
    className:
      'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800/70 dark:bg-emerald-950/60 dark:text-emerald-300',
    icon: CheckCircle2,
  },
  partial: {
    label: 'Partial',
    className:
      'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800/70 dark:bg-amber-950/60 dark:text-amber-300',
    icon: AlertTriangle,
  },
  mismatch: {
    label: 'Mismatch',
    className:
      'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800/70 dark:bg-rose-950/60 dark:text-rose-300',
    icon: ShieldAlert,
  },
  missing: {
    label: 'Missing on Doc',
    className:
      'border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300',
    icon: HelpCircle,
  },
  not_listed: {
    label: 'Not Listed',
    className:
      'border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300',
    icon: HelpCircle,
  },
};

function FieldStatusBadge({ status }) {
  const config = STATUS_BADGE_CONFIG[status] || STATUS_BADGE_CONFIG.missing;
  const Icon = config.icon;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${config.className}`}
    >
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      <span>{config.label}</span>
    </span>
  );
}

function getHeaderTheme(integrityStatus) {
  switch (integrityStatus) {
    case 'authentic_match':
      return {
        border: 'border-emerald-200 dark:border-emerald-900/70',
        headerBg:
          'bg-gradient-to-r from-emerald-50 via-teal-50/70 to-white border-emerald-200/80 dark:from-emerald-950/50 dark:via-teal-950/30 dark:to-slate-900 dark:border-emerald-900/60',
        iconBg: 'bg-emerald-600 text-white',
        Icon: ShieldCheck,
        title: 'AI Document Audit: Authentic Match',
        subtitle:
          'Gemini extracted every key field from your uploaded file and verified an exact match against the CertVerify registry.',
      };
    case 'tampering_suspected':
      return {
        border: 'border-rose-300 dark:border-rose-900/80',
        headerBg:
          'bg-gradient-to-r from-rose-50 via-orange-50/60 to-white border-rose-200 dark:from-rose-950/50 dark:via-orange-950/30 dark:to-slate-900 dark:border-rose-900/60',
        iconBg: 'bg-rose-600 text-white',
        Icon: ShieldAlert,
        title: 'AI Document Audit: Discrepancy / Possible Tampering Detected',
        subtitle:
          'The Credential ID exists in our registry, but one or more fields on the uploaded document contradict the official record below.',
      };
    case 'partial_match':
      return {
        border: 'border-amber-200 dark:border-amber-900/70',
        headerBg:
          'bg-gradient-to-r from-amber-50 via-yellow-50/60 to-white border-amber-200 dark:from-amber-950/50 dark:via-yellow-950/20 dark:to-slate-900 dark:border-amber-900/60',
        iconBg: 'bg-amber-600 text-white',
        Icon: AlertTriangle,
        title: 'AI Document Audit: Partial Document Match',
        subtitle:
          'The Credential ID is valid with no contradictions, though some fields were omitted or partially formatted on the document.',
      };
    case 'not_a_certificate':
      return {
        border: 'border-amber-200 dark:border-amber-900/70',
        headerBg:
          'bg-gradient-to-r from-amber-50 to-white border-amber-200 dark:from-amber-950/50 dark:to-slate-900 dark:border-amber-900/60',
        iconBg: 'bg-amber-600 text-white',
        Icon: FileWarning,
        title: 'Unrecognized Document Type',
        subtitle:
          'Gemini analyzed the uploaded file and determined it does not appear to be a certificate or credential document.',
      };
    case 'unverified_no_id':
      return {
        border: 'border-amber-200 dark:border-amber-900/70',
        headerBg:
          'bg-gradient-to-r from-amber-50 to-white border-amber-200 dark:from-amber-950/50 dark:to-slate-900 dark:border-amber-900/60',
        iconBg: 'bg-amber-600 text-white',
        Icon: HelpCircle,
        title: 'No CertVerify Credential ID Found on Document',
        subtitle:
          'Gemini extracted details from the certificate, but no valid CertVerify Credential ID was visible to look up.',
      };
    default:
      return {
        border: 'border-rose-200 dark:border-rose-900/70',
        headerBg:
          'bg-gradient-to-r from-rose-50 to-white border-rose-200 dark:from-rose-950/50 dark:to-slate-900 dark:border-rose-900/60',
        iconBg: 'bg-rose-600 text-white',
        Icon: ShieldAlert,
        title: 'Certificate Not Found in Registry',
        subtitle:
          'The Credential ID extracted from your document could not be matched to any active CertVerify record.',
      };
  }
}

export function DocumentAuditPanel({ scanResponse, onScanAnother, onManualLookup }) {
  if (!scanResponse?.documentScan) return null;

  const { documentScan, message, queriedCredentialId, verified } = scanResponse;
  const { integrityStatus, summaryNotes, extracted, fieldAudit = [], model } = documentScan;
  const theme = getHeaderTheme(integrityStatus);

  const extractedEntries = [
    { label: 'Credential ID', value: extracted?.credential_id || queriedCredentialId },
    { label: 'Recipient Name', value: extracted?.recipient_name },
    { label: 'Certificate Title', value: extracted?.certificate_name },
    { label: 'Issuing Organization', value: extracted?.issuing_organization },
    {
      label: 'Completion Date',
      value: extracted?.completion_date_raw || extracted?.completion_date,
    },
    {
      label: 'Skills Listed',
      value:
        Array.isArray(extracted?.skills) && extracted.skills.length > 0
          ? extracted.skills.join(', ')
          : null,
    },
  ];

  const motionVariant =
    integrityStatus === 'authentic_match'
      ? 'valid'
      : integrityStatus === 'tampering_suspected' || integrityStatus === 'not_found_in_registry'
        ? 'notFound'
        : 'partial';

  return (
    <section
      aria-label="AI Document Authenticity Audit"
      className={`no-print cv-enter mb-6 overflow-hidden rounded-3xl border bg-white/95 shadow-md shadow-slate-200/50 backdrop-blur-sm dark:bg-slate-900/95 dark:shadow-black/30 ${theme.border}`}
    >
      {/* Audit Header */}
      <div className={`border-b px-6 py-5 sm:px-8 ${theme.headerBg}`}>
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-4">
            <StatusMotionIcon variant={motionVariant} size="md" />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-extrabold text-slate-900 dark:text-white sm:text-xl">{theme.title}</h2>
                <span className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-white px-2.5 py-0.5 text-[11px] font-semibold text-blue-700 dark:border-blue-800/70 dark:bg-slate-800 dark:text-blue-300">
                  <Sparkles className="h-3 w-3" aria-hidden="true" />
                  <span>{model || 'gemini-3.8-flash'}</span>
                </span>
              </div>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{message || theme.subtitle}</p>
            </div>
          </div>

          {onScanAnother && (
            <button
              type="button"
              onClick={onScanAnother}
              className="inline-flex min-h-[40px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <span>Scan Another File</span>
            </button>
          )}
        </div>
      </div>

      {/* Gemini Summary Notes */}
      {summaryNotes && (
        <div className="border-b border-slate-100 bg-slate-50/70 px-6 py-3.5 text-sm text-slate-700 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-300 sm:px-8">
          <span className="font-semibold text-slate-900 dark:text-white">Gemini Observation: </span>
          <span>{summaryNotes}</span>
        </div>
      )}

      {/* Side-by-Side Field Audit Table when matched in registry */}
      {verified && fieldAudit.length > 0 && (
        <div className="p-6 sm:px-8">
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="pb-3 pr-4">Credential Field</th>
                  <th className="pb-3 pr-4">Uploaded Document (AI Extracted)</th>
                  <th className="pb-3 pr-4">Official MySQL Registry</th>
                  <th className="pb-3 text-right">Audit Check</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {fieldAudit.map((row) => (
                  <tr key={row.field} className="align-top">
                    <td className="py-3 pr-4 font-semibold text-slate-700 dark:text-slate-200">{row.label}</td>
                    <td
                      className={`py-3 pr-4 ${
                        row.status === 'mismatch'
                          ? 'font-semibold text-rose-700 dark:text-rose-400'
                          : row.documentValue
                            ? 'text-slate-900 dark:text-white'
                            : 'italic text-slate-400 dark:text-slate-500'
                      }`}
                    >
                      {row.documentValue || 'Not detected on document'}
                    </td>
                    <td className="py-3 pr-4 text-slate-700 dark:text-slate-300">{row.registryValue || '—'}</td>
                    <td className="py-3 text-right">
                      <FieldStatusBadge status={row.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Cards */}
          <div className="space-y-3 md:hidden">
            {fieldAudit.map((row) => (
              <div
                key={row.field}
                className="rounded-2xl border border-slate-100 bg-slate-50/70 p-3.5 text-xs dark:border-slate-800 dark:bg-slate-800/50"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-slate-800 dark:text-white">{row.label}</span>
                  <FieldStatusBadge status={row.status} />
                </div>
                <div className="mt-2 space-y-1">
                  <p>
                    <span className="font-semibold text-slate-500 dark:text-slate-400">Document: </span>
                    <span
                      className={
                        row.status === 'mismatch'
                          ? 'font-semibold text-rose-700 dark:text-rose-400'
                          : row.documentValue
                            ? 'text-slate-900 dark:text-white'
                            : 'italic text-slate-400 dark:text-slate-500'
                      }
                    >
                      {row.documentValue || 'Not detected'}
                    </span>
                  </p>
                  <p>
                    <span className="font-semibold text-slate-500 dark:text-slate-400">Registry: </span>
                    <span className="text-slate-700 dark:text-slate-300">{row.registryValue || '—'}</span>
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Extracted Data Preview when unmatched / no ID / not a certificate */}
      {!verified && (
        <div className="p-6 sm:px-8">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Fields Extracted by Gemini AI
          </h3>
          <dl className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {extractedEntries.map((item) => (
              <div
                key={item.label}
                className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 text-xs dark:border-slate-800 dark:bg-slate-800/50"
              >
                <dt className="font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {item.label}
                </dt>
                <dd
                  className={`mt-1 text-sm ${
                    item.value ? 'font-semibold text-slate-900 dark:text-white' : 'italic text-slate-400 dark:text-slate-500'
                  }`}
                >
                  {item.value || 'Not detected'}
                </dd>
              </div>
            ))}
          </dl>

          <div className="mt-5 flex flex-wrap items-center gap-3">
            {onManualLookup && (
              <button
                type="button"
                onClick={() =>
                  onManualLookup(extracted?.credential_id || queriedCredentialId || '')
                }
                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"
              >
                <Search className="h-4 w-4" aria-hidden="true" />
                <span>Enter Credential ID Manually</span>
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
