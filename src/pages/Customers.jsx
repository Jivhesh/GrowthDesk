import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabaseClient';
import { useAuth } from '../lib/AuthContext';
import CustomerModal from '../components/CustomerModal';
import BulkWhatsAppModal from '../components/BulkWhatsAppModal';
import { formatDisplayPhone, isValidWhatsAppPhone } from '../utils/whatsapp';
import { getSentTodayIds, markCustomerSentToday } from '../utils/sentToday';

export default function Customers() {
  const { user, business } = useAuth();
  const navigate = useNavigate();

  const [customers, setCustomers] = useState([]);
  const [savedTemplates, setSavedTemplates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [sentTodayIds, setSentTodayIds] = useState(() => getSentTodayIds(user?.id));

  // Modals
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState(null);
  const [deletingCustomer, setDeletingCustomer] = useState(null);
  const [bulkTargets, setBulkTargets] = useState(null); // array of customers or null

  useEffect(() => {
    setSentTodayIds(getSentTodayIds(user?.id));
  }, [user?.id]);

  const fetchData = async () => {
    if (!user) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const [custRes, tplRes] = await Promise.all([
        supabase
          .from('customers')
          .select('id, name, phone, created_at')
          .order('created_at', { ascending: false }),
        supabase
          .from('campaigns')
          .select('id, name, message_template')
          .order('created_at', { ascending: false })
      ]);

      if (custRes.error) throw custRes.error;
      setCustomers(custRes.data || []);

      if (!tplRes.error) {
        setSavedTemplates(tplRes.data || []);
      }
    } catch (err) {
      console.error('Error loading customers:', err);
      setErrorMsg('Could not load customers: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [user]);

  const filteredCustomers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter((c) => {
      const nameMatch = c.name?.toLowerCase().includes(q);
      const phoneMatch = c.phone?.toLowerCase().includes(q);
      return nameMatch || phoneMatch;
    });
  }, [customers, searchQuery]);

  const allFilteredSelected =
    filteredCustomers.length > 0 &&
    filteredCustomers.every((c) => selectedIds.has(c.id));

  const toggleSelectAll = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allFilteredSelected) {
        filteredCustomers.forEach((c) => next.delete(c.id));
      } else {
        filteredCustomers.forEach((c) => next.add(c.id));
      }
      return next;
    });
  };

  const toggleSelectOne = (id) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const selectedCustomers = useMemo(
    () => customers.filter((c) => selectedIds.has(c.id)),
    [customers, selectedIds]
  );

  const handleSaveCustomer = async (formData) => {
    if (!user) return;
    setActionLoading(true);
    setErrorMsg(null);
    try {
      const { data: { session: activeSession } } = await supabase.auth.getSession();
      if (!activeSession?.user) {
        throw new Error('Your session expired. Please log out and sign in again.');
      }
      const activeUserId = activeSession.user.id;

      if (editingCustomer) {
        const { data, error } = await supabase
          .from('customers')
          .update({
            name: formData.name,
            phone: formData.phone,
            business_id: activeUserId
          })
          .eq('id', editingCustomer.id)
          .select('id, name, phone, created_at')
          .single();

        if (error) throw error;
        setCustomers((prev) => prev.map((c) => (c.id === editingCustomer.id ? data : c)));
      } else {
        const { data, error } = await supabase
          .from('customers')
          .insert({
            name: formData.name,
            phone: formData.phone,
            business_id: activeUserId
          })
          .select('id, name, phone, created_at')
          .single();

        if (error) throw error;
        setCustomers((prev) => [data, ...prev]);
      }

      setIsModalOpen(false);
      setEditingCustomer(null);
    } catch (err) {
      console.error('Error saving customer:', err);
      setErrorMsg('Could not save person: ' + err.message);
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteCustomer = async () => {
    if (!deletingCustomer || !user) return;
    setActionLoading(true);
    setErrorMsg(null);
    try {
      const { error } = await supabase
        .from('customers')
        .delete()
        .eq('id', deletingCustomer.id);

      if (error) throw error;
      setCustomers((prev) => prev.filter((c) => c.id !== deletingCustomer.id));
      setSelectedIds((prev) => {
        const next = new Set(prev);
        next.delete(deletingCustomer.id);
        return next;
      });
      setDeletingCustomer(null);
    } catch (err) {
      console.error('Error deleting customer:', err);
      setErrorMsg('Could not delete person: ' + err.message);
    } finally {
      setActionLoading(false);
    }
  };

  const handleMarkSent = (customer, preview) => {
    markCustomerSentToday(user?.id, customer, preview);
    setSentTodayIds(getSentTodayIds(user?.id));
  };

  return (
    <div className={`page-container ${selectedCustomers.length > 0 ? 'has-sticky-bar' : ''}`}>
      {/* Header */}
      <div className="page-header">
        <div>
          <h1 className="page-title">Customers</h1>
          <p className="page-subtitle">
            {customers.length} {customers.length === 1 ? 'person' : 'people'} saved
          </p>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => {
            setEditingCustomer(null);
            setIsModalOpen(true);
          }}
        >
          + Add Person
        </button>
      </div>

      {errorMsg && (
        <div className="alert alert-error" role="alert">
          {errorMsg}
        </div>
      )}

      {/* Search + Select All Bar */}
      {!loading && customers.length > 0 && (
        <div className="search-toolbar">
          <input
            type="search"
            placeholder="Search by name or phone..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            aria-label="Search customers"
            className="search-input"
          />

          <label className="select-all-label">
            <input
              type="checkbox"
              checked={allFilteredSelected}
              onChange={toggleSelectAll}
              className="touch-checkbox"
            />
            <span>Select All ({filteredCustomers.length})</span>
          </label>
        </div>
      )}

      {/* Loading */}
      {loading && (
        <div className="center-container">
          <div className="spinner"></div>
          <p className="loading-text">Loading your customers...</p>
        </div>
      )}

      {/* Empty State */}
      {!loading && customers.length === 0 && (
        <div className="card empty-state-card">
          <div className="empty-icon" aria-hidden="true">👥</div>
          <h2>No customers yet</h2>
          <p className="text-muted">
            Add your first customer with just a name and phone number.
          </p>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              setEditingCustomer(null);
              setIsModalOpen(true);
            }}
          >
            + Add Person
          </button>
        </div>
      )}

      {/* No Search Matches */}
      {!loading && customers.length > 0 && filteredCustomers.length === 0 && (
        <div className="card empty-state-card">
          <p className="text-muted">No one matches &ldquo;{searchQuery}&rdquo;.</p>
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => setSearchQuery('')}
          >
            Show Everyone
          </button>
        </div>
      )}

      {/* Customer Cards List (Mobile-First, Zero Sideways Scroll) */}
      {!loading && filteredCustomers.length > 0 && (
        <div className="customer-list">
          {filteredCustomers.map((cust) => {
            const isSelected = selectedIds.has(cust.id);
            const isSentToday = sentTodayIds.has(cust.id);
            const hasValidPhone = isValidWhatsAppPhone(cust.phone);

            return (
              <div
                key={cust.id}
                className={`customer-card ${isSelected ? 'selected' : ''}`}
              >
                <div className="customer-card-main">
                  <label className="checkbox-hit-area" aria-label={`Select ${cust.name}`}>
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => toggleSelectOne(cust.id)}
                      className="touch-checkbox"
                    />
                  </label>

                  <div className="customer-info" onClick={() => toggleSelectOne(cust.id)}>
                    <div className="customer-name-row">
                      <span className="customer-name">{cust.name}</span>
                      {isSentToday && (
                        <span className="badge badge-success">Sent today</span>
                      )}
                    </div>
                    <div className="customer-phone">
                      {cust.phone ? formatDisplayPhone(cust.phone) : 'No phone number'}
                    </div>
                  </div>
                </div>

                <div className="customer-card-actions">
                  <button
                    type="button"
                    className="btn btn-primary btn-send-single"
                    disabled={!hasValidPhone}
                    onClick={() => setBulkTargets([cust])}
                  >
                    Send WhatsApp
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline"
                    onClick={() => {
                      setEditingCustomer(cust);
                      setIsModalOpen(true);
                    }}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger-outline"
                    onClick={() => setDeletingCustomer(cust)}
                    aria-label={`Delete ${cust.name}`}
                  >
                    Delete
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Sticky Bulk Action Bar */}
      {selectedCustomers.length > 0 && (
        <div className="sticky-bulk-bar" role="region" aria-label="Bulk messaging">
          <button
            type="button"
            className="btn btn-outline bulk-clear-btn"
            onClick={() => setSelectedIds(new Set())}
          >
            Clear
          </button>
          <button
            type="button"
            className="btn btn-primary bulk-send-btn"
            onClick={() => setBulkTargets(selectedCustomers)}
          >
            Message Selected ({selectedCustomers.length})
          </button>
        </div>
      )}

      {/* Quick Add / Edit Modal */}
      <CustomerModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditingCustomer(null);
        }}
        onSave={handleSaveCustomer}
        customer={editingCustomer}
        loading={actionLoading}
      />

      {/* Delete Confirmation */}
      {deletingCustomer && (
        <div
          className="modal-overlay"
          onClick={() => setDeletingCustomer(null)}
          role="dialog"
          aria-modal="true"
        >
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2 className="modal-title">Remove {deletingCustomer.name}?</h2>
              <button
                type="button"
                className="modal-close"
                onClick={() => setDeletingCustomer(null)}
                aria-label="Close"
              >
                &times;
              </button>
            </div>
            <p className="text-muted" style={{ fontSize: '15px' }}>
              This will remove <strong>{deletingCustomer.name}</strong> from your customer list.
            </p>
            <div className="modal-actions">
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => setDeletingCustomer(null)}
                disabled={actionLoading}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={handleDeleteCustomer}
                disabled={actionLoading}
              >
                {actionLoading ? 'Removing...' : 'Yes, Remove'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Smart Bulk WhatsApp Queue Modal */}
      <BulkWhatsAppModal
        isOpen={Boolean(bulkTargets)}
        onClose={() => setBulkTargets(null)}
        customers={bulkTargets || []}
        savedTemplates={savedTemplates}
        businessName={business?.name}
        onMarkSent={handleMarkSent}
        onFinishToSentToday={() => navigate('/sent-today')}
      />
    </div>
  );
}
