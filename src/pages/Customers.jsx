import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabaseClient';
import { useAuth } from '../lib/AuthContext';
import CustomerModal from '../components/CustomerModal';
import ImportCustomersModal from '../components/ImportCustomersModal';
import BulkWhatsAppModal from '../components/BulkWhatsAppModal';
import { formatDisplayPhone, isValidWhatsAppPhone } from '../utils/whatsapp';
import {
  getSentTodayIds,
  markCustomerSentToday,
  isDateToday,
  formatLastMessaged,
  needsFollowUp
} from '../utils/sentToday';

export default function Customers() {
  const { user, business } = useAuth();
  const navigate = useNavigate();

  const [customers, setCustomers] = useState([]);
  const [savedTemplates, setSavedTemplates] = useState([]);
  const [hasMessagedAtCol, setHasMessagedAtCol] = useState(true);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState('all'); // 'all' | 'followup' | 'never'
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [sentTodayIds, setSentTodayIds] = useState(() => getSentTodayIds(user?.id));

  // Modals
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState(null);
  const [deletingCustomer, setDeletingCustomer] = useState(null);
  const [bulkTargets, setBulkTargets] = useState(null);

  useEffect(() => {
    setSentTodayIds(getSentTodayIds(user?.id));
  }, [user?.id]);

  const fetchData = async () => {
    if (!user) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      let custRes = await supabase
        .from('customers')
        .select('id, name, phone, created_at, last_messaged_at')
        .order('created_at', { ascending: false });

      if (custRes.error && /last_messaged_at/i.test(custRes.error.message || '')) {
        setHasMessagedAtCol(false);
        custRes = await supabase
          .from('customers')
          .select('id, name, phone, created_at')
          .order('created_at', { ascending: false });
      } else {
        setHasMessagedAtCol(true);
      }

      if (custRes.error) throw custRes.error;
      setCustomers(custRes.data || []);

      const tplRes = await supabase
        .from('campaigns')
        .select('id, name, message_template')
        .order('created_at', { ascending: false });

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

  const getEffectiveLastMessaged = (cust) => {
    if (cust.last_messaged_at) return cust.last_messaged_at;
    if (sentTodayIds.has(cust.id)) return new Date().toISOString();
    return null;
  };

  const followUpCount = useMemo(
    () => customers.filter((c) => needsFollowUp(getEffectiveLastMessaged(c), 30)).length,
    [customers, sentTodayIds]
  );

  const neverMessagedCount = useMemo(
    () => customers.filter((c) => !getEffectiveLastMessaged(c)).length,
    [customers, sentTodayIds]
  );

  const filteredCustomers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return customers.filter((c) => {
      const matchesSearch =
        !q ||
        c.name?.toLowerCase().includes(q) ||
        c.phone?.toLowerCase().includes(q);
      if (!matchesSearch) return false;

      const lastMsg = getEffectiveLastMessaged(c);
      if (activeFilter === 'followup') return needsFollowUp(lastMsg, 30);
      if (activeFilter === 'never') return !lastMsg;
      return true;
    });
  }, [customers, searchQuery, activeFilter, sentTodayIds]);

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
    setSuccessMsg(null);
    try {
      const { data: { session: activeSession } } = await supabase.auth.getSession();
      if (!activeSession?.user) {
        throw new Error('Your session expired. Please log out and sign in again.');
      }
      const activeUserId = activeSession.user.id;
      const selectCols = hasMessagedAtCol
        ? 'id, name, phone, created_at, last_messaged_at'
        : 'id, name, phone, created_at';

      if (editingCustomer) {
        const { data, error } = await supabase
          .from('customers')
          .update({
            name: formData.name,
            phone: formData.phone,
            business_id: activeUserId
          })
          .eq('id', editingCustomer.id)
          .select(selectCols)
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
          .select(selectCols)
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

  const handleBulkImport = async (rows) => {
    if (!user || rows.length === 0) return;
    setActionLoading(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const { data: { session: activeSession } } = await supabase.auth.getSession();
      if (!activeSession?.user) {
        throw new Error('Your session expired. Please log out and sign in again.');
      }
      const activeUserId = activeSession.user.id;
      const selectCols = hasMessagedAtCol
        ? 'id, name, phone, created_at, last_messaged_at'
        : 'id, name, phone, created_at';

      const payload = rows.map((r) => ({
        name: r.name,
        phone: r.phone,
        business_id: activeUserId
      }));

      const { data, error } = await supabase
        .from('customers')
        .insert(payload)
        .select(selectCols);

      if (error) throw error;
      setCustomers((prev) => [...(data || []), ...prev]);
      setIsImportOpen(false);
      setSuccessMsg(`Imported ${(data || []).length} customers.`);
    } catch (err) {
      console.error('Error importing customers:', err);
      setErrorMsg('Could not import customers: ' + err.message);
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

  const handleMarkSent = async (customer, preview) => {
    const nowIso = new Date().toISOString();
    markCustomerSentToday(user?.id, customer, preview);
    setSentTodayIds(getSentTodayIds(user?.id));

    // Optimistically update local state
    setCustomers((prev) =>
      prev.map((c) => (c.id === customer.id ? { ...c, last_messaged_at: nowIso } : c))
    );

    // Persist cross-device timestamp in Supabase
    if (hasMessagedAtCol) {
      const { error } = await supabase
        .from('customers')
        .update({ last_messaged_at: nowIso })
        .eq('id', customer.id);

      if (error && /last_messaged_at/i.test(error.message || '')) {
        setHasMessagedAtCol(false);
      }
    }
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
        <div className="header-actions-group">
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => setIsImportOpen(true)}
          >
            Import List
          </button>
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
      </div>

      {errorMsg && (
        <div className="alert alert-error" role="alert">
          {errorMsg}
        </div>
      )}

      {successMsg && (
        <div className="alert alert-success" role="status">
          {successMsg}
        </div>
      )}

      {/* Search + 1-Tap Follow-Up Filters + Select All */}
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

          <div className="filter-pills" role="group" aria-label="Filter customers">
            <button
              type="button"
              className={`chip-btn ${activeFilter === 'all' ? 'active' : ''}`}
              onClick={() => setActiveFilter('all')}
            >
              All ({customers.length})
            </button>
            <button
              type="button"
              className={`chip-btn ${activeFilter === 'followup' ? 'active' : ''}`}
              onClick={() => setActiveFilter('followup')}
            >
              Needs Follow-up 30d+ ({followUpCount})
            </button>
            <button
              type="button"
              className={`chip-btn ${activeFilter === 'never' ? 'active' : ''}`}
              onClick={() => setActiveFilter('never')}
            >
              Never Messaged ({neverMessagedCount})
            </button>
          </div>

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
            Add your first customer or paste your existing list in one tap.
          </p>
          <div className="header-actions-group" style={{ justifyContent: 'center' }}>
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
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => setIsImportOpen(true)}
            >
              Import List
            </button>
          </div>
        </div>
      )}

      {/* No Search/Filter Matches */}
      {!loading && customers.length > 0 && filteredCustomers.length === 0 && (
        <div className="card empty-state-card">
          <p className="text-muted">No customers match this filter.</p>
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => {
              setSearchQuery('');
              setActiveFilter('all');
            }}
          >
            Show Everyone
          </button>
        </div>
      )}

      {/* Customer Cards List */}
      {!loading && filteredCustomers.length > 0 && (
        <div className="customer-list">
          {filteredCustomers.map((cust) => {
            const isSelected = selectedIds.has(cust.id);
            const lastMsgIso = getEffectiveLastMessaged(cust);
            const messagedToday = isDateToday(lastMsgIso);
            const lastMsgLabel = formatLastMessaged(lastMsgIso);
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
                      {messagedToday && (
                        <span className="badge badge-success">Sent today</span>
                      )}
                    </div>
                    <div className="customer-phone">
                      {cust.phone ? formatDisplayPhone(cust.phone) : 'No phone number'}
                    </div>
                    {!messagedToday && (
                      <div className="last-messaged-text">{lastMsgLabel}</div>
                    )}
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

      {/* Paste / CSV Import Modal */}
      <ImportCustomersModal
        isOpen={isImportOpen}
        onClose={() => setIsImportOpen(false)}
        onImport={handleBulkImport}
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
