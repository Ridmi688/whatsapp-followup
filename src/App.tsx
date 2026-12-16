import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  getAccessToken,
  getFirebaseIdToken,
  googleSignIn,
  initAuth,
  logout,
} from './lib/firebase';
import {
  getSpreadsheetMetadata,
  listUserSpreadsheets,
  readSheetValues,
  WorkspaceApiError,
} from './lib/googleSheets';
import {
  buildContactsFromRows,
  detectColumnMapping,
  normalizePhoneNumber,
  parseCsvText,
  renderMessageTemplate,
} from './lib/contacts';
import type {
  BatchStreamEvent,
  ColumnMapping,
  ContactRow,
  DeliveryLogEntry,
  ImageAttachment,
  SheetTab,
  SpreadsheetFile,
} from './types';
import { SignedOutLanding } from './components/SignedOutLanding';
import { SheetImporter } from './components/SheetImporter';
import { ContactsGrid } from './components/ContactsGrid';
import { CampaignComposer } from './components/CampaignComposer';
import { BroadcastModal } from './components/BroadcastModal';
import { DeliveryLog } from './components/DeliveryLog';

export default function App() {
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [authExpired, setAuthExpired] = useState(false);

  const [spreadsheets, setSpreadsheets] = useState<SpreadsheetFile[]>([]);
  const [isLoadingList, setIsLoadingList] = useState(false);
  const [listError, setListError] = useState<string | null>(null);

  const [selectedSpreadsheetId, setSelectedSpreadsheetId] = useState<string | null>(null);
  const [selectedSpreadsheetTitle, setSelectedSpreadsheetTitle] = useState<string | null>(null);
  const [tabs, setTabs] = useState<SheetTab[]>([]);
  const [selectedTabTitle, setSelectedTabTitle] = useState<string | null>(null);
  const [isLoadingSheet, setIsLoadingSheet] = useState(false);
  const [sheetError, setSheetError] = useState<string | null>(null);

  const [headers, setHeaders] = useState<string[]>([]);
  const [rawDataRows, setRawDataRows] = useState<string[][]>([]);
  const [mapping, setMapping] = useState<ColumnMapping>({
    nameColumn: 0,
    phoneColumn: 1,
    sectorColumn: 2,
  });
  const [defaultCountryCode, setDefaultCountryCode] = useState('');
  const [contacts, setContacts] = useState<ContactRow[]>([]);

  const [messageTemplate, setMessageTemplate] = useState(
    'Hello {{name}}, we wanted to share an update for our {{sector}} partners.'
  );
  const [imageAttachment, setImageAttachment] = useState<ImageAttachment | null>(null);
  const [imageUrl, setImageUrl] = useState('');
  const [imageError, setImageError] = useState<string | null>(null);
  const [copiedImageToast, setCopiedImageToast] = useState(false);

  const [deliveryMode, setDeliveryMode] = useState<'cloud_api' | 'web_queue'>('cloud_api');
  const [serverConfigured, setServerConfigured] = useState(false);
  const [phoneNumberId, setPhoneNumberId] = useState('');
  const [waAccessToken, setWaAccessToken] = useState('');

  const [confirmModalOpen, setConfirmModalOpen] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [progressTotal, setProgressTotal] = useState(0);
  const [progressDone, setProgressDone] = useState(0);
  const [batchError, setBatchError] = useState<string | null>(null);
  const [logs, setLogs] = useState<DeliveryLogEntry[]>([]);
  const [webQueueContacts, setWebQueueContacts] = useState<ContactRow[]>([]);

  const deliveryLogRef = useRef<HTMLDivElement | null>(null);

  const loadSpreadsheets = useCallback(async (accessToken: string, query?: string) => {
    setIsLoadingList(true);
    setListError(null);
    try {
      const files = await listUserSpreadsheets(accessToken, query);
      setSpreadsheets(files);
      setAuthExpired(false);
    } catch (err) {
      if (err instanceof WorkspaceApiError && err.status === 401) {
        setAuthExpired(true);
      }
      setListError(err instanceof Error ? err.message : 'Unable to load Google Sheets list.');
    } finally {
      setIsLoadingList(false);
    }
  }, []);

  const checkWhatsAppServerConfig = useCallback(async () => {
    try {
      const idToken = await getFirebaseIdToken();
      if (!idToken) return;
      const res = await fetch('/api/whatsapp/config', {
        headers: { Authorization: `Bearer ${idToken}` },
      });
      if (res.ok) {
        const data = (await res.json()) as { serverConfigured?: boolean };
        setServerConfigured(Boolean(data.serverConfigured));
      }
    } catch {
      // Non-blocking config check
    }
  }, []);

  useEffect(() => {
    const unsubscribe = initAuth(
      (signedInUser, accessToken) => {
        setUser(signedInUser);
        setToken(accessToken);
        setNeedsAuth(false);
        setIsCheckingAuth(false);
        setAuthExpired(false);
        void loadSpreadsheets(accessToken);
        void checkWhatsAppServerConfig();
      },
      () => {
        setUser(null);
        setToken(null);
        setNeedsAuth(true);
        setIsCheckingAuth(false);
      }
    );
    return unsubscribe;
  }, [loadSpreadsheets, checkWhatsAppServerConfig]);

  const handleLogin = async () => {
    setIsLoggingIn(true);
    setAuthNotice(null);
    try {
      const result = await googleSignIn();
      if (result) {
        setUser(result.user);
        setToken(result.accessToken);
        setNeedsAuth(false);
        setAuthExpired(false);
        await loadSpreadsheets(result.accessToken);
        await checkWhatsAppServerConfig();
      }
    } catch {
      setAuthNotice('Google sign-in was cancelled or blocked. Allow pop-ups and try again.');
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleSignOut = async () => {
    await logout();
    setUser(null);
    setToken(null);
    setNeedsAuth(true);
    setSpreadsheets([]);
    setContacts([]);
    setHeaders([]);
    setRawDataRows([]);
    setLogs([]);
    setWaAccessToken('');
  };

  const applySheetValues = useCallback(
    (values: string[][], customMapping?: ColumnMapping, customCountryCode?: string) => {
      if (values.length === 0) {
        setHeaders([]);
        setRawDataRows([]);
        setContacts([]);
        setSheetError('The selected worksheet tab is empty.');
        return;
      }

      const headerRow = values[0].map((cell, idx) =>
        String(cell ?? '').trim() || `Column ${idx + 1}`
      );
      const bodyRows = values.slice(1);
      const nextMapping = customMapping ?? detectColumnMapping(headerRow);
      const nextCountry = customCountryCode ?? defaultCountryCode;

      setHeaders(headerRow);
      setRawDataRows(bodyRows);
      setMapping(nextMapping);
      setContacts(buildContactsFromRows(headerRow, bodyRows, nextMapping, nextCountry));
      setSheetError(null);
    },
    [defaultCountryCode]
  );

  const handleSelectTab = async (
    spreadsheetId: string,
    tabTitle: string,
    explicitToken?: string
  ) => {
    const activeToken = explicitToken ?? token ?? (await getAccessToken());
    if (!activeToken) {
      setAuthExpired(true);
      return;
    }

    setSelectedTabTitle(tabTitle);
    setIsLoadingSheet(true);
    setSheetError(null);
    try {
      const values = await readSheetValues(activeToken, spreadsheetId, tabTitle);
      applySheetValues(values);
    } catch (err) {
      if (err instanceof WorkspaceApiError && err.status === 401) {
        setAuthExpired(true);
      }
      setSheetError(err instanceof Error ? err.message : 'Unable to read worksheet rows.');
    } finally {
      setIsLoadingSheet(false);
    }
  };

  const handleSelectSpreadsheet = async (spreadsheetId: string, nameHint?: string) => {
    const activeToken = token ?? (await getAccessToken());
    if (!activeToken) {
      setAuthExpired(true);
      return;
    }

    setSelectedSpreadsheetId(spreadsheetId);
    setSelectedSpreadsheetTitle(nameHint ?? 'Loading spreadsheet...');
    setIsLoadingSheet(true);
    setSheetError(null);

    try {
      const meta = await getSpreadsheetMetadata(activeToken, spreadsheetId);
      setSelectedSpreadsheetTitle(meta.title);
      setTabs(meta.tabs);
      if (meta.tabs.length > 0) {
        await handleSelectTab(spreadsheetId, meta.tabs[0].title, activeToken);
      } else {
        setSheetError('No worksheet tabs found in this spreadsheet.');
        setIsLoadingSheet(false);
      }
    } catch (err) {
      if (err instanceof WorkspaceApiError && err.status === 401) {
        setAuthExpired(true);
      }
      setSheetError(err instanceof Error ? err.message : 'Failed to open Google Sheet.');
      setIsLoadingSheet(false);
    }
  };

  const handleUploadCsv = (fileName: string, text: string) => {
    const parsed = parseCsvText(text);
    setSelectedSpreadsheetId(null);
    setSelectedSpreadsheetTitle(fileName);
    setTabs([]);
    setSelectedTabTitle(null);
    applySheetValues(parsed);
  };

  const handleChangeMapping = (nextMapping: ColumnMapping) => {
    setMapping(nextMapping);
    if (headers.length > 0) {
      setContacts(buildContactsFromRows(headers, rawDataRows, nextMapping, defaultCountryCode));
    }
  };

  const handleChangeCountryCode = (code: string) => {
    setDefaultCountryCode(code);
    if (headers.length > 0) {
      setContacts(buildContactsFromRows(headers, rawDataRows, mapping, code));
    } else {
      setContacts((prev) =>
        prev.map((c) => {
          const { normalized, valid } = normalizePhoneNumber(c.rawPhone, code);
          return {
            ...c,
            normalizedPhone: normalized,
            status: valid ? (c.status === 'invalid' ? 'ready' : c.status) : 'invalid',
            selected: valid ? c.selected : false,
          };
        })
      );
    }
  };

  const handleToggleSelect = (id: string) => {
    setContacts((prev) =>
      prev.map((c) => (c.id === id && c.status !== 'invalid' ? { ...c, selected: !c.selected } : c))
    );
  };

  const handleSelectAllFiltered = (filteredIds: string[], selected: boolean) => {
    const idSet = new Set(filteredIds);
    setContacts((prev) =>
      prev.map((c) => {
        if (!idSet.has(c.id) || c.status === 'invalid') return c;
        return { ...c, selected };
      })
    );
  };

  const handleUpdatePhone = (id: string, rawPhone: string) => {
    const { normalized, valid } = normalizePhoneNumber(rawPhone, defaultCountryCode);
    setContacts((prev) =>
      prev.map((c) =>
        c.id === id
          ? {
              ...c,
              rawPhone,
              normalizedPhone: normalized,
              status: valid ? 'ready' : 'invalid',
              selected: valid,
            }
          : c
      )
    );
  };

  const handleAddManualContact = (name: string, rawPhone: string, sector: string) => {
    const { normalized, valid } = normalizePhoneNumber(rawPhone, defaultCountryCode);
    const id = `manual-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const newRow: ContactRow = {
      id,
      rowNumber: contacts.length + 1,
      name,
      rawPhone,
      normalizedPhone: normalized,
      sector,
      extraFields: { Name: name, Phone: rawPhone, Sector: sector },
      selected: valid,
      status: valid ? 'ready' : 'invalid',
    };
    setContacts((prev) => [newRow, ...prev]);
  };

  const handleRemoveContact = (id: string) => {
    setContacts((prev) => prev.filter((c) => c.id !== id));
  };

  const availableVariables = useMemo(() => {
    const base = ['name', 'sector', 'phone'];
    const extras: string[] = [];
    const seen = new Set(base);
    for (const h of headers) {
      const clean = h.trim();
      const lower = clean.toLowerCase();
      if (clean && !seen.has(lower) && !lower.includes('whatsapp') && !lower.includes('number')) {
        seen.add(lower);
        extras.push(clean);
      }
    }
    return [...base, ...extras.slice(0, 5)];
  }, [headers]);

  const selectedRecipients = useMemo(
    () => contacts.filter((c) => c.selected && c.status !== 'invalid'),
    [contacts]
  );

  const previewContact = useMemo(
    () => selectedRecipients[0] ?? contacts[0] ?? null,
    [selectedRecipients, contacts]
  );

  const handleCopyImageToClipboard = async () => {
    if (!imageAttachment) return;
    try {
      const img = new window.Image();
      img.src = imageAttachment.dataUrl;
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('Image decode failed'));
      });
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas unavailable');
      ctx.drawImage(img, 0, 0);
      const pngBlob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((blob) => resolve(blob), 'image/png')
      );
      if (!pngBlob) throw new Error('Clipboard image encoding failed');
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': pngBlob })]);
      setCopiedImageToast(true);
      setTimeout(() => setCopiedImageToast(false), 2500);
    } catch {
      setImageError('Your browser blocked automatic clipboard image copy. Right-click the thumbnail to copy it.');
    }
  };

  const handleStartWebQueue = () => {
    setWebQueueContacts(selectedRecipients);
    deliveryLogRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleMarkQueueStatus = (contactId: string, status: 'sent' | 'skipped') => {
    const target = contacts.find((c) => c.id === contactId);
    setContacts((prev) => prev.map((c) => (c.id === contactId ? { ...c, status } : c)));
    setWebQueueContacts((prev) => prev.map((c) => (c.id === contactId ? { ...c, status } : c)));

    if (target) {
      setLogs((prev) => [
        {
          id: `log-${Date.now()}-${contactId}`,
          contactId,
          name: target.name,
          phone: target.normalizedPhone || target.rawPhone,
          sector: target.sector,
          status,
          timestamp: new Date().toISOString(),
          mode: 'web_queue',
        },
        ...prev,
      ]);
    }
  };

  const handleConfirmCloudBroadcast = async () => {
    setConfirmModalOpen(false);
    const recipients = selectedRecipients;
    if (recipients.length === 0) return;

    setIsSending(true);
    setBatchError(null);
    setProgressTotal(recipients.length);
    setProgressDone(0);

    const recipientIds = new Set(recipients.map((r) => r.id));
    setContacts((prev) =>
      prev.map((c) => (recipientIds.has(c.id) ? { ...c, status: 'sending', errorMessage: undefined } : c))
    );

    deliveryLogRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });

    try {
      const idToken = await getFirebaseIdToken();
      if (!idToken) {
        throw new Error('Authentication session expired. Please sign in again.');
      }

      const payload = {
        recipients: recipients.map((r) => ({
          id: r.id,
          name: r.name,
          phone: r.normalizedPhone || r.rawPhone,
          sector: r.sector,
          message: renderMessageTemplate(messageTemplate, r),
        })),
        ...(imageAttachment
          ? {
              imageBase64: imageAttachment.base64,
              imageMimeType: imageAttachment.mimeType,
              imageFileName: imageAttachment.name,
            }
          : imageUrl.trim()
            ? { imageUrl: imageUrl.trim() }
            : {}),
        ...(!serverConfigured
          ? {
              phoneNumberId: phoneNumberId.trim(),
              accessToken: waAccessToken.trim(),
            }
          : {}),
      };

      const res = await fetch('/api/whatsapp/send-batch', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const errJson = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(errJson.error ?? `Server returned status ${res.status}`);
      }

      if (!res.body) {
        throw new Error('Streaming response body is unavailable.');
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed) continue;
          const event = JSON.parse(trimmed) as BatchStreamEvent;

          if (event.type === 'error') {
            setBatchError(event.message ?? 'Batch dispatch stopped due to an API error.');
            setContacts((prev) =>
              prev.map((c) => (c.status === 'sending' ? { ...c, status: 'ready' } : c))
            );
          } else if (event.type === 'progress' && event.contactId && event.status) {
            const cId = event.contactId;
            const cStatus = event.status;
            setProgressDone((n) => n + 1);

            setContacts((prev) =>
              prev.map((c) =>
                c.id === cId
                  ? {
                      ...c,
                      status: cStatus,
                      messageId: event.messageId,
                      errorMessage: event.errorMessage,
                    }
                  : c
              )
            );

            const matched = recipients.find((r) => r.id === cId);
            if (matched) {
              setLogs((prev) => [
                {
                  id: `log-${Date.now()}-${cId}`,
                  contactId: cId,
                  name: matched.name,
                  phone: matched.normalizedPhone || matched.rawPhone,
                  sector: matched.sector,
                  status: cStatus,
                  messageId: event.messageId,
                  errorMessage: event.errorMessage,
                  timestamp: new Date().toISOString(),
                  mode: 'cloud_api',
                },
                ...prev,
              ]);
            }
          }
        }
      }
    } catch (err) {
      setBatchError(err instanceof Error ? err.message : 'Failed to send batch.');
      setContacts((prev) =>
        prev.map((c) => (c.status === 'sending' ? { ...c, status: 'ready' } : c))
      );
    } finally {
      setIsSending(false);
    }
  };

  if (isCheckingAuth) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-sm font-medium text-slate-600">Checking workspace session...</div>
      </div>
    );
  }

  if (needsAuth) {
    return (
      <SignedOutLanding
        onSignIn={handleLogin}
        isSigningIn={isLoggingIn}
        notice={authNotice}
      />
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <header className="sticky top-0 z-30 w-full border-b border-slate-200 bg-white">
        <div className="max-w-7xl mx-auto px-6 py-3.5 flex items-center justify-between gap-8">
          <a
            href="#step-import"
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            SheetCast
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <a href="#step-import" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Sheets
            </a>
            <a href="#step-recipients" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Recipients
            </a>
            <a href="#step-compose" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Composer
            </a>
            <a href="#step-log" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Delivery Log
            </a>
          </nav>

          <div className="flex items-center gap-4 shrink-0">
            <span className="hidden sm:inline text-xs text-slate-500 truncate max-w-[180px]">
              {user?.email}
            </span>
            <button
              type="button"
              onClick={handleSignOut}
              className="px-3.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-8 space-y-6">
        <div id="step-import">
          <SheetImporter
            spreadsheets={spreadsheets}
            isLoadingList={isLoadingList}
            listError={listError}
            authExpired={authExpired}
            onReauth={handleLogin}
            onRefreshList={(query) => {
              if (token) void loadSpreadsheets(token, query);
            }}
            selectedSpreadsheetId={selectedSpreadsheetId}
            selectedSpreadsheetTitle={selectedSpreadsheetTitle}
            tabs={tabs}
            selectedTabTitle={selectedTabTitle}
            isLoadingSheet={isLoadingSheet}
            sheetError={sheetError}
            headers={headers}
            mapping={mapping}
            defaultCountryCode={defaultCountryCode}
            onSelectSpreadsheet={(id, name) => void handleSelectSpreadsheet(id, name)}
            onSelectTab={(tabTitle) => {
              if (selectedSpreadsheetId) void handleSelectTab(selectedSpreadsheetId, tabTitle);
            }}
            onChangeMapping={handleChangeMapping}
            onChangeCountryCode={handleChangeCountryCode}
            onUploadCsv={handleUploadCsv}
          />
        </div>

        <div id="step-recipients">
          <ContactsGrid
            contacts={contacts}
            isLoading={isLoadingSheet}
            onToggleSelect={handleToggleSelect}
            onSelectAllFiltered={handleSelectAllFiltered}
            onUpdatePhone={handleUpdatePhone}
            onAddManualContact={handleAddManualContact}
            onRemoveContact={handleRemoveContact}
          />
        </div>

        <div id="step-compose">
          <CampaignComposer
            messageTemplate={messageTemplate}
            onChangeMessage={setMessageTemplate}
            availableVariables={availableVariables}
            imageAttachment={imageAttachment}
            imageUrl={imageUrl}
            onSelectImageFile={(att) => {
              setImageAttachment(att);
              if (att) setImageUrl('');
            }}
            onChangeImageUrl={setImageUrl}
            imageError={imageError}
            onSetImageError={setImageError}
            previewContact={previewContact}
            selectedCount={selectedRecipients.length}
            deliveryMode={deliveryMode}
            onChangeDeliveryMode={setDeliveryMode}
            serverConfigured={serverConfigured}
            phoneNumberId={phoneNumberId}
            accessToken={waAccessToken}
            onChangePhoneNumberId={setPhoneNumberId}
            onChangeAccessToken={setWaAccessToken}
            isSending={isSending}
            onRequestBroadcast={() => setConfirmModalOpen(true)}
            onStartWebQueue={handleStartWebQueue}
            copiedImageToast={copiedImageToast}
            onCopyImageToClipboard={() => void handleCopyImageToClipboard()}
          />
        </div>

        <div id="step-log" ref={deliveryLogRef}>
          <DeliveryLog
            deliveryMode={deliveryMode}
            isSending={isSending}
            progressTotal={progressTotal}
            progressDone={progressDone}
            batchError={batchError}
            logs={logs}
            webQueueContacts={webQueueContacts}
            messageTemplate={messageTemplate}
            imageAttachment={imageAttachment}
            copiedImageToast={copiedImageToast}
            onCopyImageToClipboard={() => void handleCopyImageToClipboard()}
            onMarkQueueStatus={handleMarkQueueStatus}
          />
        </div>
      </main>

      <BroadcastModal
        isOpen={confirmModalOpen}
        recipients={selectedRecipients}
        messageTemplate={messageTemplate}
        imageAttachment={imageAttachment}
        imageUrl={imageUrl}
        onCancel={() => setConfirmModalOpen(false)}
        onConfirm={() => void handleConfirmCloudBroadcast()}
      />
    </div>
  );
}
