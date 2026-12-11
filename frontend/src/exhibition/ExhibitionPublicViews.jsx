import React, { useCallback, useEffect, useState } from 'react';
import { exApi, formatIstShort, loadOfflinePass, saveOfflinePass } from './exhibitionApi.js';
import { BrandedQrCard, CATEGORY_PASS_THEMES, downloadBrandedQrPng, getCategoryPassTheme } from './BrandedQrCard.jsx';
import {
  buildGroupWhatsAppShareUrl,
  buildWhatsAppPassShareUrl,
  CATEGORY_LABELS_I18N,
  EXPO_OFFICIAL_SCHEDULE,
  tx,
  useVoiceFill
} from './exhibitionI18nVoice.js';

function LanguageToggle({ lang, onChange }) {
  return (
    <div style={{
      display: 'inline-flex', background: 'rgba(255,255,255,0.18)',
      border: '1px solid rgba(255,255,255,0.38)', borderRadius: '999px', padding: '2px', gap: '2px'
    }}>
      {[
        { id: 'en', label: 'EN' },
        { id: 'kn', label: 'ಕನ್ನಡ' }
      ].map(opt => (
        <button
          key={opt.id}
          type="button"
          onClick={() => onChange(opt.id)}
          style={{
            border: 'none', borderRadius: '999px', padding: '4px 10px', cursor: 'pointer',
            fontSize: '11.5px', fontWeight: 800,
            background: lang === opt.id ? '#ffffff' : 'transparent',
            color: lang === opt.id ? '#0f172a' : '#ffffff'
          }}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

function ExpoScheduleAccordion({ lang }) {
  const [open, setOpen] = useState(false);
  return (
    <div style={{ background: 'var(--bg-card-subtle)', border: '1px solid var(--border-color)', borderRadius: '12px', padding: '10px 14px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
        <span style={{ fontSize: '12.5px', fontWeight: 700, color: 'var(--text-main)' }}>
          {tx(lang, 'scheduleBtn')}
        </span>
        <button type="button" className="btn-secondary" style={{ padding: '4px 10px', fontSize: '11px' }} onClick={() => setOpen(!open)}>
          {open ? (lang === 'kn' ? 'ಮುಚ್ಚಿ' : 'Hide') : (lang === 'kn' ? 'ವಿವರ ನೋಡಿ' : 'View Schedule')}
        </button>
      </div>
      {open && (
        <div style={{ marginTop: '10px', paddingTop: '10px', borderTop: '1px dashed var(--border-color)', display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '12px' }}>
          <div style={{ color: 'var(--primary)', fontWeight: 700 }}>
            📞 {lang === 'kn' ? 'ಸಹಾಯವಾಣಿ' : 'Expo Helpline'}: {EXPO_OFFICIAL_SCHEDULE.helpline}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: '10px' }}>
            <div style={{ background: '#ffffff', padding: '10px', borderRadius: '10px', border: '1px solid var(--border-color)' }}>
              <div style={{ fontWeight: 800, color: '#0f766e', marginBottom: '6px' }}>🏛️ Main Stage</div>
              {EXPO_OFFICIAL_SCHEDULE.mainStage.map(d => (
                <div key={d.day} style={{ marginBottom: '6px' }}>
                  <div style={{ fontWeight: 700, fontSize: '11.5px', color: '#1e3a8a' }}>{lang === 'kn' ? d.dayKn : d.day}</div>
                  {d.sessions.map(s => (
                    <div key={s.time} style={{ fontSize: '11px', color: '#334155', marginTop: '2px' }}>
                      <strong>{s.time}:</strong> {lang === 'kn' ? s.kn : s.en}
                    </div>
                  ))}
                </div>
              ))}
            </div>
            <div style={{ background: '#ffffff', padding: '10px', borderRadius: '10px', border: '1px solid var(--border-color)' }}>
              <div style={{ fontWeight: 800, color: '#4338ca', marginBottom: '6px' }}>💼 Business Stage</div>
              {EXPO_OFFICIAL_SCHEDULE.businessStage.map(d => (
                <div key={d.day} style={{ marginBottom: '6px' }}>
                  <div style={{ fontWeight: 700, fontSize: '11.5px', color: '#1e3a8a' }}>{lang === 'kn' ? d.dayKn : d.day}</div>
                  {d.sessions.map(s => (
                    <div key={s.time} style={{ fontSize: '11px', color: '#334155', marginTop: '2px' }}>
                      <strong>{s.time}:</strong> {lang === 'kn' ? s.kn : s.en}
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const CATEGORY_HALO = CATEGORY_PASS_THEMES;

function DpdpNoticeBox({ notice, lang = 'en' }) {
  const [expanded, setExpanded] = useState(false);
  if (!notice) return null;
  return (
    <div style={{
      background: 'var(--bg-card-subtle)', border: '1px solid var(--border-color)',
      borderRadius: '12px', padding: '12px 14px', fontSize: '12px', lineHeight: 1.5
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
        <strong style={{ color: 'var(--primary)', display: 'flex', alignItems: 'center', gap: '6px' }}>
          🛡️ {tx(lang, 'dpdpTitle')} ({notice.noticeVersion})
        </strong>
        <button type="button" className="btn-secondary" style={{ padding: '3px 10px', fontSize: '11px' }} onClick={() => setExpanded(!expanded)}>
          {expanded ? tx(lang, 'dpdpHide') : tx(lang, 'dpdpShow')}
        </button>
      </div>
      <p style={{ margin: '6px 0 0', color: 'var(--text-muted)' }}>
        {tx(lang, 'dpdpFiduciary')} <strong>{notice.fiduciary}</strong> &bull; {tx(lang, 'dpdpProcessor')} <strong>{notice.processor}</strong> &bull; {tx(lang, 'dpdpRetention')} <strong>{notice.retentionDays} {tx(lang, 'dpdpDays')}</strong>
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
export function ExhibitionRegisterView({ slug = 'first-circle-expo-2027', isWalkIn = false, counterName = 'Gate Express', onBackHome }) {
  const [lang, setLang] = useState('en');
  const [event, setEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [createdPassToken, setCreatedPassToken] = useState('');
  const [alreadyRegMsg, setAlreadyRegMsg] = useState('');
  const [showOptionalWalkIn, setShowOptionalWalkIn] = useState(!isWalkIn);
  const [voiceFilledNotice, setVoiceFilledNotice] = useState('');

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

  const handleVoicePatch = useCallback((patch) => {
    if (!patch || Object.keys(patch).length === 0) return;
    setForm(prev => ({ ...prev, ...patch }));
    if (patch.company || patch.category) setShowOptionalWalkIn(true);
    setVoiceFilledNotice(tx(lang, 'voiceParsedOk'));
  }, [lang]);

  const voice = useVoiceFill({ lang, onFill: handleVoicePatch });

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
      setError(tx(lang, 'consentError'));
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
        initialLang={lang}
        onBackHome={onBackHome}
      />
    );
  }

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-app)', padding: '20px 14px', display: 'flex', justifyContent: 'center', alignItems: 'flex-start' }}>
      <div style={{ width: '100%', maxWidth: '660px', background: 'var(--bg-card)', borderRadius: '20px', boxShadow: 'var(--shadow-xl)', overflow: 'hidden', border: '1px solid var(--border-color)' }}>
        <div style={{ background: isWalkIn ? 'linear-gradient(135deg, #047857 0%, #059669 100%)' : 'linear-gradient(135deg, #0f766e 0%, #1e3a8a 100%)', color: '#fff', padding: '14px 20px 18px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '12px', paddingBottom: '10px', borderBottom: '1px solid rgba(255,255,255,0.16)' }}>
            <span style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '0.6px', color: 'rgba(255,255,255,0.82)', textTransform: 'uppercase' }}>
              Swagatham &bull; Smart Expo Pass
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', marginLeft: 'auto' }}>
              <LanguageToggle lang={lang} onChange={setLang} />
              <a
                href="/exhibition/guide.html"
                target="_blank"
                rel="noreferrer"
                style={{ background: 'rgba(255,255,255,0.18)', color: '#fff', border: '1px solid rgba(255,255,255,0.35)', borderRadius: '8px', padding: '5px 10px', fontSize: '12px', textDecoration: 'none', fontWeight: 700, whiteSpace: 'nowrap' }}
              >
                {lang === 'kn' ? '❓ ಸಹಾಯ / ಮಾರ್ಗದರ್ಶಿ' : '❓ Help / Guide'}
              </a>
              {onBackHome && (
                <button type="button" onClick={onBackHome} style={{ background: 'rgba(255,255,255,0.18)', color: '#fff', border: '1px solid rgba(255,255,255,0.35)', borderRadius: '8px', padding: '5px 10px', cursor: 'pointer', fontSize: '12px', whiteSpace: 'nowrap' }}>
                  {tx(lang, 'portalHome')}
                </button>
              )}
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap' }}>
            <img src={event?.branding?.organizerLogo || '/exhibition/first-circle-logo.png'} alt={event?.organizer_name || 'First Circle'} style={{ height: '52px', flexShrink: 0, background: '#fff', borderRadius: '10px', padding: '4px 10px', objectFit: 'contain' }} />
            <div style={{ flex: 1, minWidth: '220px' }}>
              <div style={{ fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.8px', color: '#fde68a', fontWeight: 700, lineHeight: 1.35 }}>
                {isWalkIn ? `${tx(lang, 'walkInSubtitle')} • ${counterName}` : tx(lang, 'preRegSubtitle')}
              </div>
              <h2 style={{ margin: '2px 0 0', fontSize: '20px', fontWeight: 900, lineHeight: 1.25 }}>
                {event ? event.name : 'First Circle Udyami Vokkaliga Expo 2027'}
              </h2>
              <div style={{ fontSize: '12px', opacity: 0.92, marginTop: '3px' }}>
                {tx(lang, 'slogan')} &bull; {tx(lang, 'welcomeTag')}
              </div>
            </div>
          </div>
          {event && (
            <div style={{ marginTop: '12px', fontSize: '12px', opacity: 0.95, textAlign: 'center', background: 'rgba(255,255,255,0.12)', padding: '6px 10px', borderRadius: '8px' }}>
              📍 {lang === 'kn' ? tx('kn', 'venueDefault') : event.venue} &nbsp;|&nbsp; 📅 {lang === 'kn' ? tx('kn', 'datesDefault') : `${event.start_date} to ${event.end_date}`}
            </div>
          )}
        </div>

        <div style={{ padding: '20px 22px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {loading ? (
            <p style={{ textAlign: 'center', color: 'var(--text-muted)' }}>{tx(lang, 'loadingEvent')}</p>
          ) : error && !event ? (
            <div className="alert-box alert-error">{error}</div>
          ) : (
            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              {/* Voice-Fill Quick Bar (English + Kannada Speech) */}
              <div style={{
                background: 'linear-gradient(135deg, rgba(16,185,129,0.08) 0%, rgba(79,70,229,0.08) 100%)',
                border: '1px solid #cbd5e1', borderRadius: '14px', padding: '12px 14px'
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                  <div>
                    <div style={{ fontSize: '13px', fontWeight: 800, color: '#0f172a' }}>🎙️ {tx(lang, 'voiceBarTitle')}</div>
                    <div style={{ fontSize: '11.5px', color: '#475569' }}>{tx(lang, 'voiceBarHint')}</div>
                  </div>
                  <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                    {voice.listeningField === 'ALL' ? (
                      <button type="button" className="btn-secondary" style={{ background: '#fee2e2', color: '#b91c1c', borderColor: '#fca5a5', fontSize: '12px', padding: '7px 12px' }} onClick={voice.stopListening}>
                        {tx(lang, 'voiceStopBtn')}
                      </button>
                    ) : (
                      <button type="button" className="btn-primary" style={{ fontSize: '12px', padding: '7px 14px', background: '#059669' }} onClick={() => voice.startListening('ALL')}>
                        {tx(lang, 'voiceListenBtn')} ({lang === 'kn' ? 'ಕನ್ನಡ' : 'EN-IN'})
                      </button>
                    )}
                  </div>
                </div>
                {voice.listeningField && (
                  <div style={{ marginTop: '8px', fontSize: '12px', fontWeight: 700, color: '#dc2626' }}>
                    ● {tx(lang, 'voiceListening')} {voice.transcript ? `— "${voice.transcript}"` : ''}
                  </div>
                )}
                {voice.voiceError && <div style={{ marginTop: '6px', fontSize: '11.5px', color: '#b45309' }}>{voice.voiceError}</div>}
                {voiceFilledNotice && !voice.listeningField && <div style={{ marginTop: '6px', fontSize: '11.5px', fontWeight: 600, color: '#047857' }}>✅ {voiceFilledNotice}</div>}
              </div>

              <DpdpNoticeBox notice={event?.dpdpNotice} lang={lang} />

              {error && <div className="alert-box alert-error">{error}</div>}
              {alreadyRegMsg && <div className="alert-box" style={{ background: 'var(--warning-light)', color: '#92400e', border: '1px solid var(--warning-border)' }}>{alreadyRegMsg}</div>}

              <div className="form-grid">
                <div className="form-group">
                  <label className="form-label">{tx(lang, 'fullName')} <span className="req">*</span></label>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <input required className="form-control" placeholder={tx(lang, 'fullNamePh')} value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} />
                    {voice.isSupported && (
                      <button type="button" className="btn-secondary" title="Voice input Name" style={{ padding: '0 10px', flexShrink: 0 }} onClick={() => voice.listeningField === 'name' ? voice.stopListening() : voice.startListening('name')}>
                        {voice.listeningField === 'name' ? '🔴' : '🎤'}
                      </button>
                    )}
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label">{tx(lang, 'mobileLabel')} <span className="req">*</span></label>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <input required type="tel" inputMode="numeric" maxLength={10} className="form-control" placeholder={tx(lang, 'mobilePh')} value={form.mobile} onChange={e => setForm(p => ({ ...p, mobile: e.target.value.replace(/\D/g, '').slice(0, 10) }))} />
                    {voice.isSupported && (
                      <button type="button" className="btn-secondary" title="Voice input Mobile" style={{ padding: '0 10px', flexShrink: 0 }} onClick={() => voice.listeningField === 'mobile' ? voice.stopListening() : voice.startListening('mobile')}>
                        {voice.listeningField === 'mobile' ? '🔴' : '🎤'}
                      </button>
                    )}
                  </div>
                </div>
                {isWalkIn && !showOptionalWalkIn && (
                  <div className="form-group full-width">
                    <button type="button" className="btn-secondary" style={{ fontSize: '12px', padding: '6px 12px' }} onClick={() => setShowOptionalWalkIn(true)}>
                      {tx(lang, 'addOptionalBtn')}
                    </button>
                  </div>
                )}
                {showOptionalWalkIn && (
                  <>
                    <div className="form-group">
                      <label className="form-label">{tx(lang, 'emailLabel')}</label>
                      <input type="email" className="form-control" placeholder={tx(lang, 'emailPh')} value={form.email} onChange={e => setForm(p => ({ ...p, email: e.target.value }))} />
                    </div>
                    <div className="form-group">
                      <label className="form-label">{tx(lang, 'categoryLabel')}</label>
                      <select className="form-control" value={form.category} onChange={e => setForm(p => ({ ...p, category: e.target.value }))}>
                        {(event?.categories || ['GENERAL', 'FARMER', 'TRADE_BUYER', 'DELEGATE', 'SPEAKER', 'MEDIA']).filter(c => c !== 'VIP').map(c => (
                          <option key={c} value={c}>{CATEGORY_LABELS_I18N[c]?.[lang] || c.replace('_', ' ')}</option>
                        ))}
                      </select>
                    </div>
                    <div className="form-group">
                      <label className="form-label">{tx(lang, 'companyLabel')}</label>
                      <div style={{ display: 'flex', gap: '6px' }}>
                        <input className="form-control" placeholder={tx(lang, 'companyPh')} value={form.company} onChange={e => setForm(p => ({ ...p, company: e.target.value }))} />
                        {voice.isSupported && (
                          <button type="button" className="btn-secondary" title="Voice input Company" style={{ padding: '0 10px', flexShrink: 0 }} onClick={() => voice.listeningField === 'company' ? voice.stopListening() : voice.startListening('company')}>
                            {voice.listeningField === 'company' ? '🔴' : '🎤'}
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="form-group">
                      <label className="form-label">{tx(lang, 'designationLabel')}</label>
                      <input className="form-control" placeholder={tx(lang, 'designationPh')} value={form.designation} onChange={e => setForm(p => ({ ...p, designation: e.target.value }))} />
                    </div>
                  </>
                )}
              </div>

              {/* Granular, unbundled DPDP Consent Toggles (never pre-checked!) */}
              <div style={{ background: 'var(--bg-card-subtle)', borderRadius: '12px', padding: '14px', border: '1px solid var(--border-color)', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-main)' }}>
                  {tx(lang, 'consentHeader')}
                </div>
                <label style={{ display: 'flex', gap: '10px', alignItems: 'flex-start', fontSize: '13px', cursor: 'pointer' }}>
                  <input type="checkbox" checked={form.consent_entry} onChange={e => setForm(p => ({ ...p, consent_entry: e.target.checked }))} style={{ marginTop: '3px' }} />
                  <span>
                    <strong>{tx(lang, 'consentEntryPre')}</strong> {tx(lang, 'consentEntryBody', { org: event?.organizer_name || 'First Circle' })}
                  </span>
                </label>
                <label style={{ display: 'flex', gap: '10px', alignItems: 'flex-start', fontSize: '13px', cursor: 'pointer' }}>
                  <input type="checkbox" checked={form.consent_exhibitor} onChange={e => setForm(p => ({ ...p, consent_exhibitor: e.target.checked }))} style={{ marginTop: '3px' }} />
                  <span>
                    <strong>{tx(lang, 'consentExhibitorPre')}</strong> {tx(lang, 'consentExhibitorBody')}
                  </span>
                </label>
                <label style={{ display: 'flex', gap: '10px', alignItems: 'flex-start', fontSize: '13px', cursor: 'pointer' }}>
                  <input type="checkbox" checked={form.consent_updates} onChange={e => setForm(p => ({ ...p, consent_updates: e.target.checked }))} style={{ marginTop: '3px' }} />
                  <span>
                    <strong>{tx(lang, 'consentUpdatesPre')}</strong> {tx(lang, 'consentUpdatesBody', { org: event?.organizer_name || 'First Circle' })}
                  </span>
                </label>
              </div>

              <button type="submit" className="btn-primary" style={{ padding: '14px', fontSize: '15px', fontWeight: 700 }} disabled={submitting}>
                {submitting ? tx(lang, 'submitGenerating') : (isWalkIn ? tx(lang, 'submitWalkIn') : tx(lang, 'submitPreReg'))}
              </button>

              <ExpoScheduleAccordion lang={lang} />
            </form>
          )}
        </div>

        {/* Footer Logos: Swagatham + Powered by + Blue Spandana */}
        <div style={{ background: '#ffffff', borderTop: '1px solid var(--border-color)', padding: '12px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
          <img src={event?.branding?.swagathamLogo || '/logo.png'} alt="Swagatham" style={{ height: '44px', objectFit: 'contain' }} />
          <span style={{ fontSize: '10px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.8px' }}>Powered by</span>
          <img src={event?.branding?.spandanaLogo === '/exhibition/spandana-logo.png' ? '/exhibition/spandana-logo-blue.png' : (event?.branding?.spandanaLogo || '/exhibition/spandana-logo-blue.png')} alt="Spandana Innovative Technologies" style={{ height: '48px', maxWidth: '190px', objectFit: 'contain' }} />
        </div>
      </div>
    </div>
  );
}

// 2. DIGITAL SMART PASS & DPDP DATA PRINCIPAL RIGHTS PORTAL
export function DigitalSmartPassView({ passToken, justCheckedIn = false, initialLang = 'en', onBackHome }) {
  const [lang, setLang] = useState(initialLang);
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
    const catTheme = getCategoryPassTheme(data.visitor.category);
    downloadBrandedQrPng({
      branding: data.event.branding || { eventName: data.event.name, venue: data.event.venue, startDate: data.event.startDate, endDate: data.event.endDate },
      qrSrc: data.qr,
      category: data.visitor.category,
      badgeText: catTheme.label,
      theme: catTheme,
      headline: data.visitor.name,
      subline: `${catTheme.label}${data.visitor.company ? ' • ' + data.visitor.company : ''}`,
      codeText: `${data.visitor.expressCode}  |  PIN: ${data.visitor.sharePin}`,
      footerNote: `Valid across all 3 days (${data.event.startDate} to ${data.event.endDate}) • DPDP ${data.event.dpdpNotice.noticeVersion}`,
      filename: `Swagatham-Pass-${data.visitor.category}-${data.visitor.expressCode}.png`
    });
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
  const halo = getCategoryPassTheme(v.category);
  const shareUrl = `${window.location.origin}/?exhibitionPass=${v.passToken}`;
  const whatsappUrl = buildWhatsAppPassShareUrl({
    mobile: v.mobile || '',
    eventName: data.event.name,
    venue: data.event.venue,
    startDate: data.event.startDate,
    endDate: data.event.endDate,
    visitorName: v.name,
    category: v.category,
    expressCode: v.expressCode,
    sharePin: v.sharePin,
    passUrl: shareUrl,
    lang
  });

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
                {v.isVip ? tx(lang, 'vipEntryActive') : tx(lang, 'entryVerified')}
              </div>
              <div style={{ fontSize: '18px', fontWeight: 800 }}>{tx(lang, 'welcomePassTitle', { name: v.name })}</div>
              <div style={{ fontSize: '12px', opacity: 0.9 }}>{tx(lang, 'entriesLabel')}: {v.entryCount} &bull; {formatIstShort(v.lastEntryAt || new Date())}</div>
            </div>
            <div style={{ fontSize: '26px', fontWeight: 900, fontFamily: 'var(--font-mono)', background: 'rgba(255,255,255,0.2)', padding: '6px 12px', borderRadius: '10px', whiteSpace: 'nowrap' }}>
              {v.expressCode}
            </div>
          </div>
        )}

        {offlineMode && (
          <div className="alert-box" style={{ background: 'var(--warning-light)', color: '#92400e', border: '1px solid var(--warning-border)' }}>
            {tx(lang, 'offlineBanner')}
          </div>
        )}

        <div style={{ background: 'var(--bg-card)', borderRadius: '20px', overflow: 'hidden', boxShadow: 'var(--shadow-xl)', border: `3px solid ${halo.ring}` }}>
          {/* Header */}
          <div style={{ background: halo.gradient, color: '#fff', padding: '14px 18px 16px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '10px' }}>
              <span style={{ background: 'rgba(255,255,255,0.22)', padding: '3px 10px', borderRadius: '999px', fontSize: '11px', fontWeight: 800, letterSpacing: '0.6px' }}>
                {halo.label}
              </span>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', marginLeft: 'auto' }}>
                <LanguageToggle lang={lang} onChange={setLang} />
                <a
                  href="/exhibition/guide.html"
                  target="_blank"
                  rel="noreferrer"
                  style={{ background: 'rgba(255,255,255,0.18)', color: '#fff', border: '1px solid rgba(255,255,255,0.35)', borderRadius: '8px', padding: '5px 9px', fontSize: '11.5px', textDecoration: 'none', fontWeight: 700, whiteSpace: 'nowrap' }}
                >
                  {lang === 'kn' ? '❓ ಸಹಾಯ' : '❓ Guide'}
                </a>
                {onBackHome && (
                  <button type="button" onClick={onBackHome} style={{ background: 'rgba(255,255,255,0.18)', color: '#fff', border: '1px solid rgba(255,255,255,0.35)', borderRadius: '8px', padding: '5px 10px', cursor: 'pointer', fontSize: '12px', whiteSpace: 'nowrap' }}>
                    {lang === 'kn' ? 'ಮುಖಪುಟ' : 'Home'}
                  </button>
                )}
              </div>
            </div>
            <div>
              <h3 style={{ margin: '0 0 3px', fontSize: '19px', fontWeight: 800, lineHeight: 1.25 }}>{data.event.name}</h3>
              <div style={{ fontSize: '12px', opacity: 0.92 }}>📍 {lang === 'kn' ? tx('kn', 'venueDefault') : data.event.venue}</div>
            </div>
          </div>

          {/* Sub-navigation Tabs */}
          <div style={{ display: 'flex', borderBottom: '1px solid var(--border-color)', background: 'var(--bg-card-subtle)' }}>
            {[
              { id: 'PASS', label: tx(lang, 'tabPass') },
              { id: 'PRIVACY', label: tx(lang, 'tabPrivacy') },
              { id: 'GRIEVANCE', label: tx(lang, 'tabGrievance') }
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
                  <h4>{tx(lang, 'erasedBannerTitle')}</h4>
                  <p style={{ color: 'var(--text-muted)', fontSize: '13px' }}>
                    This digital pass was permanently anonymized on {formatIstShort(v.erasedAt)}. All exhibitor leads have been redacted.
                  </p>
                </div>
              ) : (
                <div>
                  <BrandedQrCard
                    branding={data.event.branding || { eventName: data.event.name, venue: data.event.venue, startDate: data.event.startDate, endDate: data.event.endDate }}
                    qrSrc={data.qr}
                    category={v.category}
                    badgeText={halo.label}
                    headline={v.name}
                    subline={`${v.designation ? `${v.designation} • ` : ''}${v.company || (lang === 'kn' ? 'ಸ್ವತಂತ್ರ ಸಂದರ್ಶಕ' : 'Independent Visitor')}`}
                    accentColor={halo.accent}
                  >
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginTop: '8px' }}>
                      <div style={{ background: halo.tintBg, padding: '10px', borderRadius: '12px', border: `1px solid ${halo.ring}` }}>
                        <div style={{ fontSize: '10.5px', color: '#475569', fontWeight: 700 }}>{tx(lang, 'expressEntryCode')}</div>
                        <div style={{ fontSize: '22px', fontWeight: 900, fontFamily: 'var(--font-mono)', color: halo.start }}>{v.expressCode}</div>
                      </div>
                      <div style={{ background: '#f8fafc', padding: '10px', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
                        <div style={{ fontSize: '10.5px', color: '#475569', fontWeight: 700 }}>{tx(lang, 'stallSharePin')}</div>
                        <div style={{ fontSize: '22px', fontWeight: 900, fontFamily: 'var(--font-mono)', color: '#059669' }}>{v.sharePin}</div>
                      </div>
                    </div>
                    <p style={{ fontSize: '11.5px', color: '#475569', marginTop: '8px', marginBottom: 0 }}>
                      {tx(lang, 'passValidNote', { start: data.event.startDate, end: data.event.endDate, code: v.expressCode })}
                    </p>
                  </BrandedQrCard>

                  <div style={{ display: 'flex', gap: '8px', marginTop: '14px', flexWrap: 'wrap' }}>
                    <button type="button" className="btn-primary" style={{ flex: '1 1 160px', background: halo.accent }} onClick={downloadPassPng}>
                      {tx(lang, 'savePngBtn')}
                    </button>
                    <a
                      href={whatsappUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="btn-primary"
                      style={{ flex: '1 1 150px', background: '#16a34a', textDecoration: 'none', boxShadow: '0 4px 12px rgba(22,163,74,0.28)' }}
                    >
                      {tx(lang, 'whatsappShareBtn')}
                    </a>
                    <button
                      type="button"
                      className="btn-secondary"
                      style={{ flex: '1 1 120px' }}
                      onClick={() => { navigator.clipboard?.writeText(shareUrl); setCopied(true); setTimeout(() => setCopied(false), 2000); }}
                    >
                      {copied ? tx(lang, 'copiedBtn') : tx(lang, 'copyLinkBtn')}
                    </button>
                  </div>

                  <div style={{ marginTop: '12px' }}>
                    <ExpoScheduleAccordion lang={lang} />
                  </div>
                </div>
              )
            )}

            {activeTab === 'PRIVACY' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <DpdpNoticeBox notice={data.event.dpdpNotice} lang={lang} />

                {/* Consent Toggles */}
                {!v.dpdpErased && (
                  <div style={{ border: '1px solid var(--border-color)', borderRadius: '12px', padding: '14px' }}>
                    <h4 style={{ margin: '0 0 10px', fontSize: '14px' }}>{tx(lang, 'manageConsentTitle')}</h4>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '13px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <span>{tx(lang, 'exhibitorLeadShare')}</span>
                        <button
                          type="button"
                          className="btn-secondary"
                          onClick={() => runDpdpAction({
                            action: 'UPDATE_CONSENT',
                            purpose_code: 'EXHIBITOR_LEAD_SHARE',
                            granted: !(data.consents?.EXHIBITOR_LEAD_SHARE?.granted === 1)
                          })}
                        >
                          {data.consents?.EXHIBITOR_LEAD_SHARE?.granted === 1 ? tx(lang, 'enabledWithdraw') : tx(lang, 'disabledEnable')}
                        </button>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <span>{tx(lang, 'postEventUpdates')}</span>
                        <button
                          type="button"
                          className="btn-secondary"
                          onClick={() => runDpdpAction({
                            action: 'UPDATE_CONSENT',
                            purpose_code: 'POST_EVENT_UPDATES',
                            granted: !(data.consents?.POST_EVENT_UPDATES?.granted === 1)
                          })}
                        >
                          {data.consents?.POST_EVENT_UPDATES?.granted === 1 ? tx(lang, 'enabledWithdraw') : tx(lang, 'disabledEnable')}
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* Who Has My Data (Exhibitor Transparency) */}
                <div style={{ border: '1px solid var(--border-color)', borderRadius: '12px', padding: '14px' }}>
                  <h4 style={{ margin: '0 0 8px', fontSize: '14px' }}>{tx(lang, 'sharedWithTitle')} ({data.sharedWith?.length || 0})</h4>
                  {(!data.sharedWith || data.sharedWith.length === 0) ? (
                    <p style={{ margin: 0, fontSize: '12px', color: 'var(--text-muted)' }}>{tx(lang, 'noSharedYet')}</p>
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
                              {tx(lang, 'revokeAccess')}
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
                    <h4 style={{ margin: '0 0 10px', fontSize: '14px' }}>{tx(lang, 'correctionTitle')}</h4>
                    <div className="form-grid">
                      <div className="form-group">
                        <label className="form-label">{tx(lang, 'fullName')}</label>
                        <input className="form-control" value={editForm.name} onChange={e => setEditForm(p => ({ ...p, name: e.target.value }))} />
                      </div>
                      <div className="form-group">
                        <label className="form-label">{tx(lang, 'emailLabel')}</label>
                        <input className="form-control" value={editForm.email} onChange={e => setEditForm(p => ({ ...p, email: e.target.value }))} />
                      </div>
                      <div className="form-group">
                        <label className="form-label">{tx(lang, 'companyLabel')}</label>
                        <input className="form-control" value={editForm.company} onChange={e => setEditForm(p => ({ ...p, company: e.target.value }))} />
                      </div>
                      <div className="form-group">
                        <label className="form-label">{tx(lang, 'designationLabel')}</label>
                        <input className="form-control" value={editForm.designation} onChange={e => setEditForm(p => ({ ...p, designation: e.target.value }))} />
                      </div>
                    </div>
                    <button type="button" className="btn-secondary" style={{ marginTop: '10px' }} onClick={() => runDpdpAction({ action: 'CORRECT_DATA', ...editForm })}>
                      {tx(lang, 'saveCorrections')}
                    </button>
                  </div>
                )}

                {/* Right to Erasure */}
                {!v.dpdpErased && (
                  <div style={{ border: '1px solid #fecaca', background: 'var(--danger-light)', borderRadius: '12px', padding: '14px' }}>
                    <h4 style={{ margin: '0 0 6px', fontSize: '14px', color: '#b91c1c' }}>{tx(lang, 'erasureTitle')}</h4>
                    <p style={{ margin: '0 0 10px', fontSize: '12px', color: '#7f1d1d' }}>
                      {tx(lang, 'erasureDesc')}
                    </p>
                    <button
                      type="button"
                      className="btn-secondary"
                      style={{ background: '#dc2626', color: '#fff', border: 'none' }}
                      onClick={() => {
                        if (window.confirm(tx(lang, 'erasureConfirm'))) {
                          runDpdpAction({ action: 'ERASE_DATA' });
                        }
                      }}
                    >
                      {tx(lang, 'erasureBtn')}
                    </button>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'GRIEVANCE' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <p style={{ margin: 0, fontSize: '13px', color: 'var(--text-muted)' }}>
                  {tx(lang, 'grievanceIntro', { email: data.event.dpdpNotice.dpoEmail })}
                </p>
                {grievanceRef && (
                  <div className="alert-box alert-success">
                    Grievance logged! Reference Code: <strong>{grievanceRef}</strong>
                  </div>
                )}
                <form onSubmit={submitGrievance} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  <div className="form-group">
                    <label className="form-label">{tx(lang, 'concernCategory')}</label>
                    <select className="form-control" value={grievanceForm.category} onChange={e => setGrievanceForm(p => ({ ...p, category: e.target.value }))}>
                      <option value="CONSENT_OR_PRIVACY">Unauthorized Lead Sharing / Consent Issue</option>
                      <option value="DATA_CORRECTION">Data Correction Issue</option>
                      <option value="ERASURE_REQUEST">Data Erasure / Retention Issue</option>
                      <option value="OTHER">Other Privacy Concern</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">{tx(lang, 'describeConcern')}</label>
                    <textarea required rows={3} className="form-control" placeholder="Details..." value={grievanceForm.description} onChange={e => setGrievanceForm(p => ({ ...p, description: e.target.value }))} />
                  </div>
                  <button type="submit" className="btn-primary">{tx(lang, 'submitGrievanceBtn')}</button>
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
      <div style={{ width: '100%', maxWidth: '540px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <BrandedQrCard
          branding={data.event.branding || { eventName: data.event.name, venue: data.event.venue, startDate: data.event.startDate, endDate: data.event.endDate }}
          qrSrc={data.qr}
          category="GROUP"
          badgeText={`GROUP / DELEGATION PASS • ${gp.category}`}
          headline={gp.groupName}
          subline={gp.coordinatorName ? `PA / Coordinator: ${gp.coordinatorName} ${gp.coordinatorMobileMasked ? `(${gp.coordinatorMobileMasked})` : ''}` : ''}
          codeText={gp.groupCode}
          accentColor="#d97706"
        >
          <div style={{ background: '#f8fafc', padding: '12px', borderRadius: '12px', border: '1px solid #e2e8f0', textAlign: 'left' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', fontWeight: 700, marginBottom: '6px' }}>
              <span>Slots Used: <strong>{gp.usedSlots} / {gp.maxSlots}</strong></span>
              <span>Remaining: <strong>{gp.remainingSlots}</strong></span>
            </div>
            <div style={{ height: '10px', background: '#e2e8f0', borderRadius: '999px', overflow: 'hidden' }}>
              <div style={{ width: `${pct}%`, height: '100%', background: pct >= 90 ? '#ef4444' : '#f59e0b' }} />
            </div>
            <p style={{ margin: '8px 0 0', fontSize: '11px', color: '#64748b' }}>
              Each scan at the VIP / Delegation gate increments the slot counter instead of rejecting repeat scans. Valid all 3 days.
            </p>
          </div>
        </BrandedQrCard>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button type="button" className="btn-secondary" style={{ flex: '1 1 110px' }} onClick={load}>↻ Refresh</button>
          <button
            type="button"
            className="btn-secondary"
            style={{ flex: '1 1 140px' }}
            onClick={() => downloadBrandedQrPng({
              branding: data.event.branding || { eventName: data.event.name, venue: data.event.venue, startDate: data.event.startDate, endDate: data.event.endDate },
              qrSrc: data.qr,
              category: 'GROUP',
              badgeText: `GROUP / DELEGATION • ${gp.category.replace(/_/g, ' ')}`,
              headline: gp.groupName,
              subline: `Group Capacity: ${gp.maxSlots} Slots • ${gp.category}`,
              codeText: gp.groupCode,
              footerNote: `PA: ${gp.coordinatorName || 'Delegation Coordinator'} • Valid all 3 days`,
              filename: `Group-Pass-${gp.groupCode}.png`
            })}
          >
            ⬇️ Colored PNG
          </button>
          <a
            href={buildGroupWhatsAppShareUrl({
              eventName: data.event.name,
              groupName: gp.groupName,
              groupCode: gp.groupCode,
              category: gp.category,
              maxSlots: gp.maxSlots,
              groupUrl: window.location.href
            })}
            target="_blank"
            rel="noreferrer"
            className="btn-primary"
            style={{ flex: '1 1 150px', background: '#16a34a', textDecoration: 'none' }}
          >
            💬 WhatsApp PA Link
          </a>
          <button
            type="button"
            className="btn-primary"
            style={{ flex: '1 1 120px' }}
            onClick={() => { navigator.clipboard?.writeText(window.location.href); setCopied(true); setTimeout(() => setCopied(false), 2000); }}
          >
            {copied ? '✅ Copied!' : '🔗 Copy Link'}
          </button>
          {onBackHome && <button type="button" className="btn-secondary" onClick={onBackHome}>Home</button>}
        </div>
      </div>
    </div>
  );
}
