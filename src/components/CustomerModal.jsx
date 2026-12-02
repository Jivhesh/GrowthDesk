import React, { useState, useEffect } from 'react';
import { isValidWhatsAppPhone } from '../utils/whatsapp';

export default function CustomerModal({ isOpen, onClose, onSave, customer, loading }) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [validationError, setValidationError] = useState('');

  useEffect(() => {
    if (customer) {
      setName(customer.name || '');
      setPhone(customer.phone || '');
    } else {
      setName('');
      setPhone('');
    }
    setValidationError('');
  }, [customer, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const trimmedPhone = phone.trim();

    if (!trimmedName) {
      setValidationError('Please enter a name.');
      return;
    }

    if (!trimmedPhone) {
      setValidationError('Please enter a phone number.');
      return;
    }

    if (!isValidWhatsAppPhone(trimmedPhone)) {
      setValidationError('Please enter a valid 10-digit phone number (or include country code).');
      return;
    }

    setValidationError('');
    onSave({
      name: trimmedName,
      phone: trimmedPhone
    });
  };

  return (
    <div
      className="modal-overlay"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="customer-modal-title"
    >
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 id="customer-modal-title" className="modal-title">
            {customer ? 'Edit Person' : 'Add Person'}
          </h2>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Close">
            &times;
          </button>
        </div>

        {validationError && (
          <div className="alert alert-error" role="alert">
            {validationError}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="cust-name">Name *</label>
            <input
              id="cust-name"
              type="text"
              required
              placeholder="e.g. Rahul Sharma"
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={loading}
              autoFocus
            />
          </div>

          <div className="form-group">
            <label htmlFor="cust-phone">WhatsApp Number *</label>
            <input
              id="cust-phone"
              type="tel"
              required
              inputMode="tel"
              placeholder="e.g. 9876543210"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              disabled={loading}
            />
            <span className="form-hint">
              10-digit numbers automatically use +91 (India).
            </span>
          </div>

          <div className="modal-actions">
            <button type="button" className="btn btn-outline" onClick={onClose} disabled={loading}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? 'Saving...' : customer ? 'Save Changes' : 'Add Person'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
