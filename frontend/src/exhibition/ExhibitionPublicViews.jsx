import React, { useCallback, useEffect, useState } from 'react';
import { exApi, formatIstShort, loadOfflinePass, saveOfflinePass } from './exhibitionApi.js';
import { BrandedQrCard, CATEGORY_PASS_THEMES, downloadBrandedQrPng, getCategoryPassTheme, getSavedWatermarkConfig, mergePassLayout, shareColoredPassOnWhatsApp, uploadBrandedPassCardPng } from './BrandedQrCard.jsx';
import {
  buildGroupWhatsAppShareUrl,
  CATEGORY_LABELS_I18N,
  EXPO_OFFICIAL_SCHEDULE,
  tx,
  useVoiceFill,
  validateEmailClient,
  validateIndianMobileClient
} from './exhibitionI18nVoice.js';
import { DistrictTalukFields } from './DistrictTalukFields.jsx';
import { ClearBtn, QuickFillBar } from './VisitingCardOcrBar.jsx';
import { DynamicCustomFields } from './DynamicCustomFields.jsx';
import {
  buildInitialCustomValues,
  getCustomFieldsForPage,
  getFieldLabel,
  getFieldRule,
  normalizeRegistrationForm,
  validateCustomFieldsClient
} from './registrationFormSchema.js';

const INITIAL_PUBLIC_FORM = {
  name: '',
  mobile: '',
  email: '',
  company: '',
  designation: '',
  district: '',
  taluk: '',
  category: 'GENERAL',
  consent_entry: false,
  consent_exhibitor: false,
  consent_updates: false
};

