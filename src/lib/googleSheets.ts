import type { SheetTab, SpreadsheetFile } from '../types';

export class WorkspaceApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function extractSpreadsheetId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  const urlMatch = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (urlMatch?.[1]) return urlMatch[1];
  if (/^[a-zA-Z0-9-_]{15,80}$/.test(trimmed)) return trimmed;
  return null;
}

export async function listUserSpreadsheets(
  accessToken: string,
  searchQuery?: string
): Promise<SpreadsheetFile[]> {
  const filters = [
    "mimeType='application/vnd.google-apps.spreadsheet'",
    'trashed=false',
  ];
  if (searchQuery?.trim()) {
    const escaped = searchQuery.trim().replace(/['\\]/g, '\\$&');
    filters.push(`name contains '${escaped}'`);
  }

  const params = new URLSearchParams({
    q: filters.join(' and '),
    orderBy: 'modifiedTime desc',
    pageSize: '25',
    fields: 'files(id,name,modifiedTime)',
    supportsAllDrives: 'true',
    includeItemsFromAllDrives: 'true',
  });

  const res = await fetch(`https://www.googleapis.com/drive/v3/files?${params.toString()}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new WorkspaceApiError(
      res.status,
      res.status === 401
        ? 'Your Google session expired. Sign in again to reload your spreadsheets.'
        : `Could not list Google Sheets (${res.status}). ${text.slice(0, 120)}`
    );
  }

  const data = (await res.json()) as { files?: SpreadsheetFile[] };
  return data.files ?? [];
}

export async function getSpreadsheetMetadata(
  accessToken: string,
  spreadsheetId: string
): Promise<{ title: string; tabs: SheetTab[] }> {
  const res = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      spreadsheetId
    )}?fields=properties.title,sheets.properties(sheetId,title,gridProperties.rowCount)`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );

  if (!res.ok) {
    throw new WorkspaceApiError(
      res.status,
      res.status === 401
        ? 'Your Google session expired. Sign in again to read this spreadsheet.'
        : res.status === 404
          ? 'Spreadsheet not found or you do not have access to it.'
          : `Could not open spreadsheet (${res.status}).`
    );
  }

  const data = (await res.json()) as {
    properties?: { title?: string };
    sheets?: Array<{
      properties?: {
        sheetId?: number;
        title?: string;
        gridProperties?: { rowCount?: number };
      };
    }>;
  };

  const tabs: SheetTab[] = (data.sheets ?? []).map((s, idx) => ({
    sheetId: s.properties?.sheetId ?? idx,
    title: s.properties?.title ?? `Sheet ${idx + 1}`,
    rowCount: s.properties?.gridProperties?.rowCount,
  }));

  return {
    title: data.properties?.title ?? 'Untitled Spreadsheet',
    tabs,
  };
}

export async function readSheetValues(
  accessToken: string,
  spreadsheetId: string,
  tabTitle: string
): Promise<string[][]> {
  const quotedTitle = `'${tabTitle.replace(/'/g, "''")}'`;
  const range = `${quotedTitle}!A1:Z2000`;
  const res = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      spreadsheetId
    )}/values/${encodeURIComponent(range)}?majorDimension=ROWS`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );

  if (!res.ok) {
    throw new WorkspaceApiError(
      res.status,
      res.status === 401
        ? 'Your Google session expired. Sign in again to load sheet rows.'
        : `Could not read rows from "${tabTitle}" (${res.status}).`
    );
  }

  const data = (await res.json()) as { values?: string[][] };
  return data.values ?? [];
}
