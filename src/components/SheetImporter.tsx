import { useState, type ChangeEvent } from 'react';
import {
  FileSpreadsheet,
  Link2,
  RefreshCw,
  Search,
  Upload,
  AlertTriangle,
} from 'lucide-react';
import type { ColumnMapping, SheetTab, SpreadsheetFile } from '../types';
import { extractSpreadsheetId } from '../lib/googleSheets';

interface SheetImporterProps {
  spreadsheets: SpreadsheetFile[];
  isLoadingList: boolean;
  listError: string | null;
  authExpired: boolean;
  onReauth: () => void;
  onRefreshList: (query?: string) => void;
  selectedSpreadsheetId: string | null;
  selectedSpreadsheetTitle: string | null;
  tabs: SheetTab[];
  selectedTabTitle: string | null;
  isLoadingSheet: boolean;
  sheetError: string | null;
  headers: string[];
  mapping: ColumnMapping;
  defaultCountryCode: string;
  onSelectSpreadsheet: (spreadsheetId: string, nameHint?: string) => void;
  onSelectTab: (tabTitle: string) => void;
  onChangeMapping: (mapping: ColumnMapping) => void;
  onChangeCountryCode: (code: string) => void;
  onUploadCsv: (fileName: string, text: string) => void;
}

const COUNTRY_PRESETS = [
  { label: 'Keep numbers as-is', value: '' },
  { label: '+1 (US / Canada)', value: '+1' },
  { label: '+44 (UK)', value: '+44' },
  { label: '+91 (India)', value: '+91' },
  { label: '+880 (Bangladesh)', value: '+880' },
  { label: '+971 (UAE)', value: '+971' },
  { label: '+92 (Pakistan)', value: '+92' },
  { label: '+62 (Indonesia)', value: '+62' },
  { label: '+55 (Brazil)', value: '+55' },
  { label: '+234 (Nigeria)', value: '+234' },
];

