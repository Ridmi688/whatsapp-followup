import { useRef, type ChangeEvent } from 'react';
import {
  Check,
  Copy,
  Image as ImageIcon,
  KeyRound,
  Send,
  Trash2,
  Upload,
} from 'lucide-react';
import type { ContactRow, ImageAttachment } from '../types';
import { renderMessageTemplate } from '../lib/contacts';

interface CampaignComposerProps {
  messageTemplate: string;
  onChangeMessage: (val: string) => void;
  availableVariables: string[];
  imageAttachment: ImageAttachment | null;
  imageUrl: string;
  onSelectImageFile: (attachment: ImageAttachment | null) => void;
  onChangeImageUrl: (url: string) => void;
  imageError: string | null;
  onSetImageError: (err: string | null) => void;
  previewContact: ContactRow | null;
  selectedCount: number;
  deliveryMode: 'cloud_api' | 'web_queue';
  onChangeDeliveryMode: (mode: 'cloud_api' | 'web_queue') => void;
  serverConfigured: boolean;
  phoneNumberId: string;
  accessToken: string;
  onChangePhoneNumberId: (val: string) => void;
  onChangeAccessToken: (val: string) => void;
  isSending: boolean;
  onRequestBroadcast: () => void;
  onStartWebQueue: () => void;
  copiedImageToast: boolean;
  onCopyImageToClipboard: () => void;
}

const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_BYTES = 5 * 1024 * 1024;

