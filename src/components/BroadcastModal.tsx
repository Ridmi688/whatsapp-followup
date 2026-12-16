import { AlertCircle, Send, X } from 'lucide-react';
import type { ContactRow, ImageAttachment } from '../types';
import { renderMessageTemplate } from '../lib/contacts';

interface BroadcastModalProps {
  isOpen: boolean;
  recipients: ContactRow[];
  messageTemplate: string;
  imageAttachment: ImageAttachment | null;
  imageUrl: string;
  onCancel: () => void;
  onConfirm: () => void;
}

export function BroadcastModal({
  isOpen,
  recipients,
  messageTemplate,
  imageAttachment,
  imageUrl,
  onCancel,
  onConfirm,
}: BroadcastModalProps) {
  if (!isOpen) return null;

  const uniqueSectors = Array.from(new Set(recipients.map((r) => r.sector))).slice(0, 6);
  const sample = recipients[0];
  const sampleMessage = sample ? renderMessageTemplate(messageTemplate, sample) : messageTemplate;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-broadcast-title"
      className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
    >
      <div className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-6">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-5 h-5 text-teal-700 shrink-0" />
            <h3 id="confirm-broadcast-title" className="text-base font-semibold text-slate-900">
              Confirm WhatsApp Batch Broadcast
            </h3>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close confirmation dialog"
            className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-sm text-slate-600 mt-3 leading-relaxed">
          You are about to send a WhatsApp broadcast to{' '}
          <span className="font-semibold text-slate-900 tabular-nums">
            {recipients.length} recipient{recipients.length === 1 ? '' : 's'}
          </span>{' '}
          at once.
        </p>

        <div className="mt-4 p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-2 text-xs text-slate-700">
          <div className="flex justify-between gap-4">
            <span className="text-slate-500">Sectors included</span>
            <span className="font-medium text-right">{uniqueSectors.join(', ')}</span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-slate-500">Image attached</span>
            <span className="font-medium">
              {imageAttachment
                ? imageAttachment.name
                : imageUrl.trim()
                  ? 'External HTTPS image URL'
                  : 'Text only (no image)'}
            </span>
          </div>
          {sample && (
            <div className="pt-2 border-t border-slate-200">
              <div className="text-slate-500 mb-1">
                Sample for {sample.name} ({sample.normalizedPhone}):
              </div>
              <div className="text-slate-900 whitespace-pre-wrap break-words bg-white p-2.5 rounded border border-slate-200">
                {sampleMessage || '(Image without caption)'}
              </div>
            </div>
          )}
        </div>

        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="h-10 px-4 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="h-10 px-5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg inline-flex items-center gap-2 cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            Send Broadcast Now
          </button>
        </div>
      </div>
    </div>
  );
}
