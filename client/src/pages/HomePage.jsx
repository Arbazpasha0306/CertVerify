import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Clock,
  FileCheck2,
  History,
  Lock,
  ScanSearch,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { DocumentScanner } from '../components/verification/DocumentScanner.jsx';
import { VerificationNetworkBg } from '../components/common/VerificationNetworkBg.jsx';
import { clearRecentVerifications, getRecentVerifications } from '../utils/recentHistory.js';

const SAMPLE_CARDS = [
  {
    id: 'CV-2026-00101',
    recipient: 'Aarav Kulkarni',
    course: 'Full-Stack Web Engineering Certificate',
    issuer: 'Northstar Open Academy',
    accent: 'from-blue-500 to-indigo-600',
  },
  {
    id: 'CV-2026-00102',
    recipient: 'Elena Vance',
    course: 'Applied Cloud Architecture & DevOps',
    issuer: 'Meridian Cloud Institute',
    accent: 'from-emerald-500 to-teal-600',
  },
  {
    id: 'CV-2026-00103',
    recipient: 'Mateo Silva',
    course: 'Data Analytics & Statistical Modeling',
    issuer: 'Civic Data Collective',
    accent: 'from-violet-500 to-indigo-600',
  },
];

const TRUST_PILLARS = [
  { label: 'Registry Lookup', value: 'Instant SQL', icon: CheckCircle2 },
  { label: 'Document Audit', value: 'Gemini Vision AI', icon: ScanSearch },
  { label: 'Report Export', value: 'Print & PDF Ready', icon: FileCheck2 },
  { label: 'Session Security', value: 'JWT + Revocation', icon: Lock },
];

