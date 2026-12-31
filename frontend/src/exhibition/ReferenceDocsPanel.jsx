import React, { useRef, useState } from 'react';
import { exApi, formatIstShort, getExToken } from './exhibitionApi.js';

function formatBytes(bytes) {
  const b = Number(bytes) || 0;
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
  return `${(b / (1024 * 1024)).toFixed(2)} MB`;
}

function fileIcon(mime = '', name = '') {
  const m = String(mime).toLowerCase();
  const n = String(name).toLowerCase();
  if (m.startsWith('image/') || /\.(png|jpe?g|webp|gif)$/.test(n)) return '🖼️';
  if (m.includes('pdf') || n.endsWith('.pdf')) return '📄';
  if (m.includes('sheet') || m.includes('excel') || /\.(xlsx?|csv)$/.test(n)) return '📊';
  if (m.includes('word') || /\.(docx?)$/.test(n)) return '📝';
  if (m.includes('presentation') || /\.(pptx?)$/.test(n)) return '📽️';
  return '📎';
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}

/**
 * Reusable Reference Banner & Reference Documents Upload / Preview / Delete panel.
 *
 * Modes:
 *  - Live mode (`eventId` provided): calls backend endpoints directly to upload/delete.
 *  - Staged mode (`eventId` omitted): manages local state via `onBannerChange` & `onDocsChange`
 *    so the "Create New Standalone Exhibition" form can attach docs & banner before creation.
 */
