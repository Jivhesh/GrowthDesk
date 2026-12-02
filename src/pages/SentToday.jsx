import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../lib/AuthContext';
import {
  getSentToday,
  unmarkCustomerSentToday,
  clearSentToday
} from '../utils/sentToday';
import { formatDisplayPhone } from '../utils/whatsapp';

export default function SentToday() {
  const { user } = useAuth();
  const [items, setItems] = useState(() => getSentToday(user?.id));

  useEffect(() => {
    setItems(getSentToday(user?.id));
  }, [user?.id]);

  const handleRemove = (id) => {
    setItems(unmarkCustomerSentToday(user?.id, id));
  };

  const handleClearAll = () => {
    setItems(clearSentToday(user?.id));
  };

  const todayFormatted = new Date().toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric'
  });

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h1 className="page-title">Sent Today</h1>
          <p className="page-subtitle">
            {todayFormatted} &middot; {items.length} {items.length === 1 ? 'person' : 'people'} messaged
          </p>
        </div>
        {items.length > 0 && (
          <button
            type="button"
            className="btn btn-outline"
            onClick={handleClearAll}
          >
            Clear List
          </button>
        )}
      </div>

      {items.length === 0 ? (
        <div className="card empty-state-card">
          <div className="empty-icon" aria-hidden="true">✅</div>
          <h2>No messages sent yet today</h2>
          <p className="text-muted">
            When you message customers from your list, they will show up here automatically.
          </p>
          <Link to="/customers" className="btn btn-primary">
            Go to Customers
          </Link>
        </div>
      ) : (
        <div className="customer-list">
          {items.map((item) => {
            const timeLabel = item.sentAt
              ? new Date(item.sentAt).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit'
                })
              : '';

            return (
              <div key={item.id} className="customer-card">
                <div className="customer-card-main">
                  <span className="sent-check-icon" aria-hidden="true">✓</span>
                  <div className="customer-info">
                    <div className="customer-name-row">
                      <span className="customer-name">{item.name}</span>
                      {timeLabel && <span className="sent-time">{timeLabel}</span>}
                    </div>
                    <div className="customer-phone">
                      {item.phone ? formatDisplayPhone(item.phone) : ''}
                    </div>
                    {item.messagePreview && (
                      <div className="sent-preview">{item.messagePreview}</div>
                    )}
                  </div>
                </div>

                <div className="customer-card-actions">
                  <button
                    type="button"
                    className="btn btn-outline"
                    onClick={() => handleRemove(item.id)}
                  >
                    Unmark
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
