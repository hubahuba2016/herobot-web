import { AlertTriangle, X } from 'lucide-react';

export interface ConfirmationSpec {
  title: string;
  description: string;
  details: Array<{ label: string; value: string }>;
  confirmLabel: string;
  destructive?: boolean;
}

interface ConfirmActionModalProps {
  spec: ConfirmationSpec | null;
  isExecuting: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmActionModal({
  spec,
  isExecuting,
  onConfirm,
  onCancel,
}: ConfirmActionModalProps) {
  if (!spec) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-action-title"
    >
      <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#1C1E22] border border-[#E2E0DA] dark:border-[#2A2D33] p-6 shadow-2xl space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <AlertTriangle
              className={`w-5 h-5 shrink-0 ${
                spec.destructive ? 'text-[#DC2626]' : 'text-[#D97706]'
              }`}
            />
            <h2
              id="confirm-action-title"
              className="text-lg font-display font-semibold text-[#18191B] dark:text-white"
            >
              {spec.title}
            </h2>
          </div>
          <button
            type="button"
            disabled={isExecuting}
            onClick={onCancel}
            className="p-1 rounded-lg text-[#62605B] hover:text-[#18191B] dark:hover:text-white cursor-pointer"
            aria-label="Cancel action"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-sm text-[#4A4843] dark:text-[#C5C3BC] leading-relaxed">
          {spec.description}
        </p>

        {spec.details.length > 0 && (
          <div className="rounded-xl bg-[#F5F4F0] dark:bg-[#141517] border border-[#E2E0DA] dark:border-[#2A2D33] divide-y divide-[#E2E0DA] dark:divide-[#2A2D33] text-xs">
            {spec.details.map((item, idx) => (
              <div key={idx} className="px-3.5 py-2.5 space-y-0.5">
                <div className="font-medium text-[#62605B] dark:text-[#9D9B95]">
                  {item.label}
                </div>
                <div className="font-mono text-[#18191B] dark:text-white break-words whitespace-pre-wrap max-h-28 overflow-y-auto">
                  {item.value}
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[#E2E0DA] dark:border-[#2A2D33]">
          <button
            type="button"
            disabled={isExecuting}
            onClick={onCancel}
            className="px-4 py-2 rounded-xl border border-[#E2E0DA] dark:border-[#2E323A] text-xs font-medium text-[#52504B] dark:text-[#B9B6AE] hover:text-[#18191B] dark:hover:text-white cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isExecuting}
            onClick={onConfirm}
            className={`px-4 py-2 rounded-xl text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60 ${
              spec.destructive
                ? 'bg-[#DC2626] hover:bg-[#B91C1C]'
                : 'bg-[#2563EB] hover:bg-[#1D4ED8]'
            }`}
          >
            {isExecuting ? 'Applying...' : spec.confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
