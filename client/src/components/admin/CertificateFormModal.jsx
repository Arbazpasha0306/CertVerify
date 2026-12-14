import { useEffect, useId, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  Loader2,
  ScanSearch,
  Sparkles,
  UploadCloud,
  X,
} from 'lucide-react';
import { api } from '../../services/api.js';
import { Modal } from '../common/Modal.jsx';

const EMPTY_FORM = {
  credential_id: '',
  recipient_name: '',
  certificate_name: '',
  issuing_organization: '',
  completion_date: '',
  skills: '',
  description: '',
  is_demo_data: false,
};

const MAX_SCAN_FILE_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
]);
const ALLOWED_EXTENSIONS = ['.pdf', '.jpg', '.jpeg', '.png', '.webp'];

function formatFileSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function isSupportedCertificateFile(file) {
  if (!file) return false;
  if (file.type && ALLOWED_MIME_TYPES.has(file.type.toLowerCase())) {
    return true;
  }
  const lowerName = (file.name || '').toLowerCase();
  return ALLOWED_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
}

function FieldExtractionBadge({ status }) {
  if (!status) return null;

  if (status === 'detected') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
        <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
        <span>Detected</span>
      </span>
    );
  }

  if (status === 'auto_generated') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-700">
        <Sparkles className="h-3 w-3" aria-hidden="true" />
        <span>Auto-generated</span>
      </span>
    );
  }

  if (status === 'duplicate') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700">
        <AlertCircle className="h-3 w-3" aria-hidden="true" />
        <span>Duplicate ID</span>
      </span>
    );
  }

  if (status === 'missing') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
        <AlertTriangle className="h-3 w-3" aria-hidden="true" />
        <span>Not detected</span>
      </span>
    );
  }

  return null;
}

function getMethodLabel(extractionMethod, ocrConfidence) {
  if (extractionMethod === 'pdf-text') return 'PDF Text Extraction';
  if (extractionMethod === 'gemini-ai') return 'AI Document Extraction';
  if (extractionMethod === 'image-ocr') {
    return typeof ocrConfidence === 'number'
      ? `Image OCR (${ocrConfidence}% confidence)`
      : 'Image OCR';
  }
  return 'Document Extraction';
}

