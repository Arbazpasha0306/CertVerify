import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { History, ScanSearch, Search, Sparkles } from 'lucide-react';
import { api } from '../services/api.js';
import { DocumentAuditPanel } from '../components/verification/DocumentAuditPanel.jsx';
import { DocumentScanner } from '../components/verification/DocumentScanner.jsx';
import { NotFoundCard } from '../components/verification/NotFoundCard.jsx';
import { VerificationCard } from '../components/verification/VerificationCard.jsx';
import { VerificationNetworkBg } from '../components/common/VerificationNetworkBg.jsx';
import { getRecentVerifications, recordRecentVerification } from '../utils/recentHistory.js';

const DEMO_SAMPLE_IDS = ['CV-2026-00101', 'CV-2026-00102', 'CV-2026-00104', 'CV-2026-00106'];

export function VerifyPage() {
  const { credentialId } = useParams();
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const inputRef = useRef(null);

  const initialMode =
    location.state?.mode === 'scan' ||
    searchParams.get('mode') === 'scan' ||
    Boolean(location.state?.documentScanResponse)
      ? 'scan'
      : 'id';

  const [activeMode, setActiveMode] = useState(initialMode);
  const [queryInput, setQueryInput] = useState(credentialId || '');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [notFoundState, setNotFoundState] = useState(null);
  const [recentItems, setRecentItems] = useState(() => getRecentVerifications());
  const [documentScanResult, setDocumentScanResult] = useState(
    location.state?.documentScanResponse || null
  );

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
        setActiveMode('id');
        setTimeout(() => inputRef.current?.focus(), 20);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    const stateScan = location.state?.documentScanResponse || null;

    if (
      stateScan &&
      stateScan.verified &&
      stateScan.certificate &&
      credentialId &&
      stateScan.certificate.credential_id.toUpperCase() === credentialId.toUpperCase()
    ) {
      setActiveMode('scan');
      setQueryInput(credentialId);
      setDocumentScanResult(stateScan);
      setResult({
        certificate: stateScan.certificate,
        verifiedAt: stateScan.verifiedAt,
      });
      setRecentItems(recordRecentVerification(stateScan.certificate));
      setNotFoundState(null);
      setLoading(false);
      return undefined;
    }

    if (stateScan && !stateScan.verified && !credentialId) {
      setActiveMode('scan');
      setQueryInput('');
      setDocumentScanResult(stateScan);
      setResult(null);
      setNotFoundState(null);
      setLoading(false);
      return undefined;
    }

    setQueryInput(credentialId || '');
    setDocumentScanResult(null);

    if (!credentialId) {
      if (searchParams.get('mode') === 'scan') {
        setActiveMode('scan');
      }
      setResult(null);
      setNotFoundState(null);
      setLoading(false);
      return undefined;
    }

    setActiveMode('id');
    let isCancelled = false;

    async function runVerification() {
      setLoading(true);
      setResult(null);
      setNotFoundState(null);

      try {
        const data = await api.verifyCertificate(credentialId);
        if (!isCancelled) {
          setResult({
            certificate: data.certificate,
            verifiedAt: data.verifiedAt,
          });
          setRecentItems(recordRecentVerification(data.certificate));
        }
      } catch (error) {
        if (!isCancelled) {
          setNotFoundState({
            queriedId: credentialId,
            message:
              error.status === 404 || error.status === 400
                ? error.message
                : 'Unable to complete verification right now. Please verify the backend service is running.',
          });
        }
      } finally {
        if (!isCancelled) {
          setLoading(false);
        }
      }
    }

    runVerification();

    return () => {
      isCancelled = true;
    };
  }, [credentialId, location.state, searchParams]);

  const handleSubmit = (event) => {
    event.preventDefault();
    const cleaned = queryInput.trim().toUpperCase();
    if (!cleaned) {
      inputRef.current?.focus();
      return;
    }
    setDocumentScanResult(null);
    navigate(`/verify/${encodeURIComponent(cleaned)}`);
  };

  const handleTryAnother = () => {
    setQueryInput('');
    setDocumentScanResult(null);
    navigate('/verify');
    setTimeout(() => {
      inputRef.current?.focus();
    }, 50);
  };

  const handleDocumentScanComplete = (scanData) => {
    if (scanData?.verified && scanData?.certificate?.credential_id) {
      navigate(`/verify/${encodeURIComponent(scanData.certificate.credential_id)}`, {
        replace: true,
        state: {
          documentScanResponse: scanData,
          mode: 'scan',
        },
      });
      return;
    }

    navigate('/verify?mode=scan', {
      replace: true,
      state: {
        documentScanResponse: scanData,
        mode: 'scan',
      },
    });
  };

  const handleScanAnother = () => {
    setDocumentScanResult(null);
    setResult(null);
    setNotFoundState(null);
    navigate('/verify?mode=scan', { replace: true });
  };

  const handleManualLookupFromScan = (candidateId = '') => {
    setDocumentScanResult(null);
    setResult(null);
    setNotFoundState(null);
    setActiveMode('id');
    setQueryInput(candidateId || '');
    navigate('/verify', { replace: true });
    setTimeout(() => {
      inputRef.current?.focus();
    }, 50);
  };

  const handleSwitchMode = (mode) => {
    setActiveMode(mode);
    if (mode === 'id') {
      setDocumentScanResult(null);
      if (searchParams.get('mode') === 'scan') {
        navigate('/verify', { replace: true });
      }
    }
  };

  return (
    <div className="relative overflow-hidden">
      <VerificationNetworkBg />

      <div className="relative z-10 mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
        {/* Search & AI Scanner Header */}
        <div className="no-print cv-enter mb-8 rounded-2xl border border-slate-200/90 bg-white/95 p-5 shadow-sm backdrop-blur-sm dark:border-slate-800 dark:bg-slate-900/95 sm:p-6">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
            <div>
              <h1 className="text-xl font-extrabold text-slate-900 dark:text-white sm:text-2xl">
                Certificate Verification
              </h1>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                Look up a credential ID directly or scan a certificate PDF/image with Gemini AI to
                detect tampering.
              </p>
            </div>

            {/* Mode Toggle */}
            <div
              role="tablist"
              aria-label="Verification method"
              className="inline-flex w-full rounded-xl border border-slate-200 bg-slate-100/80 p-1 dark:border-slate-800 dark:bg-slate-950 sm:w-auto"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeMode === 'id'}
                onClick={() => handleSwitchMode('id')}
                className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 sm:flex-initial sm:text-sm ${
                  activeMode === 'id'
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                <Search className="h-4 w-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                <span>By Credential ID</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeMode === 'scan'}
                onClick={() => handleSwitchMode('scan')}
                className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 sm:flex-initial sm:text-sm ${
                  activeMode === 'scan'
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                <ScanSearch className="h-4 w-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                <span>AI Document Scan</span>
              </button>
            </div>
          </div>

          {activeMode === 'id' ? (
            <>
              <form onSubmit={handleSubmit} className="mt-5 flex flex-col gap-3 sm:flex-row">
                <div className="relative flex-1">
                  <label htmlFor="verify-search-input" className="sr-only">
                    Credential ID
                  </label>
                  <Search
                    className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    ref={inputRef}
                    id="verify-search-input"
                    type="text"
                    value={queryInput}
                    onChange={(e) => setQueryInput(e.target.value)}
                    placeholder="Enter Credential ID (e.g., CV-2026-00101)"
                    className="h-12 w-full rounded-xl border border-slate-300 bg-slate-50/50 pl-11 pr-12 font-mono text-sm text-slate-900 transition-all duration-150 placeholder:font-sans placeholder:text-slate-400 hover:border-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none focus:ring-4 focus:ring-blue-600/15 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:placeholder:text-slate-500 dark:hover:border-slate-600 dark:focus:border-blue-500 dark:focus:bg-slate-950"
                  />
                  <kbd
                    title="Press / to focus"
                    className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400 sm:inline-block"
                  >
                    /
                  </kbd>
                </div>
                <button
                  type="submit"
                  className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-6 text-sm font-semibold text-white shadow-sm transition duration-150 hover:-translate-y-0.5 hover:from-blue-700 hover:to-indigo-700 hover:shadow-md active:translate-y-0 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900"
                >
                  <span>Verify ID</span>
                </button>
              </form>

              <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span className="inline-flex items-center gap-1 font-semibold text-slate-600 dark:text-slate-300">
                  <Sparkles className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
                  Sample Demo IDs:
                </span>
                {DEMO_SAMPLE_IDS.map((sampleId) => (
                  <button
                    key={sampleId}
                    type="button"
                    onClick={() => navigate(`/verify/${sampleId}`)}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono font-semibold text-blue-700 transition duration-150 hover:-translate-y-0.5 hover:border-blue-300 hover:bg-blue-50 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-blue-300 dark:hover:border-blue-500"
                  >
                    {sampleId}
                  </button>
                ))}

                {recentItems.length > 0 && (
                  <>
                    <span className="mx-1 text-slate-300 dark:text-slate-700">|</span>
                    <span className="inline-flex items-center gap-1 font-semibold text-slate-600 dark:text-slate-300">
                      <History className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                      Recent:
                    </span>
                    {recentItems.slice(0, 3).map((item) => (
                      <button
                        key={item.credential_id}
                        type="button"
                        onClick={() => navigate(`/verify/${encodeURIComponent(item.credential_id)}`)}
                        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-mono font-semibold text-slate-700 transition duration-150 hover:-translate-y-0.5 hover:border-blue-300 hover:text-blue-700 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-blue-500 dark:hover:text-blue-300"
                      >
                        {item.credential_id}
                      </button>
                    ))}
                  </>
                )}
              </div>
            </>
          ) : (
            <div className="mt-5">
              <DocumentScanner onScanComplete={handleDocumentScanComplete} />
            </div>
          )}
        </div>

        {/* Verification States */}
        {loading && (
          <div
            role="status"
            aria-live="polite"
            className="cv-enter relative overflow-hidden rounded-3xl border border-blue-200/80 bg-white/95 p-8 shadow-sm backdrop-blur-sm dark:border-blue-900/60 dark:bg-slate-900/95 sm:p-10"
          >
            {/* Short horizontal scanning sweep while checking registry */}
            <div
              aria-hidden="true"
              className="cv-scan-sweep pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-blue-500/12 to-transparent dark:via-blue-400/15"
            />
            <div className="relative flex items-center gap-4">
              <div className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 dark:bg-blue-950/70 dark:text-blue-400">
                <span
                  aria-hidden="true"
                  className="cv-status-ripple absolute inset-0 rounded-2xl border-2 border-blue-400/50"
                />
                <Search className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <p className="text-base font-bold text-slate-900 dark:text-white">
                  Checking Credential{' '}
                  <span className="font-mono text-blue-600 dark:text-blue-400">{credentialId}</span>
                </p>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Scanning registry signature and timestamping audit log...
                </p>
              </div>
            </div>
            <div className="relative mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[1, 2, 3, 4].map((slot) => (
                <div
                  key={slot}
                  className="h-20 animate-pulse rounded-2xl border border-slate-100 bg-slate-100/80 dark:border-slate-800 dark:bg-slate-800/60"
                />
              ))}
            </div>
          </div>
        )}

        {!loading && documentScanResult && (
          <DocumentAuditPanel
            scanResponse={documentScanResult}
            onScanAnother={handleScanAnother}
            onManualLookup={handleManualLookupFromScan}
          />
        )}

        {!loading && result && (
          <VerificationCard certificate={result.certificate} verifiedAt={result.verifiedAt} />
        )}

        {!loading && notFoundState && (
          <NotFoundCard
            queriedId={notFoundState.queriedId}
            errorMessage={notFoundState.message}
            onTryAnother={handleTryAnother}
          />
        )}

        {!loading && !credentialId && !result && !notFoundState && !documentScanResult && (
          <div className="cv-enter cv-enter-d1 rounded-3xl border border-dashed border-slate-300 bg-white/85 p-10 text-center backdrop-blur-sm dark:border-slate-700 dark:bg-slate-900/75">
            {activeMode === 'scan' ? (
              <>
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 dark:bg-blue-950/70 dark:text-blue-400">
                  <ScanSearch className="h-7 w-7" aria-hidden="true" />
                </div>
                <h2 className="mt-4 text-lg font-bold text-slate-900 dark:text-white">
                  Upload a Certificate for AI Authenticity Audit
                </h2>
                <p className="mx-auto mt-2 max-w-lg text-sm text-slate-600 dark:text-slate-400">
                  Upload a certificate PDF (including CertVerify&apos;s own exported verification
                  reports) or image screenshot above. Gemini AI will extract the printed details and
                  verify every field against the official MySQL registry.
                </p>
              </>
            ) : (
              <>
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                  <Search className="h-7 w-7" aria-hidden="true" />
                </div>
                <h2 className="mt-4 text-lg font-bold text-slate-900 dark:text-white">
                  Ready to Verify a Credential
                </h2>
                <p className="mx-auto mt-2 max-w-md text-sm text-slate-600 dark:text-slate-400">
                  Enter a credential ID in the search bar above or select one of the demonstration
                  sample IDs to inspect a verified certificate record.
                </p>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
