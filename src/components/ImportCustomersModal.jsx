import React, { useState, useMemo } from 'react';
import { isValidWhatsAppPhone, formatDisplayPhone } from '../utils/whatsapp';

function parseLines(rawText) {
  if (!rawText || !rawText.trim()) return { valid: [], skipped: 0 };

  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const valid = [];
  let skipped = 0;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    // Skip obvious CSV header row
    if (i === 0 && /name/i.test(line) && /(phone|mobile|number|whatsapp)/i.test(line)) {
      continue;
    }

    let name = '';
    let phone = '';

    // Try comma, semicolon, or tab separated first
    const delimiterMatch = line.split(/[,\t;]+/).map((p) => p.trim()).filter(Boolean);
    if (delimiterMatch.length >= 2) {
      // Find which part looks like a phone number
      const phoneIdx = delimiterMatch.findIndex((p) => /\d{7,}/.test(p.replace(/\D/g, '')));
      if (phoneIdx !== -1) {
        phone = delimiterMatch[phoneIdx];
        name = delimiterMatch.filter((_, idx) => idx !== phoneIdx).join(' ');
      }
    } else {
      // Fallback: extract trailing phone number from space-separated line like "Rahul Sharma 9876543210"
      const match = line.match(/^(.+?)\s+(\+?[\d\s\-()]{8,})$/);
      if (match) {
        name = match[1].trim();
        phone = match[2].trim();
      }
    }

    name = name.replace(/^["']|["']$/g, '').trim();
    phone = phone.replace(/^["']|["']$/g, '').trim();

    if (name && isValidWhatsAppPhone(phone)) {
      valid.push({ name, phone });
    } else {
      skipped++;
    }
  }

  return { valid, skipped };
}

export default function ImportCustomersModal({ isOpen, onClose, onImport, loading }) {
  const [rawText, setRawText] = useState('');
  const [fileError, setFileError] = useState('');

  const parsed = useMemo(() => parseLines(rawText), [rawText]);

  if (!isOpen) return null;

  const handleFileUpload = (e) => {
    setFileError('');
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (ev) => {
      const content = ev.target?.result;
      if (typeof content === 'string') {
        setRawText(content);
      }
    };
    reader.onerror = () => {
      setFileError('Could not read that file. Please try pasting the text instead.');
    };
    reader.readAsText(file);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (parsed.valid.length === 0) return;
    await onImport(parsed.valid);
    setRawText('');
  };

  return (
    <div
      className="modal-overlay"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-modal-title"
    >
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 id="import-modal-title" className="modal-title">
            Import Customers
          </h2>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Close">
            &times;
          </button>
        </div>

        {fileError && (
          <div className="alert alert-error" role="alert">
            {fileError}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="csv-upload">Upload a CSV file (optional)</label>
            <input
              id="csv-upload"
              type="file"
              accept=".csv,.txt"
              onChange={handleFileUpload}
              disabled={loading}
              className="file-input-clean"
            />
          </div>

          <div className="form-group">
            <label htmlFor="paste-customers">Or paste names &amp; numbers (one per line)</label>
            <textarea
              id="paste-customers"
              rows="6"
              placeholder={'Rahul Sharma, 9876543210\nPriya Patel, 9123456789\nAmit Verma 9988776655'}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              disabled={loading}
            />
            <span className="form-hint">
              Works with commas or spaces. 10-digit numbers automatically use +91.
            </span>
          </div>

          {rawText.trim() && (
            <div className="preview-box">
              <div className="preview-label">
                Ready to add: <strong>{parsed.valid.length}</strong>{' '}
                {parsed.valid.length === 1 ? 'person' : 'people'}
                {parsed.skipped > 0 ? ` (${parsed.skipped} skipped)` : ''}
              </div>
              {parsed.valid.slice(0, 3).map((item, idx) => (
                <div key={idx} className="preview-text" style={{ fontSize: '13px' }}>
                  {item.name} &middot; {formatDisplayPhone(item.phone)}
                </div>
              ))}
              {parsed.valid.length > 3 && (
                <div className="text-muted" style={{ fontSize: '12px', marginTop: '4px' }}>
                  + {parsed.valid.length - 3} more...
                </div>
              )}
            </div>
          )}

          <div className="modal-actions">
            <button type="button" className="btn btn-outline" onClick={onClose} disabled={loading}>
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={loading || parsed.valid.length === 0}
            >
              {loading
                ? 'Importing...'
                : `Import ${parsed.valid.length || ''} ${parsed.valid.length === 1 ? 'Person' : 'People'}`.trim()}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