export function CampaignComposer({
  messageTemplate,
  onChangeMessage,
  availableVariables,
  imageAttachment,
  imageUrl,
  onSelectImageFile,
  onChangeImageUrl,
  imageError,
  onSetImageError,
  previewContact,
  selectedCount,
  deliveryMode,
  onChangeDeliveryMode,
  serverConfigured,
  phoneNumberId,
  accessToken,
  onChangePhoneNumberId,
  onChangeAccessToken,
  isSending,
  onRequestBroadcast,
  onStartWebQueue,
  copiedImageToast,
  onCopyImageToClipboard,
}: CampaignComposerProps) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const insertVariable = (token: string) => {
    const tag = `{{${token}}}`;
    const el = textareaRef.current;
    if (!el) {
      onChangeMessage(messageTemplate + tag);
      return;
    }
    const start = el.selectionStart ?? messageTemplate.length;
    const end = el.selectionEnd ?? messageTemplate.length;
    const next = messageTemplate.slice(0, start) + tag + messageTemplate.slice(end);
    onChangeMessage(next);
    requestAnimationFrame(() => {
      el.focus();
      const pos = start + tag.length;
      el.setSelectionRange(pos, pos);
    });
  };

  const handleImageUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!ALLOWED_TYPES.has(file.type)) {
      onSetImageError('Please select a JPEG, PNG, or WebP image.');
      return;
    }
    if (file.size > MAX_BYTES) {
      onSetImageError('WhatsApp images must be 5 MB or smaller.');
      return;
    }

    onSetImageError(null);
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      const base64 = dataUrl.split(',')[1] ?? '';
      const img = new window.Image();
      img.onload = () => {
        onSelectImageFile({
          name: file.name,
          mimeType: file.type as ImageAttachment['mimeType'],
          sizeBytes: file.size,
          dataUrl,
          base64,
          width: img.naturalWidth,
          height: img.naturalHeight,
        });
      };
      img.onerror = () => {
        onSelectImageFile({
          name: file.name,
          mimeType: file.type as ImageAttachment['mimeType'],
          sizeBytes: file.size,
          dataUrl,
          base64,
        });
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  };

  const renderedPreview = previewContact
    ? renderMessageTemplate(messageTemplate, previewContact)
    : messageTemplate;

  const hasImage = Boolean(imageAttachment || imageUrl.trim());
  const canSendCloudApi =
    selectedCount > 0 &&
    (Boolean(messageTemplate.trim()) || hasImage) &&
    (serverConfigured || (Boolean(phoneNumberId.trim()) && Boolean(accessToken.trim())));

  const canStartWebQueue = selectedCount > 0 && (Boolean(messageTemplate.trim()) || hasImage);

  return (
    <section className="bg-white border border-slate-200 rounded-xl p-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            03. Message &amp; Image Composer
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Personalize your text using spreadsheet columns and attach an image to send together.
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
          <button
            type="button"
            onClick={() => onChangeDeliveryMode('cloud_api')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              deliveryMode === 'cloud_api'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            WhatsApp Cloud API (Auto-Batch)
          </button>
          <button
            type="button"
            onClick={() => onChangeDeliveryMode('web_queue')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              deliveryMode === 'web_queue'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            WhatsApp Web Queue
          </button>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 space-y-5">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <label htmlFor="campaign-message" className="text-sm font-medium text-slate-800">
                Message Text / Image Caption
              </label>
              <span className="text-xs text-slate-500 tabular-nums">
                {messageTemplate.length} / {hasImage ? '1024' : '4096'} chars
              </span>
            </div>

            <textarea
              ref={textareaRef}
              id="campaign-message"
              rows={5}
              value={messageTemplate}
              onChange={(e) => onChangeMessage(e.target.value)}
              placeholder="Hi {{name}}, we have an update for partners in the {{sector}} sector..."
              className="w-full p-3.5 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-teal-700 leading-relaxed resize-y"
            />

            <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
              <span className="text-xs text-slate-500 mr-1">Insert field:</span>
              {availableVariables.map((varName) => (
                <button
                  key={varName}
                  type="button"
                  onClick={() => insertVariable(varName)}
                  className="px-2.5 py-1 text-xs font-mono font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors cursor-pointer whitespace-nowrap"
                >
                  {`{{${varName}}}`}
                </button>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium text-slate-800">
                Image Attachment (sent with text)
              </span>
              {imageAttachment && (
                <button
                  type="button"
                  onClick={() => onSelectImageFile(null)}
                  className="text-xs font-medium text-rose-700 hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Remove image
                </button>
              )}
            </div>

            {imageAttachment ? (
              <div className="p-3.5 rounded-lg border border-slate-200 bg-slate-50 flex items-center gap-4">
                <img
                  src={imageAttachment.dataUrl}
                  alt={imageAttachment.name}
                  referrerPolicy="no-referrer"
                  className="w-16 h-16 rounded-md object-cover border border-slate-200 shrink-0 bg-white"
                />
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium text-slate-900 truncate">
                    {imageAttachment.name}
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5 tabular-nums">
                    {(imageAttachment.sizeBytes / 1024).toFixed(0)} KB
                    {imageAttachment.width && imageAttachment.height
                      ? ` · ${imageAttachment.width}×${imageAttachment.height}px`
                      : ''}
                  </div>
                </div>
                {deliveryMode === 'web_queue' && (
                  <button
                    type="button"
                    onClick={onCopyImageToClipboard}
                    className="h-9 px-3 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                  >
                    {copiedImageToast ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-700" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Copy Image
                      </>
                    )}
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                <label className="flex items-center justify-center gap-3 p-4 rounded-lg border border-dashed border-slate-300 bg-slate-50 hover:bg-slate-100/70 transition-colors cursor-pointer">
                  <Upload className="w-4 h-4 text-teal-700 shrink-0" />
                  <span className="text-sm text-slate-700">
                    Upload JPG, PNG, or WebP image (max 5 MB)
                  </span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleImageUpload}
                    className="sr-only"
                  />
                </label>

                {deliveryMode === 'cloud_api' && (
                  <div>
                    <label
                      htmlFor="image-url-input"
                      className="block text-xs text-slate-500 mb-1"
                    >
                      Or paste a public HTTPS image URL
                    </label>
                    <input
                      id="image-url-input"
                      type="url"
                      value={imageUrl}
                      onChange={(e) => onChangeImageUrl(e.target.value)}
                      placeholder="https://example.com/campaign-banner.jpg"
                      className="w-full h-9 px-3 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-teal-700"
                    />
                  </div>
                )}
              </div>
            )}

            {imageError && <p className="text-xs text-rose-700 mt-2">{imageError}</p>}
          </div>

          {deliveryMode === 'cloud_api' && (
            <div className="pt-4 border-t border-slate-200">
              <div className="flex items-center gap-2 mb-2">
                <KeyRound className="w-4 h-4 text-slate-500" />
                <span className="text-sm font-medium text-slate-800">
                  WhatsApp Cloud API Credentials
                </span>
              </div>

              {serverConfigured ? (
                <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg p-3">
                  Server WhatsApp Cloud API credentials are configured and ready for batch dispatch.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-lg bg-slate-50 border border-slate-200">
                  <div>
                    <label
                      htmlFor="wa-phone-id"
                      className="block text-xs font-medium text-slate-600 mb-1"
                    >
                      Phone Number ID (Meta Developer)
                    </label>
                    <input
                      id="wa-phone-id"
                      type="text"
                      value={phoneNumberId}
                      onChange={(e) => onChangePhoneNumberId(e.target.value)}
                      placeholder="e.g. 104829301928374"
                      className="w-full h-9 px-3 text-xs font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="wa-token"
                      className="block text-xs font-medium text-slate-600 mb-1"
                    >
                      WhatsApp Cloud Access Token
                    </label>
                    <input
                      id="wa-token"
                      type="password"
                      value={accessToken}
                      onChange={(e) => onChangeAccessToken(e.target.value)}
                      placeholder="EAAG..."
                      className="w-full h-9 px-3 text-xs font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
                    />
                  </div>
                  <p className="sm:col-span-2 text-xs text-slate-500">
                    Held in memory for this session only, or use WhatsApp Web Queue mode if you do
                    not have a Meta Business API token yet.
                  </p>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 flex flex-col justify-between bg-slate-50 border border-slate-200 rounded-xl p-5">
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold text-slate-700">
                WhatsApp Message Preview
              </span>
              <span className="text-xs text-slate-500 truncate max-w-[180px]">
                {previewContact ? `${previewContact.name} · ${previewContact.sector}` : 'Sample'}
              </span>
            </div>

            <div className="rounded-lg border border-slate-200 bg-[#EFEAE2] p-4 min-h-[240px] flex flex-col justify-end">
              <div className="bg-white rounded-lg p-2.5 border border-slate-200/80 max-w-[92%] self-start">
                {imageAttachment ? (
                  <img
                    src={imageAttachment.dataUrl}
                    alt="Campaign preview"
                    referrerPolicy="no-referrer"
                    className="w-full max-h-48 object-cover rounded-md mb-2"
                  />
                ) : imageUrl.trim().startsWith('https://') ? (
                  <img
                    src={imageUrl.trim()}
                    alt="Campaign URL preview"
                    referrerPolicy="no-referrer"
                    className="w-full max-h-48 object-cover rounded-md mb-2"
                  />
                ) : (
                  <div className="w-full h-24 rounded-md bg-slate-100 border border-dashed border-slate-300 flex items-center justify-center gap-2 text-xs text-slate-400 mb-2">
                    <ImageIcon className="w-4 h-4" />
                    No image attached
                  </div>
                )}

                <p className="text-sm text-slate-900 whitespace-pre-wrap break-words leading-relaxed">
                  {renderedPreview || 'Your personalized message will appear here...'}
                </p>
                <div className="text-[11px] text-slate-400 text-right mt-1 tabular-nums">
                  {new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </div>
              </div>
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-slate-200">
            {deliveryMode === 'cloud_api' ? (
              <button
                type="button"
                onClick={onRequestBroadcast}
                disabled={!canSendCloudApi || isSending}
                className="w-full h-11 px-5 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed tabular-nums"
              >
                <Send className="w-4 h-4" />
                {isSending
                  ? 'Broadcasting...'
                  : `Send Text & Image to ${selectedCount} Contact${selectedCount === 1 ? '' : 's'}`}
              </button>
            ) : (
              <button
                type="button"
                onClick={onStartWebQueue}
                disabled={!canStartWebQueue}
                className="w-full h-11 px-5 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed tabular-nums"
              >
                <Send className="w-4 h-4" />
                {`Prepare WhatsApp Web Queue (${selectedCount} Contact${selectedCount === 1 ? '' : 's'})`}
              </button>
            )}

            {selectedCount === 0 && (
              <p className="text-xs text-slate-500 text-center mt-2">
                Load a Google Sheet and select at least one valid number to enable sending.
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
