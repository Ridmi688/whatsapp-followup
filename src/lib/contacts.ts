import type { ColumnMapping, ContactRow, DeliveryLogEntry } from '../types';

export function detectColumnMapping(headers: string[]): ColumnMapping {
  const normalized = headers.map((h) => h.trim().toLowerCase());

  const findBest = (patterns: RegExp[], fallback: number): number => {
    for (const pat of patterns) {
      const idx = normalized.findIndex((h) => pat.test(h));
      if (idx !== -1) return idx;
    }
    return fallback < headers.length ? fallback : 0;
  };

  const phoneColumn = findBest(
    [/whatsapp/, /phone/, /mobile/, /number/, /cell/, /tel/, /contact/],
    normalized.length > 1 ? 1 : 0
  );
  const nameColumn = findBest(
    [/^name$/, /full.?name/, /client/, /customer/, /contact.?name/, /first.?name/, /person/],
    0
  );
  const sectorColumn = findBest(
    [/sector/, /industry/, /category/, /segment/, /department/, /vertical/, /business/],
    normalized.length > 2 ? 2 : -1
  );

  return {
    nameColumn,
    phoneColumn,
    sectorColumn: sectorColumn < headers.length ? sectorColumn : -1,
  };
}

export function normalizePhoneNumber(
  raw: string,
  defaultCountryCode: string
): { normalized: string; valid: boolean } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { normalized: '', valid: false };
  }

  let digits = trimmed.replace(/[^0-9+]/g, '');
  if (digits.startsWith('00')) {
    digits = '+' + digits.slice(2);
  }

  const hasExplicitPlus = digits.startsWith('+');
  let cleanDigits = digits.replace(/\+/g, '');

  const ccDigits = defaultCountryCode.replace(/[^0-9]/g, '');

  if (!hasExplicitPlus && ccDigits) {
    if (cleanDigits.startsWith('0') && cleanDigits.length >= 9) {
      cleanDigits = ccDigits + cleanDigits.slice(1);
    } else if (!cleanDigits.startsWith(ccDigits) && cleanDigits.length <= 10) {
      cleanDigits = ccDigits + cleanDigits;
    }
  }

  const valid = cleanDigits.length >= 8 && cleanDigits.length <= 15;
  return {
    normalized: cleanDigits ? `+${cleanDigits}` : '',
    valid,
  };
}

export function buildContactsFromRows(
  headers: string[],
  rows: string[][],
  mapping: ColumnMapping,
  defaultCountryCode: string
): ContactRow[] {
  const contacts: ContactRow[] = [];

  for (let r = 0; r < rows.length; r++) {
    const row = rows[r];
    if (!row || row.every((cell) => !String(cell ?? '').trim())) continue;

    const rawPhone = String(row[mapping.phoneColumn] ?? '').trim();
    const name = String(row[mapping.nameColumn] ?? '').trim();
    const sector =
      mapping.sectorColumn >= 0
        ? String(row[mapping.sectorColumn] ?? '').trim()
        : '';

    if (!rawPhone && !name) continue;

    const { normalized, valid } = normalizePhoneNumber(rawPhone, defaultCountryCode);
    const extraFields: Record<string, string> = {};
    headers.forEach((header, idx) => {
      const key = header.trim();
      if (key) {
        extraFields[key] = String(row[idx] ?? '').trim();
      }
    });

    contacts.push({
      id: `row-${r + 2}`,
      rowNumber: r + 2,
      name: name || 'Unnamed Contact',
      rawPhone,
      normalizedPhone: normalized,
      sector: sector || 'General',
      extraFields,
      selected: valid,
      status: valid ? 'ready' : 'invalid',
    });
  }

  return contacts;
}

export function parseCsvText(text: string): string[][] {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let inQuotes = false;

  const firstLine = text.split(/\r?\n/)[0] ?? '';
  const delimiter =
    firstLine.split('\t').length > firstLine.split(',').length ? '\t' : ',';

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (char === '"' && next === '"') {
        currentField += '"';
        i++;
      } else if (char === '"') {
        inQuotes = false;
      } else {
        currentField += char;
      }
    } else if (char === '"') {
      inQuotes = true;
    } else if (char === delimiter) {
      currentRow.push(currentField);
      currentField = '';
    } else if (char === '\r' && next === '\n') {
      currentRow.push(currentField);
      rows.push(currentRow);
      currentRow = [];
      currentField = '';
      i++;
    } else if (char === '\n' || char === '\r') {
      currentRow.push(currentField);
      rows.push(currentRow);
      currentRow = [];
      currentField = '';
    } else {
      currentField += char;
    }
  }

  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField);
    rows.push(currentRow);
  }

  return rows;
}

export function renderMessageTemplate(template: string, contact: ContactRow): string {
  return template.replace(/\{\{\s*([^}]+?)\s*\}\}/g, (_match, token: string) => {
    const key = token.trim().toLowerCase();
    if (key === 'name') return contact.name;
    if (key === 'sector') return contact.sector;
    if (key === 'phone' || key === 'whatsapp' || key === 'number') {
      return contact.normalizedPhone || contact.rawPhone;
    }
    for (const [colKey, colVal] of Object.entries(contact.extraFields)) {
      if (colKey.toLowerCase() === key) {
        return colVal;
      }
    }
    return '';
  });
}

function escapeCsvCell(value: string): string {
  const safe = /^[=+\-@]/.test(value) ? `'${value}` : value;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function downloadDeliveryCsv(entries: DeliveryLogEntry[]): void {
  const headers = ['Timestamp', 'Name', 'Phone', 'Sector', 'Mode', 'Status', 'Message ID', 'Details'];
  const lines = [headers.join(',')];

  for (const entry of entries) {
    lines.push(
      [
        entry.timestamp,
        entry.name,
        entry.phone,
        entry.sector,
        entry.mode === 'cloud_api' ? 'WhatsApp Cloud API' : 'WhatsApp Web Queue',
        entry.status,
        entry.messageId ?? '',
        entry.errorMessage ?? '',
      ]
        .map((cell) => escapeCsvCell(String(cell)))
        .join(',')
    );
  }

  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `sheetcast-delivery-report-${new Date().toISOString().slice(0, 10)}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
