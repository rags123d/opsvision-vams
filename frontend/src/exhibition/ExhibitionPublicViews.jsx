import React, { useEffect, useState } from 'react';
import { exApi, formatIstShort, loadOfflinePass, saveOfflinePass } from './exhibitionApi.js';

const CATEGORY_HALO = {
  VIP: { label: 'VIP GUEST', bg: 'linear-gradient(135deg, #b45309 0%, #f59e0b 100%)', ring: '#fbbf24', badgeBg: '#fef3c7', badgeText: '#92400e' },
  FARMER: { label: 'FARMER / AGRI', bg: 'linear-gradient(135deg, #15803d 0%, #22c55e 100%)', ring: '#4ade80', badgeBg: '#dcfce7', badgeText: '#166534' },
  TRADE_BUYER: { label: 'TRADE BUYER', bg: 'linear-gradient(135deg, #047857 0%, #10b981 100%)', ring: '#34d399', badgeBg: '#d1fae5', badgeText: '#065f46' },
  SPEAKER: { label: 'SPEAKER', bg: 'linear-gradient(135deg, #6d28d9 0%, #8b5cf6 100%)', ring: '#a78bfa', badgeBg: '#ede9fe', badgeText: '#5b21b6' },
  MEDIA: { label: 'MEDIA / PRESS', bg: 'linear-gradient(135deg, #be185d 0%, #ec4899 100%)', ring: '#f472b6', badgeBg: '#fce7f3', badgeText: '#9d174d' },
  DELEGATE: { label: 'DELEGATE', bg: 'linear-gradient(135deg, #1d4ed8 0%, #3b82f6 100%)', ring: '#60a5fa', badgeBg: '#dbeafe', badgeText: '#1e40af' },
  GENERAL: { label: 'VISITOR', bg: 'linear-gradient(135deg, #1e3a8a 0%, #4f46e5 100%)', ring: '#818cf8', badgeBg: '#e0e7ff', badgeText: '#3730a3' }
};

