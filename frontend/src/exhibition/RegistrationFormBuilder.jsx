import React, { useState } from 'react';
import {
  CUSTOM_FIELD_TYPES,
  DEFAULT_REGISTRATION_FORM,
  normalizeRegistrationForm,
  REGISTRATION_PAGES,
  slugifyFieldKey
} from './registrationFormSchema.js';

const STATE_STYLE = {
  required: { bg: '#fee2e2', color: '#991b1b', border: '#fca5a5', label: 'Mandatory' },
  optional: { bg: '#ecfdf5', color: '#065f46', border: '#6ee7b7', label: 'Optional' },
  hidden:   { bg: '#f1f5f9', color: '#64748b', border: '#cbd5e1', label: 'Hidden' }
};

function getCellState(pageRule) {
  if (!pageRule?.visible) return 'hidden';
  return pageRule.required ? 'required' : 'optional';
}

function emptyDraft() {
  return {
    editingKey: null,
    label: '',
    labelKn: '',
    type: 'text',
    placeholder: '',
    optionsText: '',
    pages: {
      pre_reg: { visible: true, required: false },
      walk_in: { visible: true, required: false },
      assisted_walkin: { visible: true, required: false },
      assisted_prereg: { visible: true, required: false },
      dpdp_correction: { visible: false, required: false }
    }
  };
}

/**
 * Super Admin Registration Form Builder.
 * Configures mandatory/optional/hidden per page and manages custom fields
 * (text, textarea, number, email, tel, date, checkbox, radio, dropdown).
 */
