import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabaseClient';
import { useAuth } from '../lib/AuthContext';
import {
  getSentToday,
  unmarkCustomerSentToday,
  clearSentToday,
  isDateToday,
  isDateThisMonth
} from '../utils/sentToday';
import { formatDisplayPhone } from '../utils/whatsapp';

export default function SentToday() {
  const { user } = useAuth();
  const [localItems, setLocalItems] = useState(() => getSentToday(user?.id));
  const [remoteCustomers, setRemoteCustomers] = useState([]);
  const [hasMessagedAtCol, setHasMessagedAtCol] = useState(true);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLocalItems(getSentToday(user?.id));
  }, [user?.id]);

  useEffect(() => {
    if (!user) return;
    const fetchMessaged = async () => {
      setLoading(true);
      try {
        const { data, error } = await supabase
          .from('customers')
          .select('id, name, phone, last_messaged_at')
          .not('last_messaged_at', 'is', null)
          .order('last_messaged_at', { ascending: false });

        if (error) {
          if (/last_messaged_at/i.test(error.message || '')) {
            setHasMessagedAtCol(false);
          }
          setRemoteCustomers([]);
        } else {
          setHasMessagedAtCol(true);
          setRemoteCustomers(data || []);
        }
      } catch {
        setRemoteCustomers([]);
      } finally {
        setLoading(false);
      }
    };
    fetchMessaged();
  }, [user]);

  // Merge remote Supabase sent-today records with local browser records (for previews & offline fallback)
  const todayItems = useMemo(() => {
    const map = new Map();

    remoteCustomers.forEach((c) => {
      if (isDateToday(c.last_messaged_at)) {
        map.set(c.id, {
          id: c.id,
          name: c.name,
          phone: c.phone,
          sentAt: c.last_messaged_at,
          messagePreview: ''
        });
      }
    });

    localItems.forEach((item) => {
      const existing = map.get(item.id);
      map.set(item.id, {
        ...item,
        sentAt: existing?.sentAt || item.sentAt
      });
    });

    return Array.from(map.values()).sort(
      (a, b) => new Date(b.sentAt).getTime() - new Date(a.sentAt).getTime()
    );
  }, [remoteCustomers, localItems]);

  const monthlyReachedCount = useMemo(() => {
    const ids = new Set();
    remoteCustomers.forEach((c) => {
      if (isDateThisMonth(c.last_messaged_at)) ids.add(c.id);
    });
    todayItems.forEach((item) => ids.add(item.id));
    return ids.size;
  }, [remoteCustomers, todayItems]);

  const handleRemove = async (id) => {
    setLocalItems(unmarkCustomerSentToday(user?.id, id));
    setRemoteCustomers((prev) => prev.filter((c) => c.id !== id));
    if (hasMessagedAtCol) {
      await supabase
        .from('customers')
        .update({ last_messaged_at: null })
        .eq('id', id);
    }
  };

  const handleClearAll = async () => {
    const idsToClear = todayItems.map((i) => i.id);
    setLocalItems(clearSentToday(user?.id));
    setRemoteCustomers((prev) => prev.filter((c) => !idsToClear.includes(c.id)));
    if (hasMessagedAtCol && idsToClear.length > 0) {
      await supabase
        .from('customers')
        .update({ last_messaged_at: null })
        .in('id', idsToClear);
    }
  };

  const todayFormatted = new Date().toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric'
  });

  const monthName = new Date().toLocaleDateString(undefined, { month: 'long' });

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h1 className="page-title">Sent Today</h1>
          <p className="page-subtitle">
            {todayFormatted} &middot; Synced across your devices
          </p>
        </div>
        {todayItems.length > 0 && (
          <button
            type="button"
            className="btn btn-outline"
            onClick={handleClearAll}
          >
            Clear Today
          </button>
        )}
      </div>

      {/* Simple ROI Proof Strip */}
      <div className="roi-grid">
        <div className="card roi-card">
          <div className="roi-value">{todayItems.length}</div>
          <div className="roi-label">
            {todayItems.length === 1 ? 'Customer' : 'Customers'} messaged today
          </div>
        </div>
        <div className="card roi-card roi-card-highlight">
          <div className="roi-value">{monthlyReachedCount}</div>
          <div className="roi-label">
            Customers reached in {monthName}
          </div>
        </div>
      </div>

      {loading ? (
        <div className="center-container">
          <div className="spinner"></div>
          <p className="loading-text">Syncing sent list...</p>
        </div>
      ) : todayItems.length === 0 ? (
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
          {todayItems.map((item) => {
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