function DpdpNoticeBox({ notice }) {
  const [expanded, setExpanded] = useState(false);
  if (!notice) return null;
  return (
    <div style={{
      background: 'var(--bg-card-subtle)', border: '1px solid var(--border-color)',
      borderRadius: '12px', padding: '12px 14px', fontSize: '12px', lineHeight: 1.5
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
        <strong style={{ color: 'var(--primary)', display: 'flex', alignItems: 'center', gap: '6px' }}>
          🛡️ DPDP Act (2023) Privacy Notice ({notice.noticeVersion})
        </strong>
        <button type="button" className="btn-secondary" style={{ padding: '3px 10px', fontSize: '11px' }} onClick={() => setExpanded(!expanded)}>
          {expanded ? 'Hide Details' : 'Read Full Notice'}
        </button>
      </div>
      <p style={{ margin: '6px 0 0', color: 'var(--text-muted)' }}>
        Data Fiduciary: <strong>{notice.fiduciary}</strong> &bull; Processor: <strong>{notice.processor}</strong> &bull; Retention: <strong>{notice.retentionDays} days</strong>
      </p>
      {expanded && (
        <div style={{ marginTop: '8px', paddingTop: '8px', borderTop: '1px dashed var(--border-color)', color: 'var(--text-main)' }}>
          <p style={{ margin: '0 0 6px' }}>{notice.summary}</p>
          <div><strong>DPO Contact:</strong> {notice.dpoName} ({notice.dpoEmail})</div>
          <div><strong>Scheduled Purge Date:</strong> {notice.retentionExpiresAt || '30 days post-event'}</div>
          <div><strong>Your Rights:</strong> Access, Correction, Consent Withdrawal, Erasure &amp; Grievance Redressal available anytime inside your Digital Smart Pass.</div>
        </div>
      )}
    </div>
  );
}

// 1. PUBLIC PRE-REGISTRATION & ZERO-TYPING WALK-IN GATE KIOSK VIEW
export function ExhibitionRegisterView({ slug = 'first-circle-2026', isWalkIn = false, counterName = 'Gate Express', onBackHome }) {
  const [event, setEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [createdPassToken, setCreatedPassToken] = useState('');
  const [alreadyRegMsg, setAlreadyRegMsg] = useState('');
  const [showOptionalWalkIn, setShowOptionalWalkIn] = useState(!isWalkIn);

  const [form, setForm] = useState({
    name: '',
    mobile: '',
    email: '',
    company: '',
    designation: '',
    category: 'GENERAL',
    consent_entry: false,
    consent_exhibitor: false,
    consent_updates: false
  });

  useEffect(() => {
    setLoading(true);
    exApi(`/public/event/${encodeURIComponent(slug)}`)
      .then(ev => { setEvent(ev); setError(''); })
      .catch(err => setError(err.message))
      .finally(() => setLoading(false));
  }, [slug]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setAlreadyRegMsg('');
    if (!form.consent_entry) {
      setError('Please check the mandatory DPDP consent box for Event Registration & Paperless Entry.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await exApi('/public/register', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          eventSlug: slug,
          registration_type: isWalkIn ? 'WALK_IN' : 'PRE_REGISTERED',
          counter_id: isWalkIn ? counterName : null,
          auto_checkin: isWalkIn
        })
      });
      saveOfflinePass(res);
      setCreatedPassToken(res.passToken);
    } catch (err) {
      if (err.data?.alreadyRegistered) {
        setAlreadyRegMsg(`${err.message} (Hint: ${err.data.expressCodeHint})`);
      } else {
        setError(err.message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (createdPassToken) {
    return (
      <DigitalSmartPassView
        passToken={createdPassToken}
        justCheckedIn={isWalkIn}
        onBackHome={onBackHome}
      />
    );
  }

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-app)', padding: '20px 14px', display: 'flex', justifyContent: 'center', alignItems: 'flex-start' }}>
      <div style={{ width: '100%', maxWidth: '640px', background: 'var(--bg-card)', borderRadius: '20px', boxShadow: 'var(--shadow-xl)', overflow: 'hidden', border: '1px solid var(--border-color)' }}>
        <div style={{ background: isWalkIn ? 'linear-gradient(135deg, #047857 0%, #059669 100%)' : 'linear-gradient(135deg, #1e3a8a 0%, #4f46e5 100%)', color: '#fff', padding: '22px 24px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <img src="/logo.png" alt="Swagatham" style={{ height: '38px', background: '#fff', borderRadius: '8px', padding: '4px 8px' }} />
              <div>
                <div style={{ fontSize: '11px', textTransform: 'uppercase', letterSpacing: '1px', opacity: 0.85 }}>
                  {isWalkIn ? `⚡ Express Paperless Walk-In • ${counterName}` : '🎟️ Online Pre-Registration (Paperless Smart Pass)'}
                </div>
                <h2 style={{ margin: '2px 0 0', fontSize: '20px', fontWeight: 800 }}>
                  {event ? event.name : 'Swagatham Exhibition Pass'}
                </h2>
              </div>
            </div>
            {onBackHome && (
              <button type="button" onClick={onBackHome} style={{ background: 'rgba(255,255,255,0.18)', color: '#fff', border: '1px solid rgba(255,255,255,0.35)', borderRadius: '8px', padding: '6px 12px', cursor: 'pointer', fontSize: '12px' }}>
                ← Portal Home
              </button>
            )}
          </div>
          {event && (
            <div style={{ marginTop: '10px', fontSize: '12px', opacity: 0.9 }}>
              📍 {event.venue} &nbsp;|&nbsp; 📅 {event.start_date} to {event.end_date}
            </div>
          )}
        </div>

        <div style={{ padding: '22px 24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {loading ? (
            <p style={{ textAlign: 'center', color: 'var(--text-muted)' }}>Loading exhibition details...</p>
          ) : error && !event ? (
            <div className="alert-box alert-error">{error}</div>
          ) : (
            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <DpdpNoticeBox notice={event?.dpdpNotice} />

              {error && <div className="alert-box alert-error">{error}</div>}
              {alreadyRegMsg && <div className="alert-box" style={{ background: 'var(--warning-light)', color: '#92400e', border: '1px solid var(--warning-border)' }}>{alreadyRegMsg}</div>}

              <div className="form-grid">
                <div className="form-group">
                  <label className="form-label">Full Name <span className="req">*</span></label>
                  <input required className="form-control" placeholder="Your full name" value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} />
                </div>
                <div className="form-group">
                  <label className="form-label">Mobile Number (10 digits) <span className="req">*</span></label>
                  <input required type="tel" inputMode="numeric" maxLength={10} className="form-control" placeholder="9876543210" value={form.mobile} onChange={e => setForm(p => ({ ...p, mobile: e.target.value.replace(/\D/g, '').slice(0, 10) }))} />
                </div>
                {isWalkIn && !showOptionalWalkIn && (
                  <div className="form-group full-width">
                    <button type="button" className="btn-secondary" style={{ fontSize: '12px', padding: '6px 12px' }} onClick={() => setShowOptionalWalkIn(true)}>
                      + Add Optional Details (Category / Company / Email)
                    </button>
                  </div>
                )}
                {showOptionalWalkIn && (
                  <>
                    <div className="form-group">
                      <label className="form-label">Email Address (Optional)</label>
                      <input type="email" className="form-control" placeholder="name@company.com" value={form.email} onChange={e => setForm(p => ({ ...p, email: e.target.value }))} />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Visitor Category</label>
                      <select className="form-control" value={form.category} onChange={e => setForm(p => ({ ...p, category: e.target.value }))}>
                        {(event?.categories || ['GENERAL', 'FARMER', 'TRADE_BUYER', 'DELEGATE', 'SPEAKER', 'MEDIA']).filter(c => c !== 'VIP').map(c => (
                          <option key={c} value={c}>{c.replace('_', ' ')}</option>
                        ))}
                      </select>
                    </div>
                    <div className="form-group">
                      <label className="form-label">Company / Organization</label>
                      <input className="form-control" placeholder="Optional" value={form.company} onChange={e => setForm(p => ({ ...p, company: e.target.value }))} />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Designation / Role</label>
                      <input className="form-control" placeholder="Optional" value={form.designation} onChange={e => setForm(p => ({ ...p, designation: e.target.value }))} />
                    </div>
                  </>
                )}
              </div>

              {/* Granular, unbundled DPDP Consent Toggles (never pre-checked!) */}
              <div style={{ background: 'var(--bg-card-subtle)', borderRadius: '12px', padding: '14px', border: '1px solid var(--border-color)', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-main)' }}>
                  Explicit Consent Preferences (DPDP Act Section 6 — Unbundled &amp; Optional Beyond Entry)
                </div>
                <label style={{ display: 'flex', gap: '10px', alignItems: 'flex-start', fontSize: '13px', cursor: 'pointer' }}>
                  <input type="checkbox" checked={form.consent_entry} onChange={e => setForm(p => ({ ...p, consent_entry: e.target.checked }))} style={{ marginTop: '3px' }} />
                  <span>
                    <strong>[Required] Event Registration &amp; Paperless Entry:</strong> I consent to {event?.organizer_name || 'First Circle'} processing my name, mobile, and category to issue a digital entry pass and record venue entry.
                  </span>
                </label>
                <label style={{ display: 'flex', gap: '10px', alignItems: 'flex-start', fontSize: '13px', cursor: 'pointer' }}>
                  <input type="checkbox" checked={form.consent_exhibitor} onChange={e => setForm(p => ({ ...p, consent_exhibitor: e.target.checked }))} style={{ marginTop: '3px' }} />
                  <span>
                    <strong>[Optional] Exhibitor Networking &amp; Stall Lead Sharing:</strong> Allow me to share my contact details with exhibitors when I confirm via my 4-digit Pass Share PIN or scan a Stall QR.
                  </span>
                </label>
                <label style={{ display: 'flex', gap: '10px', alignItems: 'flex-start', fontSize: '13px', cursor: 'pointer' }}>
                  <input type="checkbox" checked={form.consent_updates} onChange={e => setForm(p => ({ ...p, consent_updates: e.target.checked }))} style={{ marginTop: '3px' }} />
                  <span>
                    <strong>[Optional] Post-Event Updates:</strong> Receive future exhibition invitations from {event?.organizer_name || 'First Circle'}.
                  </span>
                </label>
              </div>

              <button type="submit" className="btn-primary" style={{ padding: '14px', fontSize: '15px', fontWeight: 700 }} disabled={submitting}>
                {submitting ? 'Generating Paperless Smart Pass...' : (isWalkIn ? '⚡ Register & Flash Entry Pass Now' : '🎟️ Generate My Paperless Smart Pass')}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

// 2. DIGITAL SMART PASS & DPDP DATA PRINCIPAL RIGHTS PORTAL
export function DigitalSmartPassView({ passToken, justCheckedIn = false, onBackHome }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [offlineMode, setOfflineMode] = useState(false);
  const [activeTab, setActiveTab] = useState('PASS'); // PASS | PRIVACY | GRIEVANCE
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [copied, setCopied] = useState(false);

  const [editForm, setEditForm] = useState({ name: '', email: '', company: '', designation: '' });
  const [grievanceForm, setGrievanceForm] = useState({ category: 'CONSENT_OR_PRIVACY', description: '' });
  const [grievanceRef, setGrievanceRef] = useState('');

  const loadPass = async () => {
    setLoading(true);
    try {
      const res = await exApi(`/public/pass/${encodeURIComponent(passToken)}`);
      setData(res);
      setOfflineMode(false);
      saveOfflinePass(res);
      setEditForm({
        name: res.visitor.name || '',
        email: res.visitor.email || '',
        company: res.visitor.company || '',
        designation: res.visitor.designation || ''
      });
    } catch (e) {
      const cached = loadOfflinePass();
      if (cached && (cached.passToken === passToken || cached.visitor?.passToken === passToken)) {
        setData(cached.visitor ? cached : null);
        setOfflineMode(true);
      } else {
        setErr(e.message);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadPass(); }, [passToken]);

  const runDpdpAction = async (payload) => {
    setMsg('');
    setErr('');
    try {
      const res = await exApi(`/public/pass/${encodeURIComponent(passToken)}/dpdp`, {
        method: 'PUT',
        body: JSON.stringify(payload)
      });
      setMsg(res.message);
      if (res.pass) {
        setData(res.pass);
        saveOfflinePass(res.pass);
      }
    } catch (e) {
      setErr(e.message);
    }
  };

  const downloadPassPng = () => {
    if (!data?.qr || !data?.visitor) return;
    const canvas = document.createElement('canvas');
    canvas.width = 720;
    canvas.height = 960;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 720, 960);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(36, 36, 648, 888);

    ctx.fillStyle = data.visitor.isVip ? '#b45309' : '#1e3a8a';
    ctx.fillRect(36, 36, 648, 150);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText('SWAGATHAM DIGITAL SMART PASS', 68, 95);
    ctx.font = '18px sans-serif';
    ctx.fillText(data.event.name.slice(0, 48), 68, 134);

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 34px sans-serif';
    ctx.fillText(data.visitor.name, 68, 250);
    ctx.font = '20px sans-serif';
    ctx.fillStyle = '#475569';
    ctx.fillText(`${data.visitor.category} ${data.visitor.company ? '• ' + data.visitor.company : ''}`, 68, 286);

    ctx.fillStyle = '#1e3a8a';
    ctx.font = 'bold 42px monospace';
    ctx.fillText(data.visitor.expressCode, 68, 355);

    const img = new Image();
    img.onload = () => {
      ctx.drawImage(img, 180, 400, 360, 360);
      ctx.fillStyle = '#64748b';
      ctx.font = '16px sans-serif';
      ctx.fillText('Paperless Entry • Show at Gate or Share with Exhibitor via PIN', 110, 815);
      ctx.fillText(`DPDP Notice ${data.event.dpdpNotice.noticeVersion}`, 240, 850);
      const a = document.createElement('a');
      a.href = canvas.toDataURL('image/png');
      a.download = `Swagatham-Pass-${data.visitor.expressCode}.png`;
      a.click();
    };
    img.src = data.qr;
  };

  const submitGrievance = async (e) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    try {
      const res = await exApi('/public/grievance', {
        method: 'POST',
        body: JSON.stringify({
          eventSlug: data.event.slug,
          passToken,
          complainant_name: data.visitor.name,
          contact: data.visitor.mobile || data.visitor.email || '',
          category: grievanceForm.category,
          description: grievanceForm.description
        })
      });
      setGrievanceRef(res.refCode);
      setGrievanceForm({ category: 'CONSENT_OR_PRIVACY', description: '' });
      loadPass();
    } catch (e2) {
      setErr(e2.message);
    }
  };

  if (loading) {
    return <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>Loading Digital Smart Pass...</div>;
  }
  if (!data) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px' }}>
        <div className="alert-box alert-error">{err || 'Pass not found'}</div>
      </div>
    );
  }

  const v = data.visitor;
  const halo = CATEGORY_HALO[v.category] || CATEGORY_HALO.GENERAL;
  const shareUrl = `${window.location.origin}/?exhibitionPass=${v.passToken}`;

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-app)', padding: '18px 12px', display: 'flex', justifyContent: 'center' }}>
      <div style={{ width: '100%', maxWidth: '580px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
        {/* Live Green Walk-in Entry Flash Banner */}
        {(justCheckedIn || v.entryStatus === 'CHECKED_IN') && !v.dpdpErased && (
          <div style={{
            background: v.isVip ? 'linear-gradient(135deg, #b45309 0%, #d97706 100%)' : 'linear-gradient(135deg, #059669 0%, #10b981 100%)',
            color: '#fff', borderRadius: '16px', padding: '16px 20px', boxShadow: 'var(--shadow-lg)',
            display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px'
          }}>
            <div>
              <div style={{ fontSize: '12px', fontWeight: 700, letterSpacing: '0.8px', textTransform: 'uppercase' }}>
                {v.isVip ? '👑 VIP PRIORITY ENTRY ACTIVE' : '✅ PAPERLESS ENTRY VERIFIED'}
              </div>
              <div style={{ fontSize: '18px', fontWeight: 800 }}>Welcome, {v.name}</div>
              <div style={{ fontSize: '12px', opacity: 0.9 }}>Entries: {v.entryCount} &bull; {formatIstShort(v.lastEntryAt || new Date())}</div>
            </div>
            <div style={{ fontSize: '28px', fontWeight: 900, fontFamily: 'var(--font-mono)', background: 'rgba(255,255,255,0.2)', padding: '6px 12px', borderRadius: '10px' }}>
              {v.expressCode}
            </div>
          </div>
        )}

        {offlineMode && (
          <div className="alert-box" style={{ background: 'var(--warning-light)', color: '#92400e', border: '1px solid var(--warning-border)' }}>
            Offline Cached Pass Active — QR &amp; Express Code work even without venue internet.
          </div>
        )}

        <div style={{ background: 'var(--bg-card)', borderRadius: '20px', overflow: 'hidden', boxShadow: 'var(--shadow-xl)', border: `3px solid ${halo.ring}` }}>
          {/* Header */}
          <div style={{ background: halo.bg, color: '#fff', padding: '18px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px' }}>
            <div>
              <span style={{ background: 'rgba(255,255,255,0.22)', padding: '3px 10px', borderRadius: '999px', fontSize: '11px', fontWeight: 800, letterSpacing: '0.6px' }}>
                {halo.label}
              </span>
              <h3 style={{ margin: '6px 0 2px', fontSize: '18px', fontWeight: 800 }}>{data.event.name}</h3>
              <div style={{ fontSize: '12px', opacity: 0.9 }}>📍 {data.event.venue}</div>
            </div>
            {onBackHome && (
              <button type="button" onClick={onBackHome} style={{ background: 'rgba(255,255,255,0.18)', color: '#fff', border: '1px solid rgba(255,255,255,0.35)', borderRadius: '8px', padding: '6px 10px', cursor: 'pointer', fontSize: '12px' }}>
                Home
              </button>
            )}
          </div>

          {/* Sub-navigation Tabs */}
          <div style={{ display: 'flex', borderBottom: '1px solid var(--border-color)', background: 'var(--bg-card-subtle)' }}>
            {[
              { id: 'PASS', label: '🎟️ Smart Pass' },
              { id: 'PRIVACY', label: '🛡️ My DPDP Rights' },
              { id: 'GRIEVANCE', label: '📩 Privacy Help' }
            ].map(t => (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                style={{
                  flex: 1, padding: '11px 8px', border: 'none', cursor: 'pointer', fontSize: '12px', fontWeight: 700,
                  background: activeTab === t.id ? 'var(--bg-card)' : 'transparent',
                  color: activeTab === t.id ? 'var(--primary)' : 'var(--text-muted)',
                  borderBottom: activeTab === t.id ? '2px solid var(--primary)' : '2px solid transparent'
                }}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div style={{ padding: '20px' }}>
            {msg && <div className="alert-box alert-success" style={{ marginBottom: '12px' }}>{msg}</div>}
            {err && <div className="alert-box alert-error" style={{ marginBottom: '12px' }}>{err}</div>}

            {activeTab === 'PASS' && (
              v.dpdpErased ? (
                <div style={{ textAlign: 'center', padding: '24px 12px' }}>
                  <div style={{ fontSize: '42px', marginBottom: '10px' }}>🧹</div>
                  <h4>Personal Data Erased under DPDP Act</h4>
                  <p style={{ color: 'var(--text-muted)', fontSize: '13px' }}>
                    This digital pass was permanently anonymized on {formatIstShort(v.erasedAt)}. All exhibitor leads have been redacted.
                  </p>
                </div>
              ) : (
                <div style={{ textAlign: 'center' }}>
                  <h2 style={{ margin: '0 0 4px', fontSize: '22px', fontWeight: 800 }}>{v.name}</h2>
                  <p style={{ margin: '0 0 14px', color: 'var(--text-muted)', fontSize: '13px' }}>
                    {v.designation ? `${v.designation} • ` : ''}{v.company || 'Independent Visitor'}
                  </p>

                  {data.qr && (
                    <div style={{ display: 'inline-block', padding: '12px', background: '#fff', borderRadius: '16px', border: '2px solid var(--border-color)', boxShadow: 'var(--shadow-sm)' }}>
                      <img src={data.qr} alt="Paperless Entry QR" style={{ width: '210px', height: '210px', display: 'block' }} />
                    </div>
                  )}

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginTop: '14px' }}>
                    <div style={{ background: 'var(--bg-card-subtle)', padding: '10px', borderRadius: '12px', border: '1px solid var(--border-color)' }}>
                      <div style={{ fontSize: '11px', color: 'var(--text-muted)', fontWeight: 600 }}>EXPRESS ENTRY CODE</div>
                      <div style={{ fontSize: '22px', fontWeight: 900, fontFamily: 'var(--font-mono)', color: 'var(--primary)' }}>{v.expressCode}</div>
                    </div>
                    <div style={{ background: 'var(--bg-card-subtle)', padding: '10px', borderRadius: '12px', border: '1px solid var(--border-color)' }}>
                      <div style={{ fontSize: '11px', color: 'var(--text-muted)', fontWeight: 600 }}>STALL SHARE PIN (DPDP)</div>
                      <div style={{ fontSize: '22px', fontWeight: 900, fontFamily: 'var(--font-mono)', color: '#059669' }}>{v.sharePin}</div>
                    </div>
                  </div>
                  <p style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '8px' }}>
                    Valid across all 3 event days ({data.event.startDate} to {data.event.endDate}). No printing needed — show QR or Express Code <strong>{v.expressCode}</strong> at gate.
                  </p>

                  <div style={{ display: 'flex', gap: '8px', marginTop: '14px', flexWrap: 'wrap' }}>
                    <button type="button" className="btn-primary" style={{ flex: 1 }} onClick={downloadPassPng}>
                      ⬇️ Save Pass Image
                    </button>
                    <button
                      type="button"
                      className="btn-secondary"
                      style={{ flex: 1 }}
                      onClick={() => { navigator.clipboard?.writeText(shareUrl); setCopied(true); setTimeout(() => setCopied(false), 2000); }}
                    >
                      {copied ? '✅ Link Copied!' : '🔗 Copy Pass Link'}
                    </button>
                  </div>
                </div>
              )
            )}

            {activeTab === 'PRIVACY' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <DpdpNoticeBox notice={data.event.dpdpNotice} />

                {/* Consent Toggles */}
                {!v.dpdpErased && (
                  <div style={{ border: '1px solid var(--border-color)', borderRadius: '12px', padding: '14px' }}>
                    <h4 style={{ margin: '0 0 10px', fontSize: '14px' }}>1. Manage Consent (DPDP Section 6)</h4>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '13px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span>Exhibitor Stall Lead Sharing</span>
                        <button
                          type="button"
                          className="btn-secondary"
                          onClick={() => runDpdpAction({
                            action: 'UPDATE_CONSENT',
                            purpose_code: 'EXHIBITOR_LEAD_SHARE',
                            granted: !(data.consents?.EXHIBITOR_LEAD_SHARE?.granted === 1)
                          })}
                        >
                          {data.consents?.EXHIBITOR_LEAD_SHARE?.granted === 1 ? '✅ Enabled (Withdraw)' : '⭕ Disabled (Enable)'}
                        </button>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span>Post-Event Updates</span>
                        <button
                          type="button"
                          className="btn-secondary"
                          onClick={() => runDpdpAction({
                            action: 'UPDATE_CONSENT',
                            purpose_code: 'POST_EVENT_UPDATES',
                            granted: !(data.consents?.POST_EVENT_UPDATES?.granted === 1)
                          })}
                        >
                          {data.consents?.POST_EVENT_UPDATES?.granted === 1 ? '✅ Enabled (Withdraw)' : '⭕ Disabled (Enable)'}
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* Who Has My Data (Exhibitor Transparency) */}
                <div style={{ border: '1px solid var(--border-color)', borderRadius: '12px', padding: '14px' }}>
                  <h4 style={{ margin: '0 0 8px', fontSize: '14px' }}>2. Exhibitors Who Received Your Details ({data.sharedWith?.length || 0})</h4>
                  {(!data.sharedWith || data.sharedWith.length === 0) ? (
                    <p style={{ margin: 0, fontSize: '12px', color: 'var(--text-muted)' }}>No exhibitor has received your contact details yet.</p>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      {data.sharedWith.map(item => (
                        <div key={item.lead_id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', padding: '8px 10px', borderRadius: '8px', background: 'var(--bg-card-subtle)', fontSize: '12px' }}>
                          <div>
                            <strong>{item.company_name}</strong> (Stall {item.stall_number || '-'})
                            <div style={{ color: 'var(--text-muted)', fontSize: '11px' }}>
                              Shared: {item.sharedFields.join(', ')} &bull; {formatIstShort(item.captured_at)}
                            </div>
                          </div>
                          {item.lead_status === 'CONSENT_WITHDRAWN' ? (
                            <span className="badge badge-rejected">Revoked</span>
                          ) : (
                            <button type="button" className="btn-secondary" style={{ fontSize: '11px', color: '#dc2626', borderColor: '#fecaca' }} onClick={() => runDpdpAction({ action: 'REVOKE_EXHIBITOR', lead_id: item.lead_id })}>
                              Revoke Access
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Right to Correction */}
                {!v.dpdpErased && (
                  <div style={{ border: '1px solid var(--border-color)', borderRadius: '12px', padding: '14px' }}>
                    <h4 style={{ margin: '0 0 10px', fontSize: '14px' }}>3. Right to Correction (DPDP Section 12)</h4>
                    <div className="form-grid">
                      <div className="form-group">
                        <label className="form-label">Name</label>
                        <input className="form-control" value={editForm.name} onChange={e => setEditForm(p => ({ ...p, name: e.target.value }))} />
                      </div>
                      <div className="form-group">
                        <label className="form-label">Email</label>
                        <input className="form-control" value={editForm.email} onChange={e => setEditForm(p => ({ ...p, email: e.target.value }))} />
                      </div>
                      <div className="form-group">
                        <label className="form-label">Company</label>
                        <input className="form-control" value={editForm.company} onChange={e => setEditForm(p => ({ ...p, company: e.target.value }))} />
                      </div>
                      <div className="form-group">
                        <label className="form-label">Designation</label>
                        <input className="form-control" value={editForm.designation} onChange={e => setEditForm(p => ({ ...p, designation: e.target.value }))} />
                      </div>
                    </div>
                    <button type="button" className="btn-secondary" style={{ marginTop: '10px' }} onClick={() => runDpdpAction({ action: 'CORRECT_DATA', ...editForm })}>
                      Save Corrections
                    </button>
                  </div>
                )}

                {/* Right to Erasure */}
                {!v.dpdpErased && (
                  <div style={{ border: '1px solid #fecaca', background: 'var(--danger-light)', borderRadius: '12px', padding: '14px' }}>
                    <h4 style={{ margin: '0 0 6px', fontSize: '14px', color: '#b91c1c' }}>4. Right to Erasure (DPDP Section 12)</h4>
                    <p style={{ margin: '0 0 10px', fontSize: '12px', color: '#7f1d1d' }}>
                      Permanently erases your name, mobile, email, and company from the exhibition database and redacts all exhibitor leads immediately.
                    </p>
                    <button
                      type="button"
                      className="btn-secondary"
                      style={{ background: '#dc2626', color: '#fff', border: 'none' }}
                      onClick={() => {
                        if (window.confirm('Are you sure? This will permanently erase your personal data and deactivate your Digital Pass.')) {
                          runDpdpAction({ action: 'ERASE_DATA' });
                        }
                      }}
                    >
                      🗑️ Permanently Erase My Data
                    </button>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'GRIEVANCE' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <p style={{ margin: 0, fontSize: '13px', color: 'var(--text-muted)' }}>
                  Under Section 13 of the DPDP Act, you may submit any data privacy concern or complaint directly to our Data Protection Officer ({data.event.dpdpNotice.dpoEmail}).
                </p>
                {grievanceRef && (
                  <div className="alert-box alert-success">
                    Grievance logged! Reference Code: <strong>{grievanceRef}</strong>
                  </div>
                )}
                <form onSubmit={submitGrievance} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  <div className="form-group">
                    <label className="form-label">Concern Category</label>
                    <select className="form-control" value={grievanceForm.category} onChange={e => setGrievanceForm(p => ({ ...p, category: e.target.value }))}>
                      <option value="CONSENT_OR_PRIVACY">Unauthorized Lead Sharing / Consent Issue</option>
                      <option value="DATA_CORRECTION">Data Correction Issue</option>
                      <option value="ERASURE_REQUEST">Data Erasure / Retention Issue</option>
                      <option value="OTHER">Other Privacy Concern</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Describe Your Concern</label>
                    <textarea required rows={3} className="form-control" placeholder="Details..." value={grievanceForm.description} onChange={e => setGrievanceForm(p => ({ ...p, description: e.target.value }))} />
                  </div>
                  <button type="submit" className="btn-primary">Submit DPDP Grievance</button>
                </form>

                {data.grievances && data.grievances.length > 0 && (
                  <div style={{ marginTop: '8px' }}>
                    <h4 style={{ margin: '0 0 8px', fontSize: '13px' }}>Your Logged Grievances</h4>
                    {data.grievances.map(g => (
                      <div key={g.ref_code} style={{ padding: '10px', borderRadius: '8px', background: 'var(--bg-card-subtle)', marginBottom: '6px', fontSize: '12px' }}>
                        <strong>{g.ref_code}</strong> &bull; <span className="badge badge-pending">{g.status}</span>
                        <div style={{ marginTop: '4px' }}>{g.description}</div>
                        {g.resolution_notes && <div style={{ marginTop: '4px', color: '#059669' }}>Resolution: {g.resolution_notes}</div>}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// 3. REVERSE CONNECT: VISITOR SCANS EXHIBITOR STALL STANDEE QR
export function StallReverseConnectView({ stallToken, onBackHome }) {
  const [info, setInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [success, setSuccess] = useState('');

  const cachedPass = loadOfflinePass();
  const [passToken, setPassToken] = useState(cachedPass?.passToken || cachedPass?.visitor?.passToken || '');
  const [expressCode, setExpressCode] = useState(cachedPass?.expressCode || cachedPass?.visitor?.expressCode || '');
  const [mobileLast4, setMobileLast4] = useState('');
  const [fields, setFields] = useState({ name: true, mobile: true, email: true, company: true, designation: false });
  const [explicitConsent, setExplicitConsent] = useState(false);

  useEffect(() => {
    exApi(`/public/stall/${encodeURIComponent(stallToken)}`)
      .then(setInfo)
      .catch(e => setErr(e.message))
      .finally(() => setLoading(false));
  }, [stallToken]);

  const handleConnect = async (e) => {
    e.preventDefault();
    setErr('');
    setSuccess('');
    if (!explicitConsent) {
      setErr('Please confirm explicit DPDP consent to share your selected details with this exhibitor.');
      return;
    }
    const sharedFields = Object.keys(fields).filter(k => fields[k]);
    try {
      const res = await exApi(`/public/stall/${encodeURIComponent(stallToken)}/connect`, {
        method: 'POST',
        body: JSON.stringify({
          passToken: passToken || undefined,
          expressCode: !passToken ? expressCode : undefined,
          mobileLast4: !passToken ? mobileLast4 : undefined,
          sharedFields,
          explicitConsent
        })
      });
      setSuccess(res.message);
    } catch (e2) {
      setErr(e2.message);
    }
  };

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-app)', padding: '20px 14px', display: 'flex', justifyContent: 'center', alignItems: 'flex-start' }}>
      <div style={{ width: '100%', maxWidth: '520px', background: 'var(--bg-card)', borderRadius: '20px', boxShadow: 'var(--shadow-xl)', overflow: 'hidden', border: '1px solid var(--border-color)' }}>
        <div style={{ background: 'linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%)', color: '#fff', padding: '20px 22px' }}>
          <div style={{ fontSize: '11px', textTransform: 'uppercase', letterSpacing: '1px', opacity: 0.85 }}>
            🤝 Paperless Business Card Handshake (DPDP Consented)
          </div>
          <h2 style={{ margin: '4px 0 2px', fontSize: '20px', fontWeight: 800 }}>
            {info?.exhibitor?.companyName || 'Exhibitor Stall Connect'}
          </h2>
          {info && (
            <div style={{ fontSize: '13px', opacity: 0.9 }}>
              Stall <strong>{info.exhibitor.stallNumber || '-'}</strong> &bull; Rep: {info.exhibitor.name}
            </div>
          )}
        </div>

        <div style={{ padding: '20px 22px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {loading && <p>Loading stall details...</p>}
          {err && <div className="alert-box alert-error">{err}</div>}
          {success ? (
            <div style={{ textAlign: 'center', padding: '16px 8px' }}>
              <div style={{ fontSize: '46px', marginBottom: '8px' }}>✅</div>
              <h4>Lead Shared with DPDP Receipt</h4>
              <p style={{ fontSize: '13px', color: 'var(--text-muted)' }}>{success}</p>
              <p style={{ fontSize: '12px', color: 'var(--text-muted)' }}>You can revoke access anytime in your Digital Smart Pass Privacy Center.</p>
              {onBackHome && <button type="button" className="btn-primary" style={{ marginTop: '12px' }} onClick={onBackHome}>Done</button>}
            </div>
          ) : info && (
            <form onSubmit={handleConnect} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <DpdpNoticeBox notice={info.event.dpdpNotice} />

              {passToken ? (
                <div style={{ padding: '10px 12px', borderRadius: '10px', background: 'var(--success-light)', border: '1px solid var(--success-border)', fontSize: '12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span>✅ Linked to your Digital Pass ({expressCode || 'Saved Pass'})</span>
                  <button type="button" className="btn-secondary" style={{ fontSize: '11px', padding: '2px 8px' }} onClick={() => setPassToken('')}>Use Different Pass</button>
                </div>
              ) : (
                <div className="form-grid">
                  <div className="form-group">
                    <label className="form-label">Your Express Code</label>
                    <input required className="form-control" placeholder="e.g. FC-4829" value={expressCode} onChange={e => setExpressCode(e.target.value)} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Last 4 Mobile Digits</label>
                    <input required maxLength={4} className="form-control" placeholder="e.g. 3210" value={mobileLast4} onChange={e => setMobileLast4(e.target.value.replace(/\D/g, '').slice(0, 4))} />
                  </div>
                </div>
              )}

              <div style={{ border: '1px solid var(--border-color)', borderRadius: '12px', padding: '12px' }}>
                <div style={{ fontSize: '12px', fontWeight: 700, marginBottom: '8px' }}>Select Fields to Share with {info.exhibitor.companyName}:</div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', fontSize: '13px' }}>
                  {['name', 'mobile', 'email', 'company', 'designation'].map(f => (
                    <label key={f} style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}>
                      <input type="checkbox" disabled={f === 'name'} checked={fields[f]} onChange={e => setFields(p => ({ ...p, [f]: e.target.checked }))} />
                      <span style={{ textTransform: 'capitalize' }}>{f}</span>
                    </label>
                  ))}
                </div>
              </div>

              <label style={{ display: 'flex', gap: '10px', alignItems: 'flex-start', fontSize: '13px', cursor: 'pointer', background: 'var(--bg-card-subtle)', padding: '12px', borderRadius: '10px' }}>
                <input type="checkbox" checked={explicitConsent} onChange={e => setExplicitConsent(e.target.checked)} style={{ marginTop: '3px' }} />
                <span>
                  I explicitly consent to share the selected details above with <strong>{info.exhibitor.companyName}</strong> for business follow-up under the DPDP Act.
                </span>
              </label>

              <button type="submit" className="btn-primary" style={{ padding: '13px', fontWeight: 700 }}>
                🤝 Share My Details with Consent
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

// 4. GROUP / DELEGATION SMART PASS VIEW (FOR PAs, MINISTERS, DIGNITARIES & BUSLOAD COORDINATORS)
export function GroupSmartPassView({ groupToken, onBackHome }) {
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');
  const [copied, setCopied] = useState(false);

  const load = () => {
    exApi(`/public/group-pass/${encodeURIComponent(groupToken)}`)
      .then(setData)
      .catch(e => setErr(e.message));
  };
  useEffect(() => { load(); }, [groupToken]);

  if (err) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px' }}>
        <div className="alert-box alert-error">{err}</div>
      </div>
    );
  }
  if (!data) return <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>Loading Group Pass...</div>;

  const gp = data.groupPass;
  const pct = Math.min(100, Math.round((gp.usedSlots / gp.maxSlots) * 100));

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-app)', padding: '20px 14px', display: 'flex', justifyContent: 'center' }}>
      <div style={{ width: '100%', maxWidth: '540px', background: 'var(--bg-card)', borderRadius: '20px', overflow: 'hidden', boxShadow: 'var(--shadow-xl)', border: '3px solid #fbbf24' }}>
        <div style={{ background: 'linear-gradient(135deg, #b45309 0%, #f59e0b 100%)', color: '#fff', padding: '18px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <span style={{ background: 'rgba(255,255,255,0.22)', padding: '3px 10px', borderRadius: '999px', fontSize: '11px', fontWeight: 800 }}>
              GROUP / DELEGATION PASS &bull; {gp.category}
            </span>
            <h3 style={{ margin: '6px 0 2px', fontSize: '19px', fontWeight: 800 }}>{gp.groupName}</h3>
            <div style={{ fontSize: '12px', opacity: 0.9 }}>{data.event.name} &bull; {data.event.venue}</div>
          </div>
          {onBackHome && <button type="button" onClick={onBackHome} style={{ background: 'rgba(255,255,255,0.2)', color: '#fff', border: 'none', borderRadius: '8px', padding: '6px 10px', cursor: 'pointer', fontSize: '12px' }}>Home</button>}
        </div>

        <div style={{ padding: '20px', textAlign: 'center' }}>
          {gp.coordinatorName && (
            <div style={{ fontSize: '13px', color: 'var(--text-muted)', marginBottom: '12px' }}>
              PA / Coordinator: <strong>{gp.coordinatorName}</strong> {gp.coordinatorMobileMasked ? `(${gp.coordinatorMobileMasked})` : ''}
            </div>
          )}

          <div style={{ display: 'inline-block', padding: '12px', background: '#fff', borderRadius: '16px', border: '2px solid var(--border-color)' }}>
            <img src={data.qr} alt="Group Entry QR" style={{ width: '210px', height: '210px', display: 'block' }} />
          </div>

          <div style={{ marginTop: '14px', background: 'var(--bg-card-subtle)', padding: '14px', borderRadius: '12px', border: '1px solid var(--border-color)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', fontWeight: 700, marginBottom: '6px' }}>
              <span>Code: <code style={{ color: 'var(--primary)' }}>{gp.groupCode}</code></span>
              <span>Slots Used: <strong>{gp.usedSlots} / {gp.maxSlots}</strong> ({gp.remainingSlots} left)</span>
            </div>
            <div style={{ height: '10px', background: '#e2e8f0', borderRadius: '999px', overflow: 'hidden' }}>
              <div style={{ width: `${pct}%`, height: '100%', background: pct >= 90 ? '#ef4444' : '#f59e0b' }} />
            </div>
            <p style={{ margin: '8px 0 0', fontSize: '11px', color: 'var(--text-muted)' }}>
              Each scan at the VIP / Delegation gate increments the slot counter by 1 (or delegation headcount) without rejecting repeat scans. Valid all 3 days.
            </p>
          </div>

          <div style={{ display: 'flex', gap: '8px', marginTop: '14px' }}>
            <button type="button" className="btn-secondary" style={{ flex: 1 }} onClick={load}>↻ Refresh Slots</button>
            <button
              type="button"
              className="btn-primary"
              style={{ flex: 1 }}
              onClick={() => { navigator.clipboard?.writeText(window.location.href); setCopied(true); setTimeout(() => setCopied(false), 2000); }}
            >
              {copied ? '✅ Link Copied!' : '🔗 Copy Coordinator Link'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