export function RegistrationFormBuilder({
  value,
  onChange,
  onSave,
  saving = false,
  saveMsg = '',
  isSuperAdmin = false
}) {
  const formConfig = normalizeRegistrationForm(value);
  const [showAddForm, setShowAddForm] = useState(false);
  const [draft, setDraft] = useState(emptyDraft);
  const [draftErr, setDraftErr] = useState('');

  const updateFields = (nextFields, extra = {}) => {
    onChange(normalizeRegistrationForm({
      ...formConfig,
      ...extra,
      fields: nextFields
    }));
  };

  const setCellState = (fieldKey, pageId, state) => {
    if (!isSuperAdmin) return;
    const nextFields = formConfig.fields.map(f => {
      if (f.key !== fieldKey) return f;
      const disabled = Array.isArray(f.disabledPages) && f.disabledPages.includes(pageId);
      const lockVis = Array.isArray(f.lockVisiblePages) && f.lockVisiblePages.includes(pageId);
      const lockReq = Array.isArray(f.lockRequiredPages) && f.lockRequiredPages.includes(pageId);
      if (disabled || lockReq) return f;
      let visible = state !== 'hidden';
      let required = state === 'required';
      if (lockVis) visible = true;
      if (!visible) required = false;
      return {
        ...f,
        pages: {
          ...f.pages,
          [pageId]: { visible, required }
        }
      };
    });
    updateFields(nextFields);
  };

  const moveField = (index, delta) => {
    if (!isSuperAdmin) return;
    const target = index + delta;
    if (target < 0 || target >= formConfig.fields.length) return;
    const copy = [...formConfig.fields];
    const [item] = copy.splice(index, 1);
    copy.splice(target, 0, item);
    const reordered = copy.map((f, i) => ({ ...f, order: (i + 1) * 10 }));
    updateFields(reordered);
  };

  const deleteCustomField = (fieldKey, label) => {
    if (!isSuperAdmin) return;
    if (!window.confirm(`Delete custom field "${label}" from all registration forms?\n\nExisting saved responses remain archived in visitor records.`)) return;
    updateFields(formConfig.fields.filter(f => f.key !== fieldKey));
  };

  const openEditField = (field) => {
    setDraftErr('');
    setDraft({
      editingKey: field.key,
      label: field.label || '',
      labelKn: field.labelKn || '',
      type: field.type || 'text',
      placeholder: field.placeholder || '',
      optionsText: Array.isArray(field.options) ? field.options.join('\n') : '',
      pages: JSON.parse(JSON.stringify(field.pages || emptyDraft().pages))
    });
    setShowAddForm(true);
  };

  const saveDraftField = () => {
    setDraftErr('');
    const label = String(draft.label || '').trim();
    if (!label) {
      setDraftErr('Field label is required.');
      return;
    }
    const needsOptions = draft.type === 'dropdown' || draft.type === 'radio';
    const parsedOptions = needsOptions
      ? Array.from(new Set(
          String(draft.optionsText || '')
            .split(/\r?\n|,/)
            .map(s => s.trim())
            .filter(Boolean)
        ))
      : [];
    if (draft.type === 'dropdown' && parsedOptions.length < 1) {
      setDraftErr('Please enter at least 1 option for a dropdown field.');
      return;
    }
    if (draft.type === 'radio' && parsedOptions.length < 2) {
      setDraftErr('Please enter at least 2 options for a radio button field.');
      return;
    }

    if (draft.editingKey) {
      const nextFields = formConfig.fields.map(f => {
        if (f.key !== draft.editingKey) return f;
        return {
          ...f,
          label,
          labelKn: String(draft.labelKn || '').trim(),
          placeholder: String(draft.placeholder || '').trim(),
          ...(f.builtIn ? {} : { type: draft.type, options: parsedOptions, pages: draft.pages })
        };
      });
      updateFields(nextFields);
    } else {
      const key = slugifyFieldKey(label, formConfig.fields.map(f => f.key));
      const maxOrder = formConfig.fields.reduce((m, f) => Math.max(m, Number(f.order) || 0), 0);
      const newField = {
        key,
        label,
        labelKn: String(draft.labelKn || '').trim(),
        type: draft.type,
        placeholder: String(draft.placeholder || '').trim(),
        options: parsedOptions,
        builtIn: false,
        order: maxOrder + 10,
        defaultValue: draft.type === 'checkbox' ? false : '',
        pages: draft.pages
      };
      updateFields([...formConfig.fields, newField]);
    }
    setDraft(emptyDraft());
    setShowAddForm(false);
  };

  const customCount = formConfig.fields.filter(f => !f.builtIn).length;

  return (
    <div style={{
      background: 'var(--bg-card)',
      padding: '20px',
      borderRadius: '16px',
      border: '1px solid var(--border-color)',
      display: 'flex',
      flexDirection: 'column',
      gap: '14px'
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '10px' }}>
        <div>
          <h3 style={{ margin: 0, fontSize: '16px' }}>🧩 Registration Form Customizer</h3>
          <p style={{ margin: '4px 0 0', fontSize: '12px', color: 'var(--text-muted)' }}>
            Configure which fields are <strong>Mandatory</strong>, <strong>Optional</strong>, or <strong>Hidden</strong> on every registration form — and add custom text, checkbox, radio, dropdown, number, date, or email fields.
            {customCount > 0 && <span> &bull; <strong>{customCount}</strong> custom field{customCount > 1 ? 's' : ''}</span>}
          </p>
        </div>
        <span className={`badge ${isSuperAdmin ? 'badge-approved' : 'badge-pending'}`}>
          {isSuperAdmin ? 'SUPER ADMIN EDITABLE' : 'VIEW ONLY (SUPER ADMIN)'}
        </span>
      </div>

      {/* Legend + Walk-in UX toggle */}
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: '10px',
        background: 'var(--bg-card-subtle)',
        padding: '10px 12px',
        borderRadius: '10px',
        border: '1px solid var(--border-color)',
        fontSize: '12px'
      }}>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
          <span style={{ fontWeight: 700, color: 'var(--text-muted)' }}>Click cells to toggle:</span>
          {Object.entries(STATE_STYLE).map(([k, s]) => (
            <span key={k} style={{ padding: '2px 8px', borderRadius: '999px', fontSize: '11px', fontWeight: 700, background: s.bg, color: s.color, border: `1px solid ${s.border}` }}>
              {s.label}
            </span>
          ))}
        </div>
        <label style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: isSuperAdmin ? 'pointer' : 'default', fontWeight: 600 }}>
          <input
            type="checkbox"
            disabled={!isSuperAdmin}
            checked={formConfig.collapseOptionalOnWalkIn !== false}
            onChange={e => updateFields(formConfig.fields, { collapseOptionalOnWalkIn: e.target.checked })}
          />
          Collapse optional fields behind button on Walk-In Kiosk
        </label>
      </div>

      {saveMsg && (
        <div className={`alert-box ${saveMsg.startsWith('Error') ? 'alert-error' : 'alert-success'}`} style={{ fontSize: '12px' }}>
          {saveMsg}
        </div>
      )}

      {/* Field × Page Matrix */}
      <div style={{ overflowX: 'auto', border: '1px solid var(--border-color)', borderRadius: '12px' }}>
        <table className="data-table" style={{ margin: 0, fontSize: '12px' }}>
          <thead>
            <tr>
              <th style={{ minWidth: '210px' }}>Field</th>
              <th style={{ minWidth: '82px' }}>Type</th>
              {REGISTRATION_PAGES.map(p => (
                <th key={p.id} title={p.desc} style={{ textAlign: 'center', minWidth: '108px', whiteSpace: 'nowrap' }}>
                  {p.label}
                </th>
              ))}
              {isSuperAdmin && <th style={{ textAlign: 'center', minWidth: '120px' }}>Actions</th>}
            </tr>
          </thead>
          <tbody>
            {formConfig.fields.map((field, idx) => (
              <tr key={field.key}>
                <td>
                  <div style={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                    <span>{field.label}</span>
                    {!field.builtIn && (
                      <span className="badge badge-inside" style={{ fontSize: '9.5px', padding: '1px 6px' }}>CUSTOM</span>
                    )}
                  </div>
                  <div style={{ fontSize: '10.5px', color: 'var(--text-muted)' }}>
                    <code>{field.key}</code>
                    {field.labelKn ? ` • ${field.labelKn}` : ''}
                    {(field.type === 'dropdown' || field.type === 'radio') && field.options?.length > 0 && (
                      <span> • {field.options.length} opts</span>
                    )}
                  </div>
                </td>
                <td style={{ whiteSpace: 'nowrap' }}>
                  <span style={{ fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', color: '#475569' }}>
                    {field.type}
                  </span>
                </td>
                {REGISTRATION_PAGES.map(p => {
                  const disabled = Array.isArray(field.disabledPages) && field.disabledPages.includes(p.id);
                  const lockVis = Array.isArray(field.lockVisiblePages) && field.lockVisiblePages.includes(p.id);
                  const lockReq = Array.isArray(field.lockRequiredPages) && field.lockRequiredPages.includes(p.id);
                  const state = getCellState(field.pages?.[p.id]);
                  const st = STATE_STYLE[state];

                  if (disabled) {
                    return (
                      <td key={p.id} style={{ textAlign: 'center', color: '#94a3b8', fontSize: '11px' }}>
                        N/A
                      </td>
                    );
                  }

                  return (
                    <td key={p.id} style={{ textAlign: 'center' }}>
                      {isSuperAdmin && !lockReq ? (
                        <select
                          value={state}
                          onChange={e => setCellState(field.key, p.id, e.target.value)}
                          title={`${field.label} on ${p.fullLabel}`}
                          style={{
                            fontSize: '11px',
                            fontWeight: 700,
                            padding: '4px 6px',
                            borderRadius: '8px',
                            border: `1px solid ${st.border}`,
                            background: st.bg,
                            color: st.color,
                            cursor: 'pointer'
                          }}
                        >
                          <option value="required">Mandatory</option>
                          <option value="optional">Optional</option>
                          {!lockVis && <option value="hidden">Hidden</option>}
                        </select>
                      ) : (
                        <span
                          title={lockReq ? 'System / DPDP required field (locked)' : p.fullLabel}
                          style={{
                            display: 'inline-block',
                            fontSize: '10.5px',
                            fontWeight: 700,
                            padding: '3px 8px',
                            borderRadius: '999px',
                            background: st.bg,
                            color: st.color,
                            border: `1px solid ${st.border}`
                          }}
                        >
                          {lockReq ? '🔒 ' : ''}{st.label}
                        </span>
                      )}
                    </td>
                  );
                })}
                {isSuperAdmin && (
                  <td style={{ textAlign: 'center', whiteSpace: 'nowrap' }}>
                    <div style={{ display: 'inline-flex', gap: '4px', alignItems: 'center' }}>
                      <button
                        type="button"
                        className="btn-secondary"
                        disabled={idx === 0}
                        title="Move up"
                        style={{ padding: '2px 6px', fontSize: '11px' }}
                        onClick={() => moveField(idx, -1)}
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        className="btn-secondary"
                        disabled={idx === formConfig.fields.length - 1}
                        title="Move down"
                        style={{ padding: '2px 6px', fontSize: '11px' }}
                        onClick={() => moveField(idx, 1)}
                      >
                        ↓
                      </button>
                      <button
                        type="button"
                        className="btn-secondary"
                        title={field.builtIn ? 'Rename label' : 'Edit custom field'}
                        style={{ padding: '2px 7px', fontSize: '11px' }}
                        onClick={() => openEditField(field)}
                      >
                        ✏️
                      </button>
                      {!field.builtIn && (
                        <button
                          type="button"
                          className="btn-secondary"
                          title="Delete custom field"
                          style={{ padding: '2px 7px', fontSize: '11px', color: '#dc2626', borderColor: '#fecaca', background: '#fef2f2' }}
                          onClick={() => deleteCustomField(field.key, field.label)}
                        >
                          🗑️
                        </button>
                      )}
                    </div>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Add / Edit Custom Field Panel */}
      {isSuperAdmin && showAddForm && (
        <div style={{
          background: '#f8fafc',
          border: '2px solid var(--primary)',
          borderRadius: '14px',
          padding: '16px',
          display: 'flex',
          flexDirection: 'column',
          gap: '10px'
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h4 style={{ margin: 0, fontSize: '14px' }}>
              {draft.editingKey ? `✏️ Edit Field: ${draft.editingKey}` : '➕ Add New Registration Field'}
            </h4>
            <button type="button" className="btn-secondary" style={{ padding: '3px 9px', fontSize: '11.5px' }} onClick={() => { setShowAddForm(false); setDraft(emptyDraft()); setDraftErr(''); }}>
              Cancel
            </button>
          </div>

          {draftErr && <div className="alert-box alert-error" style={{ fontSize: '12px' }}>{draftErr}</div>}

          <div className="form-grid">
            <div className="form-group">
              <label className="form-label">Field Label (English) *</label>
              <input
                className="form-control"
                placeholder="e.g. City, Vehicle Number, Dietary Preference"
                value={draft.label}
                onChange={e => setDraft(p => ({ ...p, label: e.target.value }))}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Label in Kannada (Optional)</label>
              <input
                className="form-control"
                placeholder="e.g. ನಗರ / ಆಹಾರ ಆದ್ಯತೆ"
                value={draft.labelKn}
                onChange={e => setDraft(p => ({ ...p, labelKn: e.target.value }))}
              />
            </div>
            {(!draft.editingKey || !formConfig.fields.find(f => f.key === draft.editingKey)?.builtIn) && (
              <div className="form-group">
                <label className="form-label">Field Type *</label>
                <select
                  className="form-control"
                  value={draft.type}
                  onChange={e => setDraft(p => ({ ...p, type: e.target.value }))}
                >
                  {CUSTOM_FIELD_TYPES.map(t => (
                    <option key={t.value} value={t.value}>{t.label}</option>
                  ))}
                </select>
              </div>
            )}
            <div className="form-group">
              <label className="form-label">Placeholder / Helper Text</label>
              <input
                className="form-control"
                placeholder={
                  draft.type === 'checkbox'
                    ? 'Optional helper description below checkbox'
                    : (draft.type === 'radio' ? 'Optional helper description above options' : 'e.g. Enter value...')
                }
                value={draft.placeholder}
                onChange={e => setDraft(p => ({ ...p, placeholder: e.target.value }))}
              />
            </div>
          </div>

          {(draft.type === 'dropdown' || draft.type === 'radio') && (!draft.editingKey || !formConfig.fields.find(f => f.key === draft.editingKey)?.builtIn) && (
            <div className="form-group">
              <label className="form-label">
                {draft.type === 'radio'
                  ? 'Radio Button Options (one per line or comma-separated, min 2) *'
                  : 'Dropdown Options (one per line or comma-separated) *'}
              </label>
              <textarea
                rows={3}
                className="form-control"
                placeholder={draft.type === 'radio' ? 'Yes\nNo' : 'Vegetarian\nNon-Vegetarian\nVegan\nJain'}
                value={draft.optionsText}
                onChange={e => setDraft(p => ({ ...p, optionsText: e.target.value }))}
              />
            </div>
          )}

          {(!draft.editingKey || !formConfig.fields.find(f => f.key === draft.editingKey)?.builtIn) && (
            <div>
              <div style={{ fontSize: '12px', fontWeight: 700, marginBottom: '6px' }}>Show on which pages?</div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))', gap: '8px' }}>
                {REGISTRATION_PAGES.map(p => {
                  const st = getCellState(draft.pages?.[p.id]);
                  return (
                    <div key={p.id} style={{ background: '#fff', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '7px 9px', fontSize: '11.5px' }}>
                      <div style={{ fontWeight: 700, marginBottom: '4px' }}>{p.label}</div>
                      <select
                        className="form-control"
                        style={{ padding: '3px 6px', fontSize: '11px' }}
                        value={st}
                        onChange={e => {
                          const v = e.target.value;
                          setDraft(prev => ({
                            ...prev,
                            pages: {
                              ...prev.pages,
                              [p.id]: { visible: v !== 'hidden', required: v === 'required' }
                            }
                          }));
                        }}
                      >
                        <option value="required">Mandatory</option>
                        <option value="optional">Optional</option>
                        <option value="hidden">Hidden</option>
                      </select>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button type="button" className="btn-primary" style={{ fontSize: '12.5px' }} onClick={saveDraftField}>
              {draft.editingKey ? '✓ Update Field' : '✓ Add Field to Forms'}
            </button>
            <button type="button" className="btn-secondary" style={{ fontSize: '12.5px' }} onClick={() => { setShowAddForm(false); setDraft(emptyDraft()); setDraftErr(''); }}>
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Action Buttons */}
      {isSuperAdmin && (
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
          <button
            type="button"
            className="btn-secondary"
            style={{ fontSize: '12.5px', fontWeight: 700 }}
            onClick={() => {
              setDraft(emptyDraft());
              setDraftErr('');
              setShowAddForm(true);
            }}
          >
            ➕ Add New Field (Text / Checkbox / Radio / Dropdown)
          </button>
          <button
            type="button"
            className="btn-primary"
            disabled={saving}
            style={{ fontSize: '12.5px' }}
            onClick={onSave}
          >
            {saving ? 'Saving...' : '💾 Save Registration Form Settings'}
          </button>
          <button
            type="button"
            className="btn-secondary"
            style={{ fontSize: '12px', marginLeft: 'auto' }}
            onClick={() => {
              if (!window.confirm('Reset registration form settings back to default fields? Custom fields will be removed from the configuration.')) return;
              onChange(normalizeRegistrationForm(DEFAULT_REGISTRATION_FORM));
            }}
          >
            ↺ Reset Defaults
          </button>
        </div>
      )}
    </div>
  );
}
