import { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Plus,
  Search,
  Trash2,
  XCircle,
} from 'lucide-react';
import type { ContactRow, DeliveryStatus } from '../types';

interface ContactsGridProps {
  contacts: ContactRow[];
  isLoading: boolean;
  onToggleSelect: (id: string) => void;
  onSelectAllFiltered: (filteredIds: string[], selected: boolean) => void;
  onUpdatePhone: (id: string, rawPhone: string) => void;
  onAddManualContact: (name: string, rawPhone: string, sector: string) => void;
  onRemoveContact: (id: string) => void;
}

function StatusCell({ status, error }: { status: DeliveryStatus; error?: string }) {
  switch (status) {
    case 'sent':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          Sent
        </span>
      );
    case 'failed':
      return (
        <span
          title={error}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-700"
        >
          <XCircle className="w-3.5 h-3.5 shrink-0" />
          Failed
        </span>
      );
    case 'sending':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-700">
          <Clock className="w-3.5 h-3.5 shrink-0" />
          Sending
        </span>
      );
    case 'invalid':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          Invalid number
        </span>
      );
    case 'skipped':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
          Skipped
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600">
          Ready
        </span>
      );
  }
}

export function ContactsGrid({
  contacts,
  isLoading,
  onToggleSelect,
  onSelectAllFiltered,
  onUpdatePhone,
  onAddManualContact,
  onRemoveContact,
}: ContactsGridProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [sectorFilter, setSectorFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | DeliveryStatus>('ALL');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editPhoneValue, setEditPhoneValue] = useState('');

  const [showAddRow, setShowAddRow] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newSector, setNewSector] = useState('');

  const sectors = useMemo(() => {
    const counts = new Map<string, number>();
    for (const c of contacts) {
      const s = c.sector || 'General';
      counts.set(s, (counts.get(s) ?? 0) + 1);
    }
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  }, [contacts]);

  const filteredContacts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return contacts.filter((c) => {
      if (sectorFilter !== 'ALL' && c.sector !== sectorFilter) return false;
      if (statusFilter !== 'ALL' && c.status !== statusFilter) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.rawPhone.toLowerCase().includes(q) ||
        c.normalizedPhone.toLowerCase().includes(q) ||
        c.sector.toLowerCase().includes(q)
      );
    });
  }, [contacts, searchQuery, sectorFilter, statusFilter]);

  const selectedCount = useMemo(
    () => contacts.filter((c) => c.selected && c.status !== 'invalid').length,
    [contacts]
  );
  const validCount = useMemo(
    () => contacts.filter((c) => c.status !== 'invalid').length,
    [contacts]
  );
  const invalidCount = contacts.length - validCount;

  const filteredIds = useMemo(() => filteredContacts.map((c) => c.id), [filteredContacts]);
  const allFilteredSelected =
    filteredContacts.length > 0 && filteredContacts.every((c) => c.selected || c.status === 'invalid');

  const handleSaveManual = () => {
    if (!newPhone.trim()) return;
    onAddManualContact(newName.trim() || 'Manual Contact', newPhone.trim(), newSector.trim() || 'General');
    setNewName('');
    setNewPhone('');
    setNewSector('');
    setShowAddRow(false);
  };

  return (
    <section className="bg-white border border-slate-200 rounded-xl p-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            02. Recipients List
          </h2>
          <div className="text-xs text-slate-500 mt-1 flex flex-wrap items-center gap-2 tabular-nums">
            <span>{contacts.length} total contacts</span>
            <span aria-hidden="true">·</span>
            <span>{validCount} valid WhatsApp numbers</span>
            <span aria-hidden="true">·</span>
            <span>{selectedCount} selected to receive</span>
            {invalidCount > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-amber-700 font-medium">{invalidCount} invalid</span>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowAddRow((prev) => !prev)}
            className="h-9 px-3.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Contact
          </button>
          {filteredContacts.length > 0 && (
            <button
              type="button"
              onClick={() => onSelectAllFiltered(filteredIds, !allFilteredSelected)}
              className="h-9 px-3.5 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {allFilteredSelected ? 'Deselect Filtered' : 'Select All Filtered'}
            </button>
          )}
        </div>
      </div>

      {showAddRow && (
        <div className="mt-4 p-4 rounded-lg bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Name</label>
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g. Nadia Rahman"
              className="w-full h-9 px-3 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">WhatsApp Number</label>
            <input
              type="text"
              value={newPhone}
              onChange={(e) => setNewPhone(e.target.value)}
              placeholder="+1 555 234 5678"
              className="w-full h-9 px-3 text-sm font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Sector</label>
            <input
              type="text"
              value={newSector}
              onChange={(e) => setNewSector(e.target.value)}
              placeholder="e.g. Retail"
              className="w-full h-9 px-3 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
            />
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleSaveManual}
              className="h-9 px-4 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg cursor-pointer whitespace-nowrap"
            >
              Save Row
            </button>
            <button
              type="button"
              onClick={() => setShowAddRow(false)}
              className="h-9 px-3 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {contacts.length > 0 && (
        <div className="mt-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter by name, number, or sector..."
              className="w-full h-9 pl-9 pr-3 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-teal-700"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto max-w-full">
              <button
                type="button"
                onClick={() => setSectorFilter('ALL')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                  sectorFilter === 'ALL'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                All Sectors ({contacts.length})
              </button>
              {sectors.slice(0, 5).map(([sec, count]) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => setSectorFilter(sec)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                    sectorFilter === sec
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {sec} ({count})
                </button>
              ))}
            </div>

            <select
              aria-label="Filter by delivery status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'ALL' | DeliveryStatus)}
              className="h-9 px-2.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:border-teal-700"
            >
              <option value="ALL">All Statuses</option>
              <option value="ready">Ready</option>
              <option value="invalid">Invalid Number</option>
              <option value="sent">Sent</option>
              <option value="failed">Failed</option>
            </select>
          </div>
        </div>
      )}

      <div className="mt-4 border border-slate-200 rounded-lg overflow-hidden">
        {isLoading ? (
          <div className="p-4 space-y-2.5">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-10 bg-slate-100 rounded animate-pulse" />
            ))}
          </div>
        ) : contacts.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-slate-700">No contacts loaded yet</p>
            <p className="text-xs text-slate-500 mt-1">
              Select one of your Google Sheets above or upload a CSV file to populate recipients.
            </p>
          </div>
        ) : filteredContacts.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-sm font-medium text-slate-700">No matching contacts</p>
            <p className="text-xs text-slate-500 mt-1">
              Adjust your search text, sector tab, or status filter.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto max-h-[380px] overflow-y-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-slate-50 border-b border-slate-200 sticky top-0 z-10">
                <tr className="text-xs font-semibold text-slate-600">
                  <th className="py-2.5 pl-4 pr-2 w-10">
                    <input
                      type="checkbox"
                      aria-label="Select all visible contacts"
                      checked={allFilteredSelected}
                      onChange={(e) => onSelectAllFiltered(filteredIds, e.target.checked)}
                      className="w-4 h-4 accent-teal-700 rounded cursor-pointer"
                    />
                  </th>
                  <th className="py-2.5 px-3">Name</th>
                  <th className="py-2.5 px-3">WhatsApp Number</th>
                  <th className="py-2.5 px-3">Sector</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 pl-2 pr-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {filteredContacts.map((contact) => {
                  const isEditing = editingId === contact.id;
                  return (
                    <tr
                      key={contact.id}
                      className="h-10 hover:bg-slate-50/80 transition-colors"
                    >
                      <td className="py-2 pl-4 pr-2">
                        <input
                          type="checkbox"
                          aria-label={`Select ${contact.name}`}
                          checked={contact.selected}
                          disabled={contact.status === 'invalid'}
                          onChange={() => onToggleSelect(contact.id)}
                          className="w-4 h-4 accent-teal-700 rounded cursor-pointer disabled:opacity-40"
                        />
                      </td>
                      <td className="py-2 px-3 font-medium text-slate-900 whitespace-nowrap">
                        {contact.name}
                      </td>
                      <td className="py-2 px-3 font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                        {isEditing ? (
                          <div className="flex items-center gap-1.5">
                            <input
                              type="text"
                              value={editPhoneValue}
                              onChange={(e) => setEditPhoneValue(e.target.value)}
                              className="h-7 w-40 px-2 text-xs font-mono border border-teal-700 rounded bg-white focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                onUpdatePhone(contact.id, editPhoneValue);
                                setEditingId(null);
                              }}
                              className="text-xs font-semibold text-teal-700 hover:underline cursor-pointer"
                            >
                              Save
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              className="text-xs text-slate-500 hover:underline cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingId(contact.id);
                              setEditPhoneValue(contact.normalizedPhone || contact.rawPhone);
                            }}
                            title="Click to edit number"
                            className="hover:text-teal-800 hover:underline cursor-pointer text-left"
                          >
                            {contact.normalizedPhone || contact.rawPhone || 'Missing'}
                          </button>
                        )}
                      </td>
                      <td className="py-2 px-3 text-slate-600 whitespace-nowrap">
                        {contact.sector}
                      </td>
                      <td className="py-2 px-3 whitespace-nowrap">
                        <StatusCell status={contact.status} error={contact.errorMessage} />
                      </td>
                      <td className="py-2 pl-2 pr-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onRemoveContact(contact.id)}
                          aria-label={`Remove ${contact.name}`}
                          className="p-1 text-slate-400 hover:text-rose-700 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
