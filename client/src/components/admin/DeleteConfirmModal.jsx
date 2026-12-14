import { AlertTriangle } from 'lucide-react';
import { Modal } from '../common/Modal.jsx';

export function DeleteConfirmModal({ certificate, isDeleting, onConfirm, onClose }) {
  return (
    <Modal
      isOpen={Boolean(certificate)}
      onClose={onClose}
      title="Delete Certificate Record"
      maxWidthClass="max-w-md"
    >
      <div className="space-y-4">
        <div className="flex items-start gap-3.5 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-rose-800 dark:border-rose-900/70 dark:bg-rose-950/50 dark:text-rose-200">
          <AlertTriangle
            className="mt-0.5 h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400"
            aria-hidden="true"
          />
          <div className="text-sm">
            <p className="font-semibold">This action cannot be undone.</p>
            <p className="mt-1 text-rose-700 dark:text-rose-300">
              Credential <strong className="font-mono">{certificate?.credential_id}</strong> for{' '}
              <strong>{certificate?.recipient_name}</strong> will be permanently removed from the
              registry.
            </p>
          </div>
        </div>

        <div className="flex justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            disabled={isDeleting}
            className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isDeleting}
            className="min-h-[44px] rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-rose-700 disabled:opacity-60"
          >
            {isDeleting ? 'Deleting...' : 'Delete Certificate'}
          </button>
        </div>
      </div>
    </Modal>
  );
}