function LanguageToggle({ lang, onChange, light = false }) {
  return (
    <div style={{
      display: 'inline-flex',
      background: light ? 'rgba(15,23,42,0.08)' : 'rgba(255,255,255,0.18)',
      border: light ? '1px solid #cbd5e1' : '1px solid rgba(255,255,255,0.38)',
      borderRadius: '999px',
      padding: '2px',
      gap: '2px',
      fontFamily: 'system-ui, sans-serif'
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
            border: 'none', borderRadius: '999px', padding: '3.5px 9px', cursor: 'pointer',
            fontSize: '11px', fontWeight: 800,
            background: lang === opt.id ? (light ? '#0f172a' : '#ffffff') : 'transparent',
            color: lang === opt.id ? (light ? '#ffffff' : '#0f172a') : (light ? '#334155' : '#ffffff')
          }}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

function ExpoScheduleAccordion({ lang, event }) {
  const [open, setOpen] = useState(false);
  const venueText = lang === 'kn' ? tx('kn', 'venueDefault') : (event?.venue || tx('en', 'venueDefault'));
  const dateText = lang === 'kn'
    ? tx('kn', 'datesDefault')
    : (event?.start_date && event?.end_date ? `${event.start_date} to ${event.end_date}` : tx('en', 'datesDefault'));
  return (
    <div style={{ background: 'rgba(248, 250, 252, 0.74)', border: '1px solid var(--border-color)', borderRadius: '12px', padding: '10px 14px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
        <span style={{ fontSize: '12.5px', fontWeight: 700, color: 'var(--text-main)', flex: 1, minWidth: 0 }}>
          {tx(lang, 'scheduleBtn')}
        </span>
        <button type="button" className="btn-secondary" style={{ padding: '4px 10px', fontSize: '11px', flexShrink: 0, whiteSpace: 'nowrap' }} onClick={() => setOpen(!open)}>
          {open ? (lang === 'kn' ? 'ಮುಚ್ಚಿ' : 'Hide') : (lang === 'kn' ? 'ವಿವರ ನೋಡಿ' : 'View Schedule')}
        </button>
      </div>
      <div style={{ marginTop: '6px', paddingTop: '6px', borderTop: '1px dashed #cbd5e1', fontSize: '11.5px', color: '#334155', lineHeight: 1.45 }}>
        <div>📍 {venueText}</div>
        <div style={{ marginTop: '2px', fontWeight: 700, color: '#0f766e' }}>📅 {dateText}</div>
      </div>
      {open && (
        <div style={{ marginTop: '10px', paddingTop: '10px', borderTop: '1px dashed var(--border-color)', display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '12px' }}>
          <div style={{ color: 'var(--primary)', fontWeight: 700, display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center' }}>
            <span>📞 {lang === 'kn' ? 'ಸಹಾಯವಾಣಿ' : 'Expo Helpline'}:</span>
            {['+916366359991', '+917996990500', '+917996990600'].map((num, idx) => (
              <a key={num} href={`tel:${num}`} style={{ color: 'var(--primary)', textDecoration: 'underline', fontWeight: 700 }}>
                {idx === 0 ? '+91 63663 59991' : (idx === 1 ? '79969 90500' : '79969 90600')}
              </a>
            ))}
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
          <div><strong>DPO Contact:</strong> {notice.dpoName} ({notice.dpoEmail ? <a href={`mailto:${notice.dpoEmail}`} style={{ color: 'var(--primary)', textDecoration: 'underline' }}>{notice.dpoEmail}</a> : '-'})</div>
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
  const [mobileHint, setMobileHint] = useState('');
  const [showOptionalWalkIn, setShowOptionalWalkIn] = useState(!isWalkIn);
  const [voiceFilledNotice, setVoiceFilledNotice] = useState('');
  const [termsModalOpen, setTermsModalOpen] = useState(false);

  const TIMES_FONT = "'Times New Roman', Times, Georgia, serif";

  const [form, setForm] = useState(INITIAL_PUBLIC_FORM);
  const [customValues, setCustomValues] = useState({});
  const pageKey = isWalkIn ? 'walk_in' : 'pre_reg';
  const formConfig = normalizeRegistrationForm(event?.registrationForm || null);
  const nameRule = getFieldRule(formConfig, 'name', pageKey);
  const mobileRule = getFieldRule(formConfig, 'mobile', pageKey);
  const emailRule = getFieldRule(formConfig, 'email', pageKey);
  const categoryRule = getFieldRule(formConfig, 'category', pageKey);
  const companyRule = getFieldRule(formConfig, 'company', pageKey);
  const designationRule = getFieldRule(formConfig, 'designation', pageKey);
  const districtRule = getFieldRule(formConfig, 'district', pageKey);
  const talukRule = getFieldRule(formConfig, 'taluk', pageKey);
  const exhConsentRule = getFieldRule(formConfig, 'consent_exhibitor', pageKey);
  const updConsentRule = getFieldRule(formConfig, 'consent_updates', pageKey);
  const customFieldsForPage = getCustomFieldsForPage(formConfig, pageKey);
  const mandatoryCustomFields = customFieldsForPage.filter(f => f.required);
  const optionalCustomFields = customFieldsForPage.filter(f => !f.required);
  const hasAnyMandatoryOptional = Boolean(
    emailRule.required || categoryRule.required || companyRule.required ||
    designationRule.required || districtRule.required || talukRule.required ||
    mandatoryCustomFields.length > 0
  );
  const hasAnyCollapsibleOptional = Boolean(
    (emailRule.visible && !emailRule.required) ||
    (categoryRule.visible && !categoryRule.required) ||
    (companyRule.visible && !companyRule.required) ||
    (designationRule.visible && !designationRule.required) ||
    (districtRule.visible && !districtRule.required) ||
    (talukRule.visible && !talukRule.required) ||
    optionalCustomFields.length > 0
  );
  const shouldCollapseWalkIn = isWalkIn && formConfig.collapseOptionalOnWalkIn !== false && hasAnyCollapsibleOptional;

  const clearPublicForm = useCallback(() => {
    setForm(INITIAL_PUBLIC_FORM);
    setCustomValues(buildInitialCustomValues(event?.registrationForm || null));
    setVoiceFilledNotice('');
    setMobileHint('');
    setError('');
    setAlreadyRegMsg('');
  }, [event?.registrationForm]);

  const handleVoicePatch = useCallback((patch) => {
    if (!patch || Object.keys(patch).length === 0) return;
    const safePatch = { ...patch };
    if (safePatch.name) safePatch.name = String(safePatch.name).slice(0, 35);
    if (safePatch.category && ['DELEGATE', 'VIP'].includes(String(safePatch.category).toUpperCase())) {
      delete safePatch.category;
    }
    if (Object.keys(safePatch).length === 0) return;
    setForm(prev => ({ ...prev, ...safePatch }));
    if (safePatch.email || safePatch.company || safePatch.designation || safePatch.district || safePatch.taluk || safePatch.category) {
      setShowOptionalWalkIn(true);
    }
    setVoiceFilledNotice(tx(lang, 'voiceParsedOk'));
  }, [lang]);

  const handleCardOcrPatch = useCallback((patch) => {
    if (!patch || Object.keys(patch).length === 0) return;
    const safePatch = { ...patch };
    if (safePatch.name) safePatch.name = String(safePatch.name).slice(0, 35);
    if (safePatch.category && ['DELEGATE', 'VIP'].includes(String(safePatch.category).toUpperCase())) {
      delete safePatch.category;
    }
    if (Object.keys(safePatch).length === 0) return;
    setForm(prev => ({ ...prev, ...safePatch }));
    if (safePatch.email || safePatch.company || safePatch.designation || safePatch.district || safePatch.taluk) {
      setShowOptionalWalkIn(true);
    }
  }, []);

  const voice = useVoiceFill({ lang, onFill: handleVoicePatch });

  useEffect(() => {
    setLoading(true);
    exApi(`/public/event/${encodeURIComponent(slug)}`)
      .then(ev => {
        setEvent(ev);
        setCustomValues(buildInitialCustomValues(ev?.registrationForm || null));
        setError('');
      })
      .catch(err => setError(err.message))
      .finally(() => setLoading(false));
  }, [slug]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setAlreadyRegMsg('');
    const trimmedName = String(form.name || '').trim();
    if (!trimmedName) {
      setError(lang === 'kn' ? 'ದಯವಿಟ್ಟು ಪೂರ್ಣ ಹೆಸರನ್ನು ನಮೂದಿಸಿ.' : 'Full name is required.');
      return;
    }
    if (trimmedName.length > 35) {
      setError(lang === 'kn' ? 'ಪೂರ್ಣ ಹೆಸರು 35 ಅಕ್ಷರಗಳಿಗಿಂತ ಹೆಚ್ಚಿರಬಾರದು.' : 'Full name must be 35 characters or fewer.');
      return;
    }
    if (['DELEGATE', 'VIP'].includes(String(form.category || '').toUpperCase())) {
      setError('Delegate passes can only be generated by an Admin or higher role after logging in.');
      return;
    }
    const mobCheck = validateIndianMobileClient(form.mobile, { required: true });
    if (mobCheck.error) {
      setError(mobCheck.error);
      return;
    }
    const emailCheck = validateEmailClient(form.email);
    if (emailCheck.error) {
      setError(emailCheck.error);
      return;
    }
    if (emailRule.required && !emailCheck.email) {
      setError(`"${getFieldLabel(emailRule.field, lang) || 'Email'}" is required.`);
      return;
    }
    if (categoryRule.required && !String(form.category || '').trim()) {
      setError(`"${getFieldLabel(categoryRule.field, lang) || 'Category'}" is required.`);
      return;
    }
    if (companyRule.required && !String(form.company || '').trim()) {
      setError(`"${getFieldLabel(companyRule.field, lang) || 'Company'}" is required.`);
      return;
    }
    if (designationRule.required && !String(form.designation || '').trim()) {
      setError(`"${getFieldLabel(designationRule.field, lang) || 'Designation'}" is required.`);
      return;
    }
    if (districtRule.required && !String(form.district || '').trim()) {
      setError(`"${getFieldLabel(districtRule.field, lang) || 'District'}" is required.`);
      return;
    }
    if (talukRule.required && !String(form.taluk || '').trim()) {
      setError(`"${getFieldLabel(talukRule.field, lang) || 'Taluk'}" is required.`);
      return;
    }
    const customErr = validateCustomFieldsClient(formConfig, pageKey, customValues, lang);
    if (customErr) {
      setError(customErr);
      return;
    }
    if (!form.consent_entry) {
      setError(tx(lang, 'consentError'));
      return;
    }
    if (exhConsentRule.required && !form.consent_exhibitor) {
      setError(`Please check "${getFieldLabel(exhConsentRule.field, lang) || 'Exhibitor Lead Share Consent'}".`);
      return;
    }
    if (updConsentRule.required && !form.consent_updates) {
      setError(`Please check "${getFieldLabel(updConsentRule.field, lang) || 'Future Updates Consent'}".`);
      return;
    }
    setSubmitting(true);
    try {
      const res = await exApi('/public/register', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          name: trimmedName,
          mobile: mobCheck.mobile,
          email: emailCheck.email,
          custom_fields: customValues,
          form_page: pageKey,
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

  const expoTitleClean = lang === 'kn'
    ? 'ಉದ್ಯಮಿ ಒಕ್ಕಲಿಗ ಎಕ್ಸ್‌ಪೋ 2027'
    : (event?.name ? event.name.replace(/^First Circle\s+/i, '') : 'Udyami Vokkaliga Expo 2027');

  const wmReg = mergePassLayout(event?.branding?.passLayout || null).regFull || getSavedWatermarkConfig().regFull;

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-app)', padding: 'clamp(8px, 2.5vw, 18px) clamp(8px, 2vw, 14px)', display: 'flex', justifyContent: 'center', alignItems: 'flex-start', fontFamily: TIMES_FONT }}>
      <div style={{ position: 'relative', width: '100%', maxWidth: '640px', background: '#ffffff', borderRadius: '20px', boxShadow: 'var(--shadow-xl)', overflow: 'hidden', border: '1px solid var(--border-color)' }}>
        {/* Full-Page Swagatham Watermark Layer */}
        <img
          src={event?.branding?.swagathamLogo || '/logo.png'}
          alt=""
          style={{
            position: 'absolute',
            left: `${wmReg.xPct}%`,
            top: `${wmReg.yPct}%`,
            transform: 'translate(-50%, -50%)',
            width: `${wmReg.widthPct}%`,
            maxWidth: '620px',
            opacity: wmReg.opacity,
            pointerEvents: 'none',
            zIndex: 0,
            objectFit: 'contain'
          }}
        />

        {/* Option 1 Compact White Top Strip: First Circle Logo + EXPO 2027 pill + Controls */}
        <div style={{
          position: 'relative',
          zIndex: 1,
          background: 'rgba(255,255,255,0.90)',
          borderBottom: '1px solid #e2e8f0',
          padding: '8px 14px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '8px',
          flexWrap: 'wrap'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <img
              src={event?.branding?.organizerLogo || '/exhibition/first-circle-logo.png'}
              alt={event?.organizer_name || 'First Circle'}
              style={{ height: 'clamp(34px, 9vw, 42px)', maxWidth: 'min(190px, 52vw)', objectFit: 'contain' }}
            />
            {isWalkIn && (
              <span
                title={`Walk-In Counter: ${counterName}`}
                style={{
                  fontFamily: 'system-ui, sans-serif',
                  fontSize: '10px',
                  fontWeight: 800,
                  color: '#047857',
                  background: '#ecfdf5',
                  border: '1px solid #a7f3d0',
                  padding: '2px 8px',
                  borderRadius: '999px',
                  whiteSpace: 'nowrap'
                }}
              >
                WALK-IN
              </span>
            )}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '5px', flexWrap: 'wrap', marginLeft: 'auto', fontFamily: 'system-ui, sans-serif' }}>
            <LanguageToggle lang={lang} onChange={setLang} light />
            <a
              href="/exhibition/guide.html"
              target="_blank"
              rel="noreferrer"
              title={lang === 'kn' ? 'ಸಹಾಯ ಮತ್ತು ಮಾರ್ಗದರ್ಶಿ' : 'Help & User Guide'}
              style={{ background: 'rgba(255,255,255,0.92)', color: '#334155', border: '1px solid #cbd5e1', borderRadius: '8px', padding: '4px 8px', fontSize: '11.5px', textDecoration: 'none', fontWeight: 700, whiteSpace: 'nowrap' }}
            >
              ❓
            </a>
            {onBackHome && (
              <button type="button" title="Back to Portal Home" onClick={onBackHome} style={{ background: 'rgba(255,255,255,0.92)', color: '#334155', border: '1px solid #cbd5e1', borderRadius: '8px', padding: '4px 8px', cursor: 'pointer', fontSize: '11.5px', fontWeight: 700, whiteSpace: 'nowrap' }}>
                {tx(lang, 'portalHome')}
              </button>
            )}
          </div>
        </div>

        {/* Slim Event Banner (Zero First Circle Text Repetition) */}
        <div style={{
          position: 'relative',
          zIndex: 1,
          background: isWalkIn ? 'linear-gradient(135deg, #047857 0%, #059669 100%)' : 'linear-gradient(135deg, #0f766e 0%, #1e3a8a 100%)',
          color: '#ffffff',
          padding: '10px 18px',
          textAlign: 'center'
        }}>
          <h2 style={{ margin: 0, fontSize: '20px', fontWeight: 800, lineHeight: 1.2 }}>
            {expoTitleClean}
          </h2>
        </div>

        <div style={{ position: 'relative', zIndex: 1, padding: 'clamp(12px, 3.5vw, 18px) clamp(12px, 4vw, 20px)', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {loading ? (
            <p style={{ textAlign: 'center', color: 'var(--text-muted)' }}>{tx(lang, 'loadingEvent')}</p>
          ) : error && !event ? (
            <div className="alert-box alert-error">{error}</div>
          ) : (
            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {error && <div className="alert-box alert-error" style={{ fontSize: '12.5px' }}>{error}</div>}
              {alreadyRegMsg && <div className="alert-box" style={{ background: 'var(--warning-light)', color: '#92400e', border: '1px solid var(--warning-border)', fontSize: '12.5px' }}>{alreadyRegMsg}</div>}

              {/* Dynamic Field Ordering matching Master Data Registration Form Builder */}
              <div className="form-grid">
                {(() => {
                  const showAll = !shouldCollapseWalkIn || showOptionalWalkIn;
                  const pubLabelStyle = { fontSize: '13.5px', fontFamily: TIMES_FONT };
                  const pubInputStyle = { fontSize: '14.5px', fontFamily: TIMES_FONT, background: 'rgba(255,255,255,0.72)' };
                  const CONSENT_KEYS = new Set(['consent_entry', 'consent_exhibitor', 'consent_updates']);
                  const orderedFields = formConfig.fields.filter(f => {
                    if (CONSENT_KEYS.has(f.key)) return false;
                    const pr = f.pages?.[pageKey];
                    if (!pr?.visible) return false;
                    if (!showAll && !pr.required) return false;
                    return true;
                  });
                  const hasHiddenOptional = shouldCollapseWalkIn && !showOptionalWalkIn;
                  const districtVisibleHere = orderedFields.some(f => f.key === 'district');

                  const renderOneField = (field) => {
                    const req = Boolean(field.pages?.[pageKey]?.required);
                    const key = field.key;
                    if (key === 'name') {
                      return (
                        <div key={key} className="form-group">
                          <label className="form-label" style={{ fontSize: '15.5px', fontWeight: 700, color: '#0f172a', fontFamily: TIMES_FONT, display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                            <span>{lang === 'kn' ? (field.labelKn || tx(lang, 'fullName')) : (field.label || tx(lang, 'fullName'))} <span className="req">*</span></span>
                            {form.name.length >= 25 && (
                              <span style={{ fontSize: '11px', fontWeight: 600, color: form.name.length >= 35 ? '#b91c1c' : '#64748b', fontFamily: 'system-ui, sans-serif' }}>
                                {form.name.length}/35
                              </span>
                            )}
                          </label>
                          <div style={{ display: 'flex', gap: '6px' }}>
                            <input
                              required
                              maxLength={35}
                              className="form-control"
                              style={{ fontSize: '18px', fontWeight: 700, padding: '11px 14px', minHeight: '48px', fontFamily: TIMES_FONT, background: 'rgba(255,255,255,0.72)' }}
                              placeholder={field.placeholder || tx(lang, 'fullNamePh')}
                              value={form.name}
                              onChange={e => setForm(p => ({ ...p, name: e.target.value.slice(0, 35) }))}
                            />
                            <ClearBtn visible={Boolean(form.name)} onClick={() => setForm(p => ({ ...p, name: '' }))} />
                            {voice.isSupported && (
                              <button type="button" className="btn-secondary" title="Voice input Name" style={{ padding: '0 12px', flexShrink: 0 }} onClick={() => voice.listeningField === 'name' ? voice.stopListening() : voice.startListening('name')}>
                                {voice.listeningField === 'name' ? '🔴' : '🎤'}
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    }
                    if (key === 'mobile') {
                      return (
                        <div key={key} className="form-group">
                          <label className="form-label" style={{ fontSize: '15.5px', fontWeight: 700, color: '#0f172a', fontFamily: TIMES_FONT }}>
                            {lang === 'kn' ? (field.labelKn || tx(lang, 'mobileLabel')) : (field.label || tx(lang, 'mobileLabel'))} <span className="req">*</span>
                          </label>
                          <div style={{ display: 'flex', gap: '6px' }}>
                            <input
                              required
                              type="tel"
                              inputMode="numeric"
                              maxLength={10}
                              className="form-control"
                              style={{ fontSize: '18px', fontWeight: 700, padding: '11px 14px', minHeight: '48px', letterSpacing: '0.6px', fontFamily: TIMES_FONT, background: 'rgba(255,255,255,0.72)' }}
                              placeholder={field.placeholder || tx(lang, 'mobilePh')}
                              value={form.mobile}
                              onPaste={e => {
                                const pasted = e.clipboardData?.getData('text') || '';
                                if (/^\s*(\+\s*91|0091|91[\s\-]?[6-9])/.test(pasted)) {
                                  const res = validateIndianMobileClient(pasted, { required: false });
                                  if (res.mobile && res.strippedPrefix) {
                                    e.preventDefault();
                                    setForm(p => ({ ...p, mobile: res.mobile }));
                                    setMobileHint('Removed +91 prefix — 10-digit Indian mobile kept.');
                                  }
                                }
                              }}
                              onChange={e => {
                                const raw = e.target.value;
                                if (/^\s*\+\s*91/.test(raw) || raw.replace(/\D/g, '').length === 12 && raw.replace(/\D/g, '').startsWith('91')) {
                                  const digits = raw.replace(/\D/g, '');
                                  const stripped = digits.startsWith('91') ? digits.slice(2, 12) : digits.slice(0, 10);
                                  setForm(p => ({ ...p, mobile: stripped }));
                                  setMobileHint('Do not include +91 — enter your 10-digit mobile number.');
                                  return;
                                }
                                const digits = raw.replace(/\D/g, '').slice(0, 10);
                                if (digits && /^0+$/.test(digits)) {
                                  setMobileHint('Invalid mobile number: zeros (like 0000000000) are not allowed.');
                                } else if (digits.length >= 1 && !/^[6-9]/.test(digits)) {
                                  setMobileHint('Indian mobile numbers must start with 6, 7, 8, or 9.');
                                } else if (/^(\d)\1{5,}$/.test(digits)) {
                                  setMobileHint('Dummy repeated digits are not allowed.');
                                } else {
                                  setMobileHint('');
                                }
                                setForm(p => ({ ...p, mobile: digits }));
                              }}
                            />
                            <ClearBtn visible={Boolean(form.mobile)} onClick={() => { setForm(p => ({ ...p, mobile: '' })); setMobileHint(''); }} />
                            {voice.isSupported && (
                              <button type="button" className="btn-secondary" title="Voice input Mobile" style={{ padding: '0 12px', flexShrink: 0 }} onClick={() => voice.listeningField === 'mobile' ? voice.stopListening() : voice.startListening('mobile')}>
                                {voice.listeningField === 'mobile' ? '🔴' : '🎤'}
                              </button>
                            )}
                          </div>
                          {mobileHint && (
                            <div style={{ fontSize: '11px', color: '#b45309', fontWeight: 700, marginTop: '3px', fontFamily: 'system-ui, sans-serif' }}>
                              ⚠️ {mobileHint}
                            </div>
                          )}
                        </div>
                      );
                    }
                    if (key === 'email') {
                      return (
                        <div key={key} className="form-group">
                          <label className="form-label" style={pubLabelStyle}>
                            {getFieldLabel(field, lang) || tx(lang, 'emailLabel')} {req && <span className="req">*</span>}
                          </label>
                          <div style={{ display: 'flex', gap: '6px' }}>
                            <input type="email" required={req} className="form-control" style={pubInputStyle} placeholder={field.placeholder || tx(lang, 'emailPh')} value={form.email} onChange={e => setForm(p => ({ ...p, email: e.target.value }))} />
                            <ClearBtn visible={Boolean(form.email)} onClick={() => setForm(p => ({ ...p, email: '' }))} />
                          </div>
                        </div>
                      );
                    }
                    if (key === 'category') {
                      return (
                        <div key={key} className="form-group">
                          <label className="form-label" style={pubLabelStyle}>
                            {getFieldLabel(field, lang) || tx(lang, 'categoryLabel')} {req && <span className="req">*</span>}
                          </label>
                          <select required={req} className="form-control" style={pubInputStyle} value={form.category} onChange={e => setForm(p => ({ ...p, category: e.target.value }))}>
                            {(event?.categories || ['GENERAL', 'FARMER', 'TRADE_BUYER', 'SPEAKER', 'MEDIA']).filter(c => c !== 'VIP' && c !== 'DELEGATE').map(c => (
                              <option key={c} value={c}>{CATEGORY_LABELS_I18N[c]?.[lang] || c.replace('_', ' ')}</option>
                            ))}
                          </select>
                        </div>
                      );
                    }
                    if (key === 'company') {
                      return (
                        <div key={key} className="form-group">
                          <label className="form-label" style={pubLabelStyle}>
                            {getFieldLabel(field, lang) || tx(lang, 'companyLabel')} {req && <span className="req">*</span>}
                          </label>
                          <div style={{ display: 'flex', gap: '6px' }}>
                            <input required={req} className="form-control" style={pubInputStyle} placeholder={field.placeholder || tx(lang, 'companyPh')} value={form.company} onChange={e => setForm(p => ({ ...p, company: e.target.value }))} />
                            <ClearBtn visible={Boolean(form.company)} onClick={() => setForm(p => ({ ...p, company: '' }))} />
                            {voice.isSupported && (
                              <button type="button" className="btn-secondary" title="Voice input Company" style={{ padding: '0 10px', flexShrink: 0 }} onClick={() => voice.listeningField === 'company' ? voice.stopListening() : voice.startListening('company')}>
                                {voice.listeningField === 'company' ? '🔴' : '🎤'}
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    }
                    if (key === 'designation') {
                      return (
                        <div key={key} className="form-group">
                          <label className="form-label" style={pubLabelStyle}>
                            {getFieldLabel(field, lang) || tx(lang, 'designationLabel')} {req && <span className="req">*</span>}
                          </label>
                          <div style={{ display: 'flex', gap: '6px' }}>
                            <input required={req} className="form-control" style={pubInputStyle} placeholder={field.placeholder || tx(lang, 'designationPh')} value={form.designation} onChange={e => setForm(p => ({ ...p, designation: e.target.value }))} />
                            <ClearBtn visible={Boolean(form.designation)} onClick={() => setForm(p => ({ ...p, designation: '' }))} />
                          </div>
                        </div>
                      );
                    }
                    if (key === 'district') {
                      return (
                        <DistrictTalukFields
                          key={key}
                          lang={lang}
                          district={form.district}
                          taluk={form.taluk}
                          showDistrict
                          showTaluk={false}
                          hasDistrictField
                          requireDistrict={req}
                          onChangeDistrict={district => setForm(p => ({ ...p, district }))}
                          onChangeTaluk={taluk => setForm(p => ({ ...p, taluk }))}
                          labelStyle={pubLabelStyle}
                          inputStyle={pubInputStyle}
                        />
                      );
                    }
                    if (key === 'taluk') {
                      return (
                        <DistrictTalukFields
                          key={key}
                          lang={lang}
                          district={form.district}
                          taluk={form.taluk}
                          showDistrict={false}
                          showTaluk
                          hasDistrictField={districtVisibleHere || districtRule.visible}
                          requireTaluk={req}
                          onChangeDistrict={district => setForm(p => ({ ...p, district }))}
                          onChangeTaluk={taluk => setForm(p => ({ ...p, taluk }))}
                          labelStyle={pubLabelStyle}
                          inputStyle={pubInputStyle}
                        />
                      );
                    }
                    if (!field.builtIn) {
                      return (
                        <DynamicCustomFields
                          key={key}
                          fields={[{ ...field, required: req }]}
                          values={customValues}
                          onChange={setCustomValues}
                          lang={lang}
                          labelStyle={pubLabelStyle}
                          inputStyle={pubInputStyle}
                        />
                      );
                    }
                    return null;
                  };

                  const quickFillInsertAfterIdx = (() => {
                    const mIdx = orderedFields.findIndex(f => f.key === 'mobile');
                    if (mIdx >= 0) return mIdx;
                    const nIdx = orderedFields.findIndex(f => f.key === 'name');
                    if (nIdx >= 0) return nIdx;
                    return -1;
                  })();

                  const elements = [];
                  if (quickFillInsertAfterIdx === -1) {
                    elements.push(
                      <div key="__quickfill__" className="form-group full-width">
                        <QuickFillBar
                          lang={lang}
                          voice={voice}
                          voiceNotice={voiceFilledNotice}
                          onSelectAltName={alt => setForm(p => ({ ...p, name: String(alt || '').slice(0, 35) }))}
                          onCardFill={handleCardOcrPatch}
                          onClear={clearPublicForm}
                          fontFamily={TIMES_FONT}
                        />
                      </div>
                    );
                  }
                  orderedFields.forEach((field, idx) => {
                    elements.push(renderOneField(field));
                    if (idx === quickFillInsertAfterIdx) {
                      elements.push(
                        <div key="__quickfill__" className="form-group full-width">
                          <QuickFillBar
                            lang={lang}
                            voice={voice}
                            voiceNotice={voiceFilledNotice}
                            onSelectAltName={alt => setForm(p => ({ ...p, name: String(alt || '').slice(0, 35) }))}
                            onCardFill={handleCardOcrPatch}
                            onClear={clearPublicForm}
                            fontFamily={TIMES_FONT}
                          />
                        </div>
                      );
                    }
                  });
                  if (hasHiddenOptional) {
                    elements.push(
                      <div key="__show_opt__" className="form-group full-width">
                        <button type="button" className="btn-secondary" style={{ fontSize: '12px', padding: '6px 12px', fontFamily: TIMES_FONT }} onClick={() => setShowOptionalWalkIn(true)}>
                          {tx(lang, 'addOptionalBtn')}
                        </button>
                      </div>
                    );
                  }
                  return elements;
                })()}
              </div>

              {/* Uncluttered Compact DPDP Consent + Separate Terms & Preferences Link */}
              <div style={{ background: 'rgba(248, 250, 252, 0.74)', borderRadius: '10px', padding: '10px 12px', border: '1px solid var(--border-color)', fontSize: '12px', lineHeight: 1.45, color: '#334155' }}>
                <label style={{ display: 'flex', gap: '8px', alignItems: 'flex-start', cursor: 'pointer', margin: 0 }}>
                  <input type="checkbox" checked={form.consent_entry} onChange={e => setForm(p => ({ ...p, consent_entry: e.target.checked }))} style={{ marginTop: '3px', flexShrink: 0 }} />
                  <span>
                    {tx(lang, 'consentCompactPrefix')}{' '}
                    <button
                      type="button"
                      onClick={(e) => { e.preventDefault(); setTermsModalOpen(true); }}
                      style={{ background: 'none', border: 'none', padding: 0, color: '#1d4ed8', fontWeight: 700, textDecoration: 'underline', cursor: 'pointer', fontSize: '12px', fontFamily: TIMES_FONT }}
                    >
                      {tx(lang, 'consentTermsLink')}
                    </button>{' '}
                    {tx(lang, 'consentCompactSuffix')}
                  </span>
                </label>
                <div style={{ marginTop: '6px', paddingTop: '6px', borderTop: '1px dashed #cbd5e1', fontSize: '11px', color: '#64748b', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px' }}>
                  <span>
                    🛡️ DPDP ({event?.dpdpNotice?.noticeVersion || 'v1.0'}) &bull; {event?.dpdpNotice?.retentionDays || 30}d retention
                  </span>
                  <button
                    type="button"
                    onClick={() => setTermsModalOpen(true)}
                    style={{ background: 'none', border: 'none', padding: 0, color: '#0f766e', fontWeight: 700, cursor: 'pointer', textDecoration: 'underline', fontSize: '11px', fontFamily: TIMES_FONT }}
                  >
                    ⚙️ {tx(lang, 'consentPrefsLink')} {form.consent_exhibitor ? (lang === 'kn' ? '(ಹಂಚಿಕೆ: ON)' : '(Sharing: ON)') : ''}
                  </button>
                </div>
                {exhConsentRule.visible && exhConsentRule.required && (
                  <label style={{ display: 'flex', gap: '8px', alignItems: 'flex-start', cursor: 'pointer', marginTop: '8px', paddingTop: '8px', borderTop: '1px dashed #cbd5e1' }}>
                    <input type="checkbox" checked={form.consent_exhibitor} onChange={e => setForm(p => ({ ...p, consent_exhibitor: e.target.checked }))} style={{ marginTop: '3px', flexShrink: 0 }} />
                    <span>{getFieldLabel(exhConsentRule.field, lang) || tx(lang, 'consentExhibitorPre')} <span className="req">*</span></span>
                  </label>
                )}
                {updConsentRule.visible && updConsentRule.required && (
                  <label style={{ display: 'flex', gap: '8px', alignItems: 'flex-start', cursor: 'pointer', marginTop: '8px', paddingTop: '8px', borderTop: '1px dashed #cbd5e1' }}>
                    <input type="checkbox" checked={form.consent_updates} onChange={e => setForm(p => ({ ...p, consent_updates: e.target.checked }))} style={{ marginTop: '3px', flexShrink: 0 }} />
                    <span>{getFieldLabel(updConsentRule.field, lang) || tx(lang, 'consentUpdatesPre')} <span className="req">*</span></span>
                  </label>
                )}
              </div>

              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <button type="submit" className="btn-primary" style={{ flex: '2 1 190px', padding: '13px', fontSize: '16px', fontWeight: 700, fontFamily: TIMES_FONT }} disabled={submitting}>
                  {submitting ? tx(lang, 'submitGenerating') : (isWalkIn ? tx(lang, 'submitWalkIn') : tx(lang, 'submitPreReg'))}
                </button>
                <button type="button" className="btn-secondary" style={{ flex: '1 1 110px', padding: '13px 14px', fontSize: '14px', fontWeight: 700, color: '#b91c1c', borderColor: '#fecaca', background: '#fef2f2', fontFamily: TIMES_FONT }} onClick={clearPublicForm}>
                  {tx(lang, 'clearFormBtn')}
                </button>
              </div>

              <ExpoScheduleAccordion lang={lang} event={event} />
            </form>
          )}
        </div>

        {/* Terms, DPDP Privacy Notice & Unbundled Consent Preferences Modal */}
        {termsModalOpen && (
          <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.58)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px', fontFamily: TIMES_FONT }}>
            <div style={{ width: '100%', maxWidth: '520px', maxHeight: '88vh', overflowY: 'auto', background: '#ffffff', borderRadius: '16px', boxShadow: '0 24px 48px rgba(0,0,0,0.28)', border: '1px solid #cbd5e1', padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #e2e8f0', paddingBottom: '8px' }}>
                <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700, color: '#0f172a' }}>🛡️ {tx(lang, 'consentHeader')}</h3>
                <button type="button" onClick={() => setTermsModalOpen(false)} style={{ background: '#f1f5f9', border: 'none', borderRadius: '8px', padding: '4px 10px', cursor: 'pointer', fontSize: '13px', fontWeight: 700 }}>✕</button>
              </div>

              {event?.dpdpNotice && (
                <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '10px 12px', fontSize: '12px', lineHeight: 1.45, color: '#334155' }}>
                  <div><strong>{tx(lang, 'dpdpTitle')} ({event.dpdpNotice.noticeVersion})</strong></div>
                  <div style={{ marginTop: '4px' }}>
                    {tx(lang, 'dpdpFiduciary')} <strong>{event.dpdpNotice.fiduciary}</strong> &bull; {tx(lang, 'dpdpProcessor')} <strong>{event.dpdpNotice.processor}</strong> &bull; {tx(lang, 'dpdpRetention')} <strong>{event.dpdpNotice.retentionDays} {tx(lang, 'dpdpDays')}</strong>
                  </div>
                  <p style={{ margin: '6px 0 4px' }}>{event.dpdpNotice.summary}</p>
                  <div><strong>DPO:</strong> {event.dpdpNotice.dpoName} ({event.dpdpNotice.dpoEmail})</div>
                  <div><strong>Rights:</strong> Access, Correction, Consent Withdrawal, Erasure &amp; Grievance Redressal available anytime in your Digital Smart Pass.</div>
                </div>
              )}

              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '12.5px', lineHeight: 1.45 }}>
                <label style={{ display: 'flex', gap: '8px', alignItems: 'flex-start', cursor: 'pointer', background: '#f8fafc', padding: '9px 10px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                  <input type="checkbox" checked={form.consent_entry} onChange={e => setForm(p => ({ ...p, consent_entry: e.target.checked }))} style={{ marginTop: '3px' }} />
                  <span><strong>{tx(lang, 'consentEntryPre')}</strong> {tx(lang, 'consentEntryBody', { org: event?.organizer_name || 'First Circle' })}</span>
                </label>
                {exhConsentRule.visible && (
                  <label style={{ display: 'flex', gap: '8px', alignItems: 'flex-start', cursor: 'pointer', background: '#f8fafc', padding: '9px 10px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                    <input type="checkbox" checked={form.consent_exhibitor} onChange={e => setForm(p => ({ ...p, consent_exhibitor: e.target.checked }))} style={{ marginTop: '3px' }} />
                    <span><strong>{tx(lang, 'consentExhibitorPre')}{exhConsentRule.required ? ' *' : ''}</strong> {tx(lang, 'consentExhibitorBody')}</span>
                  </label>
                )}
                {updConsentRule.visible && (
                  <label style={{ display: 'flex', gap: '8px', alignItems: 'flex-start', cursor: 'pointer', background: '#f8fafc', padding: '9px 10px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                    <input type="checkbox" checked={form.consent_updates} onChange={e => setForm(p => ({ ...p, consent_updates: e.target.checked }))} style={{ marginTop: '3px' }} />
                    <span><strong>{tx(lang, 'consentUpdatesPre')}{updConsentRule.required ? ' *' : ''}</strong> {tx(lang, 'consentUpdatesBody', { org: event?.organizer_name || 'First Circle' })}</span>
                  </label>
                )}
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', paddingTop: '6px' }}>
                <a href="/exhibition/guide.html#dpdp" target="_blank" rel="noreferrer" style={{ fontSize: '12px', color: '#1d4ed8', fontWeight: 700, textDecoration: 'underline' }}>
                  📖 Open Full Guide ↗
                </a>
                <button type="button" className="btn-primary" style={{ padding: '8px 18px', fontSize: '13px', fontFamily: TIMES_FONT }} onClick={() => setTermsModalOpen(false)}>
                  {lang === 'kn' ? 'ದೃಢೀಕರಿಸಿ & ಮುಚ್ಚಿ' : 'Save & Return'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Horizontal 2-Logo Micro Footer: Partner Spoorthy Group + Powered by Spandana (stays side-by-side on mobile) */}
        <div style={{
          position: 'relative',
          zIndex: 1,
          background: 'rgba(255,255,255,0.90)',
          borderTop: '1px solid var(--border-color)',
          padding: '10px 14px',
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          alignItems: 'center',
          gap: '10px'
        }}>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '2px', minWidth: 0 }}>
            <span style={{ fontFamily: 'system-ui, sans-serif', fontSize: '8px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.7px' }}>Partner</span>
            <img src="/exhibition/spoorthy-logo.png" alt="Spoorthy Group" style={{ height: 'clamp(30px, 8.5vw, 38px)', maxWidth: '100%', objectFit: 'contain' }} />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '2px', minWidth: 0 }}>
            <span style={{ fontFamily: 'system-ui, sans-serif', fontSize: '8px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.7px' }}>Powered by</span>
            <img src={event?.branding?.spandanaLogo === '/exhibition/spandana-logo.png' ? '/exhibition/spandana-logo-blue.png' : (event?.branding?.spandanaLogo || '/exhibition/spandana-logo-blue.png')} alt="Spandana Innovative Technologies" style={{ height: 'clamp(30px, 8.5vw, 39px)', maxWidth: '100%', objectFit: 'contain' }} />
          </div>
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
  const [waSharing, setWaSharing] = useState(false);
  const [waNotice, setWaNotice] = useState('');

  const [editForm, setEditForm] = useState({ name: '', email: '', company: '', designation: '', district: '', taluk: '' });
  const [editCustomValues, setEditCustomValues] = useState({});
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
        designation: res.visitor.designation || '',
        district: res.visitor.district || '',
        taluk: res.visitor.taluk || ''
      });
      setEditCustomValues(res.visitor.customFields || {});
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

  // Upload rendered branded ID card PNG once per pass so MSG91 WhatsApp / Email attach the exact colored card
  useEffect(() => {
    if (!data?.qr || !data?.visitor || data.visitor.dpdpErased || offlineMode) return;
    const uploadFlag = `swagatham_card_uploaded_${data.visitor.passToken}`;
    try {
      if (sessionStorage.getItem(uploadFlag) === '1') return;
    } catch {}
    const catTheme = getCategoryPassTheme(data.visitor.category);
    uploadBrandedPassCardPng(data.visitor.passToken, {
      branding: data.event.branding || { eventName: data.event.name, venue: data.event.venue, startDate: data.event.startDate, endDate: data.event.endDate },
      qrSrc: data.qr,
      category: data.visitor.category,
      badgeText: catTheme.label,
      theme: catTheme,
      headline: data.visitor.name,
      subline: `${catTheme.label}${data.visitor.company ? ' • ' + data.visitor.company : ''}`,
      codeText: `${data.visitor.expressCode}  |  PIN: ${data.visitor.sharePin}`,
      footerNote: ''
    }).then((res) => {
      if (res?.ok) {
        try { sessionStorage.setItem(uploadFlag, '1'); } catch {}
      }
    });
  }, [data?.visitor?.passToken, data?.visitor?.dpdpErased, offlineMode]);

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
      footerNote: '',
      filename: `Swagatham-Pass-${data.visitor.category}-${data.visitor.expressCode}.png`
    });
  };

  const sharePassOnWhatsApp = async () => {
    if (!data?.qr || !data?.visitor) return;
    setWaSharing(true);
    setWaNotice('');
    try {
      const catTheme = getCategoryPassTheme(data.visitor.category);
      const res = await shareColoredPassOnWhatsApp({
        mobile: data.visitor.mobile || '',
        visitorName: data.visitor.name,
        category: data.visitor.category,
        expressCode: data.visitor.expressCode,
        sharePin: data.visitor.sharePin,
        lang,
        branding: data.event.branding || { eventName: data.event.name, venue: data.event.venue, startDate: data.event.startDate, endDate: data.event.endDate },
        qrSrc: data.qr,
        badgeText: catTheme.label,
        theme: catTheme,
        headline: data.visitor.name,
        subline: `${catTheme.label}${data.visitor.company ? ' • ' + data.visitor.company : ''}`,
        codeText: `${data.visitor.expressCode}  |  PIN: ${data.visitor.sharePin}`,
        footerNote: '',
        filename: `Swagatham-Pass-${data.visitor.category}-${data.visitor.expressCode}.png`
      });
      if (res?.status === 'DESKTOP_FALLBACK') {
        setWaNotice(
          res.copiedImage
            ? (lang === 'kn' ? '✅ ಬಣ್ಣದ ಪಾಸ್ ಚಿತ್ರ ಕಾಪಿ & ಡೌನ್‌ಲೋಡ್ ಆಗಿದೆ — WhatsApp ನಲ್ಲಿ Ctrl+V ಒತ್ತಿ ಅಥವಾ ಚಿತ್ರವನ್ನು ಲಗತ್ತಿಸಿ.' : '✅ Colored Pass image copied & saved! Press Ctrl+V (or attach the downloaded PNG) in WhatsApp.')
            : (lang === 'kn' ? '✅ ಬಣ್ಣದ ಪಾಸ್ PNG ಡೌನ್‌ಲೋಡ್ ಆಗಿದೆ — WhatsApp ನಲ್ಲಿ ಆ ಚಿತ್ರವನ್ನು ಲಗತ್ತಿಸಿ.' : '✅ Colored Pass PNG downloaded! Attach the saved PNG image in WhatsApp.')
        );
      }
    } finally {
      setWaSharing(false);
    }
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

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-app)', padding: 'clamp(8px, 2.5vw, 18px) clamp(8px, 2vw, 12px)', display: 'flex', justifyContent: 'center' }}>
      <div style={{ width: '100%', maxWidth: '580px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
        {/* Live Green Walk-in Entry Flash Banner */}
        {(justCheckedIn || v.entryStatus === 'CHECKED_IN') && !v.dpdpErased && (
          <div style={{
            background: v.isVip ? 'linear-gradient(135deg, #b45309 0%, #d97706 100%)' : 'linear-gradient(135deg, #059669 0%, #10b981 100%)',
            color: '#fff', borderRadius: '16px', padding: '14px 16px', boxShadow: 'var(--shadow-lg)',
            display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap'
          }}>
            <div style={{ minWidth: 0, flex: '1 1 180px' }}>
              <div style={{ fontSize: '11.5px', fontWeight: 700, letterSpacing: '0.8px', textTransform: 'uppercase' }}>
                {v.isVip ? tx(lang, 'vipEntryActive') : tx(lang, 'entryVerified')}
              </div>
              <div style={{ fontSize: 'clamp(16px, 4.5vw, 18px)', fontWeight: 800, overflowWrap: 'anywhere', wordBreak: 'break-word' }}>{tx(lang, 'welcomePassTitle', { name: v.name })}</div>
              <div style={{ fontSize: '12px', opacity: 0.9 }}>{tx(lang, 'entriesLabel')}: {v.entryCount} &bull; {formatIstShort(v.lastEntryAt || new Date())}</div>
            </div>
            <div style={{ fontSize: 'clamp(18px, 5vw, 25px)', fontWeight: 900, fontFamily: 'var(--font-mono)', background: 'rgba(255,255,255,0.2)', padding: '6px 12px', borderRadius: '10px', whiteSpace: 'nowrap' }}>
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
                  title={lang === 'kn' ? 'ಸಹಾಯ / ಬಳಕೆದಾರ ಮಾರ್ಗದರ್ಶಿ' : 'Help / Exhibition Guide'}
                  style={{ background: 'rgba(255,255,255,0.18)', color: '#fff', border: '1px solid rgba(255,255,255,0.35)', borderRadius: '8px', padding: '4px 8px', fontSize: '12px', textDecoration: 'none', fontWeight: 700, whiteSpace: 'nowrap' }}
                >
                  ❓
                </a>
              </div>
            </div>
            <div>
              <h3 style={{ margin: 0, fontSize: '19px', fontWeight: 800, lineHeight: 1.25 }}>
                {lang === 'kn' ? 'ಉದ್ಯಮಿ ಒಕ್ಕಲಿಗ ಎಕ್ಸ್‌ಪೋ 2027' : 'Udyami Vokkaliga Expo 2027'}
              </h3>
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

          <div style={{ padding: 'clamp(12px, 3.5vw, 20px)' }}>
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
                    subline={`${v.designation ? `${v.designation} • ` : ''}${v.company || (lang === 'kn' ? 'ಸ್ವತಂತ್ರ ಸಂದರ್ಶಕ' : 'Independent Visitor')}${(v.taluk || v.district) ? ` • ${[v.taluk, v.district].filter(Boolean).join(', ')}` : ''}`}
                    accentColor={halo.accent}
                  >
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'clamp(6px, 2vw, 10px)', marginTop: '4px' }}>
                      <div style={{ background: 'rgba(238, 242, 255, 0.78)', padding: 'clamp(6px, 2vw, 9px)', borderRadius: '12px', border: `1px solid ${halo.ring}` }}>
                        <div style={{ fontSize: 'clamp(8px, 2.2vw, 10px)', color: '#475569', fontWeight: 700 }}>{tx(lang, 'expressEntryCode')}</div>
                        <div style={{ fontSize: 'clamp(14px, 4.5vw, 21px)', fontWeight: 900, fontFamily: 'var(--font-mono)', color: halo.start }}>{v.expressCode}</div>
                      </div>
                      <div style={{ background: 'rgba(248, 250, 252, 0.78)', padding: 'clamp(6px, 2vw, 9px)', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
                        <div style={{ fontSize: 'clamp(8px, 2.2vw, 10px)', color: '#475569', fontWeight: 700 }}>{tx(lang, 'stallSharePin')}</div>
                        {data.consents?.EXHIBITOR_LEAD_SHARE?.granted === 1 ? (
                          <div style={{ fontSize: 'clamp(14px, 4.5vw, 21px)', fontWeight: 900, fontFamily: 'var(--font-mono)', color: '#059669' }}>{v.sharePin}</div>
                        ) : (
                          <div style={{ fontSize: 'clamp(11px, 3vw, 14px)', fontWeight: 800, color: '#94a3b8' }} title="Enable Exhibitor Stall Lead Sharing in My DPDP Rights tab to activate PIN">
                            PAUSED
                          </div>
                        )}
                      </div>
                    </div>
                  </BrandedQrCard>

                  <div style={{ marginTop: '8px', padding: '8px 12px', borderRadius: '10px', background: 'var(--bg-card-subtle)', border: '1px solid var(--border-color)', fontSize: '11px', color: 'var(--text-muted)', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '4px' }}>
                    <span>📍 {data.event.venue || 'Palace Grounds, Bengaluru'}</span>
                    <span>🕒 Generated: <strong>{formatIstShort(v.createdAt)}</strong></span>
                  </div>

                  <div style={{ display: 'flex', gap: '8px', marginTop: '14px', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn-primary"
                      title={tx(lang, 'savePngBtn')}
                      style={{ flex: '1 1 100px', background: halo.accent, padding: '10px 12px', fontSize: '13px' }}
                      onClick={downloadPassPng}
                    >
                      ⬇️ {lang === 'kn' ? 'ಉಳಿಸಿ' : 'Save PNG'}
                    </button>
                    <button
                      type="button"
                      className="btn-primary"
                      disabled={waSharing}
                      title={tx(lang, 'whatsappShareBtn')}
                      onClick={sharePassOnWhatsApp}
                      style={{ flex: '1 1 100px', background: '#16a34a', boxShadow: '0 4px 12px rgba(22,163,74,0.28)', padding: '10px 12px', fontSize: '13px' }}
                    >
                      {waSharing ? '...' : (lang === 'kn' ? '💬 ಹಂಚಿ' : '💬 WhatsApp')}
                    </button>
                    <button
                      type="button"
                      className="btn-secondary"
                      title={tx(lang, 'copyLinkBtn')}
                      style={{ flex: '1 1 90px', padding: '10px 12px', fontSize: '13px' }}
                      onClick={() => { navigator.clipboard?.writeText(shareUrl); setCopied(true); setTimeout(() => setCopied(false), 2000); }}
                    >
                      {copied ? tx(lang, 'copiedBtn') : (lang === 'kn' ? '🔗 ನಕಲಿಸಿ' : '🔗 Copy')}
                    </button>
                  </div>

                  {waNotice && (
                    <div className="alert-box alert-success" style={{ marginTop: '10px', fontSize: '12px' }}>
                      {waNotice}
                    </div>
                  )}

                  <div style={{ marginTop: '12px' }}>
                    <ExpoScheduleAccordion lang={lang} event={data.event} />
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
                {!v.dpdpErased && (() => {
                  const corrCfg = normalizeRegistrationForm(data?.event?.registrationForm || null);
                  const cEmail = getFieldRule(corrCfg, 'email', 'dpdp_correction');
                  const cCompany = getFieldRule(corrCfg, 'company', 'dpdp_correction');
                  const cDesig = getFieldRule(corrCfg, 'designation', 'dpdp_correction');
                  const cDistrict = getFieldRule(corrCfg, 'district', 'dpdp_correction');
                  const cTaluk = getFieldRule(corrCfg, 'taluk', 'dpdp_correction');
                  const cCustom = getCustomFieldsForPage(corrCfg, 'dpdp_correction');
                  return (
                    <div style={{ border: '1px solid var(--border-color)', borderRadius: '12px', padding: '14px' }}>
                      <h4 style={{ margin: '0 0 10px', fontSize: '14px' }}>{tx(lang, 'correctionTitle')}</h4>
                      <div className="form-grid">
                        {(() => {
                          const orderedCorr = corrCfg.fields.filter(f => f.pages?.dpdp_correction?.visible);
                          const hasDistrictCorr = orderedCorr.some(f => f.key === 'district');
                          return orderedCorr.map(field => {
                            const req = Boolean(field.pages?.dpdp_correction?.required);
                            const key = field.key;
                            if (key === 'name') {
                              return (
                                <div key={key} className="form-group">
                                  <label className="form-label">{getFieldLabel(field, lang) || tx(lang, 'fullName')} <span className="req">*</span></label>
                                  <input maxLength={35} className="form-control" value={editForm.name} onChange={e => setEditForm(p => ({ ...p, name: e.target.value.slice(0, 35) }))} />
                                </div>
                              );
                            }
                            if (key === 'email') {
                              return (
                                <div key={key} className="form-group">
                                  <label className="form-label">{getFieldLabel(field, lang) || tx(lang, 'emailLabel')} {req && <span className="req">*</span>}</label>
                                  <input type="email" className="form-control" value={editForm.email} onChange={e => setEditForm(p => ({ ...p, email: e.target.value }))} />
                                </div>
                              );
                            }
                            if (key === 'company') {
                              return (
                                <div key={key} className="form-group">
                                  <label className="form-label">{getFieldLabel(field, lang) || tx(lang, 'companyLabel')} {req && <span className="req">*</span>}</label>
                                  <input className="form-control" value={editForm.company} onChange={e => setEditForm(p => ({ ...p, company: e.target.value }))} />
                                </div>
                              );
                            }
                            if (key === 'designation') {
                              return (
                                <div key={key} className="form-group">
                                  <label className="form-label">{getFieldLabel(field, lang) || tx(lang, 'designationLabel')} {req && <span className="req">*</span>}</label>
                                  <input className="form-control" value={editForm.designation} onChange={e => setEditForm(p => ({ ...p, designation: e.target.value }))} />
                                </div>
                              );
                            }
                            if (key === 'district') {
                              return (
                                <DistrictTalukFields
                                  key={key}
                                  lang={lang}
                                  district={editForm.district}
                                  taluk={editForm.taluk}
                                  showDistrict
                                  showTaluk={false}
                                  hasDistrictField
                                  requireDistrict={req}
                                  onChangeDistrict={district => setEditForm(p => ({ ...p, district }))}
                                  onChangeTaluk={taluk => setEditForm(p => ({ ...p, taluk }))}
                                />
                              );
                            }
                            if (key === 'taluk') {
                              return (
                                <DistrictTalukFields
                                  key={key}
                                  lang={lang}
                                  district={editForm.district}
                                  taluk={editForm.taluk}
                                  showDistrict={false}
                                  showTaluk
                                  hasDistrictField={hasDistrictCorr}
                                  requireTaluk={req}
                                  onChangeDistrict={district => setEditForm(p => ({ ...p, district }))}
                                  onChangeTaluk={taluk => setEditForm(p => ({ ...p, taluk }))}
                                />
                              );
                            }
                            if (!field.builtIn) {
                              return (
                                <DynamicCustomFields
                                  key={key}
                                  fields={[{ ...field, required: req }]}
                                  values={editCustomValues}
                                  onChange={setEditCustomValues}
                                  lang={lang}
                                />
                              );
                            }
                            return null;
                          });
                        })()}
                      </div>
                      <button
                        type="button"
                        className="btn-secondary"
                        style={{ marginTop: '10px' }}
                        onClick={() => {
                          const trimmedEditName = String(editForm.name || '').trim();
                          if (!trimmedEditName) {
                            setErr('Full name cannot be empty.');
                            return;
                          }
                          if (trimmedEditName.length > 35) {
                            setErr('Full name must be 35 characters or fewer.');
                            return;
                          }
                          const emailCheck = validateEmailClient(editForm.email);
                          if (emailCheck.error) {
                            setErr(emailCheck.error);
                            return;
                          }
                          if (cEmail.required && !emailCheck.email) {
                            setErr(`"${getFieldLabel(cEmail.field, lang) || 'Email'}" is required.`);
                            return;
                          }
                          if (cCompany.required && !String(editForm.company || '').trim()) {
                            setErr(`"${getFieldLabel(cCompany.field, lang) || 'Company'}" is required.`);
                            return;
                          }
                          if (cDesig.required && !String(editForm.designation || '').trim()) {
                            setErr(`"${getFieldLabel(cDesig.field, lang) || 'Designation'}" is required.`);
                            return;
                          }
                          if (cDistrict.required && !String(editForm.district || '').trim()) {
                            setErr(`"${getFieldLabel(cDistrict.field, lang) || 'District'}" is required.`);
                            return;
                          }
                          if (cTaluk.required && !String(editForm.taluk || '').trim()) {
                            setErr(`"${getFieldLabel(cTaluk.field, lang) || 'Taluk'}" is required.`);
                            return;
                          }
                          const cErr = validateCustomFieldsClient(corrCfg, 'dpdp_correction', editCustomValues, lang);
                          if (cErr) {
                            setErr(cErr);
                            return;
                          }
                          runDpdpAction({ action: 'CORRECT_DATA', ...editForm, name: trimmedEditName, email: emailCheck.email, custom_fields: editCustomValues });
                        }}
                      >
                        {tx(lang, 'saveCorrections')}
                      </button>
                    </div>
                  );
                })()}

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
  const [fields, setFields] = useState({ name: true, mobile: true, email: true, company: true, designation: false, district: false, taluk: false });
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
                  {['name', 'mobile', 'email', 'company', 'designation', 'district', 'taluk'].map(f => (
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
  const [waSharing, setWaSharing] = useState(false);
  const [waNotice, setWaNotice] = useState('');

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
