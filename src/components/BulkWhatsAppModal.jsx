import React, { useState, useEffect, useRef, useMemo } from 'react';
import { buildWhatsAppUrl, formatDisplayPhone, isValidWhatsAppPhone } from '../utils/whatsapp';

const STARTER_TEMPLATES = [
  {
    id: 'starter-checkin',
    name: 'Quick Check-in',
    message_template: 'Hi {name}, thanks for visiting {business}! Just checking in to see if you need anything.'
  },
  {
    id: 'starter-offer',
    name: 'Special Offer',
    message_template: 'Hi {name}! We have a special offer for you at {business} this week. Reply to book your spot!'
  },
  {
    id: 'starter-review',
    name: 'Ask for Review',
    message_template: 'Hi {name}, hope you loved your visit to {business}! Would you mind sharing a quick review? Thank you!'
  }
];

export default function BulkWhatsAppModal({
  isOpen,
  onClose,
  customers,
  savedTemplates,
  businessName,
  onMarkSent,
  onFinishToSentToday
}) {
  const validCustomers = useMemo(
    () => customers.filter((c) => isValidWhatsAppPhone(c.phone)),
    [customers]
  );

  const allTemplates = useMemo(() => {
    if (Array.isArray(savedTemplates) && savedTemplates.length > 0) {
      return savedTemplates;
    }
    return STARTER_TEMPLATES;
  }, [savedTemplates]);

  const [step, setStep] = useState('compose'); // 'compose' | 'queue' | 'done'
  const [selectedTemplateId, setSelectedTemplateId] = useState('');
  const [messageText, setMessageText] = useState('');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [sentIds, setSentIds] = useState([]);
  const [openedCurrent, setOpenedCurrent] = useState(false);

  const openedRef = useRef(false);
  const indexRef = useRef(0);
  const stepRef = useRef('compose');

  useEffect(() => {
    openedRef.current = openedCurrent;
  }, [openedCurrent]);

  useEffect(() => {
    indexRef.current = currentIndex;
  }, [currentIndex]);

  useEffect(() => {
    stepRef.current = step;
  }, [step]);

  useEffect(() => {
    if (!isOpen) return;
    setStep('compose');
    setCurrentIndex(0);
    setSentIds([]);
    setOpenedCurrent(false);

    const first = allTemplates[0];
    if (first) {
      setSelectedTemplateId(first.id);
      setMessageText(first.message_template);
    }
  }, [isOpen, allTemplates]);

  const resolvedTemplate = useMemo(() => {
    return (messageText || '').replace(/\{business\}/gi, businessName || 'our business');
  }, [messageText, businessName]);

  const markAndAdvance = (completedIdx) => {
    const completedCustomer = validCustomers[completedIdx];
    if (completedCustomer) {
      const preview = resolvedTemplate.replace(/\{name\}/gi, completedCustomer.name || 'there');
      onMarkSent(completedCustomer, preview);
      setSentIds((prev) => (prev.includes(completedCustomer.id) ? prev : [...prev, completedCustomer.id]));
    }

    setOpenedCurrent(false);
    const nextIdx = completedIdx + 1;
    if (nextIdx >= validCustomers.length) {
      setStep('done');
      return;
    }
    setCurrentIndex(nextIdx);
  };

  // When the user returns from WhatsApp, automatically mark the current person sent
  // and cue up the next person's 1-tap button (no background window.open = zero popup blocks)
  useEffect(() => {
    if (!isOpen) return;

    const handleReturn = () => {
      if (document.visibilityState === 'hidden') return;
      if (stepRef.current !== 'queue' || !openedRef.current) return;
      openedRef.current = false;
      markAndAdvance(indexRef.current);
    };

    window.addEventListener('focus', handleReturn);
    document.addEventListener('visibilitychange', handleReturn);

    return () => {
      window.removeEventListener('focus', handleReturn);
      document.removeEventListener('visibilitychange', handleReturn);
    };
  }, [isOpen, validCustomers, resolvedTemplate]);

  if (!isOpen) return null;

  const currentCustomer = validCustomers[currentIndex] || null;
  const firstPreview = validCustomers[0]
    ? resolvedTemplate.replace(/\{name\}/gi, validCustomers[0].name || 'there')
    : resolvedTemplate;

  const handleSelectTemplate = (tpl) => {
    setSelectedTemplateId(tpl.id);
    setMessageText(tpl.message_template);
  };

  const handleStartQueue = () => {
    if (validCustomers.length === 0 || !messageText.trim()) return;
    setCurrentIndex(0);
    setOpenedCurrent(false);
    setStep('queue');
  };

  const handleSkipCustomer = () => {
    setOpenedCurrent(false);
    const nextIdx = currentIndex + 1;
    if (nextIdx >= validCustomers.length) {
      setStep('done');
      return;
    }
    setCurrentIndex(nextIdx);
  };

  const skippedCount = customers.length - validCustomers.length;

  return (
    <div
      className="modal-overlay"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="bulk-wa-title"
    >
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 id="bulk-wa-title" className="modal-title">
            {step === 'compose' && `Message ${validCustomers.length} ${validCustomers.length === 1 ? 'Person' : 'People'}`}
            {step === 'queue' && `Sending (${currentIndex + 1} of ${validCustomers.length})`}
            {step === 'done' && 'All Done!'}
          </h2>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Close">
            &times;
          </button>
        </div>

        {skippedCount > 0 && step === 'compose' && (
          <div className="alert alert-warning">
            {skippedCount} selected {skippedCount === 1 ? 'person has' : 'people have'} no valid phone number and will be skipped.
          </div>
        )}

        {validCustomers.length === 0 ? (
          <div>
            <p className="text-muted">None of the selected people have a valid WhatsApp phone number.</p>
            <div className="modal-actions">
              <button type="button" className="btn btn-primary" onClick={onClose}>
                OK
              </button>
            </div>
          </div>
        ) : step === 'compose' ? (
          <div>
            <div className="form-group">
              <label>1. Pick a Script</label>
              <div className="template-chips">
                {allTemplates.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    className={`chip-btn ${selectedTemplateId === tpl.id ? 'active' : ''}`}
                    onClick={() => handleSelectTemplate(tpl)}
                  >
                    {tpl.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="bulk-msg-text">2. Message (uses {'{name}'} automatically)</label>
              <textarea
                id="bulk-msg-text"
                rows="4"
                value={messageText}
                onChange={(e) => setMessageText(e.target.value)}
              />
            </div>

            <div className="preview-box">
              <div className="preview-label">Preview for {validCustomers[0].name}:</div>
              <div className="preview-text">{firstPreview}</div>
            </div>

            <div className="queue-tip">
              Tap <strong>Open WhatsApp</strong> for each person, hit <strong>Send</strong> in WhatsApp, and switch back—GrowthDesk automatically marks them sent and cues up the next person.
            </div>
            <p className="pro-tier-note">
              Free Queue (best for 5–30 messages/day) &middot; Need 200+ zero-click broadcasts? Ask about Pro Cloud API.
            </p>

            <div className="modal-actions">
              <button type="button" className="btn btn-outline" onClick={onClose}>
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleStartQueue}
                disabled={!messageText.trim()}
              >
                Start Sending ({validCustomers.length})
              </button>
            </div>
          </div>
        ) : step === 'queue' && currentCustomer ? (
          <div>
            <div className="queue-progress-bar">
              <div
                className="queue-progress-fill"
                style={{ width: `${Math.round(((currentIndex + 1) / validCustomers.length) * 100)}%` }}
              />
            </div>

            <div className="queue-active-card">
              <div className="queue-customer-name">{currentCustomer.name}</div>
              <div className="queue-customer-phone">{formatDisplayPhone(currentCustomer.phone)}</div>
              <div className="preview-text" style={{ marginTop: '10px' }}>
                {resolvedTemplate.replace(/\{name\}/gi, currentCustomer.name || 'there')}
              </div>
            </div>

            <p className="queue-status-text">
              Tap <strong>Open WhatsApp</strong>, hit Send, then come back here—the next person will be ready automatically.
            </p>

            <div className="queue-actions-stack">
              <a
                href={buildWhatsAppUrl(currentCustomer.phone, resolvedTemplate, currentCustomer.name)}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-primary btn-block"
                onClick={() => setOpenedCurrent(true)}
              >
                Open WhatsApp for {currentCustomer.name}
              </a>

              <div className="queue-secondary-row">
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => markAndAdvance(currentIndex)}
                >
                  Mark Sent &amp; Next &rarr;
                </button>
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={handleSkipCustomer}
                >
                  Skip
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="text-center" style={{ padding: '12px 0' }}>
            <div style={{ fontSize: '42px', marginBottom: '8px' }}>✅</div>
            <p style={{ fontSize: '16px', fontWeight: 600, marginBottom: '6px' }}>
              {sentIds.length} {sentIds.length === 1 ? 'person' : 'people'} messaged today
            </p>
            <p className="text-muted" style={{ fontSize: '14px', marginBottom: '20px' }}>
              Everyone you messaged is saved in your Sent Today checklist.
            </p>
            <div className="modal-actions" style={{ justifyContent: 'center' }}>
              <button type="button" className="btn btn-outline" onClick={onClose}>
                Back to Customers
              </button>
              {onFinishToSentToday && (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => {
                    onClose();
                    onFinishToSentToday();
                  }}
                >
                  View Sent Today
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