export function SheetImporter({
  spreadsheets,
  isLoadingList,
  listError,
  authExpired,
  onReauth,
  onRefreshList,
  selectedSpreadsheetId,
  selectedSpreadsheetTitle,
  tabs,
  selectedTabTitle,
  isLoadingSheet,
  sheetError,
  headers,
  mapping,
  defaultCountryCode,
  onSelectSpreadsheet,
  onSelectTab,
  onChangeMapping,
  onChangeCountryCode,
  onUploadCsv,
}: SheetImporterProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [urlInput, setUrlInput] = useState('');
  const [urlError, setUrlError] = useState<string | null>(null);
  const [sourceMode, setSourceMode] = useState<'drive' | 'url' | 'csv'>('drive');

  const handleLoadByUrl = () => {
    const id = extractSpreadsheetId(urlInput);
    if (!id) {
      setUrlError('Paste a valid Google Sheets URL or Spreadsheet ID.');
      return;
    }
    setUrlError(null);
    onSelectSpreadsheet(id);
  };

  const handleCsvChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    onUploadCsv(file.name, text);
    e.target.value = '';
  };

  return (
    <section className="bg-white border border-slate-200 rounded-xl p-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            01. Contact Source &amp; Column Mapping
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Load a Google Sheet from Drive, paste a sheet link, or upload a CSV file.
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
          <button
            type="button"
            onClick={() => setSourceMode('drive')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              sourceMode === 'drive'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Google Drive Sheets
          </button>
          <button
            type="button"
            onClick={() => setSourceMode('url')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              sourceMode === 'url'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Paste Sheet URL
          </button>
          <button
            type="button"
            onClick={() => setSourceMode('csv')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              sourceMode === 'csv'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Upload CSV
          </button>
        </div>
      </div>

      {authExpired && (
        <div className="mt-4 p-4 rounded-lg border border-amber-200 bg-amber-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-sm text-amber-900">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>Your Google Workspace access token expired. Re-authenticate to continue reading sheets.</span>
          </div>
          <button
            type="button"
            onClick={onReauth}
            className="px-4 py-2 text-xs font-semibold text-white bg-teal-700 rounded-lg hover:bg-teal-800 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Reconnect Google
          </button>
        </div>
      )}

      {sourceMode === 'drive' && (
        <div className="mt-5">
          <div className="flex flex-col sm:flex-row gap-2.5 mb-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') onRefreshList(searchTerm);
                }}
                placeholder="Search your Google Sheets by name..."
                className="w-full h-10 pl-9 pr-3 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-teal-700"
              />
            </div>
            <button
              type="button"
              onClick={() => onRefreshList(searchTerm)}
              disabled={isLoadingList}
              className="h-10 px-4 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoadingList ? 'animate-spin' : ''}`} />
              Refresh List
            </button>
          </div>

          {listError && !authExpired && (
            <div className="p-3.5 rounded-lg border border-rose-200 bg-rose-50 text-sm text-rose-800 flex items-center justify-between gap-3">
              <span>{listError}</span>
              <button
                type="button"
                onClick={() => onRefreshList(searchTerm)}
                className="text-xs font-semibold underline shrink-0 cursor-pointer"
              >
                Retry
              </button>
            </div>
          )}

          {isLoadingList ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {[0, 1, 2].map((idx) => (
                <div
                  key={idx}
                  className="h-[62px] rounded-lg border border-slate-200 bg-slate-50 animate-pulse"
                />
              ))}
            </div>
          ) : spreadsheets.length === 0 ? (
            <div className="p-6 rounded-lg border border-dashed border-slate-300 text-center">
              <p className="text-sm font-medium text-slate-700">No Google Sheets found</p>
              <p className="text-xs text-slate-500 mt-1">
                Try clearing your search, paste a shared Google Sheet URL, or upload a CSV file.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-56 overflow-y-auto pr-1">
              {spreadsheets.map((file) => {
                const isSelected = file.id === selectedSpreadsheetId;
                return (
                  <button
                    key={file.id}
                    type="button"
                    onClick={() => onSelectSpreadsheet(file.id, file.name)}
                    className={`text-left p-3 rounded-lg border transition-colors flex items-start gap-3 cursor-pointer ${
                      isSelected
                        ? 'border-teal-700 bg-teal-50/50'
                        : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <FileSpreadsheet
                      className={`w-4 h-4 mt-0.5 shrink-0 ${
                        isSelected ? 'text-teal-700' : 'text-slate-400'
                      }`}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-medium text-slate-900 truncate">
                        {file.name}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5 tabular-nums">
                        {file.modifiedTime
                          ? `Modified ${new Date(file.modifiedTime).toLocaleDateString()}`
                          : 'Google Spreadsheet'}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {sourceMode === 'url' && (
        <div className="mt-5">
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Link2 className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleLoadByUrl();
                }}
                placeholder="https://docs.google.com/spreadsheets/d/..."
                className="w-full h-10 pl-9 pr-3 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-teal-700"
              />
            </div>
            <button
              type="button"
              onClick={handleLoadByUrl}
              disabled={isLoadingSheet}
              className="h-10 px-5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              {isLoadingSheet ? 'Loading...' : 'Load Spreadsheet'}
            </button>
          </div>
          {urlError && <p className="text-xs text-rose-700 mt-2">{urlError}</p>}
        </div>
      )}

      {sourceMode === 'csv' && (
        <div className="mt-5">
          <label className="flex flex-col items-center justify-center p-6 rounded-lg border border-dashed border-slate-300 bg-slate-50 hover:bg-slate-100/70 transition-colors cursor-pointer">
            <Upload className="w-5 h-5 text-teal-700 mb-2" />
            <span className="text-sm font-medium text-slate-900">
              Choose a CSV or TSV file exported from Google Sheets
            </span>
            <span className="text-xs text-slate-500 mt-1">
              Include columns such as Name, WhatsApp Number, and Sector
            </span>
            <input
              type="file"
              accept=".csv,.tsv,text/csv,text/tab-separated-values"
              onChange={handleCsvChange}
              className="sr-only"
            />
          </label>
        </div>
      )}

      {sheetError && (
        <div className="mt-4 p-3.5 rounded-lg border border-rose-200 bg-rose-50 text-sm text-rose-800">
          {sheetError}
        </div>
      )}

      {headers.length > 0 && (
        <div className="mt-6 pt-5 border-t border-slate-200">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div className="text-sm font-medium text-slate-900">
              Loaded: {selectedSpreadsheetTitle ?? 'Imported Contacts'}
              {selectedTabTitle ? ` · Tab: ${selectedTabTitle}` : ''}
            </div>
            {tabs.length > 1 && (
              <div className="flex items-center gap-2">
                <label htmlFor="sheet-tab-select" className="text-xs text-slate-500">
                  Worksheet Tab
                </label>
                <select
                  id="sheet-tab-select"
                  value={selectedTabTitle ?? ''}
                  onChange={(e) => onSelectTab(e.target.value)}
                  disabled={isLoadingSheet}
                  className="h-9 px-2.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-teal-700"
                >
                  {tabs.map((tab) => (
                    <option key={tab.sheetId} value={tab.title}>
                      {tab.title}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label htmlFor="map-phone" className="block text-xs font-medium text-slate-600 mb-1">
                WhatsApp Number Column
              </label>
              <select
                id="map-phone"
                value={mapping.phoneColumn}
                onChange={(e) =>
                  onChangeMapping({ ...mapping, phoneColumn: Number(e.target.value) })
                }
                className="w-full h-10 px-3 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-teal-700"
              >
                {headers.map((h, idx) => (
                  <option key={`${h}-${idx}`} value={idx}>
                    {h || `Column ${idx + 1}`}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="map-name" className="block text-xs font-medium text-slate-600 mb-1">
                Name Column
              </label>
              <select
                id="map-name"
                value={mapping.nameColumn}
                onChange={(e) =>
                  onChangeMapping({ ...mapping, nameColumn: Number(e.target.value) })
                }
                className="w-full h-10 px-3 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-teal-700"
              >
                {headers.map((h, idx) => (
                  <option key={`${h}-${idx}`} value={idx}>
                    {h || `Column ${idx + 1}`}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="map-sector" className="block text-xs font-medium text-slate-600 mb-1">
                Sector Column
              </label>
              <select
                id="map-sector"
                value={mapping.sectorColumn}
                onChange={(e) =>
                  onChangeMapping({ ...mapping, sectorColumn: Number(e.target.value) })
                }
                className="w-full h-10 px-3 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-teal-700"
              >
                <option value={-1}>None (Default to General)</option>
                {headers.map((h, idx) => (
                  <option key={`${h}-${idx}`} value={idx}>
                    {h || `Column ${idx + 1}`}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="default-cc" className="block text-xs font-medium text-slate-600 mb-1">
                Default Country Code
              </label>
              <select
                id="default-cc"
                value={defaultCountryCode}
                onChange={(e) => onChangeCountryCode(e.target.value)}
                className="w-full h-10 px-3 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-teal-700"
              >
                {COUNTRY_PRESETS.map((preset) => (
                  <option key={preset.label} value={preset.value}>
                    {preset.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
