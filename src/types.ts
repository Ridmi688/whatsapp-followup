export type DeliveryStatus = 'ready' | 'invalid' | 'sending' | 'sent' | 'failed' | 'skipped';

export interface ContactRow {
  id: string;
  rowNumber: number;
  name: string;
  rawPhone: string;
  normalizedPhone: string;
  sector: string;
  extraFields: Record<string, string>;
  selected: boolean;
  status: DeliveryStatus;
  messageId?: string;
  errorMessage?: string;
  updatedAt?: string;
}

export interface SpreadsheetFile {
  id: string;
  name: string;
  modifiedTime?: string;
}

export interface SheetTab {
  sheetId: number;
  title: string;
  rowCount?: number;
}

export interface ColumnMapping {
  nameColumn: number;
  phoneColumn: number;
  sectorColumn: number;
}

export interface ImageAttachment {
  name: string;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  sizeBytes: number;
  dataUrl: string;
  base64: string;
  width?: number;
  height?: number;
}

export interface DeliveryLogEntry {
  id: string;
  contactId: string;
  name: string;
  phone: string;
  sector: string;
  status: 'sent' | 'failed' | 'skipped';
  messageId?: string;
  errorMessage?: string;
  timestamp: string;
  mode: 'cloud_api' | 'web_queue';
}

export interface BatchStreamEvent {
  type: 'progress' | 'media_uploaded' | 'done' | 'error';
  contactId?: string;
  status?: 'sent' | 'failed';
  messageId?: string;
  errorMessage?: string;
  mediaId?: string;
  sentCount?: number;
  failedCount?: number;
  message?: string;
}
