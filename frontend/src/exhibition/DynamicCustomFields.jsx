import React, { useId } from 'react';
import { ClearBtn } from './VisitingCardOcrBar.jsx';
import { getFieldLabel } from './registrationFormSchema.js';

/**
 * Renders an array of custom registration fields for a given form page.
 * Supports: text, textarea, number, email, tel, date, checkbox, radio, dropdown.
 */
export function DynamicCustomFields({
  fields = [],
  values = {},
  onChange,
  lang = 'en',
  labelStyle,
  inputStyle,
  compact = false
}) {
  const radioScope = useId();
  if (!Array.isArray(fields) || fields.length === 0) return null;

  const setVal = (key, val) => {
    onChange(prev => ({ ...(prev || {}), [key]: val }));
  };

  return (
    <>
      {fields.map(field => {
        const label = getFieldLabel(field, lang);
        const val = values?.[field.key];
        const req = Boolean(field.required);
        const ph = field.placeholder || '';

        if (field.type === 'checkbox') {
          return (
            <div key={field.key} className="form-group full-width" style={{ marginTop: compact ? '0' : '2px' }}>
              <label style={{
                display: 'flex',
                gap: '8px',
                alignItems: 'flex-start',
                cursor: 'pointer',
                fontSize: compact ? '12px' : '13px',
                lineHeight: 1.45,
                background: 'rgba(248, 250, 252, 0.78)',
                border: '1px solid var(--border-color)',
                borderRadius: '10px',
                padding: compact ? '8px 10px' : '10px 12px',
                margin: 0,
                ...(labelStyle ? { fontFamily: labelStyle.fontFamily } : {})
              }}>
                <input
                  type="checkbox"
                  checked={Boolean(val)}
                  onChange={e => setVal(field.key, e.target.checked)}
                  style={{ marginTop: '3px', flexShrink: 0 }}
                />
                <span>
                  <strong style={{ fontWeight: req ? 700 : 600 }}>
                    {label} {req && <span className="req">*</span>}
                  </strong>
                  {ph && (
                    <span style={{ display: 'block', fontSize: '11.5px', color: 'var(--text-muted)', marginTop: '2px', fontWeight: 400 }}>
                      {ph}
                    </span>
                  )}
                </span>
              </label>
            </div>
          );
        }

        if (field.type === 'textarea') {
          return (
            <div key={field.key} className="form-group full-width">
              <label className="form-label" style={labelStyle}>
                {label} {req && <span className="req">*</span>}
              </label>
              <textarea
                rows={2}
                required={req}
                className="form-control"
                style={inputStyle}
                placeholder={ph}
                value={val ?? ''}
                onChange={e => setVal(field.key, e.target.value)}
              />
            </div>
          );
        }

        if (field.type === 'radio') {
          const opts = Array.isArray(field.options) ? field.options : [];
          const groupName = `custom-radio-${radioScope}-${field.key}`;
          return (
            <div key={field.key} className="form-group full-width" role="radiogroup" aria-label={label}>
              <label className="form-label" style={labelStyle}>
                {label} {req && <span className="req">*</span>}
              </label>
              {ph && (
                <div style={{ fontSize: '11.5px', color: 'var(--text-muted)', marginBottom: '6px' }}>
                  {ph}
                </div>
              )}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: compact ? '6px' : '8px' }}>
                {opts.map(opt => {
                  const checked = val === opt;
                  return (
                    <label
                      key={opt}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '7px',
                        cursor: 'pointer',
                        fontSize: compact ? '12px' : '13px',
                        fontWeight: checked ? 700 : 500,
                        padding: compact ? '6px 10px' : '8px 13px',
                        borderRadius: '10px',
                        border: `1.5px solid ${checked ? 'var(--primary, #4f46e5)' : 'var(--border-color)'}`,
                        background: checked ? 'rgba(79, 70, 229, 0.08)' : 'rgba(248, 250, 252, 0.78)',
                        color: 'inherit',
                        margin: 0,
                        transition: 'border-color 0.15s ease, background 0.15s ease',
                        ...(labelStyle ? { fontFamily: labelStyle.fontFamily } : {})
                      }}
                    >
                      <input
                        type="radio"
                        name={groupName}
                        value={opt}
                        required={req}
                        checked={checked}
                        onChange={() => setVal(field.key, opt)}
                        style={{ margin: 0, flexShrink: 0, accentColor: 'var(--primary, #4f46e5)' }}
                      />
                      <span>{opt}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          );
        }

        if (field.type === 'dropdown') {
          const opts = Array.isArray(field.options) ? field.options : [];
          return (
            <div key={field.key} className="form-group">
              <label className="form-label" style={labelStyle}>
                {label} {req && <span className="req">*</span>}
              </label>
              <select
                required={req}
                className="form-control"
                style={inputStyle}
                value={val ?? ''}
                onChange={e => setVal(field.key, e.target.value)}
              >
                <option value="">{ph || (lang === 'kn' ? '-- ಆಯ್ಕೆಮಾಡಿ --' : '-- Select --')}</option>
                {opts.map(opt => (
                  <option key={opt} value={opt}>{opt}</option>
                ))}
              </select>
            </div>
          );
        }

        const htmlType = field.type === 'number' ? 'number'
          : (field.type === 'email' ? 'email'
            : (field.type === 'tel' ? 'tel'
              : (field.type === 'date' ? 'date' : 'text')));

        return (
          <div key={field.key} className="form-group">
            <label className="form-label" style={labelStyle}>
              {label} {req && <span className="req">*</span>}
            </label>
            <div style={{ display: 'flex', gap: '4px' }}>
              <input
                type={htmlType}
                required={req}
                className="form-control"
                style={{ ...(inputStyle || {}), ...(htmlType === 'date' ? { colorScheme: 'light' } : {}) }}
                placeholder={ph}
                value={val ?? ''}
                onChange={e => setVal(field.key, e.target.value)}
              />
              {htmlType !== 'date' && (
                <ClearBtn visible={Boolean(val)} onClick={() => setVal(field.key, '')} />
              )}
            </div>
          </div>
        );
      })}
    </>
  );
}
