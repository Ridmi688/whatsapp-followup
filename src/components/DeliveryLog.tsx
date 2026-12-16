import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  SkipForward,
  XCircle,
} from 'lucide-react';
import type { ContactRow, DeliveryLogEntry, ImageAttachment } from '../types';
import { downloadDeliveryCsv, renderMessageTemplate } from '../lib/contacts';

interface DeliveryLogProps {
  deliveryMode: 'cloud_api' | 'web_queue';
  isSending: boolean;
  progressTotal: number;
  progressDone: number;
  batchError: string | null;
  logs: DeliveryLogEntry[];
  webQueueContacts: ContactRow[];
  messageTemplate: string;
  imageAttachment: ImageAttachment | null;
  copiedImageToast: boolean;
  onCopyImageToClipboard: () => void;
  onMarkQueueStatus: (contactId: string, status: 'sent' | 'skipped') => void;
}

export function DeliveryLog({
  deliveryMode,
  isSending,
  progressTotal,
  progressDone,
  batchError,
  logs,
  webQueueContacts,
  messageTemplate,
  imageAttachment,
  copiedImageToast,
  onCopyImageToClipboard,
  onMarkQueueStatus,
}: DeliveryLogProps) {
  const sentCount = logs.filter((l) => l.status === 'sent').length;
  const failedCount = logs.filter((l) => l.status === 'failed').length;
  const pct = progressTotal > 0 ? Math.round((progressDone / progressTotal) * 100) : 0;

  return (
    <section className="bg-white border border-slate-200 rounded-xl p-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            04. Dispatch Queue &amp; Delivery Log
          </h2>
          <div className="text-xs text-slate-500 mt-1 flex flex-wrap items-center gap-2 tabular-nums">
            <span>{logs.length} processed</span>
            <span aria-hidden="true">·</span>
            <span className="text-emerald-700 font-medium">{sentCount} sent</span>
            {failedCount > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-rose-700 font-medium">{failedCount} failed</span>
              </>
            )}
          </div>
        </div>

        {logs.length > 0 && (
          <button
            type="button"
            onClick={() => downloadDeliveryCsv(logs)}
            className="h-9 px-3.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Download Report (CSV)
          </button>
        )}
      </div>

      {isSending && (
        <div className="mt-4 p-4 rounded-lg bg-slate-50 border border-slate-200">
          <div className="flex items-center justify-between text-xs font-medium text-slate-700 mb-2 tabular-nums">
            <span>Sending batch via WhatsApp Cloud API...</span>
            <span>
              {progressDone} / {progressTotal} ({pct}%)
            </span>
          </div>
          <div className="w-full h-2 rounded-full bg-slate-200 overflow-hidden">
            <div
              className="h-full bg-teal-700 transition-transform duration-150 origin-left"
              style={{ transform: `scaleX(${progressTotal > 0 ? progressDone / progressTotal : 0})` }}
            />
          </div>
        </div>
      )}

      {batchError && (
        <div className="mt-4 p-3.5 rounded-lg border border-rose-200 bg-rose-50 text-sm text-rose-800">
          {batchError}
        </div>
      )}

      {deliveryMode === 'web_queue' && webQueueContacts.length > 0 && (
        <div className="mt-4 space-y-3">
          <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-xs text-slate-600 leading-relaxed">
              Click <span className="font-semibold text-slate-900">Open WhatsApp</span> on each row
              to launch the chat with pre-filled personalized text.
              {imageAttachment &&
                ' Copy the attached image first, then paste it directly into the WhatsApp chat.'}
            </div>
            {imageAttachment && (
              <button
                type="button"
                onClick={onCopyImageToClipboard}
                className="h-9 px-3.5 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-lg inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                {copiedImageToast ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    Image Copied
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Copy Image to Clipboard
                  </>
                )}
              </button>
            )}
          </div>

          <div className="border border-slate-200 rounded-lg divide-y divide-slate-200 max-h-80 overflow-y-auto">
            {webQueueContacts.map((contact) => {
              const digits = contact.normalizedPhone.replace(/[^0-9]/g, '');
              const text = renderMessageTemplate(messageTemplate, contact);
              const waHref = `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
              const isDone = contact.status === 'sent' || contact.status === 'skipped';

              return (
                <div
                  key={contact.id}
                  className={`p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    isDone ? 'bg-slate-50/70 opacity-75' : 'bg-white'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-900">
                      {contact.name}{' '}
                      <span className="font-mono text-xs text-slate-500 ml-1 tabular-nums">
                        {contact.normalizedPhone}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 truncate mt-0.5">
                      {contact.sector} · {text}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <a
                      href={waHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="h-8 px-3 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-md inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      Open WhatsApp
                      <ExternalLink className="w-3 h-3" />
                    </a>
                    <button
                      type="button"
                      onClick={() => onMarkQueueStatus(contact.id, 'sent')}
                      disabled={contact.status === 'sent'}
                      className="h-8 px-2.5 text-xs font-medium text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-md inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Mark Sent
                    </button>
                    <button
                      type="button"
                      onClick={() => onMarkQueueStatus(contact.id, 'skipped')}
                      disabled={contact.status === 'skipped'}
                      className="h-8 px-2.5 text-xs font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-md inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      <SkipForward className="w-3.5 h-3.5" />
                      Skip
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {logs.length > 0 ? (
        <div className="mt-4 border border-slate-200 rounded-lg overflow-hidden">
          <div className="overflow-x-auto max-h-72 overflow-y-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-slate-50 border-b border-slate-200 sticky top-0">
                <tr className="text-xs font-semibold text-slate-600">
                  <th className="py-2.5 px-3">Time</th>
                  <th className="py-2.5 px-3">Recipient</th>
                  <th className="py-2.5 px-3">Number</th>
                  <th className="py-2.5 px-3">Sector</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-xs">
                {logs.map((entry) => (
                  <tr key={entry.id} className="h-9">
                    <td className="py-2 px-3 font-mono text-slate-500 tabular-nums whitespace-nowrap">
                      {new Date(entry.timestamp).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit',
                      })}
                    </td>
                    <td className="py-2 px-3 font-medium text-slate-900 whitespace-nowrap">
                      {entry.name}
                    </td>
                    <td className="py-2 px-3 font-mono text-slate-700 tabular-nums whitespace-nowrap">
                      {entry.phone}
                    </td>
                    <td className="py-2 px-3 text-slate-600 whitespace-nowrap">{entry.sector}</td>
                    <td className="py-2 px-3 whitespace-nowrap">
                      {entry.status === 'sent' ? (
                        <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Sent
                        </span>
                      ) : entry.status === 'failed' ? (
                        <span className="inline-flex items-center gap-1 font-medium text-rose-700">
                          <XCircle className="w-3.5 h-3.5" />
                          Failed
                        </span>
                      ) : (
                        <span className="text-slate-500 font-medium">Skipped</span>
                      )}
                    </td>
                    <td className="py-2 px-3 text-slate-500 max-w-xs truncate">
                      {entry.messageId ?? entry.errorMessage ?? 'Completed'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        deliveryMode === 'cloud_api' && (
          <div className="mt-4 p-8 rounded-lg border border-dashed border-slate-300 text-center">
            <p className="text-sm font-medium text-slate-700">No broadcasts sent yet</p>
            <p className="text-xs text-slate-500 mt-1">
              Delivery receipts, WhatsApp message IDs, and error logs will stream here in real
              time once you send a batch.
            </p>
          </div>
        )
      )}
    </section>
  );
}