export function CertificateFormModal({ isOpen, onClose, initialData, onSaved }) {
  const isEditing = Boolean(initialData?.id);
  const scanInputId = useId();
  const fileInputRef = useRef(null);

  const [form, setForm] = useState(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [generatingId, setGeneratingId] = useState(false);
  const [error, setError] = useState('');

  // Certificate scan / extraction state (create flow only)
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState('');
  const [scanResult, setScanResult] = useState(null);
  const [fieldStatuses, setFieldStatuses] = useState({});

  useEffect(() => {
    if (!isOpen) return;

    if (initialData) {
      setForm({
        credential_id: initialData.credential_id || '',
        recipient_name: initialData.recipient_name || '',
        certificate_name: initialData.certificate_name || '',
        issuing_organization: initialData.issuing_organization || '',
        completion_date: String(initialData.completion_date || '').slice(0, 10),
        skills: initialData.skills || '',
        description: initialData.description || '',
        is_demo_data: Boolean(initialData.is_demo_data),
      });
    } else {
      setForm({
        ...EMPTY_FORM,
        completion_date: new Date().toISOString().slice(0, 10),
      });
    }

    setError('');
    setSelectedFile(null);
    setScanError('');
    setScanResult(null);
    setFieldStatuses({});
    setIsDragging(false);
    setScanning(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }, [isOpen, initialData]);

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

  const handleChange = (event) => {
    const { name, value, type, checked } = event.target;
    setForm((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));

    if (fieldStatuses[name]) {
      setFieldStatuses((prev) => {
        const next = { ...prev };
        delete next[name];
        return next;
      });
    }
  };

  const handleSelectScanFile = (file) => {
    setScanError('');
    if (!file) return;

    if (!isSupportedCertificateFile(file)) {
      setScanError(
        'Unsupported file type. Please upload a PDF, JPG, JPEG, or PNG certificate file.'
      );
      return;
    }

    if (file.size === 0) {
      setScanError('The selected file is empty. Please choose a valid certificate file.');
      return;
    }

    if (file.size > MAX_SCAN_FILE_BYTES) {
      setScanError('File is too large. Maximum allowed certificate file size is 5 MB.');
      return;
    }

    setSelectedFile(file);
    setScanResult(null);
  };

  const handleClearScanFile = () => {
    setSelectedFile(null);
    setScanError('');
    setScanResult(null);
    setFieldStatuses({});
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleDropFile = (event) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDragging(false);
    const droppedFile = event.dataTransfer?.files?.[0];
    if (droppedFile) {
      handleSelectScanFile(droppedFile);
    }
  };

  const handleScanExtract = async () => {
    if (!selectedFile) {
      setScanError('Please drop or browse a certificate file before scanning.');
      return;
    }

    setScanning(true);
    setScanError('');
    setError('');

    try {
      const response = await api.extractCertificateDocument(selectedFile);
      const extracted = response.extracted || {};

      setForm((prev) => ({
        ...prev,
        credential_id: extracted.credential_id || '',
        recipient_name: extracted.recipient_name || '',
        certificate_name: extracted.certificate_name || '',
        issuing_organization: extracted.issuing_organization || '',
        completion_date: extracted.completion_date || '',
        skills: extracted.skills || '',
        description: extracted.description || '',
      }));

      const nextStatuses = {};
      for (const field of response.detectedFields || []) {
        nextStatuses[field] = 'detected';
      }
      for (const field of response.autoGeneratedFields || []) {
        nextStatuses[field] = 'auto_generated';
      }
      for (const field of response.missingFields || []) {
        nextStatuses[field] = 'missing';
      }
      if (response.duplicateCredential?.exists) {
        nextStatuses.credential_id = 'duplicate';
      }

      setFieldStatuses(nextStatuses);
      setScanResult(response);
    } catch (err) {
      setScanResult(null);
      setScanError(
        err.message ||
          'Automatic extraction failed. You can still enter the certificate details manually below.'
      );
    } finally {
      setScanning(false);
    }
  };

  const handleUseSuggestedId = () => {
    if (!scanResult?.suggestedCredentialId) return;
    setForm((prev) => ({
      ...prev,
      credential_id: scanResult.suggestedCredentialId,
    }));
    setFieldStatuses((prev) => ({
      ...prev,
      credential_id: 'auto_generated',
    }));
    setScanResult((prev) =>
      prev
        ? {
            ...prev,
            duplicateCredential: null,
          }
        : prev
    );
    setError('');
  };

  const handleGenerateId = async () => {
    try {
      setGeneratingId(true);
      setError('');
      const response = await api.generateCredentialId();
      setForm((prev) => ({ ...prev, credential_id: response.credential_id }));
      setFieldStatuses((prev) => ({ ...prev, credential_id: 'auto_generated' }));
      if (scanResult?.duplicateCredential?.exists) {
        setScanResult((prev) => (prev ? { ...prev, duplicateCredential: null } : prev));
      }
    } catch (err) {
      setError(err.message || 'Could not generate a credential ID.');
    } finally {
      setGeneratingId(false);
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');

    const normalizedCredId = form.credential_id.trim().toUpperCase();
    if (normalizedCredId && !/^[A-Za-z0-9][A-Za-z0-9_-]{3,31}$/.test(normalizedCredId)) {
      setError(
        'Credential ID must be 4-32 characters using letters, numbers, hyphens, or underscores.'
      );
      return;
    }

    if (
      scanResult?.duplicateCredential?.exists &&
      normalizedCredId ===
        String(scanResult.duplicateCredential.existing?.credential_id || '').toUpperCase()
    ) {
      setError(
        `Credential ID "${normalizedCredId}" already exists in the registry. Please generate a unique ID or enter a different Credential ID before saving.`
      );
      return;
    }

    const cleanedSkills = form.skills
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (cleanedSkills.length === 0) {
      setError('Please enter at least one valid skill (comma-separated).');
      return;
    }

    setSubmitting(true);

    try {
      const payload = {
        ...form,
        credential_id: normalizedCredId,
        recipient_name: form.recipient_name.trim(),
        certificate_name: form.certificate_name.trim(),
        issuing_organization: form.issuing_organization.trim(),
        skills: cleanedSkills.join(', '),
        description: form.description.trim(),
      };

      const response = isEditing
        ? await api.updateCertificate(initialData.id, payload)
        : await api.createCertificate(payload);

      onSaved(response.certificate, isEditing);
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to save certificate.');
    } finally {
      setSubmitting(false);
    }
  };

  const previewUrlText = form.credential_id.trim()
    ? `${window.location.origin}/verify/${encodeURIComponent(form.credential_id.trim().toUpperCase())}`
    : `${window.location.origin}/verify/<auto-generated>`;

  const isSelectedPdf =
    selectedFile?.type === 'application/pdf' ||
    selectedFile?.name?.toLowerCase().endsWith('.pdf');

  const inputBorderClass = (fieldName) => {
    const status = fieldStatuses[fieldName];
    if (status === 'duplicate') {
      return 'border-rose-300 bg-rose-50/30 focus:border-rose-600 focus:ring-rose-600/20';
    }
    if (status === 'missing') {
      return 'border-amber-300 bg-amber-50/20 focus:border-blue-600 focus:ring-blue-600/20';
    }
    if (status === 'detected') {
      return 'border-emerald-300 bg-emerald-50/10 focus:border-blue-600 focus:ring-blue-600/20';
    }
    return 'border-slate-300 focus:border-blue-600 focus:ring-blue-600/20';
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? 'Edit Certificate Record' : 'Issue New Certificate'}
      maxWidthClass="max-w-2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700"
          >
            {error}
          </div>
        )}

        {/* Scan Certificate Upload Section (New Certificate Flow) */}
        {!isEditing && (
          <section
            aria-label="Scan Certificate"
            className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-100 text-blue-600">
                  <ScanSearch className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Scan Certificate</h3>
                  <p className="text-xs text-slate-500">
                    Upload a certificate PDF or image to auto-fill fields, or enter details manually
                    below.
                  </p>
                </div>
              </div>
              <span className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
                PDF, JPG, JPEG, PNG &bull; Max 5 MB
              </span>
            </div>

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
              onDrop={handleDropFile}
              className={`mt-3 rounded-xl border-2 border-dashed p-4 transition ${
                isDragging
                  ? 'border-blue-500 bg-blue-50/70'
                  : selectedFile
                    ? 'border-blue-200 bg-white'
                    : 'border-slate-300 bg-white hover:border-blue-400 hover:bg-blue-50/30'
              }`}
            >
              <input
                ref={fileInputRef}
                id={scanInputId}
                type="file"
                accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                onChange={(e) => handleSelectScanFile(e.target.files?.[0])}
                className="sr-only"
              />

              {!selectedFile ? (
                <div className="flex flex-col items-center justify-center py-2 text-center">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                    <UploadCloud className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <p className="mt-2 text-sm font-semibold text-slate-800">
                    Drag &amp; drop certificate file here, or{' '}
                    <label
                      htmlFor={scanInputId}
                      className="cursor-pointer font-bold text-blue-600 underline decoration-blue-300 underline-offset-2 hover:text-blue-700"
                    >
                      Browse File
                    </label>
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Supported formats: PDF, JPG, JPEG, PNG. Processed securely in memory without
                    permanent file storage.
                  </p>
                </div>
              ) : (
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex min-w-0 items-center gap-3">
                    {previewUrl ? (
                      <img
                        src={previewUrl}
                        alt="Uploaded certificate preview"
                        className="h-12 w-12 shrink-0 rounded-lg border border-slate-200 object-cover"
                      />
                    ) : (
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-blue-200 bg-blue-50 text-blue-600">
                        {isSelectedPdf ? (
                          <FileText className="h-6 w-6" aria-hidden="true" />
                        ) : (
                          <ImageIcon className="h-6 w-6" aria-hidden="true" />
                        )}
                      </div>
                    )}

                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900">
                        {selectedFile.name}
                      </p>
                      <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span>{formatFileSize(selectedFile.size)}</span>
                        <span>&bull;</span>
                        <span>{isSelectedPdf ? 'PDF Document' : 'Image File'}</span>
                        <label
                          htmlFor={scanInputId}
                          className="cursor-pointer font-semibold text-blue-600 hover:underline"
                        >
                          Replace
                        </label>
                      </div>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={handleClearScanFile}
                      disabled={scanning}
                      aria-label="Remove selected certificate file"
                      className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 transition hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={handleScanExtract}
                      disabled={scanning}
                      className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 sm:flex-initial sm:text-sm"
                    >
                      {scanning ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                          <span>Extracting Details...</span>
                        </>
                      ) : (
                        <>
                          <ScanSearch className="h-4 w-4" aria-hidden="true" />
                          <span>Scan / Extract Details</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {scanError && (
              <div
                role="alert"
                className="mt-3 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{scanError}</span>
              </div>
            )}

            {scanResult && (
              <div className="mt-3 space-y-2.5">
                <div
                  role="status"
                  className="flex flex-col gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50/90 px-3.5 py-2.5 text-xs text-emerald-900"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-semibold">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                      <span>{scanResult.message}</span>
                    </span>
                    <span className="rounded-full border border-emerald-200 bg-white px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                      {getMethodLabel(scanResult.extractionMethod, scanResult.ocrConfidence)}
                    </span>
                  </div>
                  <p className="text-[11px] text-emerald-800">
                    Detected {scanResult.detectedFields?.length || 0} field(s)
                    {scanResult.missingFields?.length > 0
                      ? ` • ${scanResult.missingFields.length} field(s) need manual entry`
                      : ' • All key fields populated'}
                    .
                  </p>
                </div>

                {scanResult.duplicateCredential?.exists && (
                  <div
                    role="alert"
                    className="flex flex-col gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex items-start gap-2">
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
                      <span>
                        Credential ID{' '}
                        <strong className="font-mono">
                          {scanResult.duplicateCredential.existing?.credential_id}
                        </strong>{' '}
                        already exists in the registry. Switch to a unique ID before saving.
                      </span>
                    </div>
                    {scanResult.suggestedCredentialId && (
                      <button
                        type="button"
                        onClick={handleUseSuggestedId}
                        className="inline-flex min-h-[36px] shrink-0 items-center justify-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-rose-700"
                      >
                        <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Use {scanResult.suggestedCredentialId}</span>
                      </button>
                    )}
                  </div>
                )}

                {scanResult.warnings?.length > 0 && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50/90 px-3.5 py-2.5 text-xs text-amber-900">
                    <ul className="list-disc space-y-1 pl-4">
                      {scanResult.warnings.map((warning, idx) => (
                        <li key={idx}>{warning}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {scanResult.extracted?.detected_verification_url && (
                  <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-blue-100 bg-white px-3 py-2 text-xs text-slate-600">
                    <ExternalLink className="h-3.5 w-3.5 shrink-0 text-blue-600" aria-hidden="true" />
                    <span className="font-semibold text-slate-700">Source URL detected:</span>
                    <span className="break-all font-mono text-[11px] text-slate-600">
                      {scanResult.extracted.detected_verification_url}
                    </span>
                  </div>
                )}
              </div>
            )}
          </section>
        )}

        {!isEditing && (
          <div className="relative flex items-center py-0.5">
            <div className="flex-grow border-t border-slate-200" />
            <span className="mx-3 shrink-0 text-xs font-semibold uppercase tracking-wider text-slate-400">
              Certificate Details
            </span>
            <div className="flex-grow border-t border-slate-200" />
          </div>
        )}

        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="credential_id" className="block text-sm font-semibold text-slate-700">
              Credential ID {isEditing ? '*' : '(leave blank to auto-generate)'}
            </label>
            <FieldExtractionBadge status={fieldStatuses.credential_id} />
          </div>
          <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
            <input
              id="credential_id"
              name="credential_id"
              type="text"
              value={form.credential_id}
              onChange={handleChange}
              required={isEditing}
              placeholder="e.g., CV-2026-48120"
              className={`min-w-0 flex-1 rounded-xl border px-3.5 py-2.5 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${inputBorderClass('credential_id')}`}
            />
            <button
              type="button"
              onClick={handleGenerateId}
              disabled={generatingId}
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-4 py-2 text-sm font-semibold text-blue-700 transition hover:bg-blue-100 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              <span>{generatingId ? 'Generating...' : 'Generate ID'}</span>
            </button>
          </div>
          <p className="mt-1.5 break-all text-xs text-slate-500">
            Verification URL preview:{' '}
            <span className="font-mono text-slate-700">{previewUrlText}</span>
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <label
                htmlFor="recipient_name"
                className="block text-sm font-semibold text-slate-700"
              >
                Recipient Name *
              </label>
              <FieldExtractionBadge status={fieldStatuses.recipient_name} />
            </div>
            <input
              id="recipient_name"
              name="recipient_name"
              type="text"
              required
              minLength={2}
              maxLength={150}
              value={form.recipient_name}
              onChange={handleChange}
              placeholder="Full name of recipient"
              className={`mt-1.5 w-full rounded-xl border px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${inputBorderClass('recipient_name')}`}
            />
          </div>

          <div>
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <label
                htmlFor="completion_date"
                className="block text-sm font-semibold text-slate-700"
              >
                Completion Date *
              </label>
              <FieldExtractionBadge status={fieldStatuses.completion_date} />
            </div>
            <input
              id="completion_date"
              name="completion_date"
              type="date"
              required
              value={form.completion_date}
              onChange={handleChange}
              className={`mt-1.5 w-full rounded-xl border px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 ${inputBorderClass('completion_date')}`}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <label
                htmlFor="certificate_name"
                className="block text-sm font-semibold text-slate-700"
              >
                Certificate / Course Name *
              </label>
              <FieldExtractionBadge status={fieldStatuses.certificate_name} />
            </div>
            <input
              id="certificate_name"
              name="certificate_name"
              type="text"
              required
              minLength={2}
              maxLength={200}
              value={form.certificate_name}
              onChange={handleChange}
              placeholder="e.g., Full-Stack Web Engineering"
              className={`mt-1.5 w-full rounded-xl border px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${inputBorderClass('certificate_name')}`}
            />
          </div>

          <div>
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <label
                htmlFor="issuing_organization"
                className="block text-sm font-semibold text-slate-700"
              >
                Issuing Organization *
              </label>
              <FieldExtractionBadge status={fieldStatuses.issuing_organization} />
            </div>
            <input
              id="issuing_organization"
              name="issuing_organization"
              type="text"
              required
              minLength={2}
              maxLength={180}
              value={form.issuing_organization}
              onChange={handleChange}
              placeholder="e.g., Northstar Open Academy"
              className={`mt-1.5 w-full rounded-xl border px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${inputBorderClass('issuing_organization')}`}
            />
          </div>
        </div>

        <div>
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <label htmlFor="skills" className="block text-sm font-semibold text-slate-700">
              Verified Skills (comma-separated) *
            </label>
            <FieldExtractionBadge status={fieldStatuses.skills} />
          </div>
          <input
            id="skills"
            name="skills"
            type="text"
            required
            minLength={2}
            maxLength={1000}
            value={form.skills}
            onChange={handleChange}
            placeholder="e.g., React, Node.js, MySQL, REST APIs"
            className={`mt-1.5 w-full rounded-xl border px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${inputBorderClass('skills')}`}
          />
        </div>

        <div>
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <label htmlFor="description" className="block text-sm font-semibold text-slate-700">
              Description *
            </label>
            <FieldExtractionBadge status={fieldStatuses.description} />
          </div>
          <textarea
            id="description"
            name="description"
            required
            rows={3}
            minLength={5}
            maxLength={3000}
            value={form.description}
            onChange={handleChange}
            placeholder="Describe the coursework, assessment criteria, or competencies earned..."
            className={`mt-1.5 w-full rounded-xl border px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${inputBorderClass('description')}`}
          />
        </div>

        <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-700">
          <input
            type="checkbox"
            name="is_demo_data"
            checked={form.is_demo_data}
            onChange={handleChange}
            className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
          />
          <span>Mark this record as fictional demonstration data</span>
        </label>

        <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting || scanning}
            className="min-h-[44px] rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-60"
          >
            {submitting
              ? isEditing
                ? 'Saving Changes...'
                : 'Issuing Certificate...'
              : isEditing
                ? 'Save Changes'
                : 'Issue Certificate'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