export function HomePage() {
  const [heroMode, setHeroMode] = useState('id');
  const [credentialId, setCredentialId] = useState('');
  const [inputError, setInputError] = useState('');
  const [recentItems, setRecentItems] = useState(() => getRecentVerifications());
  const inputRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    const handleKeyDown = (event) => {
      const targetTag = event.target?.tagName;
      const isTyping =
        targetTag === 'INPUT' || targetTag === 'TEXTAREA' || event.target?.isContentEditable;
      if (
        (event.key === '/' && !isTyping) ||
        ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k')
      ) {
        event.preventDefault();
        setHeroMode('id');
        setTimeout(() => inputRef.current?.focus(), 20);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleVerifySubmit = (event) => {
    event.preventDefault();
    const cleaned = credentialId.trim();
    if (!cleaned) {
      setInputError('Please enter a credential ID to verify (for example, CV-2026-00101).');
      inputRef.current?.focus();
      return;
    }
    setInputError('');
    navigate(`/verify/${encodeURIComponent(cleaned.toUpperCase())}`);
  };

  const handleDocumentScanComplete = (scanData) => {
    if (scanData?.verified && scanData?.certificate?.credential_id) {
      navigate(`/verify/${encodeURIComponent(scanData.certificate.credential_id)}`, {
        state: {
          documentScanResponse: scanData,
          mode: 'scan',
        },
      });
      return;
    }

    navigate('/verify?mode=scan', {
      state: {
        documentScanResponse: scanData,
        mode: 'scan',
      },
    });
  };

  const handleClearHistory = () => {
    setRecentItems(clearRecentVerifications());
  };

  return (
    <div>
      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-slate-200/80 bg-gradient-to-b from-blue-50/80 via-white to-slate-50 dark:border-slate-800/80 dark:from-slate-900 dark:via-slate-950 dark:to-slate-950">
        <VerificationNetworkBg />

        <div className="relative z-10 mx-auto max-w-5xl px-4 py-14 sm:px-6 sm:py-22 lg:px-8">
          <div className="mx-auto max-w-3xl text-center">
            <div className="cv-enter inline-flex items-center gap-2 rounded-full border border-blue-200/90 bg-white/90 px-3.5 py-1.5 text-xs font-semibold text-blue-700 shadow-sm backdrop-blur-sm dark:border-blue-800/70 dark:bg-slate-900/80 dark:text-blue-300">
              <ShieldCheck className="h-4 w-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
              <span>Independent Credential Verification Registry</span>
            </div>

            <h1 className="cv-enter cv-enter-d1 mt-6 text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-5xl lg:text-6xl">
              Verify Your{' '}
              <span className="bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-700 bg-clip-text text-transparent dark:from-blue-400 dark:via-indigo-400 dark:to-cyan-300">
                Certificate
              </span>
            </h1>

            <p className="cv-enter cv-enter-d1 mx-auto mt-5 max-w-2xl text-base leading-relaxed text-slate-600 dark:text-slate-300 sm:text-lg">
              Enter a unique CertVerify credential ID or scan a certificate PDF/image with Gemini AI
              to confirm authenticity and check every field against our registry.
            </p>

            {/* Verification Mode Switcher */}
            <div className="cv-enter cv-enter-d2 mt-8 flex justify-center">
              <div
                role="tablist"
                aria-label="Choose verification method"
                className="inline-flex rounded-xl border border-slate-200 bg-slate-100/90 p-1 shadow-sm dark:border-slate-800 dark:bg-slate-900"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={heroMode === 'id'}
                  onClick={() => setHeroMode('id')}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 sm:text-sm ${
                    heroMode === 'id'
                      ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  <Search className="h-4 w-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                  <span>Enter Credential ID</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={heroMode === 'scan'}
                  onClick={() => setHeroMode('scan')}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 sm:text-sm ${
                    heroMode === 'scan'
                      ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  <ScanSearch className="h-4 w-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                  <span>Scan PDF / Image (AI)</span>
                </button>
              </div>
            </div>

            {heroMode === 'id' ? (
              <>
                {/* Primary Search Box */}
                <form
                  onSubmit={handleVerifySubmit}
                  className="cv-enter cv-enter-d2 mx-auto mt-5 max-w-2xl"
                  noValidate
                  aria-label="Verify Certificate Form"
                >
                  <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/90 bg-white/95 p-2.5 shadow-xl shadow-slate-200/60 backdrop-blur-sm transition-all duration-200 hover:border-slate-300 focus-within:border-blue-500 focus-within:ring-4 focus-within:ring-blue-500/15 dark:border-slate-800 dark:bg-slate-900/95 dark:shadow-black/30 dark:hover:border-slate-700 dark:focus-within:border-blue-400 sm:flex-row sm:items-center">
                    <div className="relative flex-1">
                      <label htmlFor="home-credential-input" className="sr-only">
                        Credential ID
                      </label>
                      <Search
                        className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400 transition-colors"
                        aria-hidden="true"
                      />
                      <input
                        ref={inputRef}
                        id="home-credential-input"
                        type="text"
                        value={credentialId}
                        onChange={(e) => {
                          setCredentialId(e.target.value);
                          if (inputError) setInputError('');
                        }}
                        placeholder="Enter Credential ID (e.g., CV-2026-00101)"
                        className="h-14 w-full rounded-xl bg-transparent pl-12 pr-14 font-mono text-base text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:outline-none dark:text-white dark:placeholder:text-slate-500"
                      />
                      <kbd
                        title="Press / to focus search"
                        className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400 sm:inline-block"
                      >
                        /
                      </kbd>
                    </div>

                    <button
                      type="submit"
                      className="group inline-flex h-14 shrink-0 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-7 text-base font-semibold text-white shadow-md shadow-blue-600/20 transition duration-150 hover:-translate-y-0.5 hover:from-blue-700 hover:to-indigo-700 hover:shadow-lg active:translate-y-0 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900"
                    >
                      <span>Verify Certificate</span>
                      <ArrowRight
                        className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </button>
                  </div>

                  {inputError && (
                    <p
                      role="alert"
                      className="mt-2.5 text-left text-sm font-medium text-rose-600 dark:text-rose-400"
                    >
                      {inputError}
                    </p>
                  )}
                </form>

                {/* Recent Verifications */}
                {recentItems.length > 0 && (
                  <div className="cv-enter cv-enter-d3 mt-5 flex flex-wrap items-center justify-center gap-2 text-xs">
                    <span className="inline-flex items-center gap-1 font-semibold text-slate-500 dark:text-slate-400">
                      <History className="h-3.5 w-3.5" aria-hidden="true" />
                      Recent:
                    </span>
                    {recentItems.map((item) => (
                      <button
                        key={item.credential_id}
                        type="button"
                        onClick={() => navigate(`/verify/${encodeURIComponent(item.credential_id)}`)}
                        className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white/90 px-3 py-1 font-medium text-slate-700 shadow-sm transition duration-150 hover:-translate-y-0.5 hover:border-blue-300 hover:text-blue-700 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-blue-500 dark:hover:text-blue-300"
                      >
                        <Clock className="h-3 w-3 text-slate-400" aria-hidden="true" />
                        <span className="font-mono font-semibold text-blue-600 dark:text-blue-400">
                          {item.credential_id}
                        </span>
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={handleClearHistory}
                      aria-label="Clear recent verification history"
                      title="Clear recent lookups"
                      className="inline-flex h-6 w-6 items-center justify-center rounded-full text-slate-400 transition hover:bg-slate-200/70 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                    >
                      <Trash2 className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </div>
                )}

                {/* Sample Credential Preview Cards */}
                <div className="cv-enter cv-enter-d3 mt-8">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <Sparkles className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
                    Try Demonstration Sample Credentials
                  </span>
                  <div className="mt-3 grid grid-cols-1 gap-3 text-left sm:grid-cols-3">
                    {SAMPLE_CARDS.map((sample) => (
                      <button
                        key={sample.id}
                        type="button"
                        onClick={() => navigate(`/verify/${sample.id}`)}
                        className="group relative overflow-hidden rounded-2xl border border-slate-200/90 bg-white/95 p-4 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md active:translate-y-0 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:border-slate-800 dark:bg-slate-900/90 dark:hover:border-blue-500/70"
                      >
                        <div className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${sample.accent}`} />
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-xs font-bold text-blue-600 dark:text-blue-400">
                            {sample.id}
                          </span>
                          <ArrowRight
                            className="h-3.5 w-3.5 text-slate-400 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-blue-600 dark:group-hover:text-blue-400"
                            aria-hidden="true"
                          />
                        </div>
                        <p className="mt-1.5 truncate text-sm font-bold text-slate-900 dark:text-white">
                          {sample.recipient}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-slate-600 dark:text-slate-400">
                          {sample.course}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>
              </>
            ) : (
              <div className="cv-enter mx-auto mt-5 max-w-2xl rounded-2xl border border-slate-200 bg-white/95 p-4 shadow-xl shadow-slate-200/60 backdrop-blur-sm dark:border-slate-800 dark:bg-slate-900/95 dark:shadow-black/30 sm:p-5">
                <DocumentScanner onScanComplete={handleDocumentScanComplete} compact />
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Capabilities Trust Strip */}
      <section className="border-b border-slate-200/80 bg-white dark:border-slate-800/80 dark:bg-slate-900/50">
        <div className="mx-auto grid max-w-6xl grid-cols-2 divide-x divide-y divide-slate-100 px-4 dark:divide-slate-800/80 sm:px-6 lg:grid-cols-4 lg:divide-y-0 lg:px-8">
          {TRUST_PILLARS.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.label} className="flex items-center gap-3 px-4 py-4 sm:px-6">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-950/70 dark:text-blue-400">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {item.label}
                  </p>
                  <p className="truncate text-sm font-bold text-slate-900 dark:text-white">
                    {item.value}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* How Verification Works */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="cv-enter text-center">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
            <Award className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" aria-hidden="true" />
            <span>End-to-End Verification Pipeline</span>
          </div>
          <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
            How CertVerify Works
          </h2>
          <p className="mx-auto mt-3 max-w-2xl text-sm text-slate-600 dark:text-slate-400 sm:text-base">
            Fast, transparent verification designed for employers, academic reviewers, and
            credential holders.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
          <div className="cv-enter cv-enter-d1 group rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-600 transition-transform duration-200 group-hover:scale-105 dark:bg-blue-950/70 dark:text-blue-400">
              <Search className="h-5 w-5" aria-hidden="true" />
            </div>
            <h3 className="mt-4 text-lg font-bold text-slate-900 dark:text-white">
              1. Enter ID or Scan File
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              Paste a credential code (such as{' '}
              <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs text-slate-800 dark:bg-slate-800 dark:text-slate-200">
                CV-2026-00101
              </code>
              ) or upload a certificate PDF/image for Gemini AI extraction.
            </p>
          </div>

          <div className="cv-enter cv-enter-d2 group rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 transition-transform duration-200 group-hover:scale-105 dark:bg-emerald-950/70 dark:text-emerald-400">
              <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
            </div>
            <h3 className="mt-4 text-lg font-bold text-slate-900 dark:text-white">
              2. Registry &amp; Tamper Audit
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              The server validates the credential in MySQL and cross-checks scanned document claims
              field-by-field to flag alterations or mismatches.
            </p>
          </div>

          <div className="cv-enter cv-enter-d3 group rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 transition-transform duration-200 group-hover:scale-105 dark:bg-indigo-950/70 dark:text-indigo-400">
              <FileCheck2 className="h-5 w-5" aria-hidden="true" />
            </div>
            <h3 className="mt-4 text-lg font-bold text-slate-900 dark:text-white">
              3. Export &amp; Preview Diploma
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              Switch between structured registry records and a visual certificate preview, share to
              LinkedIn, or export an official PDF verification summary.
            </p>
          </div>
        </div>

        {/* Security / Independence Banner */}
        <div className="mt-10 flex flex-col items-start justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
              <Lock className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Tamper-Resistant Issuance &amp; Educational Transparency
              </h3>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                Only authenticated administrators can issue, modify, or revoke records. Seeded
                sample records are clearly labeled as fictional demonstration data.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