export function ReferenceDocsPanel({
  eventId = null,
  bannerImage = '',
  docs = [],
  onBannerChange,
  onDocsChange,
  canEdit = true,
  compact = false
}) {
  const bannerInputRef = useRef(null);
  const docInputRef = useRef(null);
  const [docTitle, setDocTitle] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  const isLive = Boolean(eventId);

  const handleBannerUpload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setMsg('Error: Banner must be an image file (PNG, JPG, WEBP).');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setMsg('Error: Banner image must be 10 MB or smaller.');
      return;
    }
    setBusy(true);
    setMsg('');
    try {
      const dataUrl = await readFileAsDataUrl(file);
      if (isLive) {
        await exApi(`/admin/master-data/${eventId}`, {
          method: 'PUT',
          body: JSON.stringify({ banner_image: dataUrl })
        });
        setMsg('Reference event banner uploaded & saved.');
      } else {
        setMsg('Banner attached — it will be saved when you create the event.');
      }
      onBannerChange?.(dataUrl);
    } catch (err) {
      setMsg('Error: ' + err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleBannerDelete = async () => {
    if (!bannerImage) return;
    if (isLive && !window.confirm('Delete the current reference event banner?')) return;
    setBusy(true);
    setMsg('');
    try {
      if (isLive) {
        await exApi(`/admin/events/${eventId}/banner`, { method: 'DELETE' });
        setMsg('Reference event banner deleted.');
      } else {
        setMsg('Banner removed.');
      }
      onBannerChange?.('');
    } catch (err) {
      setMsg('Error: ' + err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleDocUpload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 12 * 1024 * 1024) {
      setMsg('Error: Document must be 12 MB or smaller.');
      return;
    }
    setBusy(true);
    setMsg('');
    try {
      const dataUrl = await readFileAsDataUrl(file);
      const title = docTitle.trim() || file.name.replace(/\.[^.]+$/, '');
      if (isLive) {
        const res = await exApi(`/admin/events/${eventId}/reference-docs`, {
          method: 'POST',
          body: JSON.stringify({
            title,
            fileName: file.name,
            mimeType: file.type,
            dataUrl
          })
        });
        onDocsChange?.(res.docs || []);
        setMsg(res.message || `Uploaded "${title}"`);
      } else {
        const staged = {
          id: `STAGED-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          title,
          originalName: file.name,
          fileName: file.name,
          mimeType: file.type || 'application/octet-stream',
          size: file.size,
          dataUrl,
          uploadedAt: new Date().toISOString()
        };
        onDocsChange?.([staged, ...(Array.isArray(docs) ? docs : [])]);
        setMsg(`Attached "${title}" (uploads when event is created).`);
      }
      setDocTitle('');
    } catch (err) {
      setMsg('Error: ' + err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleDocDelete = async (doc) => {
    if (isLive && !window.confirm(`Delete reference document "${doc.title || doc.originalName}"?`)) return;
    setBusy(true);
    setMsg('');
    try {
      if (isLive) {
        const res = await exApi(`/admin/events/${eventId}/reference-docs/${encodeURIComponent(doc.id)}`, {
          method: 'DELETE'
        });
        onDocsChange?.(res.docs || []);
        setMsg(res.message || 'Reference document deleted.');
      } else {
        onDocsChange?.((docs || []).filter(d => d.id !== doc.id));
        setMsg('Removed attached document.');
      }
    } catch (err) {
      setMsg('Error: ' + err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleDocDownload = async (doc, inline = false) => {
    try {
      if (!isLive && doc.dataUrl) {
        const a = document.createElement('a');
        a.href = doc.dataUrl;
        if (!inline) a.download = doc.originalName || doc.title || 'document';
        else a.target = '_blank';
        a.click();
        return;
      }
      const token = getExToken();
      const resp = await fetch(`/api/exhibition/events/${eventId}/reference-docs/${encodeURIComponent(doc.id)}${inline ? '?inline=1' : ''}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });
      if (!resp.ok) throw new Error('Download failed');
      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      if (inline) {
        window.open(url, '_blank', 'noopener');
        setTimeout(() => URL.revokeObjectURL(url), 60000);
      } else {
        const a = document.createElement('a');
        a.href = url;
        a.download = doc.originalName || doc.title || 'reference-doc';
        a.click();
        URL.revokeObjectURL(url);
      }
    } catch (err) {
      setMsg('Error: ' + err.message);
    }
  };

  return (
    <div style={{
      background: compact ? 'var(--bg-card-subtle)' : 'var(--bg-card)',
      padding: compact ? '12px' : '16px',
      borderRadius: compact ? '12px' : '16px',
      border: '1px solid var(--border-color)',
      display: 'flex',
      flexDirection: 'column',
      gap: '12px'
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
        <div style={{ fontSize: compact ? '12.5px' : '14px', fontWeight: 700 }}>
          📎 Reference Event Banner &amp; Documents
        </div>
        {!canEdit && <span className="badge badge-pending" style={{ fontSize: '10px' }}>READ ONLY</span>}
      </div>

      {msg && (
        <div className={`alert-box ${msg.startsWith('Error') ? 'alert-error' : 'alert-success'}`} style={{ fontSize: '11.5px', padding: '7px 10px' }}>
          {msg}
        </div>
      )}

      {/* Reference Banner Preview + Upload / Delete */}
      <div style={{
        background: compact ? '#fff' : 'var(--bg-card-subtle)',
        border: '1px solid var(--border-color)',
        borderRadius: '10px',
        padding: '10px',
        display: 'flex',
        flexDirection: 'column',
        gap: '8px'
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px' }}>
          <span style={{ fontSize: '12px', fontWeight: 700 }}>Reference Event Banner (Image)</span>
          {canEdit && (
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
              <input
                ref={bannerInputRef}
                type="file"
                accept="image/*"
                style={{ display: 'none' }}
                onChange={handleBannerUpload}
              />
              <button
                type="button"
                disabled={busy}
                className="btn-secondary"
                style={{ fontSize: '11px', padding: '4px 9px' }}
                onClick={() => bannerInputRef.current?.click()}
              >
                ⬆️ {bannerImage ? 'Replace Banner' : 'Upload Banner'}
              </button>
              {bannerImage && (
                <button
                  type="button"
                  disabled={busy}
                  className="btn-secondary"
                  style={{ fontSize: '11px', padding: '4px 9px', color: '#dc2626', borderColor: '#fecaca', background: '#fef2f2' }}
                  onClick={handleBannerDelete}
                >
                  🗑️ Delete Banner
                </button>
              )}
            </div>
          )}
        </div>

        {bannerImage ? (
          <div style={{ textAlign: 'center', background: '#fff', borderRadius: '8px', padding: '6px', border: '1px solid #e2e8f0' }}>
            <img src={bannerImage} alt="Reference Event Banner" style={{ maxWidth: '100%', maxHeight: compact ? '140px' : '240px', borderRadius: '6px', objectFit: 'contain' }} />
          </div>
        ) : (
          <div style={{ textAlign: 'center', padding: '14px 10px', fontSize: '11.5px', color: 'var(--text-muted)', border: '1px dashed #cbd5e1', borderRadius: '8px' }}>
            No reference banner uploaded yet.
          </div>
        )}
      </div>

      {/* Reference Documents List + Upload */}
      <div style={{
        background: compact ? '#fff' : 'var(--bg-card-subtle)',
        border: '1px solid var(--border-color)',
        borderRadius: '10px',
        padding: '10px',
        display: 'flex',
        flexDirection: 'column',
        gap: '8px'
      }}>
        <div style={{ fontSize: '12px', fontWeight: 700 }}>
          Reference Documents ({Array.isArray(docs) ? docs.length : 0})
          <span style={{ fontWeight: 400, color: 'var(--text-muted)', marginLeft: '6px', fontSize: '11px' }}>
            PDF, Images, DOC, XLS, PPT, CSV, TXT (max 12 MB)
          </span>
        </div>

        {canEdit && (
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
            <input
              className="form-control"
              style={{ flex: '1 1 160px', fontSize: '12px', padding: '6px 9px' }}
              placeholder="Document title (optional, e.g. Brochure / Floor Plan)"
              value={docTitle}
              onChange={e => setDocTitle(e.target.value)}
            />
            <input
              ref={docInputRef}
              type="file"
              accept=".pdf,.png,.jpg,.jpeg,.webp,.gif,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.csv,.txt"
              style={{ display: 'none' }}
              onChange={handleDocUpload}
            />
            <button
              type="button"
              disabled={busy}
              className="btn-primary"
              style={{ fontSize: '11.5px', padding: '6px 12px', whiteSpace: 'nowrap' }}
              onClick={() => docInputRef.current?.click()}
            >
              {busy ? 'Uploading...' : '⬆️ Upload Document'}
            </button>
          </div>
        )}

        {Array.isArray(docs) && docs.length > 0 ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            {docs.map(doc => (
              <div
                key={doc.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '8px',
                  flexWrap: 'wrap',
                  background: '#fff',
                  border: '1px solid var(--border-color)',
                  borderRadius: '8px',
                  padding: '7px 10px',
                  fontSize: '12px'
                }}
              >
                <div style={{ minWidth: 0, flex: '1 1 180px' }}>
                  <div style={{ fontWeight: 700, overflowWrap: 'anywhere' }}>
                    {fileIcon(doc.mimeType, doc.originalName)} {doc.title || doc.originalName}
                  </div>
                  <div style={{ fontSize: '10.5px', color: 'var(--text-muted)' }}>
                    {doc.originalName} &bull; {formatBytes(doc.size)}
                    {doc.uploadedAt ? ` • ${formatIstShort(doc.uploadedAt)}` : ''}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '5px', flexShrink: 0 }}>
                  {(String(doc.mimeType || '').startsWith('image/') || String(doc.mimeType || '').includes('pdf')) && (
                    <button
                      type="button"
                      className="btn-secondary"
                      style={{ fontSize: '11px', padding: '3px 8px' }}
                      onClick={() => handleDocDownload(doc, true)}
                    >
                      👁️ View
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn-secondary"
                    style={{ fontSize: '11px', padding: '3px 8px' }}
                    onClick={() => handleDocDownload(doc, false)}
                  >
                    ⬇️ Download
                  </button>
                  {canEdit && (
                    <button
                      type="button"
                      disabled={busy}
                      className="btn-secondary"
                      style={{ fontSize: '11px', padding: '3px 8px', color: '#dc2626', borderColor: '#fecaca', background: '#fef2f2' }}
                      onClick={() => handleDocDelete(doc)}
                    >
                      🗑️ Delete
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div style={{ fontSize: '11.5px', color: 'var(--text-muted)', padding: '6px 2px' }}>
            No reference documents uploaded for this event yet.
          </div>
        )}
      </div>
    </div>
  );
}
