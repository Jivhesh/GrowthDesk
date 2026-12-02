import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabaseClient';
import { useAuth } from '../lib/AuthContext';

const STARTER_SCRIPTS = [
  {
    name: 'Quick Check-in',
    message_template: 'Hi {name}, thanks for visiting {business}! Just checking in to see if you need anything.'
  },
  {
    name: 'Special Offer',
    message_template: 'Hi {name}! We have a special offer for you at {business} this week. Reply to book your spot!'
  },
  {
    name: 'Ask for Review',
    message_template: 'Hi {name}, hope you loved your visit to {business}! Would you mind sharing a quick review? Thank you!'
  }
];

export default function Templates() {
  const { user } = useAuth();

  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState(null);
  const [name, setName] = useState('');
  const [body, setBody] = useState('');

  const fetchTemplates = async () => {
    if (!user) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const { data, error } = await supabase
        .from('campaigns')
        .select('id, name, message_template, created_at')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setTemplates(data || []);
    } catch (err) {
      console.error('Error loading templates:', err);
      setErrorMsg('Could not load templates: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTemplates();
  }, [user]);

  const openCreateModal = (preset = null) => {
    setEditingTemplate(null);
    setName(preset ? preset.name : '');
    setBody(preset ? preset.message_template : 'Hi {name}, ');
    setIsModalOpen(true);
  };

  const openEditModal = (tpl) => {
    setEditingTemplate(tpl);
    setName(tpl.name || '');
    setBody(tpl.message_template || '');
    setIsModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!user || !name.trim() || !body.trim()) return;
    setSaving(true);
    setErrorMsg(null);
    try {
      if (editingTemplate) {
        const { data, error } = await supabase
          .from('campaigns')
          .update({
            name: name.trim(),
            message_template: body.trim(),
            business_id: user.id
          })
          .eq('id', editingTemplate.id)
          .select('id, name, message_template, created_at')
          .single();

        if (error) throw error;
        setTemplates((prev) => prev.map((t) => (t.id === editingTemplate.id ? data : t)));
      } else {
        const { data, error } = await supabase
          .from('campaigns')
          .insert({
            name: name.trim(),
            message_template: body.trim(),
            business_id: user.id
          })
          .select('id, name, message_template, created_at')
          .single();

        if (error) throw error;
        setTemplates((prev) => [data, ...prev]);
      }
      setIsModalOpen(false);
    } catch (err) {
      console.error('Error saving template:', err);
      setErrorMsg('Could not save template: ' + err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (tpl) => {
    if (!user) return;
    try {
      const { error } = await supabase.from('campaigns').delete().eq('id', tpl.id);
      if (error) throw error;
      setTemplates((prev) => prev.filter((t) => t.id !== tpl.id));
    } catch (err) {
      console.error('Error deleting template:', err);
      setErrorMsg('Could not delete template: ' + err.message);
    }
  };

  const handleAddStarters = async () => {
    if (!user) return;
    setSaving(true);
    setErrorMsg(null);
    try {
      const rows = STARTER_SCRIPTS.map((s) => ({
        name: s.name,
        message_template: s.message_template,
        business_id: user.id
      }));
      const { data, error } = await supabase
        .from('campaigns')
        .insert(rows)
        .select('id, name, message_template, created_at');

      if (error) throw error;
      setTemplates((prev) => [...(data || []), ...prev]);
    } catch (err) {
      console.error('Error adding starter scripts:', err);
      setErrorMsg('Could not add starter scripts: ' + err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h1 className="page-title">Templates</h1>
          <p className="page-subtitle">
            Saved WhatsApp scripts with {'{name}'} auto-fill
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => openCreateModal()}>
          + New Template
        </button>
      </div>

      {errorMsg && (
        <div className="alert alert-error" role="alert">
          {errorMsg}
        </div>
      )}

      {loading && (
        <div className="center-container">
          <div className="spinner"></div>
          <p className="loading-text">Loading templates...</p>
        </div>
      )}

      {!loading && templates.length === 0 && (
        <div className="card empty-state-card">
          <div className="empty-icon" aria-hidden="true">💬</div>
          <h2>No saved templates yet</h2>
          <p className="text-muted">
            Add 3 ready-to-use scripts in one tap, or write your own.
          </p>
          <div style={{ display: 'flex', gap: '10px', justifyContent: 'center', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleAddStarters}
              disabled={saving}
            >
              {saving ? 'Adding...' : 'Add 3 Starter Scripts'}
            </button>
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => openCreateModal()}
            >
              Write Custom Script
            </button>
          </div>
        </div>
      )}

      {!loading && templates.length > 0 && (
        <div className="templates-grid">
          {templates.map((tpl) => (
            <div key={tpl.id} className="card template-card">
              <div>
                <h2 className="template-title">{tpl.name}</h2>
                <p className="template-body">{tpl.message_template}</p>
              </div>
              <div className="template-actions">
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => openEditModal(tpl)}
                >
                  Edit
                </button>
                <button
                  type="button"
                  className="btn btn-danger-outline"
                  onClick={() => handleDelete(tpl)}
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {isModalOpen && (
        <div
          className="modal-overlay"
          onClick={() => setIsModalOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="tpl-modal-title"
        >
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2 id="tpl-modal-title" className="modal-title">
                {editingTemplate ? 'Edit Template' : 'New Template'}
              </h2>
              <button
                type="button"
                className="modal-close"
                onClick={() => setIsModalOpen(false)}
                aria-label="Close"
              >
                &times;
              </button>
            </div>

            <form onSubmit={handleSave}>
              <div className="form-group">
                <label htmlFor="tpl-name">Script Name *</label>
                <input
                  id="tpl-name"
                  type="text"
                  required
                  placeholder="e.g. Weekend Offer"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  disabled={saving}
                  autoFocus
                />
              </div>

              <div className="form-group">
                <div className="form-label-row">
                  <label htmlFor="tpl-body">Message *</label>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => setBody((prev) => `${prev}{name}`)}
                  >
                    + Insert {'{name}'}
                  </button>
                </div>
                <textarea
                  id="tpl-body"
                  rows="5"
                  required
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  disabled={saving}
                />
                <span className="form-hint">
                  {'{name}'} automatically fills in each customer&apos;s name.
                </span>
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => setIsModalOpen(false)}
                  disabled={saving}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Saving...' : 'Save Template'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
