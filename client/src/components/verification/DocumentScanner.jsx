import { useEffect, useId, useRef, useState } from 'react';
import {
  AlertCircle,
  FileText,
  Image as ImageIcon,
  Loader2,
  ScanSearch,
  Sparkles,
  UploadCloud,
  X,
} from 'lucide-react';
import { api } from '../../services/api.js';

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
]);
const ALLOWED_EXTENSIONS = ['.pdf', '.png', '.jpg', '.jpeg', '.webp'];

function formatFileSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function isSupportedFile(file) {
  if (!file) return false;
  if (file.type && ALLOWED_MIME_TYPES.has(file.type.toLowerCase())) {
    return true;
  }
  const lowerName = (file.name || '').toLowerCase();
  return ALLOWED_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
}

export function DocumentScanner({ onScanComplete, compact = false }) {
  const inputId = useId();
  const fileInputRef = useRef(null);

  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState('');
  const [aiStatus, setAiStatus] = useState(null);

  useEffect(() => {
    let active = true;
    api
      .getAiVerificationStatus()
      .then((status) => {
        if (active) setAiStatus(status);
      })
      .catch(() => {
        // Backend may be starting or offline; handle during submit
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!selectedFile || !selectedFile.type?.startsWith('image/')) {
      setPreviewUrl(null);
      return undefined;
    }

    const objectUrl = URL.createObjectURL(selectedFile);
    setPreviewUrl(objectUrl);

    return () => {
      URL.revokeObjectURL(objectUrl);
    };
  }, [selectedFile]);

  const handleSelectFile = (file) => {
    setError('');
    if (!file) return;

    if (!isSupportedFile(file)) {
      setError('Unsupported file type. Please upload a PDF, PNG, JPEG, or WebP certificate.');
      return;
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      setError('File is too large. Maximum allowed certificate file size is 5 MB.');
      return;
    }

    setSelectedFile(file);
  };

  const handleClearFile = () => {
    setSelectedFile(null);
    setError('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleDrop = (event) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDragging(false);

    const droppedFile = event.dataTransfer?.files?.[0];
    if (droppedFile) {
      handleSelectFile(droppedFile);
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!selectedFile) {
      setError('Please select or drop a certificate PDF or image to scan.');
      return;
    }

    setScanning(true);
    setError('');

    try {
      const result = await api.verifyCertificateDocument(selectedFile);
      onScanComplete(result, selectedFile);
    } catch (err) {
      setError(
        err.message ||
          'Unable to scan document right now. Please verify the backend service is running.'
      );
    } finally {
      setScanning(false);
    }
  };

  const isPdf = selectedFile?.type === 'application/pdf' || selectedFile?.name?.toLowerCase().endsWith('.pdf');

  return (
    <form onSubmit={handleSubmit} className="space-y-3.5" aria-label="AI Certificate Document Scanner">
      {aiStatus && !aiStatus.configured && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/90 px-3.5 py-2.5 text-left text-xs text-amber-900 dark:border-amber-800/70 dark:bg-amber-950/50 dark:text-amber-200"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
          <span>
            <strong>Gemini API Key Required:</strong> Add <code className="font-mono font-semibold">GEMINI_API_KEY</code>{' '}
            to <code className="font-mono font-semibold">server/.env</code> and restart the backend to enable live AI document scanning.
          </span>
        </div>
      )}

      <div
        onDragEnter={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragOver={(e) => {
          e.preventDefault();
          if (!isDragging) setIsDragging(true);
        }}
        onDragLeave={(e) => {
          e.preventDefault();
          setIsDragging(false);
        }}
        onDrop={handleDrop}
        className={`relative overflow-hidden rounded-2xl border-2 border-dashed transition ${
          isDragging
            ? 'border-blue-500 bg-blue-50/70 dark:border-blue-400 dark:bg-blue-950/40'
            : selectedFile
              ? 'border-blue-200 bg-slate-50/80 dark:border-blue-800/80 dark:bg-slate-800/40'
              : 'border-slate-300 bg-slate-50/60 hover:border-blue-400 hover:bg-blue-50/30 dark:border-slate-700 dark:bg-slate-950/60 dark:hover:border-blue-500/70 dark:hover:bg-slate-900'
        } ${compact ? 'p-4' : 'p-5 sm:p-6'}`}
      >
        {scanning && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-16 animate-scan-beam bg-gradient-to-b from-transparent via-blue-500/20 to-transparent"
          />
        )}

        <input
          ref={fileInputRef}
          id={inputId}
          type="file"
          accept=".pdf,image/png,image/jpeg,image/webp"
          onChange={(e) => handleSelectFile(e.target.files?.[0])}
          className="sr-only"
        />

        {!selectedFile ? (
          <div className="flex flex-col items-center justify-center text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-100/80 text-blue-600 dark:bg-blue-950/80 dark:text-blue-400">
              <UploadCloud className="h-6 w-6" aria-hidden="true" />
            </div>
            <p className="mt-3 text-sm font-semibold text-slate-800 dark:text-slate-200">
              Drop a certificate PDF or screenshot here, or{' '}
              <label
                htmlFor={inputId}
                className="cursor-pointer font-bold text-blue-600 underline decoration-blue-300 underline-offset-2 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
              >
                browse files
              </label>
            </p>
            <div className="mt-2.5 flex flex-wrap items-center justify-center gap-1.5">
              {['PDF', 'PNG', 'JPEG', 'WEBP'].map((ext) => (
                <span
                  key={ext}
                  className="rounded-md border border-slate-200 bg-white px-2 py-0.5 font-mono text-[10px] font-semibold text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                >
                  {ext}
                </span>
              ))}
              <span className="text-xs text-slate-500 dark:text-slate-400">&bull; Max 5 MB</span>
            </div>
          </div>
        ) : (
          <div className="relative flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex min-w-0 items-center gap-3.5 text-left">
              {previewUrl ? (
                <img
                  src={previewUrl}
                  alt="Selected certificate preview"
                  className="h-14 w-14 shrink-0 rounded-xl border border-slate-200 object-cover shadow-sm dark:border-slate-700"
                />
              ) : (
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-blue-200 bg-blue-50 text-blue-600 dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-400">
                  {isPdf ? (
                    <FileText className="h-7 w-7" aria-hidden="true" />
                  ) : (
                    <ImageIcon className="h-7 w-7" aria-hidden="true" />
                  )}
                </div>
              )}

              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-slate-900 dark:text-white">
                  {selectedFile.name}
                </p>
                <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span>{formatFileSize(selectedFile.size)}</span>
                  <span>&bull;</span>
                  <span>{isPdf ? 'PDF Document' : 'Image File'}</span>
                  <label
                    htmlFor={inputId}
                    className="cursor-pointer font-semibold text-blue-600 hover:underline dark:text-blue-400"
                  >
                    Replace
                  </label>
                </div>
              </div>
            </div>

            <div className="flex w-full shrink-0 items-center justify-end gap-2 sm:w-auto">
              <button
                type="button"
                onClick={handleClearFile}
                disabled={scanning}
                aria-label="Remove selected file"
                className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 transition hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-white"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="submit"
                disabled={scanning}
                className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-5 text-sm font-semibold text-white shadow-sm transition duration-150 hover:-translate-y-0.5 hover:from-blue-700 hover:to-indigo-700 hover:shadow-md active:translate-y-0 active:scale-[0.98] disabled:opacity-70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900 sm:flex-initial"
              >
                {scanning ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>Auditing Document...</span>
                  </>
                ) : (
                  <>
                    <ScanSearch className="h-4 w-4" aria-hidden="true" />
                    <span>Scan &amp; Verify</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-left text-xs font-medium text-rose-700 dark:border-rose-900/70 dark:bg-rose-950/50 dark:text-rose-300 sm:text-sm"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
        <span className="inline-flex items-center gap-1 font-medium text-slate-600 dark:text-slate-300">
          <Sparkles className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" aria-hidden="true" />
          Powered by {aiStatus?.model || 'gemini-3.8-flash'} &bull; Cross-checks document claims against MySQL
        </span>
        <span>Stateless scan &mdash; files are processed in memory only</span>
      </div>
    </form>
  );
}
