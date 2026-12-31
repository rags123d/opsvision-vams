import React, { useCallback, useEffect, useState } from 'react';
import {
  clearExSession,
  clearOfflineScans,
  exApi,
  formatIstShort,
  getExStoredUser,
  getExToken,
  getOfflineScans,
  queueOfflineScan,
  saveExSession
} from './exhibitionApi.js';
import { QrScannerBox } from './QrScanner.jsx';
import { BrandedQrCard, DEFAULT_PASS_LAYOUT, downloadBrandedQrPng, getCategoryPassTheme, mergePassLayout, shareColoredPassOnWhatsApp, uploadBrandedPassCardPng } from './BrandedQrCard.jsx';
import {
  buildGroupWhatsAppShareUrl,
  CATEGORY_LABELS_I18N,
  tx,
  useVoiceFill,
  validateEmailClient,
  validateIndianMobileClient
} from './exhibitionI18nVoice.js';
import { DistrictTalukFields } from './DistrictTalukFields.jsx';
import { ClearBtn, QuickFillBar } from './VisitingCardOcrBar.jsx';
import { DynamicCustomFields } from './DynamicCustomFields.jsx';
import { RegistrationFormBuilder } from './RegistrationFormBuilder.jsx';
import { ReferenceDocsPanel } from './ReferenceDocsPanel.jsx';
import {
  buildInitialCustomValues,
  DEFAULT_REGISTRATION_FORM,
  getCustomFieldsForPage,
  getFieldLabel,
  getFieldRule,
  normalizeRegistrationForm,
  validateCustomFieldsClient
} from './registrationFormSchema.js';

const INITIAL_ASSISTED_FORM = {
  name: '', mobile: '', email: '', company: '', designation: '', district: '', taluk: '', category: 'GENERAL',
  consent_entry: false, consent_exhibitor: false, consent_updates: false
};

function ExhibitionLogin({ onLogin, onBackToCore, initialErr = '' }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState(initialErr);
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setErr('');
    try {
      const res = await exApi('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ username, password })
      });
      saveExSession(res.token, res.user);
      onLogin(res.user);
    } catch (e2) {
      setErr(e2.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-screen">
      <div className="login-card" style={{ maxWidth: '430px' }}>
        <div className="login-brand">
          <div className="login-logo-box">
            <img src="/logo.png" alt="Swagatham Logo" className="login-logo-img" />
          </div>
          <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--primary)', letterSpacing: '1px', textTransform: 'uppercase', marginBottom: '4px' }}>
            Standalone Exhibition Suite
          </div>
          <p>Organizer, Volunteer, VIP &amp; Exhibitor Portal (Isolated DB)</p>
        </div>

        {err && <div className="alert-box alert-error">{err}</div>}

        <form onSubmit={submit} autoComplete="off">
          <div className="form-group">
            <label className="form-label">Exhibition Username</label>
            <input required className="form-control" placeholder="e.g. fc.admin, ex.volunteer, stall.a01" value={username} onChange={e => setUsername(e.target.value)} />
          </div>
          <div className="form-group">
            <label className="form-label">Password</label>
            <input required type="password" className="form-control" placeholder="Enter password" value={password} onChange={e => setPassword(e.target.value)} />
          </div>
          <button type="submit" className="btn-primary" style={{ width: '100%' }} disabled={loading}>
            {loading ? 'Signing In...' : 'Sign In to Exhibition Portal'}
          </button>
        </form>

        <div style={{ marginTop: '14px', paddingTop: '12px', borderTop: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '12px' }}>
          <a href="/?exhibition=first-circle-expo-2027" style={{ color: 'var(--primary)', fontWeight: 600, textDecoration: 'none' }}>
            🎟️ Public Visitor Registration →
          </a>
          {onBackToCore && (
            <button type="button" onClick={onBackToCore} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '12px' }}>
              ← Core Swagatham
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export function ExhibitionConsole({ onExitToCore }) {
  const [user, setUser] = useState(() => getExStoredUser());
  const [events, setEvents] = useState([]);
  const [selectedEventId, setSelectedEventId] = useState(null);
  const [statusInfo, setStatusInfo] = useState(null);
  const [tab, setTab] = useState('');
  const [sessionExpiredMsg, setSessionExpiredMsg] = useState('');
  const [analyticsError, setAnalyticsError] = useState('');

  // Gate Scanner State
  const [counterName, setCounterName] = useState('Main Gate - Counter 1');
  const [scanType, setScanType] = useState('ENTRY');
  const [sessionName, setSessionName] = useState('');
  const [scanResult, setScanResult] = useState(null);
  const [recentEntries, setRecentEntries] = useState([]);
  const [lookupQuery, setLookupQuery] = useState('');
  const [lookupResults, setLookupResults] = useState([]);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupSearched, setLookupSearched] = useState(false);
  const [copiedGroupId, setCopiedGroupId] = useState(null);
  const [resendMsg, setResendMsg] = useState('');
  const [offlineScans, setOfflineScans] = useState(() => getOfflineScans());
  const [walkInStandeeQr, setWalkInStandeeQr] = useState('');
  const [standeeModalMode, setStandeeModalMode] = useState(''); // '' | 'WALKIN' | 'HOARDING'
  const [groupHeadcountInc, setGroupHeadcountInc] = useState(1);
  const [lastScannedPayload, setLastScannedPayload] = useState('');

  // Assisted Registration State
  const [deskLang, setDeskLang] = useState('en');
  const [assistedMode, setAssistedMode] = useState('WALKIN'); // 'WALKIN' | 'PRE_REG'
  const [assistedForm, setAssistedForm] = useState(INITIAL_ASSISTED_FORM);
  const [assistedCustomValues, setAssistedCustomValues] = useState({});
  const [assistedMsg, setAssistedMsg] = useState('');
  const [assistedResult, setAssistedResult] = useState(null);

  const clearAssistedForm = useCallback(() => {
    setAssistedForm(INITIAL_ASSISTED_FORM);
    setAssistedCustomValues(buildInitialCustomValues(activeEventRef?.registrationForm || null));
    setAssistedMsg('');
  }, [events, selectedEventId]);

  const handleDeskVoiceFill = useCallback((patch) => {
    if (!patch || Object.keys(patch).length === 0) return;
    const safePatch = { ...patch };
    if (safePatch.name) safePatch.name = String(safePatch.name).slice(0, 35);
    const isAdminRole = user && (user.isCoreAdmin || user.role === 'SUPER_ADMIN' || user.role === 'FIRST_CIRCLE_ADMIN');
    if (!isAdminRole && String(safePatch.category || '').toUpperCase() === 'DELEGATE') {
      delete safePatch.category;
    }
    if (Object.keys(safePatch).length === 0) return;
    setAssistedForm(prev => ({ ...prev, ...safePatch }));
  }, [user]);
  const deskVoice = useVoiceFill({ lang: deskLang, onFill: handleDeskVoiceFill });

  // VIP & Group Pass State
  const [vipGuests, setVipGuests] = useState([]);
  const [groupPasses, setGroupPasses] = useState([]);
  const [newGroupForm, setNewGroupForm] = useState({
    group_name: '', coordinator_name: '', coordinator_mobile: '',
    category: 'MINISTER_VIP_DELEGATION', max_slots: 40, notes: ''
  });
  const [groupMsg, setGroupMsg] = useState('');

  // Exhibitor State
  const [exProfile, setExProfile] = useState(null);
  const [exLeads, setExLeads] = useState([]);
  const [exhibitorScanPin, setExhibitorScanPin] = useState('');
  const [pendingVisitorCode, setPendingVisitorCode] = useState('');
  const [exScanMsg, setExScanMsg] = useState('');
  const [fullScreenStallQr, setFullScreenStallQr] = useState(false);

  // Admin & Analytics & Reconciliation State
  const [analytics, setAnalytics] = useState(null);
  const [visitorsList, setVisitorsList] = useState([]);
  const [reconData, setReconData] = useState({ liveSnapshot: null, logs: [] });
  const [reconForm, setReconForm] = useState({
    window_date: new Date().toISOString().slice(0, 10),
    window_label: 'Hourly Check',
    dfmd_count: '',
    cctv_ai_count: '',
    wifi_device_count: '',
    gap_notes: ''
  });
  const [exUsers, setExUsers] = useState([]);
  const [grievances, setGrievances] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [adminMsg, setAdminMsg] = useState('');
  const [bulkStallText, setBulkStallText] = useState('');
  const [bulkStallResult, setBulkStallResult] = useState(null);

  // Visitor Table Search (Analytics tab)
  const [visitorSearch, setVisitorSearch] = useState('');

  // On-Premise CCTV Footfall Counter State (Analytics tab)
  const [cctvKeys, setCctvKeys] = useState([]);
  const [cctvKeyLabel, setCctvKeyLabel] = useState('');
  const [cctvNewKey, setCctvNewKey] = useState('');
  const [cctvMsg, setCctvMsg] = useState('');
  const [showCctvSetup, setShowCctvSetup] = useState(false);
  const [cctvCopied, setCctvCopied] = useState('');

  // Bulk Excel / CSV Visitor Registration State
  const [bulkFileName, setBulkFileName] = useState('');
  const [bulkFileBase64, setBulkFileBase64] = useState('');
  const [bulkDefaultCategory, setBulkDefaultCategory] = useState('GENERAL');
  const [bulkRegMode, setBulkRegMode] = useState('PRE_REGISTERED');
  const [bulkConsentExhibitor, setBulkConsentExhibitor] = useState(false);
  const [bulkConsentUpdates, setBulkConsentUpdates] = useState(false);
  const [bulkSendAck, setBulkSendAck] = useState(false);
  const [bulkPreview, setBulkPreview] = useState(null);
  const [bulkResult, setBulkResult] = useState(null);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkMsg, setBulkMsg] = useState('');

  // Super Admin Master Data Form
  const [masterForm, setMasterForm] = useState({
    name: '',
    edition_label: '',
    venue: '',
    start_date: '',
    end_date: '',
    organizer_name: '',
    processor_name: '',
    organizer_logo: '',
    swagatham_logo: '',
    spandana_logo: '',
    banner_image: '',
    public_base_url: '',
    config: {
      ackEnabled: true,
      ackWhatsappEnabled: true,
      ackEmailEnabled: true,
      ackSignOff: '',
      waTemplateName: 'exhibition_pass_ack'
    }
  });
  const [masterMsg, setMasterMsg] = useState('');
  const [regFormConfig, setRegFormConfig] = useState(() => normalizeRegistrationForm(DEFAULT_REGISTRATION_FORM));
  const [regFormSaving, setRegFormSaving] = useState(false);
  const [regFormMsg, setRegFormMsg] = useState('');
  const [eventRefDocs, setEventRefDocs] = useState([]);
  const [passLayout, setPassLayout] = useState(() => mergePassLayout(null));
  const [layoutMsg, setLayoutMsg] = useState('');

  // Public Pre-Registration QR Generator Modal State
  const [preRegModalOpen, setPreRegModalOpen] = useState(false);
  const [preRegBaseUrl, setPreRegBaseUrl] = useState('');
  const [preRegQrSrc, setPreRegQrSrc] = useState('');
  const [preRegCopied, setPreRegCopied] = useState(false);

  // Create Event / User Forms
  const [newEventForm, setNewEventForm] = useState({
    name: '', venue: 'Gate No. 4, Gayatri Grand & Gayatri Vriksha, Palace Grounds, Bengaluru', start_date: '2027-01-08',
    end_date: '2027-01-10',
    reentry_policy: 'ALLOW_MULTIPLE', retention_days: 30, dpo_email: 'dpo@spandanatech.in'
  });
  const [newEventBanner, setNewEventBanner] = useState('');
  const [newEventDocs, setNewEventDocs] = useState([]);
  const [newUserForm, setNewUserForm] = useState({
    username: '', password: '', name: '', role: 'EXHIBITOR', stall_number: '', stall_type: 'MAIN_STALL', company_name: ''
  });

  const isSuperAdmin = user && user.role === 'SUPER_ADMIN';
  const isAdmin = user && (user.isCoreAdmin || user.role === 'SUPER_ADMIN' || user.role === 'FIRST_CIRCLE_ADMIN');
  const isGateStaff = user && (isAdmin || user.role === 'REG_VOLUNTEER' || user.role === 'VIP_HANDLER');
  const isVipStaff = user && (isAdmin || user.role === 'VIP_HANDLER');
  const isExhibitor = user && user.role === 'EXHIBITOR';

  useEffect(() => {
    const onExpired = (e) => {
      setSessionExpiredMsg(e?.detail || 'Session expired. Please sign in again.');
      setUser(null);
    };
    window.addEventListener('swagatham-ex-auth-expired', onExpired);
    return () => window.removeEventListener('swagatham-ex-auth-expired', onExpired);
  }, []);

  useEffect(() => {
    if (!user) return;
    if (!tab) {
      if (isExhibitor) setTab('exhibitor');
      else if (user.role === 'VIP_HANDLER') setTab('vip');
      else if (user.role === 'REG_VOLUNTEER') setTab('gate');
      else setTab('analytics');
    }
    loadInitialData();
  }, [user]);

  const loadInitialData = async () => {
    try {
      const st = await exApi('/status');
      setStatusInfo(st);
    } catch {}
    if (isAdmin) {
      try {
        const evs = await exApi('/admin/events');
        setEvents(evs);
        if (evs.length > 0 && !selectedEventId) setSelectedEventId(evs[0].id);
      } catch {}
    } else {
      try {
        const evs = await exApi('/public/events');
        setEvents(evs);
        if (evs.length > 0 && !selectedEventId) setSelectedEventId(evs[0].id);
      } catch {}
    }
  };

  const activeEvent = events.find(e => e.id === selectedEventId) || events[0] || null;
  const activeEventRef = activeEvent;
  const assistedPageKey = isAdmin && assistedMode === 'PRE_REG' ? 'assisted_prereg' : 'assisted_walkin';
  const activeRegForm = normalizeRegistrationForm(activeEvent?.registrationForm || null);
  const aEmailRule = getFieldRule(activeRegForm, 'email', assistedPageKey);
  const aCompanyRule = getFieldRule(activeRegForm, 'company', assistedPageKey);
  const aCategoryRule = getFieldRule(activeRegForm, 'category', assistedPageKey);
  const aDesigRule = getFieldRule(activeRegForm, 'designation', assistedPageKey);
  const aDistrictRule = getFieldRule(activeRegForm, 'district', assistedPageKey);
  const aTalukRule = getFieldRule(activeRegForm, 'taluk', assistedPageKey);
  const aExhRule = getFieldRule(activeRegForm, 'consent_exhibitor', assistedPageKey);
  const aUpdRule = getFieldRule(activeRegForm, 'consent_updates', assistedPageKey);
  const assistedCustomFields = getCustomFieldsForPage(activeRegForm, assistedPageKey);

  useEffect(() => {
    if (!activeEvent) return;
    setMasterForm({
      name: activeEvent.name || '',
      edition_label: activeEvent.edition_label || '',
      venue: activeEvent.venue || '',
      start_date: activeEvent.start_date || '',
      end_date: activeEvent.end_date || '',
      organizer_name: activeEvent.organizer_name || 'First Circle',
      processor_name: activeEvent.processor_name || 'Spandana Innovative Technologies',
      organizer_logo: activeEvent.organizer_logo || '/exhibition/first-circle-logo.png',
      swagatham_logo: activeEvent.swagatham_logo || '/logo.png',
      spandana_logo: activeEvent.spandana_logo === '/exhibition/spandana-logo.png' ? '/exhibition/spandana-logo-blue.png' : (activeEvent.spandana_logo || '/exhibition/spandana-logo-blue.png'),
      banner_image: (activeEvent.banner_image !== null && activeEvent.banner_image !== undefined) ? activeEvent.banner_image : '/exhibition/first-circle-expo-2027-banner.jpg',
      public_base_url: activeEvent.public_base_url || '',
      config: {
        ackEnabled: activeEvent.config?.ackEnabled !== false,
        ackWhatsappEnabled: activeEvent.config?.ackWhatsappEnabled !== false,
        ackEmailEnabled: activeEvent.config?.ackEmailEnabled !== false,
        ackSignOff: activeEvent.config?.ackSignOff || activeEvent.organizer_name || 'First Circle',
        waTemplateName: activeEvent.config?.waTemplateName || 'exhibition_pass_ack'
      }
    });
    setRegFormConfig(normalizeRegistrationForm(activeEvent.registrationForm || activeEvent.config?.registrationForm || null));
    setEventRefDocs(Array.isArray(activeEvent.referenceDocs) ? activeEvent.referenceDocs : []);
    setAssistedCustomValues(buildInitialCustomValues(activeEvent.registrationForm || null));
    setPassLayout(mergePassLayout(activeEvent.branding?.passLayout || null));
  }, [activeEvent?.id, events.length]);

  useEffect(() => {
    if (!user || !activeEvent) return;
    if (tab === 'gate') loadGateFeed();
    if (tab === 'vip') loadVipGuests();
    if (tab === 'exhibitor') loadExhibitorData();
    if (tab === 'analytics') loadAnalytics();
    if (tab === 'dpdp') loadAdminGovernance();

    // Auto-refresh live gate feed, VIP desk, and analytics charts so counts & pulse stay current
    if (tab === 'gate' || tab === 'vip' || tab === 'analytics') {
      const intervalMs = tab === 'gate' ? 10000 : 15000;
      const timer = setInterval(() => {
        if (tab === 'gate') loadGateFeed();
        else if (tab === 'vip') loadVipGuests();
        else if (tab === 'analytics') loadAnalytics();
      }, intervalMs);
      return () => clearInterval(timer);
    }
  }, [tab, selectedEventId, events.length]);

  const loadGateFeed = async () => {
    if (!activeEvent) return;
    try {
      const rows = await exApi(`/gate/recent?eventId=${activeEvent.id}`);
      setRecentEntries(rows);
    } catch {}
  };

  const loadVipGuests = async () => {
    if (!activeEvent) return;
    try {
      const [rows, gps] = await Promise.all([
        exApi(`/vip/guests?eventId=${activeEvent.id}`),
        exApi(`/admin/group-passes/${activeEvent.id}`)
      ]);
      setVipGuests(rows);
      setGroupPasses(gps);
    } catch {}
  };

  const loadExhibitorData = async () => {
    try {
      const prof = await exApi('/exhibitor/profile');
      setExProfile(prof);
      const leads = await exApi('/exhibitor/leads');
      setExLeads(leads);
    } catch {}
  };

  const loadAnalytics = async () => {
    if (!activeEvent) return;
    setAnalyticsError('');
    try {
      const [an, vis, rec, ckeys] = await Promise.all([
        exApi(`/admin/analytics/${activeEvent.id}`),
        exApi(`/admin/visitors/${activeEvent.id}`),
        exApi(`/admin/reconciliation/${activeEvent.id}`),
        exApi(`/admin/cctv/${activeEvent.id}/keys`).catch(() => [])
      ]);
      setAnalytics(an);
      setVisitorsList(vis);
      setReconData(rec);
      setCctvKeys(Array.isArray(ckeys) ? ckeys : []);
    } catch (err) {
      setAnalyticsError(err.message || 'Failed to load analytics');
    }
  };

  const loadAdminGovernance = async () => {
    if (!activeEvent) return;
    try {
      const [us, gr, au, st] = await Promise.all([
        exApi(`/admin/users/${activeEvent.id}`),
        exApi(`/admin/grievances/${activeEvent.id}`),
        exApi(`/admin/audit/${activeEvent.id}`),
        exApi('/status')
      ]);
      setExUsers(us);
      setGrievances(gr);
      setAuditLogs(au);
      setStatusInfo(st);
    } catch {}
  };

  const handleGateScan = async (qrPayload, allowCapacityOverride = false) => {
    if (!activeEvent) return;
    setLastScannedPayload(qrPayload);
    const clientScanId = `SCAN-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    try {
      const res = await exApi('/gate/scan', {
        method: 'POST',
        body: JSON.stringify({
          eventId: activeEvent.id,
          qrPayload,
          counterName,
          scanType,
          headcountIncrement: groupHeadcountInc,
          allowCapacityOverride,
          sessionName: scanType === 'SESSION' ? (sessionName || activeEvent.sessions?.[0] || 'Main Session') : null,
          clientScanId
        })
      });
      setScanResult({ ok: true, ...res });
      loadGateFeed();
      if (tab === 'vip') loadVipGuests();
    } catch (err) {
      if (!navigator.onLine || err.message.includes('Failed to fetch')) {
        const updated = queueOfflineScan({
          eventId: activeEvent.id,
          qrPayload,
          counterName,
          scanType,
          headcountIncrement: groupHeadcountInc,
          sessionName,
          clientScanId
        });
        setOfflineScans(updated);
        setScanResult({
          ok: true,
          flagStatus: 'OFFLINE_QUEUED',
          message: `Offline Mode: Scan cached locally (${updated.length} pending sync).`
        });
      } else {
        setScanResult({ ok: false, message: err.message, data: err.data });
      }
    }
  };

  const syncOfflineScans = async () => {
    if (offlineScans.length === 0) return;
    try {
      const res = await exApi('/gate/sync-offline', {
        method: 'POST',
        body: JSON.stringify({ eventId: activeEvent?.id, scans: offlineScans })
      });
      clearOfflineScans();
      setOfflineScans([]);
      setScanResult({ ok: true, message: `Synced ${res.synced} offline scans to exhibitions.db!` });
      loadGateFeed();
    } catch (err) {
      setScanResult({ ok: false, message: 'Sync failed: ' + err.message });
    }
  };

  const runLookup = async (q) => {
    setLookupQuery(q);
    if (!q.trim() || !activeEvent) {
      setLookupResults([]);
      setLookupSearched(false);
      setLookupLoading(false);
      return;
    }
    setLookupLoading(true);
    try {
      const rows = await exApi(`/gate/lookup?eventId=${activeEvent.id}&q=${encodeURIComponent(q.trim())}`);
      setLookupResults(Array.isArray(rows) ? rows : []);
      setLookupSearched(true);
    } catch {
      setLookupResults([]);
      setLookupSearched(true);
    } finally {
      setLookupLoading(false);
    }
  };

  const generatePreRegQr = async (baseInput) => {
    if (!activeEvent) return;
    const cleanBase = String(baseInput || activeEvent.public_base_url || window.location.origin).trim().replace(/\/+$/, '');
    setPreRegBaseUrl(cleanBase);
    const fullUrl = `${cleanBase}/?exhibition=${encodeURIComponent(activeEvent.slug)}`;
    const res = await exApi(`/public/qr?text=${encodeURIComponent(fullUrl)}`);
    setPreRegQrSrc(res.qr);
  };

  const openPreRegQrModal = async (customBase = '') => {
    if (!activeEvent) return;
    setPreRegCopied(false);
    setPreRegModalOpen(true);
    await generatePreRegQr(customBase || activeEvent.public_base_url || window.location.origin);
  };

  const openStandeeQr = async (mode) => {
    if (!activeEvent) return;
    const base = String(activeEvent.public_base_url || window.location.origin).trim().replace(/\/+$/, '');
    const url = mode === 'HOARDING'
      ? `${base}/?exhibition=${encodeURIComponent(activeEvent.slug)}`
      : `${base}/?exhibition=${encodeURIComponent(activeEvent.slug)}&walkin=1&counter=${encodeURIComponent(counterName)}`;
    const res = await exApi(`/public/qr?text=${encodeURIComponent(url)}`);
    setWalkInStandeeQr(res.qr);
    setStandeeModalMode(mode);
  };

  const submitAssisted = async (e) => {
    e.preventDefault();
    setAssistedMsg('');
    setAssistedResult(null);
    const trimmedName = String(assistedForm.name || '').trim();
    if (!trimmedName) {
      setAssistedMsg('Error: Full name is required.');
      return;
    }
    if (trimmedName.length > 35) {
      setAssistedMsg('Error: Full name must be 35 characters or fewer.');
      return;
    }
    if (!isAdmin && String(assistedForm.category || '').toUpperCase() === 'DELEGATE') {
      setAssistedMsg('Error: Delegate passes can only be generated by an Admin or higher role.');
      return;
    }
    const mobCheck = validateIndianMobileClient(assistedForm.mobile, { required: true });
    if (mobCheck.error) {
      setAssistedMsg('Error: ' + mobCheck.error);
      return;
    }
    const emailCheck = validateEmailClient(assistedForm.email);
    if (emailCheck.error) {
      setAssistedMsg('Error: ' + emailCheck.error);
      return;
    }
    if (aEmailRule.required && !emailCheck.email) {
      setAssistedMsg(`Error: "${getFieldLabel(aEmailRule.field, deskLang) || 'Email'}" is required.`);
      return;
    }
    if (aCompanyRule.required && !String(assistedForm.company || '').trim()) {
      setAssistedMsg(`Error: "${getFieldLabel(aCompanyRule.field, deskLang) || 'Company'}" is required.`);
      return;
    }
    if (aCategoryRule.required && !String(assistedForm.category || '').trim()) {
      setAssistedMsg(`Error: "${getFieldLabel(aCategoryRule.field, deskLang) || 'Category'}" is required.`);
      return;
    }
    if (aDesigRule.required && !String(assistedForm.designation || '').trim()) {
      setAssistedMsg(`Error: "${getFieldLabel(aDesigRule.field, deskLang) || 'Designation'}" is required.`);
      return;
    }
    if (aDistrictRule.required && !String(assistedForm.district || '').trim()) {
      setAssistedMsg(`Error: "${getFieldLabel(aDistrictRule.field, deskLang) || 'District'}" is required.`);
      return;
    }
    if (aTalukRule.required && !String(assistedForm.taluk || '').trim()) {
      setAssistedMsg(`Error: "${getFieldLabel(aTalukRule.field, deskLang) || 'Taluk'}" is required.`);
      return;
    }
    const cErr = validateCustomFieldsClient(activeRegForm, assistedPageKey, assistedCustomValues, deskLang);
    if (cErr) {
      setAssistedMsg('Error: ' + cErr);
      return;
    }
    if (!assistedForm.consent_entry) {
      setAssistedMsg('Error: Confirm visitor acknowledged DPDP notice & consented to Entry Registration.');
      return;
    }
    if (aExhRule.required && !assistedForm.consent_exhibitor) {
      setAssistedMsg(`Error: Confirm "${getFieldLabel(aExhRule.field, deskLang) || 'Exhibitor Lead Share Consent'}".`);
      return;
    }
    if (aUpdRule.required && !assistedForm.consent_updates) {
      setAssistedMsg(`Error: Confirm "${getFieldLabel(aUpdRule.field, deskLang) || 'Future Expo Updates Consent'}".`);
      return;
    }
    try {
      const isPreReg = isAdmin && assistedMode === 'PRE_REG';
      const submittedSnapshot = {
        ...assistedForm,
        name: trimmedName,
        mobile: mobCheck.mobile,
        email: emailCheck.email,
        custom_fields: assistedCustomValues,
        form_page: assistedPageKey,
        registration_type: isPreReg ? 'PRE_REGISTERED' : (assistedForm.category === 'VIP' ? 'VIP_INVITE' : 'ASSISTED'),
        auto_checkin: !isPreReg
      };
      const res = await exApi('/gate/assisted-register', {
        method: 'POST',
        body: JSON.stringify({ ...submittedSnapshot, eventId: activeEvent?.id, counter_id: isPreReg ? 'Admin Pre-Reg Desk' : counterName })
      });
      const passUrl = res.passUrl || `${window.location.origin}/?exhibitionPass=${res.passToken}`;
      setAssistedResult({
        name: submittedSnapshot.name,
        mobile: submittedSnapshot.mobile,
        category: res.category || submittedSnapshot.category,
        expressCode: res.expressCode,
        sharePin: res.sharePin,
        passToken: res.passToken,
        entryStatus: res.entryStatus || (isPreReg ? 'REGISTERED' : 'CHECKED_IN'),
        registrationType: res.registrationType || submittedSnapshot.registration_type,
        passUrl
      });
      setAssistedMsg(
        isPreReg
          ? `Pre-registered ${submittedSnapshot.name} (${res.category || submittedSnapshot.category})! Status: REGISTERED (not checked in yet) | Express Code: ${res.expressCode} | Stall Share PIN: ${res.sharePin} • Acknowledgement queued`
          : `Checked in ${submittedSnapshot.name}! Express Code: ${res.expressCode} | Stall Share PIN: ${res.sharePin} • Acknowledgement queued`
      );
      setAssistedForm(INITIAL_ASSISTED_FORM);
      setAssistedCustomValues(buildInitialCustomValues(activeEvent?.registrationForm || null));
      loadGateFeed();
      if (tab === 'vip') loadVipGuests();
      // Render and upload the branded ID card PNG in the background so MSG91 WhatsApp / Email attach the colored pass
      exApi(`/public/pass/${encodeURIComponent(res.passToken)}`).then(passData => {
        if (!passData?.qr) return;
        const catTheme = getCategoryPassTheme(res.category || submittedSnapshot.category);
        uploadBrandedPassCardPng(res.passToken, {
          branding: passData?.event?.branding || activeEvent?.branding || { eventName: activeEvent?.name },
          qrSrc: passData.qr,
          category: res.category || submittedSnapshot.category,
          badgeText: catTheme.label,
          theme: catTheme,
          headline: submittedSnapshot.name,
          subline: `${catTheme.label}${submittedSnapshot.company ? ' • ' + submittedSnapshot.company : ''}`,
          codeText: `${res.expressCode}  |  PIN: ${res.sharePin}`,
          footerNote: ''
        });
      }).catch(() => {});
    } catch (err) {
      setAssistedMsg('Error: ' + err.message);
    }
  };

  const submitExhibitorScan = async (qrPayload, pinOverride = null) => {
    setExScanMsg('');
    setPendingVisitorCode(qrPayload);
    try {
      const res = await exApi('/exhibitor/scan-visitor', {
        method: 'POST',
        body: JSON.stringify({ qrPayload, sharePin: pinOverride ?? exhibitorScanPin })
      });
      setExScanMsg(res.message);
      setExhibitorScanPin('');
      setPendingVisitorCode('');
      loadExhibitorData();
    } catch (err) {
      setExScanMsg('Notice: ' + err.message);
    }
  };

  const updateLead = async (leadId, patch) => {
    try {
      await exApi(`/exhibitor/leads/${leadId}`, { method: 'PUT', body: JSON.stringify(patch) });
      loadExhibitorData();
    } catch (err) {
      alert(err.message);
    }
  };

  const downloadAuthenticatedFile = async (apiPath, filename) => {
    const res = await fetch(`/api/exhibition${apiPath}`, {
      headers: { Authorization: `Bearer ${getExToken()}` }
    });
    if (!res.ok) {
      const txt = await res.text();
      alert('Download failed: ' + txt);
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleLogout = () => {
    clearExSession();
    if (user?.isCoreAdmin && onExitToCore) {
      onExitToCore();
    } else {
      setUser(null);
    }
  };

  if (!user) {
    return <ExhibitionLogin onLogin={(u) => { setSessionExpiredMsg(''); setUser(u); }} onBackToCore={onExitToCore} initialErr={sessionExpiredMsg} />;
  }

  const navTabs = [
    isGateStaff && { id: 'gate', label: '⚡ Gate Scanner & Desk' },
    isVipStaff && { id: 'vip', label: '👑 VIP Protocol Desk' },
    isAdmin && { id: 'bulk', label: '📥 Bulk Excel Reg' },
    isAdmin && { id: 'analytics', label: '📊 Event Analytics' },
    isExhibitor && { id: 'exhibitor', label: '🤝 Stall Lead Hub' },
    isAdmin && { id: 'master', label: isSuperAdmin ? '⚙️ Master Data (Super Admin)' : '⚙️ Event Master Data' },
    isAdmin && { id: 'dpdp', label: '🛡️ Events, DPDP & Detach' }
  ].filter(Boolean);

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-app)', color: 'var(--text-main)' }}>
      {/* Top Bar */}
      <header style={{
        background: 'var(--bg-card)', borderBottom: '1px solid var(--border-color)',
        padding: '8px clamp(10px, 2.5vw, 18px)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0, flex: '1 1 200px' }}>
          <img src="/logo.png" alt="Swagatham" style={{ height: '30px', flexShrink: 0 }} />
          <div style={{ minWidth: 0 }}>
            <div
              title={`STANDALONE • ${statusInfo?.isolatedDb || 'exhibitions.db'}`}
              style={{ fontWeight: 800, fontSize: 'clamp(14px, 3.8vw, 16px)', display: 'flex', alignItems: 'center', gap: '5px', cursor: 'help' }}
            >
              Swagatham Expo
            </div>
            <div
              title={`${user.name} (${user.role})${activeEvent ? ` • ${activeEvent.name}` : ''}`}
              style={{ fontSize: '11px', color: 'var(--text-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}
            >
              {user.name} &bull; {activeEvent ? activeEvent.name : user.role}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '5px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
          {events.length > 1 && isAdmin && (
            <select
              className="form-control"
              title="Switch Active Exhibition Event"
              style={{ maxWidth: '190px', padding: '5px 8px', fontSize: '12px' }}
              value={activeEvent?.id || ''}
              onChange={e => setSelectedEventId(Number(e.target.value))}
            >
              {events.map(ev => <option key={ev.id} value={ev.id}>{ev.name} ({ev.status})</option>)}
            </select>
          )}
          {activeEvent && (
            <>
              <a
                href={`/?exhibition=${encodeURIComponent(activeEvent.slug)}`}
                target="_blank"
                rel="noreferrer"
                className="btn-secondary"
                title="Open Public Visitor Registration Link"
                style={{ fontSize: '12px', padding: '5px 9px', textDecoration: 'none', whiteSpace: 'nowrap' }}
              >
                🔗 Reg
              </a>
              <button
                type="button"
                className="btn-secondary"
                title="Show Pre-Registration QR Code"
                style={{ fontSize: '12px', padding: '5px 9px', whiteSpace: 'nowrap' }}
                onClick={() => openPreRegQrModal()}
              >
                📲 QR
              </button>
            </>
          )}
          <a
            href="/exhibition/guide.html"
            target="_blank"
            rel="noreferrer"
            className="btn-secondary"
            title="Help / Exhibition Guide (EN + ಕನ್ನಡ)"
            style={{ fontSize: '12px', padding: '5px 9px', textDecoration: 'none', whiteSpace: 'nowrap' }}
          >
            ❓
          </a>
          {onExitToCore && (
            <button
              type="button"
              className="btn-secondary"
              title="Return to Core VAMS"
              style={{ fontSize: '12px', padding: '5px 9px', whiteSpace: 'nowrap' }}
              onClick={onExitToCore}
            >
              ← VAMS
            </button>
          )}
          <button
            type="button"
            className="btn-secondary"
            title="Sign Out"
            style={{ fontSize: '12px', padding: '5px 9px', color: '#ef4444', whiteSpace: 'nowrap' }}
            onClick={handleLogout}
          >
            Sign Out
          </button>
        </div>
      </header>

      {/* Navigation Tabs */}
      <div style={{ background: 'var(--bg-card)', borderBottom: '1px solid var(--border-color)', padding: '0 clamp(8px, 2.5vw, 20px)', display: 'flex', gap: '4px', overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
        {navTabs.map(t => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            style={{
              padding: '11px 12px', border: 'none', background: 'transparent', cursor: 'pointer', fontSize: '12.5px', fontWeight: 700, whiteSpace: 'nowrap', flexShrink: 0,
              color: tab === t.id ? 'var(--primary)' : 'var(--text-muted)',
              borderBottom: tab === t.id ? '3px solid var(--primary)' : '3px solid transparent'
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Main Content */}
      <main style={{ maxWidth: '1280px', margin: '0 auto', padding: 'clamp(10px, 3vw, 20px)' }}>

        {/* ================= GATE SCANNER & ASSISTED DESK ================= */}
        {tab === 'gate' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
            {offlineScans.length > 0 && (
              <div className="alert-box" style={{ background: 'var(--warning-light)', border: '1px solid var(--warning-border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span>📡 <strong>{offlineScans.length}</strong> offline gate scan(s) queued locally waiting for sync.</span>
                <button type="button" className="btn-primary" onClick={syncOfflineScans}>Sync Now</button>
              </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 360px), 1fr))', gap: '18px', alignItems: 'start' }}>
              {/* Scanner Card */}
              <div className="card" style={{ padding: '18px', borderRadius: '16px', background: 'var(--bg-card)', border: '1px solid var(--border-color)', minWidth: 0, overflow: 'hidden' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', gap: '8px', flexWrap: 'wrap' }}>
                  <h3 style={{ margin: 0, fontSize: '16px' }}>⚡ Paperless Gate Entry Validator</h3>
                  <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn-secondary"
                      title="Open Walk-In Counter QR Standee"
                      style={{ fontSize: '12px', padding: '5px 10px' }}
                      onClick={() => openStandeeQr('WALKIN')}
                    >
                      📱 Walk-In QR
                    </button>
                    <button
                      type="button"
                      className="btn-secondary"
                      title="Open Hoarding Self-Registration QR"
                      style={{ fontSize: '12px', padding: '5px 10px' }}
                      onClick={() => openStandeeQr('HOARDING')}
                    >
                      🪧 Hoarding QR
                    </button>
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 160px), 1fr))', gap: '10px', marginBottom: '12px' }}>
                  <div style={{ minWidth: 0 }}>
                    <label className="form-label" style={{ display: 'block', marginBottom: '5px' }}>Counter / Gate</label>
                    <select className="form-control" style={{ width: '100%' }} value={counterName} onChange={e => setCounterName(e.target.value)}>
                      <option>Main Gate - Counter 1</option>
                      <option>Main Gate - Counter 2</option>
                      <option>VIP Entry Gate</option>
                      <option>Assisted Desk</option>
                      <option>Hall B Entry</option>
                    </select>
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <label className="form-label" style={{ display: 'block', marginBottom: '5px' }}>Scan Action</label>
                    <select className="form-control" style={{ width: '100%' }} value={scanType} onChange={e => setScanType(e.target.value)}>
                      <option value="ENTRY">Entry / Re-Entry</option>
                      <option value="EXIT">Gate Exit</option>
                      <option value="SESSION">Session Scan</option>
                    </select>
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <label className="form-label" style={{ display: 'block', marginBottom: '5px' }}>Group Slot Increment</label>
                    <select className="form-control" style={{ width: '100%' }} value={groupHeadcountInc} onChange={e => setGroupHeadcountInc(Number(e.target.value))}>
                      <option value={1}>+1 (Single Slot)</option>
                      <option value={5}>+5 (Small Group)</option>
                      <option value={10}>+10 (Batch)</option>
                      <option value={20}>+20 (Half Busload)</option>
                      <option value={40}>+40 (Full Busload)</option>
                    </select>
                  </div>
                </div>

                {scanType === 'SESSION' && (
                  <div style={{ marginBottom: '12px' }}>
                    <label className="form-label">Session Name</label>
                    <select className="form-control" value={sessionName} onChange={e => setSessionName(e.target.value)}>
                      {(activeEvent?.sessions || ['Keynote Hall']).map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </div>
                )}

                <QrScannerBox
                  placeholder="Scan QR or enter FC-XXXX / GRP-XXXX / 10-digit mobile"
                  onScan={(code) => handleGateScan(code, false)}
                />

                {scanResult && (
                  <div style={{
                    marginTop: '14px', padding: '14px', borderRadius: '12px',
                    background: !scanResult.ok ? 'var(--danger-light)'
                      : (scanResult.flagStatus === 'VIP_PRIORITY' || scanResult.isGroupPass ? '#fef3c7'
                        : (scanResult.flagStatus === 'DUPLICATE_FLAGGED' ? 'var(--warning-light)' : 'var(--success-light)')),
                    border: '1px solid var(--border-color)'
                  }}>
                    <div style={{ fontWeight: 800, fontSize: '15px' }}>
                      {scanResult.ok
                        ? (scanResult.isGroupPass ? '🚌 ' : (scanResult.flagStatus === 'VIP_PRIORITY' ? '👑 ' : (scanResult.flagStatus === 'DUPLICATE_FLAGGED' ? '⚠️ ' : '✅ ')))
                        : '❌ '}
                      {scanResult.message}
                    </div>
                    {scanResult.visitorSummary && (
                      <div style={{ fontSize: '12px', marginTop: '6px', color: 'var(--text-muted)' }}>
                        Code: <strong>{scanResult.visitorSummary.expressCode}</strong> &bull;
                        Category: <strong>{scanResult.visitorSummary.category}</strong> &bull;
                        Mobile: <strong>{scanResult.visitorSummary.mobileMasked}</strong> &bull;
                        Entries: <strong>{scanResult.visitorSummary.entryCount}</strong>
                      </div>
                    )}
                    {scanResult.groupSummary && (
                      <div style={{ fontSize: '12px', marginTop: '6px', color: '#92400e' }}>
                        Group: <strong>{scanResult.groupSummary.groupCode}</strong> &bull;
                        Slots Used: <strong>{scanResult.groupSummary.usedSlots} / {scanResult.groupSummary.maxSlots}</strong> &bull;
                        Remaining: <strong>{Math.max(0, scanResult.groupSummary.maxSlots - scanResult.groupSummary.usedSlots)}</strong>
                      </div>
                    )}
                    {!scanResult.ok && scanResult.data?.capacityReached && lastScannedPayload && (
                      <button type="button" className="btn-secondary" style={{ marginTop: '8px', fontSize: '12px', borderColor: '#f59e0b' }} onClick={() => handleGateScan(lastScannedPayload, true)}>
                        ⚠️ Supervisor Override: Admit Beyond Group Slot Cap
                      </button>
                    )}
                  </div>
                )}

                {/* Phone-Dead / Last-4 Quick Lookup */}
                <div style={{ marginTop: '16px', paddingTop: '14px', borderTop: '1px solid var(--border-color)' }}>
                  <label className="form-label">Phone Battery Dead? Lookup by Last 4 Mobile Digits / Name / Code</label>
                  <input className="form-control" placeholder="Type 4 digits (e.g. 3210), name, or FC-..." value={lookupQuery} onChange={e => runLookup(e.target.value)} />
                  {lookupLoading && (
                    <div style={{ marginTop: '8px', fontSize: '12px', color: 'var(--text-muted)' }}>Searching visitors...</div>
                  )}
                  {!lookupLoading && lookupSearched && lookupResults.length === 0 && (
                    <div className="alert-box" style={{ marginTop: '8px', fontSize: '12px', background: 'var(--bg-card-subtle)', border: '1px solid var(--border-color)', color: 'var(--text-muted)' }}>
                      No records found matching <strong>"{lookupQuery}"</strong>.
                    </div>
                  )}
                  {!lookupLoading && lookupResults.length > 0 && (
                    <div style={{ marginTop: '8px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                      {lookupResults.map(r => (
                        <div key={r.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 10px', borderRadius: '8px', background: 'var(--bg-card-subtle)', fontSize: '12px' }}>
                          <div>
                            <strong>{r.name}</strong> ({r.expressCode}) &bull; {r.mobileMasked} &bull; {r.category}
                          </div>
                          <button type="button" className="btn-primary" style={{ padding: '4px 10px', fontSize: '11px' }} onClick={() => handleGateScan(r.expressCode)}>
                            Check In
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Assisted Counter Card */}
              <div className="card" style={{ padding: '18px', borderRadius: '16px', background: 'var(--bg-card)', border: '1px solid var(--border-color)', minWidth: 0 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '10px' }}>
                  <h3 title={tx(deskLang, isAdmin && assistedMode === 'PRE_REG' ? 'assistedPreRegDesc' : 'assistedDesc')} style={{ margin: 0, fontSize: '16px', cursor: 'help' }}>
                    {tx(deskLang, isAdmin && assistedMode === 'PRE_REG' ? 'assistedPreRegTitle' : 'assistedTitle')}
                  </h3>
                  <div style={{ display: 'inline-flex', background: 'var(--bg-card-subtle)', border: '1px solid var(--border-color)', borderRadius: '999px', padding: '2px', gap: '2px' }}>
                    {[{ id: 'en', label: 'EN' }, { id: 'kn', label: 'ಕನ್ನಡ' }].map(o => (
                      <button
                        key={o.id}
                        type="button"
                        onClick={() => setDeskLang(o.id)}
                        style={{
                          border: 'none', borderRadius: '999px', padding: '3px 10px', cursor: 'pointer', fontSize: '11px', fontWeight: 700,
                          background: deskLang === o.id ? 'var(--primary)' : 'transparent',
                          color: deskLang === o.id ? '#fff' : 'var(--text-muted)'
                        }}
                      >
                        {o.label}
                      </button>
                    ))}
                  </div>
                </div>

                {isAdmin && (
                  <div style={{ display: 'flex', gap: '6px', marginBottom: '10px', background: 'var(--bg-card-subtle)', padding: '4px', borderRadius: '10px', border: '1px solid var(--border-color)' }}>
                    {[
                      { id: 'WALKIN', label: tx(deskLang, 'assistedModeWalkIn'), color: '#059669' },
                      { id: 'PRE_REG', label: tx(deskLang, 'assistedModePreReg'), color: '#4338ca' }
                    ].map(m => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => { setAssistedMode(m.id); setAssistedMsg(''); }}
                        style={{
                          flex: 1,
                          border: 'none',
                          borderRadius: '8px',
                          padding: '7px 10px',
                          cursor: 'pointer',
                          fontSize: '12.5px',
                          fontWeight: 700,
                          background: assistedMode === m.id ? m.color : 'transparent',
                          color: assistedMode === m.id ? '#ffffff' : 'var(--text-muted)'
                        }}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                )}

                {isAdmin && assistedMode === 'PRE_REG' && (
                  <div style={{ marginBottom: '10px', padding: '8px 10px', borderRadius: '8px', background: '#eef2ff', border: '1px solid #c7d2fe', fontSize: '11.5px', color: '#3730a3' }}>
                    {tx(deskLang, 'assistedPreRegDesc')}
                  </div>
                )}

                {/* Unified Voice-Fill & Visiting Card OCR Bar */}
                <div style={{ marginBottom: '12px' }}>
                  <QuickFillBar
                    lang={deskLang}
                    voice={deskVoice}
                    onCardFill={handleDeskVoiceFill}
                    onClear={clearAssistedForm}
                  />
                </div>

                {assistedMsg && (
                  <div className={`alert-box ${assistedMsg.startsWith('Error') ? 'alert-error' : 'alert-success'}`} style={{ marginBottom: '10px', fontSize: '12px' }}>
                    <div>{assistedMsg}</div>
                    {assistedResult && (
                      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '8px' }}>
                        <button
                          type="button"
                          className="btn-primary"
                          style={{ padding: '5px 12px', fontSize: '11.5px', background: '#16a34a' }}
                          onClick={async () => {
                            try {
                              const passData = await exApi(`/public/pass/${encodeURIComponent(assistedResult.passToken)}`);
                              const catTheme = getCategoryPassTheme(assistedResult.category);
                              const res = await shareColoredPassOnWhatsApp({
                                mobile: assistedResult.mobile,
                                visitorName: assistedResult.name,
                                category: assistedResult.category,
                                expressCode: assistedResult.expressCode,
                                sharePin: assistedResult.sharePin,
                                lang: deskLang,
                                branding: passData?.event?.branding || activeEvent?.branding || { eventName: activeEvent?.name },
                                qrSrc: passData?.qr,
                                badgeText: catTheme.label,
                                theme: catTheme,
                                headline: assistedResult.name,
                                subline: catTheme.label,
                                codeText: `${assistedResult.expressCode}  |  PIN: ${assistedResult.sharePin}`,
                                footerNote: '',
                                filename: `Swagatham-Pass-${assistedResult.category}-${assistedResult.expressCode}.png`
                              });
                              if (res?.status === 'DESKTOP_FALLBACK') {
                                setAssistedMsg(prev => `${prev} • Colored Pass PNG ${res.copiedImage ? 'copied (Ctrl+V in WhatsApp) & ' : ''}downloaded!`);
                              }
                            } catch (e2) {
                              setAssistedMsg('Error sharing pass: ' + e2.message);
                            }
                          }}
                        >
                          {tx(deskLang, 'assistedWhatsappBtn')} ({assistedResult.mobile})
                        </button>
                        <button
                          type="button"
                          className="btn-secondary"
                          style={{ padding: '5px 10px', fontSize: '11.5px' }}
                          onClick={() => navigator.clipboard?.writeText(assistedResult.passUrl)}
                        >
                          🔗 Copy Pass Link
                        </button>
                      </div>
                    )}
                  </div>
                )}

                <form onSubmit={submitAssisted} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  <div className="form-grid">
                    {(() => {
                      const CONSENT_KEYS = new Set(['consent_entry', 'consent_exhibitor', 'consent_updates']);
                      const orderedFields = activeRegForm.fields.filter(f => !CONSENT_KEYS.has(f.key) && f.pages?.[assistedPageKey]?.visible);
                      const hasDistrictAssisted = orderedFields.some(f => f.key === 'district');
                      return orderedFields.map(field => {
                        const req = Boolean(field.pages?.[assistedPageKey]?.required);
                        const key = field.key;
                        if (key === 'name') {
                          return (
                            <div key={key} className="form-group">
                              <label className="form-label" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                                <span>{getFieldLabel(field, deskLang) || tx(deskLang, 'fullName')} *</span>
                                {assistedForm.name.length >= 25 && (
                                  <span style={{ fontSize: '11px', fontWeight: 600, color: assistedForm.name.length >= 35 ? '#b91c1c' : '#64748b' }}>
                                    {assistedForm.name.length}/35
                                  </span>
                                )}
                              </label>
                              <div style={{ display: 'flex', gap: '4px' }}>
                                <input required maxLength={35} className="form-control" placeholder={field.placeholder || tx(deskLang, 'fullNamePh')} value={assistedForm.name} onChange={e => setAssistedForm(p => ({ ...p, name: e.target.value.slice(0, 35) }))} />
                                <ClearBtn visible={Boolean(assistedForm.name)} onClick={() => setAssistedForm(p => ({ ...p, name: '' }))} />
                                {deskVoice.isSupported && (
                                  <button type="button" className="btn-secondary" style={{ padding: '0 9px', flexShrink: 0 }} title="Speak Name" onClick={() => deskVoice.listeningField === 'name' ? deskVoice.stopListening() : deskVoice.startListening('name')}>
                                    {deskVoice.listeningField === 'name' ? '🔴' : '🎤'}
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        }
                        if (key === 'mobile') {
                          return (
                            <div key={key} className="form-group">
                              <label className="form-label">{getFieldLabel(field, deskLang) || tx(deskLang, 'mobileLabel')} *</label>
                              <div style={{ display: 'flex', gap: '4px' }}>
                                <input required maxLength={10} className="form-control" placeholder={field.placeholder || tx(deskLang, 'mobilePh')} value={assistedForm.mobile} onChange={e => setAssistedForm(p => ({ ...p, mobile: e.target.value.replace(/\D/g, '').slice(0, 10) }))} />
                                <ClearBtn visible={Boolean(assistedForm.mobile)} onClick={() => setAssistedForm(p => ({ ...p, mobile: '' }))} />
                                {deskVoice.isSupported && (
                                  <button type="button" className="btn-secondary" style={{ padding: '0 9px', flexShrink: 0 }} title="Speak Mobile" onClick={() => deskVoice.listeningField === 'mobile' ? deskVoice.stopListening() : deskVoice.startListening('mobile')}>
                                    {deskVoice.listeningField === 'mobile' ? '🔴' : '🎤'}
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        }
                        if (key === 'email') {
                          return (
                            <div key={key} className="form-group">
                              <label className="form-label">{getFieldLabel(field, deskLang) || tx(deskLang, 'emailLabel')} {req && <span className="req">*</span>}</label>
                              <div style={{ display: 'flex', gap: '4px' }}>
                                <input required={req} type="email" className="form-control" placeholder={field.placeholder || tx(deskLang, 'emailPh')} value={assistedForm.email} onChange={e => setAssistedForm(p => ({ ...p, email: e.target.value }))} />
                                <ClearBtn visible={Boolean(assistedForm.email)} onClick={() => setAssistedForm(p => ({ ...p, email: '' }))} />
                              </div>
                            </div>
                          );
                        }
                        if (key === 'company') {
                          return (
                            <div key={key} className="form-group">
                              <label className="form-label">{getFieldLabel(field, deskLang) || tx(deskLang, 'companyLabel')} {req && <span className="req">*</span>}</label>
                              <div style={{ display: 'flex', gap: '4px' }}>
                                <input required={req} className="form-control" placeholder={field.placeholder || tx(deskLang, 'companyPh')} value={assistedForm.company} onChange={e => setAssistedForm(p => ({ ...p, company: e.target.value }))} />
                                <ClearBtn visible={Boolean(assistedForm.company)} onClick={() => setAssistedForm(p => ({ ...p, company: '' }))} />
                                {deskVoice.isSupported && (
                                  <button type="button" className="btn-secondary" style={{ padding: '0 9px', flexShrink: 0 }} title="Speak Company" onClick={() => deskVoice.listeningField === 'company' ? deskVoice.stopListening() : deskVoice.startListening('company')}>
                                    {deskVoice.listeningField === 'company' ? '🔴' : '🎤'}
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        }
                        if (key === 'category') {
                          return (
                            <div key={key} className="form-group">
                              <label className="form-label">{getFieldLabel(field, deskLang) || tx(deskLang, 'categoryLabel')} {req && <span className="req">*</span>}</label>
                              <select required={req} className="form-control" value={assistedForm.category} onChange={e => setAssistedForm(p => ({ ...p, category: e.target.value }))}>
                                {(activeEvent?.categories || ['GENERAL', 'FARMER', 'TRADE_BUYER', 'VIP', 'DELEGATE'])
                                  .filter(c => isAdmin || String(c).toUpperCase() !== 'DELEGATE')
                                  .map(c => (
                                    <option key={c} value={c}>{CATEGORY_LABELS_I18N[c]?.[deskLang] || c.replace(/_/g, ' ')}</option>
                                  ))}
                              </select>
                            </div>
                          );
                        }
                        if (key === 'designation') {
                          return (
                            <div key={key} className="form-group">
                              <label className="form-label">{getFieldLabel(field, deskLang) || tx(deskLang, 'designationLabel')} {req && <span className="req">*</span>}</label>
                              <div style={{ display: 'flex', gap: '4px' }}>
                                <input required={req} className="form-control" placeholder={field.placeholder || tx(deskLang, 'designationPh')} value={assistedForm.designation} onChange={e => setAssistedForm(p => ({ ...p, designation: e.target.value }))} />
                                <ClearBtn visible={Boolean(assistedForm.designation)} onClick={() => setAssistedForm(p => ({ ...p, designation: '' }))} />
                              </div>
                            </div>
                          );
                        }
                        if (key === 'district') {
                          return (
                            <DistrictTalukFields
                              key={key}
                              lang={deskLang}
                              district={assistedForm.district}
                              taluk={assistedForm.taluk}
                              showDistrict
                              showTaluk={false}
                              hasDistrictField
                              requireDistrict={req}
                              onChangeDistrict={district => setAssistedForm(p => ({ ...p, district }))}
                              onChangeTaluk={taluk => setAssistedForm(p => ({ ...p, taluk }))}
                            />
                          );
                        }
                        if (key === 'taluk') {
                          return (
                            <DistrictTalukFields
                              key={key}
                              lang={deskLang}
                              district={assistedForm.district}
                              taluk={assistedForm.taluk}
                              showDistrict={false}
                              showTaluk
                              hasDistrictField={hasDistrictAssisted}
                              requireTaluk={req}
                              onChangeDistrict={district => setAssistedForm(p => ({ ...p, district }))}
                              onChangeTaluk={taluk => setAssistedForm(p => ({ ...p, taluk }))}
                            />
                          );
                        }
                        if (!field.builtIn) {
                          return (
                            <DynamicCustomFields
                              key={key}
                              fields={[{ ...field, required: req }]}
                              values={assistedCustomValues}
                              onChange={setAssistedCustomValues}
                              lang={deskLang}
                              compact
                            />
                          );
                        }
                        return null;
                      });
                    })()}
                  </div>
                  <label style={{ display: 'flex', gap: '8px', fontSize: '12px', cursor: 'pointer' }}>
                    <input type="checkbox" checked={assistedForm.consent_entry} onChange={e => setAssistedForm(p => ({ ...p, consent_entry: e.target.checked }))} />
                    <span>{deskLang === 'kn' ? '[ಕಡ್ಡಾಯ] ಸಂದರ್ಶಕರಿಗೆ DPDP ಸೂಚನೆ ತಿಳಿಸಲಾಗಿದೆ ಮತ್ತು ಪ್ರವೇಶ ನೋಂದಣಿಗೆ ಸಮ್ಮತಿಸಿದ್ದಾರೆ' : '[Required] Visitor informed of DPDP Notice & consented to entry registration'}</span>
                  </label>
                  {aExhRule.visible && (
                    <label style={{ display: 'flex', gap: '8px', fontSize: '12px', cursor: 'pointer' }}>
                      <input type="checkbox" checked={assistedForm.consent_exhibitor} onChange={e => setAssistedForm(p => ({ ...p, consent_exhibitor: e.target.checked }))} />
                      <span>{deskLang === 'kn' ? `${aExhRule.required ? '[ಕಡ್ಡಾಯ]' : '[ಐಚ್ಛಿಕ]'} ಪ್ರದರ್ಶಕರ ಸ್ಟಾಲ್ ಸಂಪರ್ಕ ಹಂಚಿಕೆಗೆ ಸಮ್ಮತಿ` : `${aExhRule.required ? '[Required]' : '[Optional]'} Visitor opted in to exhibitor networking`}</span>
                    </label>
                  )}
                  {aUpdRule.visible && (
                    <label style={{ display: 'flex', gap: '8px', fontSize: '12px', cursor: 'pointer' }}>
                      <input type="checkbox" checked={assistedForm.consent_updates} onChange={e => setAssistedForm(p => ({ ...p, consent_updates: e.target.checked }))} />
                      <span>{deskLang === 'kn' ? `${aUpdRule.required ? '[ಕಡ್ಡಾಯ]' : '[ಐಚ್ಛಿಕ]'} ಮುಂದಿನ ಪ್ರದರ್ಶನಗಳ ಮಾಹಿತಿ / ಆಹ್ವಾನಗಳನ್ನು ಪಡೆಯಲು ಸಮ್ಮತಿ` : `${aUpdRule.required ? '[Required]' : '[Optional]'} Visitor opted in to future expo updates`}</span>
                    </label>
                  )}
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    <button
                      type="submit"
                      className="btn-primary"
                      style={{ flex: '1 1 200px', background: isAdmin && assistedMode === 'PRE_REG' ? '#4338ca' : undefined }}
                    >
                      {tx(deskLang, isAdmin && assistedMode === 'PRE_REG' ? 'assistedPreRegBtn' : 'assistedBtn')}
                    </button>
                    <button type="button" className="btn-secondary" style={{ color: '#b91c1c', borderColor: '#fecaca', background: '#fef2f2' }} onClick={clearAssistedForm}>
                      {tx(deskLang, 'clearFormBtn')}
                    </button>
                  </div>
                </form>
              </div>
            </div>

            {/* Live Gate Feed */}
            <div style={{ background: 'var(--bg-card)', borderRadius: '16px', padding: '18px', border: '1px solid var(--border-color)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', gap: '8px', flexWrap: 'wrap' }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: '16px' }}>📡 Live Gate Activity Feed</h3>
                  <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>Real-time verified entry &amp; group delegation check-in stream</div>
                </div>
                <button type="button" className="btn-secondary" style={{ fontSize: '12px' }} onClick={loadGateFeed}>↻ Refresh</button>
              </div>
              <div style={{ overflowX: 'auto' }}>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Time (IST)</th>
                      <th>Code</th>
                      <th>Visitor</th>
                      <th>Category</th>
                      <th>Counter / Type</th>
                      <th>Status Flag</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentEntries.map(r => {
                      const catTheme = getCategoryPassTheme(r.category);
                      return (
                        <tr key={r.id}>
                          <td style={{ whiteSpace: 'nowrap', color: 'var(--text-muted)', fontSize: '12px' }}>{formatIstShort(r.scanned_at)}</td>
                          <td style={{ whiteSpace: 'nowrap' }}><code>{r.express_code}</code></td>
                          <td>
                            <strong>{r.name}</strong>{' '}
                            <span style={{ color: 'var(--text-muted)', fontSize: '11.5px', marginLeft: '4px' }}>{r.company || r.mobile_masked}</span>
                          </td>
                          <td style={{ whiteSpace: 'nowrap' }}>
                            <span className="badge" style={{ background: catTheme.badgeBg, color: catTheme.badgeText, border: `1px solid ${catTheme.ring}` }}>
                              {String(r.category || '').replace(/_/g, ' ')}
                            </span>
                          </td>
                          <td style={{ fontSize: '12.5px' }}>{r.counter_name} ({r.scan_type}{r.session_name ? `: ${r.session_name}` : ''})</td>
                          <td style={{ whiteSpace: 'nowrap' }}>
                            <span className={`badge ${r.flag_status === 'DUPLICATE_FLAGGED' ? 'badge-pending' : (r.flag_status === 'VIP_PRIORITY' ? 'badge-inside' : 'badge-approved')}`}>
                              {String(r.flag_status || '').replace(/_/g, ' ')}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                    {recentEntries.length === 0 && <tr><td colSpan={6} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>No gate scans recorded yet.</td></tr>}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ================= VIP & GROUP DELEGATION DESK ================= */}
        {tab === 'vip' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
            {/* Group QR Creation & Slot-Counter Table (30-40 Capacity) */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))', gap: '18px' }}>
              <div style={{ background: 'var(--bg-card)', borderRadius: '16px', padding: '18px', border: '1px solid var(--border-color)' }}>
                <h3
                  title="For Ministers, Dignitaries, PAs, Busloads & Community Delegations. Each scan increments the slot counter instead of rejecting repeat scans."
                  style={{ margin: '0 0 10px', fontSize: '16px', cursor: 'help' }}
                >
                  🚌 Issue Group / Delegation QR <span style={{ fontSize: '12px', color: 'var(--text-muted)', fontWeight: 500 }}>(30–40)</span>
                </h3>
                {groupMsg && <div className={`alert-box ${groupMsg.startsWith('Error') ? 'alert-error' : 'alert-success'}`} style={{ marginBottom: '10px', fontSize: '12px' }}>{groupMsg}</div>}
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setGroupMsg('');
                    const mobCheck = validateIndianMobileClient(newGroupForm.coordinator_mobile, { required: false });
                    if (mobCheck.error) {
                      setGroupMsg('Error: ' + mobCheck.error);
                      return;
                    }
                    try {
                      const res = await exApi('/admin/group-passes', {
                        method: 'POST',
                        body: JSON.stringify({ ...newGroupForm, coordinator_mobile: mobCheck.mobile, event_id: activeEvent?.id })
                      });
                      setGroupMsg(`Created Group QR ${res.groupCode} (${res.maxSlots} slots). Share link copied!`);
                      navigator.clipboard?.writeText(res.groupUrl);
                      setNewGroupForm({ group_name: '', coordinator_name: '', coordinator_mobile: '', category: 'MINISTER_VIP_DELEGATION', max_slots: 40, notes: '' });
                      loadVipGuests();
                    } catch (err) {
                      setGroupMsg('Error: ' + err.message);
                    }
                  }}
                  style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}
                >
                  <input required className="form-control" placeholder="Delegation / Group Name (e.g. Hon. Minister Escort)" value={newGroupForm.group_name} onChange={e => setNewGroupForm(p => ({ ...p, group_name: e.target.value }))} />
                  <div className="form-grid">
                    <input className="form-control" placeholder="PA / Coordinator Name" value={newGroupForm.coordinator_name} onChange={e => setNewGroupForm(p => ({ ...p, coordinator_name: e.target.value }))} />
                    <input maxLength={10} className="form-control" placeholder="Coordinator Mobile" value={newGroupForm.coordinator_mobile} onChange={e => setNewGroupForm(p => ({ ...p, coordinator_mobile: e.target.value.replace(/\D/g, '').slice(0, 10) }))} />
                    <select className="form-control" value={newGroupForm.category} onChange={e => setNewGroupForm(p => ({ ...p, category: e.target.value }))}>
                      <option value="MINISTER_VIP_DELEGATION">MINISTER / VIP DELEGATION</option>
                      <option value="OFFICIAL_DELEGATION">OFFICIAL DELEGATION</option>
                      <option value="BUSLOAD">BUSLOAD / FARMER GROUP</option>
                      <option value="COMMUNITY_DISTRICT">COMMUNITY / DISTRICT</option>
                    </select>
                    <input required type="number" min={2} max={500} className="form-control" title="Slot Capacity" value={newGroupForm.max_slots} onChange={e => setNewGroupForm(p => ({ ...p, max_slots: Number(e.target.value) }))} />
                  </div>
                  <button type="submit" className="btn-primary">🎟️ Generate &amp; Copy Group QR Link</button>
                </form>
              </div>

              <div style={{ background: 'var(--bg-card)', borderRadius: '16px', padding: '18px', border: '1px solid var(--border-color)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                  <h3 style={{ margin: 0, fontSize: '16px' }}>Active Group QRs ({groupPasses.length})</h3>
                  <button type="button" className="btn-secondary" style={{ fontSize: '12px' }} onClick={loadVipGuests}>↻ Refresh</button>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', maxHeight: '280px', overflowY: 'auto' }}>
                  {groupPasses.map(gp => (
                    <div key={gp.id} style={{ padding: '10px 12px', borderRadius: '10px', background: 'var(--bg-card-subtle)', border: '1px solid var(--border-color)', fontSize: '12px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                        <div>
                          <strong>{gp.group_name}</strong> (<code>{gp.group_code}</code>)
                          <div style={{ color: 'var(--text-muted)', fontSize: '11px' }}>
                            {gp.category} &bull; PA: {gp.coordinator_name || '-'} &bull; Slots: <strong>{gp.used_slots}/{gp.max_slots}</strong>
                          </div>
                        </div>
                        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                          <a
                            href={buildGroupWhatsAppShareUrl({
                              eventName: activeEvent?.name,
                              groupName: gp.group_name,
                              groupCode: gp.group_code,
                              category: gp.category,
                              maxSlots: gp.max_slots,
                              groupUrl: gp.groupUrl
                            })}
                            target="_blank"
                            rel="noreferrer"
                            className="btn-primary"
                            style={{ padding: '4px 8px', fontSize: '11px', background: '#16a34a', textDecoration: 'none' }}
                          >
                            💬 WhatsApp
                          </a>
                          <a
                            href={gp.groupUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="btn-secondary"
                            style={{ padding: '4px 8px', fontSize: '11px', textDecoration: 'none' }}
                          >
                            ↗ Open PA Pass
                          </a>
                          <button
                            type="button"
                            className="btn-secondary"
                            style={{ padding: '4px 8px', fontSize: '11px' }}
                            onClick={() => {
                              navigator.clipboard?.writeText(gp.groupUrl);
                              setCopiedGroupId(gp.id);
                              setTimeout(() => setCopiedGroupId(prev => prev === gp.id ? null : prev), 2000);
                            }}
                          >
                            {copiedGroupId === gp.id ? '✅ Copied' : '🔗 Copy'}
                          </button>
                          <button type="button" className="btn-primary" style={{ padding: '4px 10px', fontSize: '11px' }} onClick={() => handleGateScan(gp.group_code)}>
                            +1 Admit
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                  {groupPasses.length === 0 && <p style={{ fontSize: '12px', color: 'var(--text-muted)' }}>No Group QRs issued yet.</p>}
                </div>
              </div>
            </div>

            <div style={{ background: 'var(--bg-card)', borderRadius: '16px', padding: '20px', border: '1px solid var(--border-color)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
                <div>
                  <h3 style={{ margin: 0 }}>👑 Individual VIP &amp; Dignitary Roster</h3>
                  <p style={{ margin: '4px 0 0', fontSize: '12px', color: 'var(--text-muted)' }}>Priority paperless reception for VIPs &amp; Keynote Speakers</p>
                </div>
              </div>
              <div style={{ overflowX: 'auto' }}>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Code</th>
                      <th>VIP Name</th>
                      <th>Company / Title</th>
                      <th>Category</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {vipGuests.map(g => (
                      <tr key={g.id}>
                        <td><code>{g.express_code}</code></td>
                        <td><strong>{g.name}</strong><div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{g.mobile_masked}</div></td>
                        <td>
                          {g.company || '-'} {g.designation ? `(${g.designation})` : ''}
                          {(g.taluk || g.district) && <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{[g.taluk, g.district].filter(Boolean).join(', ')}</div>}
                        </td>
                        <td><span className="badge badge-pending">{g.category}</span></td>
                        <td>{g.entry_status} ({g.entry_count}x)</td>
                        <td>
                          <button type="button" className="btn-primary" style={{ padding: '5px 12px', fontSize: '12px' }} onClick={() => handleGateScan(g.express_code)}>
                            👑 Priority Check-In
                          </button>
                        </td>
                      </tr>
                    ))}
                    {vipGuests.length === 0 && <tr><td colSpan={6} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>No individual VIPs registered yet.</td></tr>}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ================= EXHIBITOR STALL LEAD HUB ================= */}
        {tab === 'exhibitor' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 320px), 1fr))', gap: '18px' }}>
              {/* Stall Reverse Connect QR */}
              <div style={{ background: 'var(--bg-card)', borderRadius: '16px', padding: '18px', border: '1px solid var(--border-color)', textAlign: 'center' }}>
                <h3 style={{ margin: '0 0 6px', fontSize: '16px' }}>📱 Reverse Connect Stall QR</h3>
                <p style={{ margin: '0 0 12px', fontSize: '12px', color: 'var(--text-muted)' }}>
                  Display this on your booth tablet/screen. Visitors scan it to share selected contact fields with explicit DPDP consent.
                </p>
                {exProfile?.stallQr && (
                  <BrandedQrCard
                    branding={exProfile.branding || { eventName: exProfile.event_name }}
                    qrSrc={exProfile.stallQr}
                    category="EXHIBITOR"
                    badgeText="EXHIBITOR STALL CONNECT"
                    headline={exProfile.company_name}
                    subline={`Stall ${exProfile.stall_number || '-'} • Rep: ${exProfile.name}`}
                    accentColor="#4f46e5"
                  />
                )}
                <div style={{ display: 'flex', gap: '8px', justifyContent: 'center', marginTop: '12px', flexWrap: 'wrap' }}>
                  <button type="button" className="btn-primary" onClick={() => setFullScreenStallQr(true)}>🖥️ Booth Full-Screen QR</button>
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => downloadBrandedQrPng({
                      branding: exProfile?.branding || { eventName: exProfile?.event_name },
                      qrSrc: exProfile?.stallQr,
                      category: 'EXHIBITOR',
                      badgeText: 'EXHIBITOR STALL CONNECT',
                      headline: exProfile?.company_name,
                      subline: `Stall ${exProfile?.stall_number || '-'} • Scan to Share Contact with DPDP Consent`,
                      codeText: `STALL ${exProfile?.stall_number || ''}`,
                      filename: `Stall-${exProfile?.stall_number || 'QR'}.png`
                    })}
                  >
                    ⬇️ Download Stall PNG
                  </button>
                  {exProfile?.stallUrl && (
                    <button type="button" className="btn-secondary" onClick={() => navigator.clipboard?.writeText(exProfile.stallUrl)}>🔗 Copy Link</button>
                  )}
                </div>
              </div>

              {/* Exhibitor Scan Visitor Pass + Share PIN */}
              <div style={{ background: 'var(--bg-card)', borderRadius: '16px', padding: '18px', border: '1px solid var(--border-color)' }}>
                <h3 style={{ margin: '0 0 6px', fontSize: '16px' }}>📷 Scan Visitor Smart Pass (DPDP PIN Verified)</h3>
                <p style={{ margin: '0 0 12px', fontSize: '12px', color: 'var(--text-muted)' }}>
                  Enter the visitor's 4-digit <strong>Stall Share PIN</strong> shown on their phone pass before scanning to confirm explicit DPDP consent.
                </p>
                <div className="form-group" style={{ marginBottom: '10px' }}>
                  <label className="form-label">Visitor's 4-Digit Share PIN (from their Digital Pass)</label>
                  <input maxLength={4} className="form-control" style={{ maxWidth: '180px', fontFamily: 'var(--font-mono)', fontSize: '18px', letterSpacing: '4px' }} placeholder="1234" value={exhibitorScanPin} onChange={e => setExhibitorScanPin(e.target.value.replace(/\D/g, '').slice(0, 4))} />
                </div>
                <QrScannerBox
                  placeholder="Scan visitor QR or enter Express Code (FC-...)"
                  buttonLabel="Capture Consented Lead"
                  onScan={(code) => submitExhibitorScan(code)}
                />
                {pendingVisitorCode && (
                  <div style={{ marginTop: '8px', fontSize: '12px', color: 'var(--text-muted)' }}>
                    Last scanned: <code>{pendingVisitorCode}</code> — if PIN was missing, enter it above and click Capture again.
                  </div>
                )}
                {exScanMsg && <div className={`alert-box ${exScanMsg.startsWith('Notice') ? 'alert-error' : 'alert-success'}`} style={{ marginTop: '12px', fontSize: '12px' }}>{exScanMsg}</div>}
              </div>
            </div>

            {/* Exhibitor Isolated Leads Table */}
            <div style={{ background: 'var(--bg-card)', borderRadius: '16px', padding: '18px', border: '1px solid var(--border-color)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', flexWrap: 'wrap', gap: '8px' }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: '16px' }}>📋 My Stall's Consented Leads ({exLeads.length})</h3>
                  <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Strictly isolated to your stall. Leads withdrawn by visitors under DPDP are automatically redacted.</div>
                </div>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button type="button" className="btn-secondary" onClick={loadExhibitorData}>↻ Refresh</button>
                  <button type="button" className="btn-primary" onClick={() => downloadAuthenticatedFile('/exhibitor/leads/export', `stall-leads-${exProfile?.stall_number || 'export'}.csv`)}>
                    ⬇️ Export My Leads (CSV)
                  </button>
                </div>
              </div>
              <div style={{ overflowX: 'auto' }}>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Visitor</th>
                      <th>Contact (Consented Only)</th>
                      <th>Company</th>
                      <th>Mode</th>
                      <th>Status</th>
                      <th>Notes</th>
                    </tr>
                  </thead>
                  <tbody>
                    {exLeads.map(l => (
                      <tr key={l.id}>
                        <td><strong>{l.name}</strong><div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{l.express_code || ''}</div></td>
                        <td>{l.mobile || '-'}<div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{l.email || ''}</div></td>
                        <td>
                          {l.company || '-'} {l.designation ? `• ${l.designation}` : ''}
                          {(l.taluk || l.district) && <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{[l.taluk, l.district].filter(Boolean).join(', ')}</div>}
                        </td>
                        <td><span style={{ fontSize: '11px' }}>{l.capture_mode}</span></td>
                        <td>
                          {l.lead_status === 'CONSENT_WITHDRAWN' ? (
                            <span className="badge badge-rejected">DPDP WITHDRAWN</span>
                          ) : (
                            <select className="form-control" style={{ padding: '4px 8px', fontSize: '12px' }} value={l.lead_status} onChange={e => updateLead(l.id, { lead_status: e.target.value })}>
                              <option value="NEW">NEW</option>
                              <option value="CONTACTED">CONTACTED</option>
                              <option value="QUALIFIED">QUALIFIED</option>
                            </select>
                          )}
                        </td>
                        <td>
                          {l.lead_status !== 'CONSENT_WITHDRAWN' && (
                            <input
                              className="form-control"
                              style={{ padding: '4px 8px', fontSize: '12px', minWidth: '160px' }}
                              defaultValue={l.notes || ''}
                              placeholder="Follow-up notes..."
                              onBlur={e => { if (e.target.value !== (l.notes || '')) updateLead(l.id, { notes: e.target.value }); }}
                            />
                          )}
                        </td>
                      </tr>
                    ))}
                    {exLeads.length === 0 && <tr><td colSpan={6} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>No leads captured yet.</td></tr>}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ================= EVENT ANALYTICS & REPORTING ================= */}
        {tab === 'analytics' && !analytics && (
          <div style={{ background: 'var(--bg-card)', padding: '24px', borderRadius: '16px', border: '1px solid var(--border-color)', textAlign: 'center' }}>
            {analyticsError ? (
              <div className="alert-box alert-error">{analyticsError}</div>
            ) : (
              <div style={{ color: 'var(--text-muted)', fontSize: '14px' }}>Loading live event analytics...</div>
            )}
          </div>
        )}
        {tab === 'analytics' && analytics && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 170px), 1fr))', gap: '12px' }}>
              {[
                { label: 'Total Registrations', val: analytics.summary.totalRegistrations, color: '#3b82f6' },
                { label: 'Active (Non-Erased)', val: analytics.summary.activeRegistrations ?? analytics.summary.totalRegistrations, color: '#2563eb' },
                { label: 'Currently Inside', val: analytics.summary.currentlyInside, color: '#0ea5e9' },
                { label: 'Verified Footfall (Ind + Grp)', val: analytics.summary.totalVerifiedFootfall ?? analytics.summary.totalScans, color: '#059669' },
                { label: 'Unique Individual Entries', val: analytics.summary.uniqueEntries, color: '#10b981' },
                { label: 'VIP & Speakers Roster', val: analytics.summary.vipAndSpeakerTotal ?? analytics.summary.vipTotal, color: '#d97706' },
                { label: 'Group QR Check-Ins', val: `${analytics.summary.totalGroupCheckins || 0} / ${analytics.summary.totalAllocatedSlots || 0}`, color: '#f59e0b' },
                { label: 'Reg → Entry Conversion', val: `${analytics.summary.conversionRate}%`, color: '#8b5cf6' },
                { label: 'Peak Hour (IST)', val: analytics.peakHour ? `${analytics.peakHour.hour_slot.slice(11)} (${analytics.peakHour.count})` : '-', color: '#ec4899' },
                { label: 'Peak Minute (IST)', val: analytics.peakMinute ? `${analytics.peakMinute.minute_slot.slice(0, 5)} (${analytics.peakMinute.count})` : '-', color: '#6366f1' },
                { label: 'CCTV Total IN (Est.)', val: analytics.cctvFootfall?.totals?.totalIn ?? 0, color: '#0284c7' },
                { label: 'CCTV Est. Inside', val: analytics.cctvFootfall?.totals?.estimatedInside ?? 0, color: '#0891b2' },
                { label: 'DPDP Erasures / Open Grv', val: `${analytics.dpdpStats.erasedVisitors} / ${analytics.dpdpStats.openGrievances}`, color: '#0f172a' }
              ].map(k => (
                <div key={k.label} style={{ background: 'var(--bg-card)', padding: '14px 16px', borderRadius: '14px', border: '1px solid var(--border-color)', borderTop: `4px solid ${k.color}` }}>
                  <div style={{ fontSize: '11px', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase' }}>{k.label}</div>
                  <div style={{ fontSize: '20px', fontWeight: 900, marginTop: '4px' }}>{k.val}</div>
                </div>
              ))}
            </div>

            {/* Registration Channel Reconciliation Strip */}
            <div style={{ background: 'var(--bg-card)', padding: '12px 16px', borderRadius: '12px', border: '1px solid var(--border-color)', display: 'flex', flexWrap: 'wrap', gap: '16px', alignItems: 'center', fontSize: '12.5px' }}>
              <strong>Registration Breakdown:</strong>
              <span>Pre-Reg: <strong>{analytics.summary.preRegistrations || 0}</strong></span>
              <span>Walk-In: <strong>{analytics.summary.walkinRegistrations || 0}</strong></span>
              <span>Assisted: <strong>{analytics.summary.assistedRegistrations || 0}</strong></span>
              <span>VIP Invite: <strong>{analytics.summary.vipInviteRegistrations || 0}</strong></span>
              <span>Total: <strong>{(analytics.summary.preRegistrations || 0) + (analytics.summary.walkinRegistrations || 0) + (analytics.summary.assistedRegistrations || 0) + (analytics.summary.vipInviteRegistrations || 0)}</strong> (Ind. Scans: <strong>{analytics.summary.totalScans || 0}</strong>)</span>
            </div>

            {/* Category Registration Status Strip */}
            <div style={{ background: 'var(--bg-card)', padding: '14px 16px', borderRadius: '12px', border: '1px solid var(--border-color)', display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                <strong style={{ fontSize: '13px' }}>Registered by Category (Status)</strong>
                <span style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>Total: {analytics.summary.totalRegistrations} registered</span>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                {(analytics.byCategory || []).length === 0 ? (
                  <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>No categories configured.</span>
                ) : (
                  (analytics.byCategory || []).map(c => {
                    const palette = {
                      GENERAL: { bg: '#eff6ff', border: '#bfdbfe', text: '#1d4ed8', dot: '#3b82f6' },
                      TRADE_BUYER: { bg: '#ecfdf5', border: '#a7f3d0', text: '#047857', dot: '#10b981' },
                      VIP: { bg: '#fffbeb', border: '#fde68a', text: '#b45309', dot: '#f59e0b' },
                      SPEAKER: { bg: '#f5f3ff', border: '#ddd6fe', text: '#6d28d9', dot: '#8b5cf6' },
                      MEDIA: { bg: '#fdf2f8', border: '#fbcfe8', text: '#be185d', dot: '#ec4899' },
                      DELEGATE: { bg: '#f0fdfa', border: '#99f6e4', text: '#0f766e', dot: '#14b8a6' }
                    }[String(c.category || '').toUpperCase()] || { bg: '#f1f5f9', border: '#cbd5e1', text: '#334155', dot: '#64748b' };
                    const label = String(c.category || 'GENERAL')
                      .replace(/_/g, ' ')
                      .toLowerCase()
                      .replace(/\b\w/g, ch => ch.toUpperCase())
                      .replace(/\bVip\b/g, 'VIP');
                    return (
                      <div
                        key={c.category}
                        title={`${label}: ${c.registered} registered, ${c.active ?? c.registered} active, ${c.entered} entered`}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '8px',
                          padding: '6px 12px',
                          borderRadius: '999px',
                          background: palette.bg,
                          border: `1px solid ${palette.border}`,
                          color: palette.text,
                          fontSize: '12px',
                          fontWeight: 600
                        }}
                      >
                        <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: palette.dot, flexShrink: 0 }} />
                        <span>{label}</span>
                        <span style={{
                          background: '#ffffff',
                          color: palette.text,
                          border: `1px solid ${palette.border}`,
                          borderRadius: '999px',
                          padding: '1px 8px',
                          fontSize: '12px',
                          fontWeight: 800,
                          lineHeight: 1.4
                        }}>
                          {c.registered}
                        </span>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Minute-by-Minute Live Pulse & Hourly Peak Chart */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))', gap: '18px' }}>
              <div style={{ background: 'var(--bg-card)', padding: '18px', borderRadius: '16px', border: '1px solid var(--border-color)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                  <h3 style={{ margin: 0, fontSize: '15px' }}>⏱️ Minute-by-Minute Live Footfall (IST)</h3>
                  <button type="button" className="btn-secondary" style={{ fontSize: '11px', padding: '4px 8px' }} onClick={loadAnalytics}>↻ Refresh</button>
                </div>
                {(!analytics.minuteFootfall || analytics.minuteFootfall.length === 0) ? (
                  <p style={{ fontSize: '12px', color: 'var(--text-muted)' }}>No entry scans recorded yet.</p>
                ) : (
                  <div style={{ display: 'flex', alignItems: 'flex-end', gap: '4px', height: '130px', paddingTop: '14px', overflowX: 'auto' }}>
                    {(() => {
                      const maxM = Math.max(1, ...analytics.minuteFootfall.map(m => m.count));
                      return analytics.minuteFootfall.map(m => (
                        <div key={m.minute_slot} title={`${m.minute_slot}: ${m.count} entries`} style={{ flex: '1 0 18px', display: 'flex', flexDirection: 'column', alignItems: 'center', height: '100%', justifyContent: 'flex-end' }}>
                          <span style={{ fontSize: '9px', fontWeight: 700 }}>{m.count}</span>
                          <div style={{ width: '100%', maxWidth: '22px', height: `${Math.max(8, (m.count / maxM) * 90)}px`, background: '#6366f1', borderRadius: '4px 4px 0 0' }} />
                          <span style={{ fontSize: '9px', color: 'var(--text-muted)', marginTop: '3px', writingMode: 'vertical-rl' }}>{m.minute_slot.slice(0, 5)}</span>
                        </div>
                      ));
                    })()}
                  </div>
                )}
              </div>

              <div style={{ background: 'var(--bg-card)', padding: '18px', borderRadius: '16px', border: '1px solid var(--border-color)' }}>
                <h3 style={{ margin: '0 0 10px', fontSize: '15px' }}>📈 Hourly Footfall &amp; Peak-Hour View (IST)</h3>
                {(!analytics.hourlyFootfall || analytics.hourlyFootfall.length === 0) ? (
                  <p style={{ fontSize: '12px', color: 'var(--text-muted)' }}>No hourly data yet.</p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '170px', overflowY: 'auto' }}>
                    {(() => {
                      const maxH = Math.max(1, ...analytics.hourlyFootfall.map(h => h.count));
                      return analytics.hourlyFootfall.map(h => (
                        <div key={h.hour_slot}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', marginBottom: '2px' }}>
                            <span><code>{h.hour_slot}</code></span>
                            <strong>{h.count} entries</strong>
                          </div>
                          <div style={{ height: '8px', background: 'var(--bg-card-subtle)', borderRadius: '999px', overflow: 'hidden' }}>
                            <div style={{ width: `${(h.count / maxH) * 100}%`, height: '100%', background: analytics.peakHour?.hour_slot === h.hour_slot ? '#ec4899' : '#10b981' }} />
                          </div>
                        </div>
                      ));
                    })()}
                  </div>
                )}
              </div>
            </div>

            {/* 3-Day Daily Footfall Breakdown */}
            <div style={{ background: 'var(--bg-card)', padding: '18px', borderRadius: '16px', border: '1px solid var(--border-color)' }}>
              <h3 style={{ margin: '0 0 10px', fontSize: '15px' }}>📅 Multi-Day Attendance Breakdown (3-Day Event Continuity)</h3>
              <div style={{ overflowX: 'auto' }}>
                <table className="data-table">
                <thead><tr><th>Event Date (IST)</th><th>Unique QR Visitors</th><th>Group QR Headcount</th><th>Total Verified Entries (incl. Re-entries)</th></tr></thead>
                <tbody>
                  {(analytics.dailyFootfall || []).map(d => (
                    <tr key={d.day}>
                      <td><strong>{d.day}</strong></td>
                      <td>{d.unique_visitors}</td>
                      <td>{d.group_headcount || 0}</td>
                      <td><strong>{d.total_entries}</strong></td>
                    </tr>
                  ))}
                  {(!analytics.dailyFootfall || analytics.dailyFootfall.length === 0) && (
                    <tr><td colSpan={4} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>No multi-day scans yet.</td></tr>
                  )}
                </tbody>
              </table>
              </div>
            </div>

            {/* On-Premise CCTV Footfall Counter (Live Telemetry — Separate from Verified QR) */}
            {(() => {
              const cctv = analytics.cctvFootfall || {
                totals: { totalIn: 0, totalOut: 0, estimatedInside: 0, cameraCount: 0, readingCount: 0, latestReadingAt: null, verifiedQrFootfall: 0, varianceVsQr: 0 },
                byCamera: [],
                hourly: [],
                daily: [],
                recentLogs: []
              };
              const maxCctvHour = Math.max(1, ...(cctv.hourly || []).map(h => h.in_count));
              const ingestUrl = `${window.location.origin}/api/exhibition/cctv/footfall`;
              const sampleCurl = `curl -X POST "${ingestUrl}" \\\n  -H "Content-Type: application/json" \\\n  -H "X-API-Key: ${cctvNewKey || 'YOUR_CCTV_API_KEY'}" \\\n  -d '{"camera_id":"CAM-GATE-4","camera_name":"Gate 4 Main Entrance","zone":"MAIN_GATE","in_count":14,"out_count":3,"occupancy_estimate":120,"count_mode":"INCREMENTAL"}'`;
              return (
                <div style={{ background: 'var(--bg-card)', padding: '18px', borderRadius: '16px', border: '2px solid #0284c7' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '12px', flexWrap: 'wrap', gap: '8px' }}>
                    <div>
                      <h3 style={{ margin: 0, fontSize: '15px' }}>📹 On-Premise CCTV Footfall Counter (Live Feed)</h3>
                      <p style={{ margin: '2px 0 0', fontSize: '11px', color: 'var(--text-muted)' }}>
                        Automated headcounts pushed via API from your on-premise CCTV/AI counter. Kept separate from Verified QR scans for clean reconciliation.
                      </p>
                    </div>
                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                      <button type="button" className="btn-secondary" style={{ fontSize: '11.5px', padding: '5px 10px' }} onClick={() => setShowCctvSetup(v => !v)}>
                        🔑 {showCctvSetup ? 'Hide API Keys & Setup' : 'API Keys & Setup'}
                      </button>
                      <button type="button" className="btn-secondary" style={{ fontSize: '11.5px', padding: '5px 10px' }} onClick={() => downloadAuthenticatedFile(`/admin/cctv/${activeEvent.id}/export`, `${activeEvent.slug}-cctv-footfall.csv`)}>
                        ⬇️ Export CCTV CSV
                      </button>
                      <button type="button" className="btn-secondary" style={{ fontSize: '11.5px', padding: '5px 10px' }} onClick={loadAnalytics}>
                        ↻ Refresh
                      </button>
                    </div>
                  </div>

                  {/* Summary Strip */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 140px), 1fr))', gap: '10px', marginBottom: '14px' }}>
                    {[
                      { label: 'CCTV Total IN', val: cctv.totals.totalIn, color: '#0284c7' },
                      { label: 'CCTV Total OUT', val: cctv.totals.totalOut, color: '#64748b' },
                      { label: 'Est. Inside', val: cctv.totals.estimatedInside, color: '#0891b2' },
                      { label: 'Verified QR (Ind+Grp)', val: cctv.totals.verifiedQrFootfall, color: '#059669' },
                      { label: 'Variance (CCTV − QR)', val: `${cctv.totals.varianceVsQr >= 0 ? '+' : ''}${cctv.totals.varianceVsQr}`, color: cctv.totals.varianceVsQr === 0 ? '#059669' : '#d97706' },
                      { label: 'Cameras / Readings', val: `${cctv.totals.cameraCount} / ${cctv.totals.readingCount}`, color: '#475569' }
                    ].map(m => (
                      <div key={m.label} style={{ background: 'var(--bg-card-subtle)', borderRadius: '10px', padding: '10px 12px', border: '1px solid var(--border-color)', borderLeft: `3px solid ${m.color}` }}>
                        <div style={{ fontSize: '10.5px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>{m.label}</div>
                        <div style={{ fontSize: '18px', fontWeight: 800, marginTop: '2px' }}>{m.val}</div>
                      </div>
                    ))}
                  </div>

                  {cctv.totals.latestReadingAt && (
                    <div style={{ fontSize: '11.5px', color: 'var(--text-muted)', marginBottom: '12px' }}>
                      Last counter update: <strong>{formatIstShort(cctv.totals.latestReadingAt)}</strong>
                    </div>
                  )}

                  {/* Collapsible API Key Management & Integration Snippet */}
                  {showCctvSetup && (
                    <div style={{ background: 'var(--bg-card-subtle)', border: '1px solid var(--border-color)', borderRadius: '12px', padding: '14px', marginBottom: '14px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                      <div style={{ fontSize: '13px', fontWeight: 700 }}>🔑 CCTV Ingest API Keys &amp; Endpoint Setup</div>
                      {cctvMsg && (
                        <div className={`alert-box ${cctvMsg.startsWith('Error') ? 'alert-error' : 'alert-success'}`} style={{ fontSize: '12px' }}>
                          {cctvMsg}
                        </div>
                      )}
                      {cctvNewKey && (
                        <div style={{ background: '#ecfdf5', border: '1px solid #6ee7b7', borderRadius: '8px', padding: '10px 12px', fontSize: '12px' }}>
                          <div style={{ fontWeight: 700, color: '#065f46', marginBottom: '4px' }}>New API Key (copy now — shown only once):</div>
                          <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                            <code style={{ background: '#ffffff', padding: '4px 8px', borderRadius: '6px', border: '1px solid #a7f3d0', fontSize: '12px', userSelect: 'all' }}>{cctvNewKey}</code>
                            <button type="button" className="btn-secondary" style={{ fontSize: '11px', padding: '4px 8px' }} onClick={() => { navigator.clipboard?.writeText(cctvNewKey); setCctvCopied('key'); setTimeout(() => setCctvCopied(''), 2000); }}>
                              {cctvCopied === 'key' ? '✓ Copied' : 'Copy Key'}
                            </button>
                          </div>
                        </div>
                      )}
                      <form
                        onSubmit={async (e) => {
                          e.preventDefault();
                          setCctvMsg('');
                          setCctvNewKey('');
                          try {
                            const r = await exApi(`/admin/cctv/${activeEvent.id}/keys`, {
                              method: 'POST',
                              body: JSON.stringify({ label: cctvKeyLabel.trim() || 'On-Premise CCTV Counter' })
                            });
                            setCctvNewKey(r.apiKey);
                            setCctvKeyLabel('');
                            setCctvMsg(r.message);
                            loadAnalytics();
                          } catch (err) {
                            setCctvMsg('Error: ' + err.message);
                          }
                        }}
                        style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}
                      >
                        <input
                          className="form-control"
                          placeholder="Key label (e.g. Gate 4 Camera / NVR Script)"
                          value={cctvKeyLabel}
                          onChange={e => setCctvKeyLabel(e.target.value)}
                          style={{ flex: '1 1 240px', maxWidth: '340px' }}
                        />
                        <button type="submit" className="btn-primary" style={{ fontSize: '12px' }}>+ Generate API Key</button>
                      </form>

                      {cctvKeys.length > 0 && (
                        <div style={{ overflowX: 'auto' }}>
                          <table className="data-table">
                            <thead>
                              <tr><th>Label</th><th>Key Prefix</th><th>Status</th><th>Last Used (IST)</th><th>Action</th></tr>
                            </thead>
                            <tbody>
                              {cctvKeys.map(k => (
                                <tr key={k.id}>
                                  <td><strong>{k.label}</strong></td>
                                  <td><code>{k.key_prefix}</code></td>
                                  <td><span className={`badge ${k.active ? 'badge-approved' : 'badge-rejected'}`}>{k.active ? 'ACTIVE' : 'REVOKED'}</span></td>
                                  <td>{k.last_used_at ? formatIstShort(k.last_used_at) : 'Never'}</td>
                                  <td>
                                    {k.active === 1 && (
                                      <button
                                        type="button"
                                        className="btn-secondary"
                                        style={{ padding: '2px 8px', fontSize: '11px', color: '#dc2626', borderColor: '#fecaca', background: '#fef2f2' }}
                                        onClick={async () => {
                                          if (!window.confirm(`Revoke CCTV API key "${k.label}"? Devices using it will stop authenticating immediately.`)) return;
                                          try {
                                            const r = await exApi(`/admin/cctv/keys/${k.id}`, { method: 'DELETE' });
                                            setCctvMsg(r.message);
                                            loadAnalytics();
                                          } catch (err) {
                                            setCctvMsg('Error: ' + err.message);
                                          }
                                        }}
                                      >
                                        Revoke
                                      </button>
                                    )}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}

                      <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
                        <strong>Endpoint:</strong> <code>POST {ingestUrl}</code> &bull; Supports single reading or batch <code>{'{ "readings": [ ... ] }'}</code> (up to 500 per request).<br />
                        <strong>Count modes:</strong> <code>INCREMENTAL</code> (count per window, summed) or <code>CUMULATIVE</code> (running daily total per camera, deduplicated via MAX). Pass optional <code>external_record_id</code> for idempotent retries.
                      </div>
                      <div style={{ position: 'relative' }}>
                        <pre style={{ margin: 0, padding: '10px 12px', background: '#0f172a', color: '#e2e8f0', borderRadius: '8px', fontSize: '11px', overflowX: 'auto', lineHeight: 1.5 }}>{sampleCurl}</pre>
                        <button
                          type="button"
                          className="btn-secondary"
                          style={{ position: 'absolute', top: '6px', right: '6px', fontSize: '10.5px', padding: '3px 8px' }}
                          onClick={() => { navigator.clipboard?.writeText(sampleCurl); setCctvCopied('curl'); setTimeout(() => setCctvCopied(''), 2000); }}
                        >
                          {cctvCopied === 'curl' ? '✓ Copied' : 'Copy cURL'}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Hourly Chart & Camera Breakdown */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 320px), 1fr))', gap: '14px' }}>
                    <div style={{ background: 'var(--bg-card-subtle)', padding: '12px', borderRadius: '12px', border: '1px solid var(--border-color)' }}>
                      <div style={{ fontSize: '12.5px', fontWeight: 700, marginBottom: '8px' }}>Hourly CCTV Footfall (IST)</div>
                      {(!cctv.hourly || cctv.hourly.length === 0) ? (
                        <p style={{ margin: 0, fontSize: '12px', color: 'var(--text-muted)' }}>No CCTV readings received yet. Generate an API key above to connect your on-premise counter.</p>
                      ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '7px', maxHeight: '180px', overflowY: 'auto' }}>
                          {cctv.hourly.map(h => (
                            <div key={h.hour_slot}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11.5px', marginBottom: '2px' }}>
                                <span><code>{h.hour_slot}</code></span>
                                <span><strong>{h.in_count} IN</strong> / {h.out_count} OUT</span>
                              </div>
                              <div style={{ height: '7px', background: '#e2e8f0', borderRadius: '999px', overflow: 'hidden' }}>
                                <div style={{ width: `${(h.in_count / maxCctvHour) * 100}%`, height: '100%', background: '#0284c7' }} />
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div style={{ background: 'var(--bg-card-subtle)', padding: '12px', borderRadius: '12px', border: '1px solid var(--border-color)', overflowX: 'auto' }}>
                      <div style={{ fontSize: '12.5px', fontWeight: 700, marginBottom: '8px' }}>Camera-Wise Breakdown</div>
                      <table className="data-table">
                        <thead>
                          <tr><th>Camera / Zone</th><th>Mode</th><th>IN</th><th>OUT</th><th>Occ.</th><th>Last Seen</th></tr>
                        </thead>
                        <tbody>
                          {(cctv.byCamera || []).map(c => (
                            <tr key={c.camera_id}>
                              <td>
                                <strong>{c.camera_name}</strong>
                                <div style={{ fontSize: '10.5px', color: 'var(--text-muted)' }}><code>{c.camera_id}</code> &bull; {c.zone}</div>
                              </td>
                              <td><span className="badge badge-pending">{c.count_mode}</span></td>
                              <td><strong>{c.total_in}</strong></td>
                              <td>{c.total_out}</td>
                              <td>{c.latest_occupancy ?? '-'}</td>
                              <td style={{ fontSize: '11px', whiteSpace: 'nowrap' }}>{formatIstShort(c.last_seen_at)}</td>
                            </tr>
                          ))}
                          {(!cctv.byCamera || cctv.byCamera.length === 0) && (
                            <tr><td colSpan={6} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>No cameras reporting yet.</td></tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {cctv.recentLogs && cctv.recentLogs.length > 0 && (
                    <details style={{ marginTop: '12px' }}>
                      <summary style={{ cursor: 'pointer', fontSize: '12px', fontWeight: 700, color: 'var(--text-muted)' }}>
                        View Recent CCTV Readings ({Math.min(cctv.recentLogs.length, 40)} latest)
                      </summary>
                      <div style={{ overflowX: 'auto', marginTop: '8px', maxHeight: '220px', overflowY: 'auto' }}>
                        <table className="data-table">
                          <thead>
                            <tr><th>Window Start (IST)</th><th>Camera</th><th>Zone</th><th>Mode</th><th>IN</th><th>OUT</th><th>Occ.</th></tr>
                          </thead>
                          <tbody>
                            {cctv.recentLogs.map(r => (
                              <tr key={r.id}>
                                <td style={{ whiteSpace: 'nowrap', fontSize: '11px' }}>{formatIstShort(r.window_start)}</td>
                                <td><code>{r.camera_id}</code></td>
                                <td>{r.zone}</td>
                                <td>{r.count_mode}</td>
                                <td><strong>{r.in_count}</strong></td>
                                <td>{r.out_count}</td>
                                <td>{r.occupancy_estimate ?? '-'}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </details>
                  )}
                </div>
              );
            })()}

            {/* Multi-Source Footfall Reconciliation (QR vs DFMD vs CCTV/AI vs Wi-Fi) */}
            <div style={{ background: 'var(--bg-card)', padding: '18px', borderRadius: '16px', border: '2px solid #0ea5e9' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', flexWrap: 'wrap', gap: '8px' }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: '15px' }}>🧮 Multi-Source Footfall Reconciliation (QR vs DFMD vs CCTV/AI vs Wi-Fi)</h3>
                  <p style={{ margin: '2px 0 0', fontSize: '11px', color: 'var(--text-muted)' }}>
                    MOM Rule: Record each external indicator separately by time window. Never mix unverified estimates into verified QR unique visitor counts.
                  </p>
                </div>
                <button type="button" className="btn-secondary" onClick={() => downloadAuthenticatedFile(`/admin/reconciliation/${activeEvent.id}/export`, `${activeEvent.slug}-reconciliation.csv`)}>
                  ⬇️ Export Reconciliation CSV
                </button>
              </div>

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await exApi('/admin/reconciliation', { method: 'POST', body: JSON.stringify({ ...reconForm, event_id: activeEvent.id }) });
                  setReconForm(p => ({ ...p, dfmd_count: '', cctv_ai_count: '', wifi_device_count: '', gap_notes: '' }));
                  loadAnalytics();
                }}
                style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 140px), 1fr))', gap: '8px', marginBottom: '12px' }}
              >
                <input type="date" className="form-control" style={{ colorScheme: 'light' }} value={reconForm.window_date} onChange={e => setReconForm(p => ({ ...p, window_date: e.target.value }))} />
                <input required className="form-control" placeholder="Window (e.g. 10:00-11:00)" value={reconForm.window_label} onChange={e => setReconForm(p => ({ ...p, window_label: e.target.value }))} />
                <input type="number" min={0} className="form-control" placeholder="DFMD Count" value={reconForm.dfmd_count} onChange={e => setReconForm(p => ({ ...p, dfmd_count: e.target.value }))} />
                <input type="number" min={0} className="form-control" placeholder="CCTV/AI Count" value={reconForm.cctv_ai_count} onChange={e => setReconForm(p => ({ ...p, cctv_ai_count: e.target.value }))} />
                <input type="number" min={0} className="form-control" placeholder="Wi-Fi Devices" value={reconForm.wifi_device_count} onChange={e => setReconForm(p => ({ ...p, wifi_device_count: e.target.value }))} />
                <input className="form-control" placeholder="Gap / Variance Note" value={reconForm.gap_notes} onChange={e => setReconForm(p => ({ ...p, gap_notes: e.target.value }))} />
                <button type="submit" className="btn-primary">Log Snapshot</button>
              </form>

              <div style={{ overflowX: 'auto' }}>
                <table className="data-table">
                  <thead>
                    <tr><th>Date / Window</th><th>QR Entries (Ind + Grp)</th><th>QR Unique</th><th>DFMD</th><th>CCTV / AI</th><th>Wi-Fi</th><th>Gap Notes</th></tr>
                  </thead>
                  <tbody>
                    {(reconData.logs || []).map(l => (
                      <tr key={l.id}>
                        <td><strong>{l.window_date}</strong> &bull; {l.window_label}</td>
                        <td>{l.qr_verified_entries + l.group_qr_headcount} <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>({l.qr_verified_entries}+{l.group_qr_headcount})</span></td>
                        <td>{l.qr_unique_visitors}</td>
                        <td>{l.dfmd_count ?? '-'}</td>
                        <td>{l.cctv_ai_count ?? '-'}</td>
                        <td>{l.wifi_device_count ?? '-'}</td>
                        <td>{l.gap_notes || '-'}</td>
                      </tr>
                    ))}
                    {(!reconData.logs || reconData.logs.length === 0) && (
                      <tr><td colSpan={7} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>No reconciliation snapshots logged yet.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 320px), 1fr))', gap: '18px' }}>
              <div style={{ background: 'var(--bg-card)', padding: '18px', borderRadius: '16px', border: '1px solid var(--border-color)', minWidth: 0 }}>
                <h3 style={{ margin: '0 0 12px', fontSize: '15px' }}>Category Breakdown</h3>
                {analytics.byCategory.map(c => (
                  <div key={c.category} style={{ marginBottom: '10px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', marginBottom: '4px' }}>
                      <strong>{c.category}</strong>
                      <span>{c.entered} entered / {c.registered} registered</span>
                    </div>
                    <div style={{ height: '8px', background: 'var(--bg-card-subtle)', borderRadius: '999px', overflow: 'hidden' }}>
                      <div style={{ width: `${c.registered ? (c.entered / c.registered) * 100 : 0}%`, height: '100%', background: 'var(--primary)' }} />
                    </div>
                  </div>
                ))}
                {analytics.byCategory.length === 0 && <p style={{ fontSize: '12px', color: 'var(--text-muted)' }}>No registrations yet.</p>}
              </div>

              <div style={{ background: 'var(--bg-card)', padding: '18px', borderRadius: '16px', border: '1px solid var(--border-color)', minWidth: 0 }}>
                <h3 style={{ margin: '0 0 12px', fontSize: '15px' }}>Exhibitor Engagement (Lead Counts Only — DPDP Safe)</h3>
                <div style={{ overflowX: 'auto' }}>
                  <table className="data-table">
                    <thead>
                      <tr><th>Company</th><th>Stall</th><th>Active Leads</th><th>Withdrawn</th></tr>
                    </thead>
                    <tbody>
                      {analytics.exhibitorEngagement.map(ex => (
                        <tr key={ex.id}>
                          <td><strong>{ex.company_name || ex.name}</strong></td>
                          <td>{ex.stall_number || '-'}</td>
                          <td>{ex.active_leads || 0}</td>
                          <td>{ex.withdrawn_leads || 0}</td>
                        </tr>
                      ))}
                      {analytics.exhibitorEngagement.length === 0 && <tr><td colSpan={4} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>No exhibitors configured.</td></tr>}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            <div style={{ background: 'var(--bg-card)', padding: '18px', borderRadius: '16px', border: '1px solid var(--border-color)' }}>
              {(() => {
                const q = visitorSearch.trim().toLowerCase();
                const filteredVisitors = q
                  ? visitorsList.filter(v => [
                      v.express_code,
                      v.name,
                      isSuperAdmin ? v.mobile : v.mobile_masked,
                      isSuperAdmin ? v.email : v.email_masked,
                      v.company,
                      v.designation,
                      v.district,
                      v.taluk,
                      v.category,
                      v.registration_type
                    ].some(val => String(val || '').toLowerCase().includes(q)))
                  : visitorsList;
                return (
                  <>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', flexWrap: 'wrap', gap: '8px' }}>
                      <div>
                        <h3 style={{ margin: 0, fontSize: '15px' }}>
                          {isSuperAdmin
                            ? `Registered Visitors — Full View (Super Admin • ${filteredVisitors.length}${q ? ` of ${visitorsList.length}` : ''} total)`
                            : `Registered Visitors (DPDP Masked View • ${filteredVisitors.length}${q ? ` of ${visitorsList.length}` : ''} total)`}
                        </h3>
                        {isSuperAdmin && (
                          <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px' }}>
                            Unchecking optional DPDP boxes does not hide or delete registrant records. Only DPDP Erasure removes PII.
                          </div>
                        )}
                      </div>
                      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
                        <input
                          type="search"
                          className="form-control"
                          placeholder="Search name, code, mobile, district..."
                          value={visitorSearch}
                          onChange={e => setVisitorSearch(e.target.value)}
                          style={{ width: '230px', padding: '6px 10px', fontSize: '12px' }}
                        />
                        <button type="button" className="btn-secondary" style={{ fontSize: '12px' }} onClick={() => setTab('bulk')}>
                          📥 Bulk Excel Reg
                        </button>
                        <button type="button" className="btn-secondary" style={{ fontSize: '12px' }} onClick={() => downloadAuthenticatedFile(`/admin/events/${activeEvent.id}/export?format=csv`, `${activeEvent.slug}-report.csv`)}>
                          ⬇️ Export Event CSV
                        </button>
                      </div>
                    </div>
                    {resendMsg && <div className={`alert-box ${resendMsg.startsWith('Error') ? 'alert-error' : 'alert-success'}`} style={{ marginBottom: '10px', fontSize: '12px' }}>{resendMsg}</div>}
                    <div style={{ overflowX: 'auto' }}>
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th>Code</th>
                            <th>Name</th>
                            <th>{isSuperAdmin ? 'Mobile / Email' : 'Mobile (Masked)'}</th>
                            <th>Company / Title</th>
                            <th>District / Taluk</th>
                            <th>Type</th>
                            <th>DPDP Opt-Ins</th>
                            <th>Status</th>
                            <th>Ack (WA / Mail)</th>
                            <th>Entries</th>
                            {isAdmin && <th>Actions</th>}
                          </tr>
                        </thead>
                        <tbody>
                          {filteredVisitors.map(v => (
                            <tr key={v.id}>
                              <td><code>{v.express_code}</code></td>
                              <td style={{ overflowWrap: 'anywhere', maxWidth: '180px' }}><strong>{v.name}</strong></td>
                              <td style={{ whiteSpace: 'nowrap' }}>
                                {isSuperAdmin ? (
                                  v.dpdp_erased ? (
                                    <span style={{ color: 'var(--text-muted)' }}>ERASED</span>
                                  ) : (
                                    <div>
                                      <div style={{ fontFamily: 'var(--font-mono)', fontSize: '12px', fontWeight: 600 }}>{v.mobile || v.mobile_masked}</div>
                                      {v.email && <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{v.email}</div>}
                                    </div>
                                  )
                                ) : v.mobile_masked}
                              </td>
                              <td>
                                {v.company || '-'}
                                {v.designation && <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{v.designation}</div>}
                              </td>
                              <td>
                                {[v.taluk, v.district].filter(Boolean).join(', ') || '-'}
                                {v.custom_fields && Object.keys(v.custom_fields).length > 0 && (
                                  <div style={{ fontSize: '10.5px', color: 'var(--text-muted)', marginTop: '2px' }}>
                                    {Object.entries(v.custom_fields)
                                      .filter(([, val]) => val !== '' && val !== null && val !== undefined && val !== false)
                                      .slice(0, 3)
                                      .map(([k, val]) => `${k.replace(/_/g, ' ')}: ${val === true ? 'Yes' : val}`)
                                      .join(' • ')}
                                  </div>
                                )}
                              </td>
                              <td>{v.registration_type} ({v.category})</td>
                              <td style={{ whiteSpace: 'nowrap', fontSize: '10.5px' }}>
                                {v.dpdp_erased ? (
                                  <span style={{ color: 'var(--text-muted)' }}>-</span>
                                ) : (
                                  <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                                    <span className={`badge ${v.consent_exhibitor ? 'badge-approved' : 'badge-pending'}`} title="Exhibitor Stall Lead Sharing">
                                      Leads:{v.consent_exhibitor ? 'ON' : 'OFF'}
                                    </span>
                                    <span className={`badge ${v.consent_updates ? 'badge-approved' : 'badge-pending'}`} title="Future Expo Updates">
                                      Upd:{v.consent_updates ? 'ON' : 'OFF'}
                                    </span>
                                  </div>
                                )}
                              </td>
                              <td><span className={`badge ${v.dpdp_erased ? 'badge-rejected' : 'badge-approved'}`}>{v.dpdp_erased ? 'DPDP ERASED' : v.entry_status}</span></td>
                              <td style={{ whiteSpace: 'nowrap', fontSize: '11px' }}>
                                {v.dpdp_erased ? (
                                  <span style={{ color: 'var(--text-muted)' }}>-</span>
                                ) : (
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexWrap: 'wrap' }}>
                                    <span className={`badge ${v.ack_wa_status === 'FAILED' ? 'badge-rejected' : (v.ack_wa_status === 'SENT' || v.ack_wa_status === 'DELIVERED' || v.ack_wa_status === 'READ' ? 'badge-approved' : 'badge-pending')}`}>
                                      WA:{v.ack_wa_status || 'NONE'}
                                    </span>
                                    {v.ack_email_status && (
                                      <span className={`badge ${v.ack_email_status === 'FAILED' ? 'badge-rejected' : 'badge-approved'}`}>
                                        M:{v.ack_email_status}
                                      </span>
                                    )}
                                    <button
                                      type="button"
                                      className="btn-secondary"
                                      title="Resend ID Card Acknowledgement via MSG91 WhatsApp / Email"
                                      style={{ padding: '2px 6px', fontSize: '10.5px' }}
                                      onClick={async () => {
                                        setResendMsg('');
                                        try {
                                          const r = await exApi(`/admin/visitors/${v.id}/resend-ack`, { method: 'POST', body: JSON.stringify({}) });
                                          setResendMsg(r.message);
                                          loadAnalytics();
                                        } catch (err) {
                                          setResendMsg('Error: ' + err.message);
                                        }
                                      }}
                                    >
                                      ↻ Resend
                                    </button>
                                  </div>
                                )}
                              </td>
                              <td>{v.entry_count}</td>
                              {isAdmin && (
                                <td style={{ whiteSpace: 'nowrap' }}>
                                  <button
                                    type="button"
                                    className="btn-secondary"
                                    title="Permanently delete visitor and linked records"
                                    style={{ padding: '2px 8px', fontSize: '11px', color: '#dc2626', borderColor: '#fecaca', background: '#fef2f2' }}
                                    onClick={async () => {
                                      if (!window.confirm(`Permanently delete visitor "${v.name}" (${v.express_code})?\n\nThis removes their registration, entries, leads, consents, notifications, grievances, and ID card image.`)) return;
                                      setResendMsg('');
                                      try {
                                        const r = await exApi(`/admin/visitors/${v.id}`, { method: 'DELETE' });
                                        setResendMsg(r.message);
                                        loadAnalytics();
                                      } catch (err) {
                                        setResendMsg('Error: ' + err.message);
                                      }
                                    }}
                                  >
                                    Delete
                                  </button>
                                </td>
                              )}
                            </tr>
                          ))}
                          {filteredVisitors.length === 0 && (
                            <tr>
                              <td colSpan={isAdmin ? 11 : 10} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '18px' }}>
                                {q ? 'No visitors match your search.' : 'No registered visitors yet.'}
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </>
                );
              })()}
            </div>
          </div>
        )}

        {/* ================= BULK EXCEL / CSV VISITOR REGISTRATION ================= */}
        {tab === 'bulk' && activeEvent && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={{ background: 'var(--bg-card)', padding: '20px', borderRadius: '16px', border: '1px solid var(--border-color)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px', marginBottom: '14px' }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: '17px' }}>📥 Bulk Visitor Registration (Excel / CSV)</h3>
                  <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '3px' }}>
                    Upload an <strong>.xlsx</strong> or <strong>.csv</strong> sheet to register multiple visitors at once for <strong>{activeEvent.name}</strong>.
                    Every row is validated and duplicate-checked before import.
                  </div>
                </div>
                <button
                  type="button"
                  className="btn-secondary"
                  style={{ fontSize: '12.5px', fontWeight: 700 }}
                  onClick={() => downloadAuthenticatedFile('/admin/visitors/bulk-template', 'swagatham-bulk-visitors-template.xlsx')}
                >
                  ⬇️ Download Excel Template (.xlsx)
                </button>
              </div>

              {bulkMsg && (
                <div className={`alert-box ${bulkMsg.startsWith('Error') ? 'alert-error' : 'alert-success'}`} style={{ marginBottom: '12px', fontSize: '12.5px' }}>
                  {bulkMsg}
                </div>
              )}

              <div className="form-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '12px', marginBottom: '12px' }}>
                <div className="form-group">
                  <label className="form-label">1. Select Excel (.xlsx) or CSV File</label>
                  <input
                    type="file"
                    accept=".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
                    className="form-control"
                    style={{ padding: '7px' }}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      setBulkPreview(null);
                      setBulkResult(null);
                      setBulkMsg('');
                      if (!file) { setBulkFileName(''); setBulkFileBase64(''); return; }
                      if (file.size > 4 * 1024 * 1024) {
                        setBulkMsg('Error: File exceeds 4 MB limit.');
                        setBulkFileName('');
                        setBulkFileBase64('');
                        return;
                      }
                      setBulkFileName(file.name);
                      const reader = new FileReader();
                      reader.onload = () => setBulkFileBase64(String(reader.result || ''));
                      reader.onerror = () => setBulkMsg('Error: Could not read selected file.');
                      reader.readAsDataURL(file);
                    }}
                  />
                  {bulkFileName && <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '3px' }}>Selected: <strong>{bulkFileName}</strong></div>}
                </div>

                <div className="form-group">
                  <label className="form-label">Default Category (if blank in sheet)</label>
                  <select className="form-control" value={bulkDefaultCategory} onChange={e => { setBulkDefaultCategory(e.target.value); setBulkPreview(null); }}>
                    {(activeEvent?.categories || ['GENERAL', 'FARMER', 'TRADE_BUYER', 'VIP', 'SPEAKER', 'MEDIA', 'DELEGATE']).map(c => (
                      <option key={c} value={c}>{CATEGORY_LABELS_I18N[c]?.en || c.replace(/_/g, ' ')}</option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">Registration Mode</label>
                  <select className="form-control" value={bulkRegMode} onChange={e => setBulkRegMode(e.target.value)}>
                    <option value="PRE_REGISTERED">Pre-Registered (Not Checked In Yet)</option>
                    <option value="ASSISTED">Walk-In / Assisted (Check In Immediately)</option>
                    <option value="VIP_INVITE">VIP Invite (Registered)</option>
                  </select>
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', background: 'var(--bg-card-subtle)', padding: '10px 12px', borderRadius: '10px', border: '1px solid var(--border-color)', fontSize: '12px', marginBottom: '12px' }}>
                <div style={{ fontWeight: 700, fontSize: '11.5px', color: 'var(--text-muted)' }}>Defaults when sheet columns are blank (unchecked by default — enable only when explicit consent was obtained):</div>
                <label style={{ display: 'flex', gap: '8px', alignItems: 'center', cursor: 'pointer' }}>
                  <input type="checkbox" checked={bulkConsentExhibitor} onChange={e => { setBulkConsentExhibitor(e.target.checked); setBulkPreview(null); }} />
                  <span>[Optional] Exhibitor Stall Lead Sharing Consent</span>
                </label>
                <label style={{ display: 'flex', gap: '8px', alignItems: 'center', cursor: 'pointer' }}>
                  <input type="checkbox" checked={bulkConsentUpdates} onChange={e => { setBulkConsentUpdates(e.target.checked); setBulkPreview(null); }} />
                  <span>[Optional] Future Expo Updates Consent</span>
                </label>
                <label style={{ display: 'flex', gap: '8px', alignItems: 'center', cursor: 'pointer', marginTop: '2px', paddingTop: '6px', borderTop: '1px dashed var(--border-color)' }}>
                  <input type="checkbox" checked={bulkSendAck} onChange={e => setBulkSendAck(e.target.checked)} />
                  <span>Queue WhatsApp / Email acknowledgements immediately after import (leave unchecked if importing existing/offline lists)</span>
                </label>
              </div>

              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
                <button
                  type="button"
                  className="btn-secondary"
                  disabled={!bulkFileBase64 || bulkBusy}
                  onClick={async () => {
                    setBulkBusy(true);
                    setBulkMsg('');
                    setBulkResult(null);
                    try {
                      const res = await exApi('/admin/visitors/bulk-preview', {
                        method: 'POST',
                        body: JSON.stringify({
                          eventId: activeEvent.id,
                          fileName: bulkFileName,
                          fileBase64: bulkFileBase64,
                          defaultCategory: bulkDefaultCategory,
                          defaultConsentExhibitor: bulkConsentExhibitor,
                          defaultConsentUpdates: bulkConsentUpdates
                        })
                      });
                      setBulkPreview(res);
                      setBulkMsg(`Preview ready: ${res.summary.ready} ready to import, ${res.summary.duplicateDb + res.summary.duplicateFile} duplicate(s), ${res.summary.errors} error(s).`);
                    } catch (err) {
                      setBulkPreview(null);
                      setBulkMsg('Error: ' + err.message);
                    } finally {
                      setBulkBusy(false);
                    }
                  }}
                >
                  {bulkBusy ? 'Processing...' : '🔍 Preview & Validate Sheet'}
                </button>

                <button
                  type="button"
                  className="btn-primary"
                  disabled={!bulkPreview || bulkPreview.summary.ready === 0 || bulkBusy}
                  onClick={async () => {
                    if (!bulkPreview || bulkPreview.summary.ready === 0) return;
                    if (!window.confirm(`Import ${bulkPreview.summary.ready} visitor(s) into "${activeEvent.name}"?\n\nDuplicates (${bulkPreview.summary.duplicateDb + bulkPreview.summary.duplicateFile}) and invalid rows (${bulkPreview.summary.errors}) will be skipped.`)) return;
                    setBulkBusy(true);
                    setBulkMsg('');
                    try {
                      const res = await exApi('/admin/visitors/bulk-import', {
                        method: 'POST',
                        body: JSON.stringify({
                          eventId: activeEvent.id,
                          fileName: bulkFileName,
                          fileBase64: bulkFileBase64,
                          defaultCategory: bulkDefaultCategory,
                          defaultConsentExhibitor: bulkConsentExhibitor,
                          defaultConsentUpdates: bulkConsentUpdates,
                          registrationMode: bulkRegMode,
                          sendAck: bulkSendAck
                        })
                      });
                      setBulkResult(res);
                      setBulkPreview(null);
                      setBulkMsg(`Imported ${res.createdCount} visitor(s) successfully (${res.skippedCount} skipped).`);
                      loadAnalytics();
                    } catch (err) {
                      setBulkMsg('Error: ' + err.message);
                    } finally {
                      setBulkBusy(false);
                    }
                  }}
                >
                  {bulkBusy ? 'Importing...' : `✅ Confirm & Import ${bulkPreview?.summary?.ready || 0} Visitors`}
                </button>
              </div>
            </div>

            {bulkPreview && (
              <div style={{ background: 'var(--bg-card)', padding: '18px', borderRadius: '16px', border: '1px solid var(--border-color)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '12px' }}>
                  <h4 style={{ margin: 0, fontSize: '15px' }}>Validation Preview ({bulkPreview.summary.total} rows)</h4>
                  <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', fontSize: '11.5px' }}>
                    <span className="badge badge-approved">Ready: {bulkPreview.summary.ready}</span>
                    <span className="badge badge-pending">Already in DB: {bulkPreview.summary.duplicateDb}</span>
                    <span className="badge badge-pending">Dup in File: {bulkPreview.summary.duplicateFile}</span>
                    <span className="badge badge-rejected">Errors: {bulkPreview.summary.errors}</span>
                  </div>
                </div>
                <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginBottom: '8px' }}>
                  Detected columns: <code>{bulkPreview.detectedColumns.join(', ')}</code>
                </div>
                <div style={{ overflowX: 'auto', maxHeight: '420px', overflowY: 'auto' }}>
                  <table className="data-table">
                    <thead>
                      <tr><th>Row</th><th>Status</th><th>Name</th><th>Mobile</th><th>Email</th><th>Company / Designation</th><th>District / Taluk</th><th>Category</th><th>Opt-Ins</th><th>Validation Note</th></tr>
                    </thead>
                    <tbody>
                      {bulkPreview.rows.map(r => (
                        <tr key={r.rowNum}>
                          <td>{r.rowNum}</td>
                          <td>
                            <span className={`badge ${r.status === 'READY' ? 'badge-approved' : (r.status === 'ERROR' ? 'badge-rejected' : 'badge-pending')}`}>
                              {r.status}
                            </span>
                          </td>
                          <td><strong>{r.name || '-'}</strong></td>
                          <td style={{ fontFamily: 'var(--font-mono)', fontSize: '12px' }}>{r.mobile || '-'}</td>
                          <td style={{ fontSize: '11.5px' }}>{r.email || '-'}</td>
                          <td style={{ fontSize: '11.5px' }}>{[r.company, r.designation].filter(Boolean).join(' • ') || '-'}</td>
                          <td style={{ fontSize: '11.5px' }}>{[r.taluk, r.district].filter(Boolean).join(', ') || '-'}</td>
                          <td>{r.category}</td>
                          <td style={{ fontSize: '10.5px', whiteSpace: 'nowrap' }}>
                            L:{r.consent_exhibitor ? 'Y' : 'N'} / U:{r.consent_updates ? 'Y' : 'N'}
                          </td>
                          <td style={{ fontSize: '11.5px', color: r.status === 'ERROR' ? '#dc2626' : (r.status === 'READY' ? '#059669' : '#b45309') }}>{r.message}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {bulkResult && (
              <div style={{ background: 'var(--bg-card)', padding: '18px', borderRadius: '16px', border: '1px solid var(--border-color)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '12px' }}>
                  <h4 style={{ margin: 0, fontSize: '15px' }}>Import Summary — {bulkResult.createdCount} Created, {bulkResult.skippedCount} Skipped</h4>
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn-secondary"
                      style={{ fontSize: '12px' }}
                      onClick={() => {
                        const esc = (v) => {
                          const s = v == null ? '' : String(v);
                          return (s.includes(',') || s.includes('"') || s.includes('\n')) ? `"${s.replace(/"/g, '""')}"` : s;
                        };
                        const lines = [['Row', 'Result', 'Express Code', 'Share PIN', 'Name', 'Mobile', 'Email', 'Category', 'Entry Status', 'Pass URL', 'Note'].join(',')];
                        for (const x of (bulkResult.imported || [])) {
                          lines.push([x.rowNum, 'IMPORTED', x.expressCode, x.sharePin, x.name, x.mobile, x.email, x.category, x.entryStatus, x.passUrl, 'OK'].map(esc).join(','));
                        }
                        for (const x of (bulkResult.skipped || [])) {
                          lines.push([x.rowNum, x.status, '', '', x.name, x.mobile, '', '', '', '', x.reason].map(esc).join(','));
                        }
                        const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement('a');
                        a.href = url;
                        a.download = `bulk-import-results-${activeEvent.slug}.csv`;
                        a.click();
                        URL.revokeObjectURL(url);
                      }}
                    >
                      ⬇️ Download Results (CSV)
                    </button>
                    <button type="button" className="btn-primary" style={{ fontSize: '12px' }} onClick={() => setTab('analytics')}>
                      View All Registered Visitors →
                    </button>
                  </div>
                </div>
                {bulkResult.imported?.length > 0 && (
                  <div style={{ overflowX: 'auto', maxHeight: '300px', overflowY: 'auto' }}>
                    <table className="data-table">
                      <thead>
                        <tr><th>Code</th><th>PIN</th><th>Name</th><th>Mobile</th><th>Category</th><th>Status</th><th>Pass Link</th></tr>
                      </thead>
                      <tbody>
                        {bulkResult.imported.map(x => (
                          <tr key={x.expressCode}>
                            <td><code>{x.expressCode}</code></td>
                            <td><code>{x.sharePin}</code></td>
                            <td><strong>{x.name}</strong></td>
                            <td style={{ fontFamily: 'var(--font-mono)', fontSize: '12px' }}>{x.mobile}</td>
                            <td>{x.category}</td>
                            <td><span className="badge badge-approved">{x.entryStatus}</span></td>
                            <td><a href={x.passUrl} target="_blank" rel="noreferrer" style={{ fontSize: '11.5px', color: '#2563eb' }}>Open Pass ↗</a></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* ================= SUPER ADMIN EXHIBITION MASTER DATA ================= */}
        {tab === 'master' && activeEvent && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))', gap: '18px' }}>
            <div style={{ background: 'var(--bg-card)', padding: '20px', borderRadius: '16px', border: '1px solid var(--border-color)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                <h3 style={{ margin: 0, fontSize: '16px' }}>⚙️ Exhibition Master Data</h3>
                <span className={`badge ${isSuperAdmin ? 'badge-approved' : 'badge-pending'}`}>
                  {isSuperAdmin ? 'SUPER ADMIN EDITABLE' : 'LOCKED (SUPER ADMIN ONLY)'}
                </span>
              </div>
              <p style={{ margin: '0 0 12px', fontSize: '12px', color: 'var(--text-muted)' }}>
                Venue, exhibition name, event dates, public URLs, and organizer/partner logos configured here flow automatically into all generated passes, hoarding QRs, and stall QRs.
              </p>
              {masterMsg && <div className={`alert-box ${masterMsg.startsWith('Error') ? 'alert-error' : 'alert-success'}`} style={{ marginBottom: '10px', fontSize: '12px' }}>{masterMsg}</div>}

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setMasterMsg('');
                  try {
                    const res = await exApi(`/admin/master-data/${activeEvent.id}`, {
                      method: 'PUT',
                      body: JSON.stringify({
                        ...masterForm,
                        config: {
                          ...(masterForm.config || {}),
                          registrationForm: regFormConfig
                        }
                      })
                    });
                    setMasterMsg(res.message);
                    loadInitialData();
                  } catch (err) {
                    setMasterMsg('Error: ' + err.message);
                  }
                }}
                style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}
              >
                <div className="form-group">
                  <label className="form-label">Exhibition Name (Top Centre on All QRs) *</label>
                  <input disabled={!isSuperAdmin} required className="form-control" value={masterForm.name} onChange={e => setMasterForm(p => ({ ...p, name: e.target.value }))} />
                </div>
                <div className="form-grid">
                  <div className="form-group">
                    <label className="form-label">Edition / Subtitle</label>
                    <input disabled={!isSuperAdmin} className="form-control" value={masterForm.edition_label} onChange={e => setMasterForm(p => ({ ...p, edition_label: e.target.value }))} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Organizer Name</label>
                    <input disabled={!isSuperAdmin} className="form-control" value={masterForm.organizer_name} onChange={e => setMasterForm(p => ({ ...p, organizer_name: e.target.value }))} />
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label">Venue *</label>
                  <input disabled={!isSuperAdmin} required className="form-control" value={masterForm.venue} onChange={e => setMasterForm(p => ({ ...p, venue: e.target.value }))} />
                </div>
                <div className="form-grid">
                  <div className="form-group">
                    <label className="form-label">Start Date</label>
                    <input disabled={!isSuperAdmin} type="date" className="form-control" style={{ colorScheme: 'light' }} value={masterForm.start_date} onChange={e => setMasterForm(p => ({ ...p, start_date: e.target.value }))} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">End Date</label>
                    <input disabled={!isSuperAdmin} type="date" className="form-control" style={{ colorScheme: 'light' }} value={masterForm.end_date} onChange={e => setMasterForm(p => ({ ...p, end_date: e.target.value }))} />
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label">Public Base URL (Optional override for QR Links)</label>
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    <input disabled={!isSuperAdmin} className="form-control" style={{ flex: 1, minWidth: '210px' }} placeholder="e.g. https://expo.firstcircle.in (blank = current host)" value={masterForm.public_base_url} onChange={e => setMasterForm(p => ({ ...p, public_base_url: e.target.value }))} />
                    <button type="button" className="btn-secondary" style={{ fontSize: '12px', whiteSpace: 'nowrap' }} onClick={() => openPreRegQrModal(masterForm.public_base_url)}>
                      📲 Create Pre-Reg QR
                    </button>
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Organizer Logo URL or Upload Image (First Circle)</label>
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                    <input disabled={!isSuperAdmin} className="form-control" value={masterForm.organizer_logo} onChange={e => setMasterForm(p => ({ ...p, organizer_logo: e.target.value }))} />
                    {isSuperAdmin && (
                      <input
                        type="file"
                        accept="image/*"
                        style={{ maxWidth: '180px', fontSize: '11px' }}
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (!f) return;
                          const reader = new FileReader();
                          reader.onload = () => setMasterForm(p => ({ ...p, organizer_logo: String(reader.result) }));
                          reader.readAsDataURL(f);
                        }}
                      />
                    )}
                  </div>
                </div>

                <div className="form-grid">
                  <div className="form-group">
                    <label className="form-label">Swagatham Logo Path</label>
                    <input disabled={!isSuperAdmin} className="form-control" value={masterForm.swagatham_logo} onChange={e => setMasterForm(p => ({ ...p, swagatham_logo: e.target.value }))} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Spandana Logo Path</label>
                    <input disabled={!isSuperAdmin} className="form-control" value={masterForm.spandana_logo} onChange={e => setMasterForm(p => ({ ...p, spandana_logo: e.target.value }))} />
                  </div>
                </div>

                {/* MSG91 WhatsApp / Email ID Card Acknowledgement Settings */}
                <div style={{ background: 'var(--bg-card-subtle)', border: '1px solid var(--border-color)', borderRadius: '12px', padding: '12px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <div style={{ fontSize: '13px', fontWeight: 700 }}>💬 Visitor Acknowledgement (MSG91 WhatsApp &amp; Email)</div>
                  <div style={{ display: 'flex', gap: '14px', flexWrap: 'wrap', fontSize: '12px' }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <input disabled={!isSuperAdmin} type="checkbox" checked={masterForm.config?.ackEnabled !== false} onChange={e => setMasterForm(p => ({ ...p, config: { ...(p.config || {}), ackEnabled: e.target.checked } }))} />
                      Auto-Send Ack
                    </label>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <input disabled={!isSuperAdmin} type="checkbox" checked={masterForm.config?.ackWhatsappEnabled !== false} onChange={e => setMasterForm(p => ({ ...p, config: { ...(p.config || {}), ackWhatsappEnabled: e.target.checked } }))} />
                      MSG91 WhatsApp
                    </label>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <input disabled={!isSuperAdmin} type="checkbox" checked={masterForm.config?.ackEmailEnabled !== false} onChange={e => setMasterForm(p => ({ ...p, config: { ...(p.config || {}), ackEmailEnabled: e.target.checked } }))} />
                      Email (with PNG)
                    </label>
                  </div>
                  <div className="form-grid">
                    <div className="form-group">
                      <label className="form-label">Sign-off Name (Regards, ...)</label>
                      <input disabled={!isSuperAdmin} className="form-control" placeholder="e.g. First Circle / Easy Events" value={masterForm.config?.ackSignOff || ''} onChange={e => setMasterForm(p => ({ ...p, config: { ...(p.config || {}), ackSignOff: e.target.value } }))} />
                    </div>
                    <div className="form-group">
                      <label className="form-label">MSG91 WA Template Name</label>
                      <input disabled={!isSuperAdmin} className="form-control" placeholder="exhibition_pass_ack" value={masterForm.config?.waTemplateName || ''} onChange={e => setMasterForm(p => ({ ...p, config: { ...(p.config || {}), waTemplateName: e.target.value } }))} />
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  {isSuperAdmin && (
                    <button type="submit" className="btn-primary">💾 Save Exhibition Master Data</button>
                  )}
                  <a
                    href="/exhibition/presentation.html#edit-pass"
                    target="_blank"
                    rel="noreferrer"
                    className="btn-secondary"
                    style={{ textDecoration: 'none', fontSize: '12px' }}
                  >
                    ✏️ Presentation Pass Studio
                  </a>
                  <a
                    href="/exhibition/pass-designer.html"
                    target="_blank"
                    rel="noreferrer"
                    className="btn-secondary"
                    style={{ textDecoration: 'none', fontSize: '12px' }}
                  >
                    🎨 Drag &amp; Resize Studio
                  </a>
                </div>
              </form>

              {/* Production Pass Element Resizer */}
              <div style={{ marginTop: '16px', paddingTop: '14px', borderTop: '1px solid var(--border-color)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', flexWrap: 'wrap', gap: '8px' }}>
                  <h4 style={{ margin: 0, fontSize: '14px' }}>📐 Adjust QR Pass Elements (Production)</h4>
                  {layoutMsg && <span style={{ fontSize: '11.5px', fontWeight: 700, color: layoutMsg.startsWith('Error') ? '#dc2626' : '#059669' }}>{layoutMsg}</span>}
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 210px), 1fr))', gap: '8px', fontSize: '11.5px' }}>
                  {[
                    { k: 'qr', prop: 'sizePct', label: 'QR Size %', min: 22, max: 62 },
                    { k: 'orgLogo', prop: 'widthPct', label: 'First Circle Logo %', min: 14, max: 52 },
                    { k: 'spoorthyLogo', prop: 'widthPct', label: 'Spoorthy Group %', min: 12, max: 40 },
                    { k: 'spandanaLogo', prop: 'widthPct', label: 'Spandana Logo %', min: 12, max: 42 },
                    { k: 'watermark', prop: 'widthPct', label: 'Watermark Size %', min: 30, max: 180 },
                    { k: 'watermark', prop: 'opacity', label: 'Watermark Opacity %', min: 5, max: 90, pct: true },
                    { k: 'name', prop: 'fontSize', label: 'Visitor Name Font', min: 20, max: 54 },
                    { k: 'type', prop: 'fontSize', label: 'Visitor Type Font', min: 12, max: 34 }
                  ].map(ctrl => {
                    const rawVal = passLayout[ctrl.k]?.[ctrl.prop] ?? DEFAULT_PASS_LAYOUT[ctrl.k][ctrl.prop];
                    const dispVal = ctrl.pct ? Math.round(rawVal * 100) : rawVal;
                    return (
                      <label key={`${ctrl.k}.${ctrl.prop}`} style={{ display: 'flex', flexDirection: 'column', gap: '3px', background: 'var(--bg-card-subtle)', padding: '7px 9px', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                        <span style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700 }}>
                          <span>{ctrl.label}</span>
                          <code>{dispVal}{ctrl.pct || ctrl.prop.endsWith('Pct') ? '%' : 'px'}</code>
                        </span>
                        <input
                          type="range"
                          min={ctrl.min}
                          max={ctrl.max}
                          value={dispVal}
                          onChange={(e) => {
                            const v = Number(e.target.value);
                            setPassLayout(prev => ({
                              ...prev,
                              [ctrl.k]: { ...prev[ctrl.k], [ctrl.prop]: ctrl.pct ? Number((v / 100).toFixed(2)) : v }
                            }));
                          }}
                        />
                      </label>
                    );
                  })}
                </div>
                <div style={{ display: 'flex', gap: '8px', marginTop: '10px', flexWrap: 'wrap' }}>
                  {isAdmin && (
                    <button
                      type="button"
                      className="btn-primary"
                      style={{ fontSize: '12px' }}
                      onClick={async () => {
                        setLayoutMsg('');
                        try {
                          localStorage.setItem('swagatham_pass_layout_v1', JSON.stringify(passLayout));
                          const res = await exApi(`/admin/pass-layout/${activeEvent.id}`, {
                            method: 'PUT',
                            body: JSON.stringify({ passLayout })
                          });
                          setLayoutMsg(res.message || 'Saved to production!');
                          loadInitialData();
                        } catch (err) {
                          setLayoutMsg('Error: ' + err.message);
                        }
                      }}
                    >
                      🚀 Save Pass Layout to Production
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn-secondary"
                    style={{ fontSize: '12px' }}
                    onClick={() => {
                      const def = JSON.parse(JSON.stringify(DEFAULT_PASS_LAYOUT));
                      setPassLayout(def);
                      localStorage.removeItem('swagatham_pass_layout_v1');
                      localStorage.removeItem('swagatham_wm_config_v2');
                      setLayoutMsg('Reset to defaults (click Save to publish)');
                    }}
                  >
                    ↺ Reset Layout
                  </button>
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div style={{ background: 'var(--bg-card)', padding: '18px', borderRadius: '16px', border: '1px solid var(--border-color)' }}>
                <h3 style={{ margin: '0 0 10px', fontSize: '15px' }}>👁️ Live Branded QR Card Preview</h3>
                <BrandedQrCard
                  branding={{
                    eventName: masterForm.name,
                    editionLabel: masterForm.edition_label,
                    venue: masterForm.venue,
                    startDate: masterForm.start_date,
                    endDate: masterForm.end_date,
                    organizerName: masterForm.organizer_name,
                    organizerLogo: masterForm.organizer_logo,
                    swagathamLogo: masterForm.swagatham_logo,
                    spandanaLogo: masterForm.spandana_logo,
                    passLayout
                  }}
                  category="DELEGATE"
                  badgeText="LIVE BRANDING PREVIEW"
                  headline="Sample Visitor / Hoarding QR"
                  subline="Top-Centre Event • Prominent First Circle • Bottom Swagatham & Blue Spandana"
                  codeText="FC-2027"
                />
              </div>
              <ReferenceDocsPanel
                eventId={activeEvent.id}
                bannerImage={masterForm.banner_image}
                docs={eventRefDocs}
                canEdit={Boolean(isAdmin)}
                onBannerChange={(nextBanner) => {
                  setMasterForm(p => ({ ...p, banner_image: nextBanner }));
                  loadInitialData();
                }}
                onDocsChange={(nextDocs) => {
                  setEventRefDocs(nextDocs);
                  loadInitialData();
                }}
              />
            </div>
          </div>

          <RegistrationFormBuilder
            value={regFormConfig}
            onChange={(nextCfg) => {
              setRegFormConfig(nextCfg);
              setRegFormMsg('');
            }}
            saving={regFormSaving}
            saveMsg={regFormMsg}
            isSuperAdmin={Boolean(isSuperAdmin)}
            onSave={async () => {
              setRegFormSaving(true);
              setRegFormMsg('');
              try {
                const res = await exApi(`/admin/master-data/${activeEvent.id}`, {
                  method: 'PUT',
                  body: JSON.stringify({
                    config: {
                      ...(masterForm.config || {}),
                      registrationForm: regFormConfig
                    }
                  })
                });
                setRegFormConfig(normalizeRegistrationForm(res.registrationForm || regFormConfig));
                setRegFormMsg('Registration form settings saved! All registration pages updated immediately.');
                loadInitialData();
              } catch (err) {
                setRegFormMsg('Error: ' + err.message);
              } finally {
                setRegFormSaving(false);
              }
            }}
          />
          </div>
        )}

        {/* ================= EVENTS, ACCOUNTS, DPDP & DETACH CENTER ================= */}
        {tab === 'dpdp' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
            {adminMsg && <div className="alert-box alert-success">{adminMsg}</div>}

            {/* Isolation & Detach Lifecycle Panel */}
            <div style={{ background: 'var(--bg-card)', padding: '18px', borderRadius: '16px', border: '2px solid var(--primary)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px' }}>
                <div>
                  <h3 style={{ margin: '0 0 4px', fontSize: '16px' }}>🔌 Data Isolation, DPDP Retention &amp; Clean Detach Center</h3>
                  <p style={{ margin: 0, fontSize: '12px', color: 'var(--text-muted)' }}>
                    All exhibition records live in isolated <code>backend/{statusInfo?.isolatedDb || 'exhibitions.db'}</code> ({Math.round((statusInfo?.dbSizeBytes || 0) / 1024)} KB) with AES-256-GCM PII encryption — <strong>zero tables shared with core vams.db</strong>.
                  </p>
                </div>
                {activeEvent && (
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    <button type="button" className="btn-secondary" onClick={() => downloadAuthenticatedFile(`/admin/events/${activeEvent.id}/export?format=json`, `${activeEvent.slug}-archive.json`)}>
                      📦 Export Full JSON Archive
                    </button>
                    {user.isCoreAdmin && (
                      <button type="button" className="btn-secondary" onClick={() => downloadAuthenticatedFile('/admin/db-download', 'swagatham-exhibitions-detached.db')}>
                        💾 Download Standalone .db
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn-secondary"
                      style={{ color: '#b45309', borderColor: '#fde68a' }}
                      onClick={async () => {
                        if (!window.confirm('Run DPDP Retention Purge? All visitor PII for this event will be irreversibly anonymized while keeping aggregate footfall counts.')) return;
                        const r = await exApi(`/admin/events/${activeEvent.id}/dpdp-purge`, { method: 'POST' });
                        setAdminMsg(r.message);
                        loadAdminGovernance();
                      }}
                    >
                      🧹 Enforce DPDP Retention Purge
                    </button>
                    {user.isCoreAdmin && (
                      <button
                        type="button"
                        className="btn-secondary"
                        style={{ background: '#dc2626', color: '#fff', border: 'none' }}
                        onClick={async () => {
                          if (!window.confirm(`DETACH "${activeEvent.name}"? Export first! This deletes the entire event slice from exhibitions.db and VACUUMs.`)) return;
                          const r = await exApi(`/admin/events/${activeEvent.id}/detach`, { method: 'DELETE' });
                          setAdminMsg(r.message);
                          setSelectedEventId(null);
                          loadInitialData();
                        }}
                      >
                        🔌 Detach &amp; Wipe Event
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))', gap: '18px' }}>
              {/* Create Exhibition Event */}
              <div style={{ background: 'var(--bg-card)', padding: '18px', borderRadius: '16px', border: '1px solid var(--border-color)' }}>
                <h3 style={{ margin: '0 0 10px', fontSize: '15px' }}>➕ Create New Standalone Exhibition</h3>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setAdminMsg('');
                    try {
                      const res = await exApi('/admin/events', {
                        method: 'POST',
                        body: JSON.stringify({
                          ...newEventForm,
                          banner_image: newEventBanner,
                          reference_docs: newEventDocs.map(d => ({
                            title: d.title,
                            fileName: d.originalName || d.fileName,
                            mimeType: d.mimeType,
                            dataUrl: d.dataUrl
                          }))
                        })
                      });
                      setAdminMsg(`Created exhibition slug: ${res.slug}${res.referenceDocs?.length ? ` (${res.referenceDocs.length} reference doc(s) uploaded)` : ''}`);
                      setNewEventForm({ ...newEventForm, name: '', venue: '' });
                      setNewEventBanner('');
                      setNewEventDocs([]);
                      loadInitialData();
                    } catch (err) {
                      setAdminMsg('Error: ' + err.message);
                    }
                  }}
                  style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}
                >
                  <input required className="form-control" placeholder="Exhibition Name" value={newEventForm.name} onChange={e => setNewEventForm(p => ({ ...p, name: e.target.value }))} />
                  <input className="form-control" placeholder="Venue" value={newEventForm.venue} onChange={e => setNewEventForm(p => ({ ...p, venue: e.target.value }))} />
                  <div className="form-grid">
                    <input required type="date" className="form-control" value={newEventForm.start_date} onChange={e => setNewEventForm(p => ({ ...p, start_date: e.target.value }))} />
                    <input required type="date" className="form-control" value={newEventForm.end_date} onChange={e => setNewEventForm(p => ({ ...p, end_date: e.target.value }))} />
                  </div>
                  <div className="form-grid">
                    <select className="form-control" value={newEventForm.reentry_policy} onChange={e => setNewEventForm(p => ({ ...p, reentry_policy: e.target.value }))}>
                      <option value="FLAG_DUPLICATE">Flag Re-entries</option>
                      <option value="ALLOW_MULTIPLE">Allow Multiple Entries</option>
                      <option value="SINGLE_ENTRY">Block Duplicate Entry</option>
                    </select>
                    <input type="number" min={1} max={365} className="form-control" title="DPDP Retention Days" value={newEventForm.retention_days} onChange={e => setNewEventForm(p => ({ ...p, retention_days: e.target.value }))} />
                  </div>
                  <ReferenceDocsPanel
                    compact
                    bannerImage={newEventBanner}
                    docs={newEventDocs}
                    onBannerChange={setNewEventBanner}
                    onDocsChange={setNewEventDocs}
                    canEdit
                  />
                  <button type="submit" className="btn-primary">Create Exhibition</button>
                </form>
              </div>

              {/* Provision Exhibition Users (Exhibitor / Volunteer / VIP) */}
              <div style={{ background: 'var(--bg-card)', padding: '18px', borderRadius: '16px', border: '1px solid var(--border-color)' }}>
                <h3 style={{ margin: '0 0 10px', fontSize: '15px' }}>👤 Add Exhibition Staff / Exhibitor Account</h3>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    await exApi('/admin/users', { method: 'POST', body: JSON.stringify({ ...newUserForm, event_id: activeEvent?.id }) });
                    setAdminMsg(`Account ${newUserForm.username} created in isolated exhibition DB.`);
                    setNewUserForm({ username: '', password: '', name: '', role: 'EXHIBITOR', stall_number: '', company_name: '' });
                    loadAdminGovernance();
                  }}
                  style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}
                >
                  <div className="form-grid">
                    <input required className="form-control" placeholder="Username (e.g. stall.c02)" value={newUserForm.username} onChange={e => setNewUserForm(p => ({ ...p, username: e.target.value }))} />
                    <input required type="password" className="form-control" placeholder="Password" value={newUserForm.password} onChange={e => setNewUserForm(p => ({ ...p, password: e.target.value }))} />
                    <input required className="form-control" placeholder="Full Name" value={newUserForm.name} onChange={e => setNewUserForm(p => ({ ...p, name: e.target.value }))} />
                    <select className="form-control" value={newUserForm.role} onChange={e => setNewUserForm(p => ({ ...p, role: e.target.value }))}>
                      <option value="EXHIBITOR">EXHIBITOR</option>
                      <option value="REG_VOLUNTEER">REG_VOLUNTEER</option>
                      <option value="VIP_HANDLER">VIP_HANDLER</option>
                      <option value="FIRST_CIRCLE_ADMIN">FIRST_CIRCLE_ADMIN</option>
                    </select>
                  </div>
                  {newUserForm.role === 'EXHIBITOR' && (
                    <div className="form-grid">
                      <input className="form-control" placeholder="Stall # (e.g. C-02)" value={newUserForm.stall_number} onChange={e => setNewUserForm(p => ({ ...p, stall_number: e.target.value }))} />
                      <select className="form-control" value={newUserForm.stall_type} onChange={e => setNewUserForm(p => ({ ...p, stall_type: e.target.value }))}>
                        <option value="MAIN_STALL">Main Exhibition Stall (144)</option>
                        <option value="SANTHE">Outdoor Santhe Stall</option>
                      </select>
                      <input className="form-control full-width" placeholder="Company / Brand Name" value={newUserForm.company_name} onChange={e => setNewUserForm(p => ({ ...p, company_name: e.target.value }))} />
                    </div>
                  )}
                  <button type="submit" className="btn-primary">Create Exhibition User</button>
                </form>

                {/* Bulk Onboard 144+ Stalls & Santhe */}
                <div style={{ marginTop: '14px', paddingTop: '12px', borderTop: '1px dashed var(--border-color)' }}>
                  <div style={{ fontSize: '12px', fontWeight: 700, marginBottom: '4px' }}>⚡ Bulk Stall Import (144 Main + Santhe Stalls)</div>
                  <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginBottom: '6px' }}>
                    One line per stall: <code>username, Owner Name, Stall#, Company, MAIN_STALL|SANTHE</code>
                  </div>
                  <textarea
                    rows={3}
                    className="form-control"
                    style={{ fontSize: '11px', fontFamily: 'var(--font-mono)' }}
                    placeholder="stall.a02, Suresh Kumar, A-02, GreenTech Agro, MAIN_STALL&#10;santhe.01, Lakshmi Devi, S-01, Millet Crafts, SANTHE"
                    value={bulkStallText}
                    onChange={e => setBulkStallText(e.target.value)}
                  />
                  <button
                    type="button"
                    className="btn-secondary"
                    style={{ marginTop: '6px', fontSize: '12px' }}
                    onClick={async () => {
                      const stalls = bulkStallText.split(/\r?\n/).map(l => l.trim()).filter(Boolean).map(line => {
                        const [username, name, stall_number, company_name, stall_type] = line.split(',').map(x => (x || '').trim());
                        return { username, name, stall_number, company_name, stall_type };
                      });
                      const res = await exApi('/admin/stalls/bulk', { method: 'POST', body: JSON.stringify({ event_id: activeEvent?.id, stalls }) });
                      setBulkStallResult(res);
                      setBulkStallText('');
                      loadAdminGovernance();
                    }}
                  >
                    Import Stalls &amp; Generate Passwords
                  </button>
                  {bulkStallResult && (
                    <div className="alert-box alert-success" style={{ marginTop: '8px', fontSize: '11px' }}>
                      Imported <strong>{bulkStallResult.created}</strong> stalls (skipped {bulkStallResult.skipped?.length || 0}).
                      {bulkStallResult.generated?.length > 0 && (
                        <div style={{ marginTop: '4px', maxHeight: '80px', overflowY: 'auto' }}>
                          {bulkStallResult.generated.map(g => <div key={g.username}><code>{g.username}</code> / <code>{g.password}</code> ({g.stall_number})</div>)}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div style={{ marginTop: '12px', maxHeight: '180px', overflowY: 'auto' }}>
                  {exUsers.map(u => (
                    <div key={u.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid var(--border-color)', fontSize: '12px' }}>
                      <span><strong>{u.username}</strong> ({u.role}) {u.stall_number ? `• ${u.stall_type || 'STALL'} ${u.stall_number}` : ''}</span>
                      <span className={`badge ${u.active ? 'badge-approved' : 'badge-rejected'}`}>{u.active ? 'Active' : 'Disabled'}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* DPDP Grievances Queue */}
            <div style={{ background: 'var(--bg-card)', padding: '18px', borderRadius: '16px', border: '1px solid var(--border-color)' }}>
              <h3 style={{ margin: '0 0 10px', fontSize: '15px' }}>📩 DPDP Grievance Redressal Queue ({grievances.length})</h3>
              {grievances.length === 0 ? (
                <p style={{ margin: 0, fontSize: '12px', color: 'var(--text-muted)' }}>No DPDP grievances filed.</p>
              ) : (
                <div style={{ overflowX: 'auto' }}>
                <table className="data-table">
                  <thead><tr><th>Ref</th><th>Complainant</th><th>Category</th><th>Description</th><th>Status</th><th>Resolve</th></tr></thead>
                  <tbody>
                    {grievances.map(g => (
                      <tr key={g.id}>
                        <td><code>{g.ref_code}</code></td>
                        <td>{g.complainant_name} <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{g.contact_masked}</div></td>
                        <td>{g.category}</td>
                        <td style={{ maxWidth: '280px' }}>{g.description}</td>
                        <td><span className="badge badge-pending">{g.status}</span></td>
                        <td>
                          {g.status !== 'RESOLVED' && (
                            <button
                              type="button"
                              className="btn-primary"
                              style={{ padding: '4px 10px', fontSize: '11px' }}
                              onClick={async () => {
                                const note = window.prompt('Resolution notes for visitor:') || 'Reviewed and resolved by DPO.';
                                await exApi(`/admin/grievances/${g.id}`, { method: 'PUT', body: JSON.stringify({ status: 'RESOLVED', resolution_notes: note }) });
                                loadAdminGovernance();
                              }}
                            >
                              Mark Resolved
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                </div>
              )}
            </div>

            {/* Exhibition Audit Trail */}
            <div style={{ background: 'var(--bg-card)', padding: '18px', borderRadius: '16px', border: '1px solid var(--border-color)' }}>
              <h3 style={{ margin: '0 0 10px', fontSize: '15px' }}>📜 Exhibition Audit Trail (Isolated)</h3>
              <div style={{ maxHeight: '240px', overflowY: 'auto' }}>
                <table className="data-table">
                  <thead><tr><th>Time</th><th>Actor</th><th>Action</th><th>Details</th></tr></thead>
                  <tbody>
                    {auditLogs.map(a => (
                      <tr key={a.id}>
                        <td>{formatIstShort(a.created_at)}</td>
                        <td>{a.actor_role}</td>
                        <td><code>{a.action}</code></td>
                        <td>{a.details}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Walk-In Counter OR Hoarding Approach Signage QR Modal (Branded) */}
      {standeeModalMode && (
        <div className="modal-overlay" onClick={() => setStandeeModalMode('')}>
          <div className="pass-card" style={{ maxWidth: '470px', padding: '18px' }} onClick={e => e.stopPropagation()}>
            <BrandedQrCard
              branding={activeEvent?.branding || { eventName: activeEvent?.name, venue: activeEvent?.venue, startDate: activeEvent?.start_date, endDate: activeEvent?.end_date }}
              qrSrc={walkInStandeeQr}
              badgeText={standeeModalMode === 'HOARDING' ? 'SCAN TO PRE-REGISTER' : `WALK-IN EXPRESS • ${counterName}`}
              headline={standeeModalMode === 'HOARDING' ? 'Venue Hoarding & Approach QR' : 'Instant Walk-In Gate QR'}
              subline={standeeModalMode === 'HOARDING'
                ? 'Scan before reaching the gate for 5-sec paperless pass'
                : 'Enter Name + Mobile only, consent & flash green pass'}
            />
            <div style={{ display: 'flex', gap: '8px', marginTop: '14px' }}>
              {walkInStandeeQr && (
                <button
                  type="button"
                  className="btn-secondary"
                  style={{ flex: 1 }}
                  onClick={() => downloadBrandedQrPng({
                    branding: activeEvent?.branding || { eventName: activeEvent?.name, venue: activeEvent?.venue, startDate: activeEvent?.start_date, endDate: activeEvent?.end_date },
                    qrSrc: walkInStandeeQr,
                    category: standeeModalMode === 'HOARDING' ? 'DELEGATE' : 'TRADE_BUYER',
                    badgeText: standeeModalMode === 'HOARDING' ? 'SCAN TO PRE-REGISTER' : `WALK-IN EXPRESS • ${counterName}`,
                    headline: standeeModalMode === 'HOARDING' ? 'Scan to Register Online' : `Walk-In Express (${counterName})`,
                    subline: 'Paperless Entry • Valid All 3 Days (8, 9 & 10 Jan 2027)',
                    footerNote: 'No Physical Badges Needed • DPDP Compliant',
                    filename: `${standeeModalMode.toLowerCase()}-branded-qr.png`
                  })}
                >
                  ⬇️ Download Branded PNG
                </button>
              )}
              <button type="button" className="btn-primary" style={{ flex: 1 }} onClick={() => setStandeeModalMode('')}>Close</button>
            </div>
          </div>
        </div>
      )}

      {/* Full-Screen Exhibitor Stall QR Modal (Branded) */}
      {fullScreenStallQr && exProfile && (
        <div className="modal-overlay" onClick={() => setFullScreenStallQr(false)}>
          <div className="pass-card" style={{ maxWidth: '490px', padding: '20px' }} onClick={e => e.stopPropagation()}>
            <BrandedQrCard
              branding={exProfile.branding || { eventName: exProfile.event_name }}
              qrSrc={exProfile.stallQr}
              category="EXHIBITOR"
              badgeText="PAPERLESS BUSINESS CARD • REVERSE CONNECT"
              headline={exProfile.company_name}
              subline={`Stall ${exProfile.stall_number || '-'} • Scan to Share Contact with DPDP Consent`}
              codeText={`STALL ${exProfile.stall_number || ''}`}
              accentColor="#4f46e5"
            />
            <div style={{ display: 'flex', gap: '8px', marginTop: '12px' }}>
              <button
                type="button"
                className="btn-secondary"
                style={{ flex: 1 }}
                onClick={() => downloadBrandedQrPng({
                  branding: exProfile.branding || { eventName: exProfile.event_name },
                  qrSrc: exProfile.stallQr,
                  category: 'EXHIBITOR',
                  badgeText: 'EXHIBITOR STALL CONNECT',
                  headline: exProfile.company_name,
                  subline: `Stall ${exProfile.stall_number || '-'} • Scan to Connect`,
                  codeText: `STALL ${exProfile.stall_number || ''}`,
                  filename: `Stall-${exProfile.stall_number || 'QR'}-Branded.png`
                })}
              >
                ⬇️ Download PNG
              </button>
              <button type="button" className="btn-primary" style={{ flex: 1 }} onClick={() => setFullScreenStallQr(false)}>Exit Full Screen</button>
            </div>
          </div>
        </div>
      )}

      {/* Production Public Pre-Registration Link & Branded QR Generator Modal */}
      {preRegModalOpen && activeEvent && (
        <div className="modal-overlay" onClick={() => setPreRegModalOpen(false)}>
          <div className="pass-card" style={{ maxWidth: '500px', padding: '18px', maxHeight: '92vh', overflowY: 'auto' }} onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
              <h3 style={{ margin: 0, fontSize: '15px' }}>📲 Shareable Pre-Registration Link &amp; QR</h3>
              <button type="button" className="btn-secondary" style={{ padding: '4px 10px', fontSize: '12px' }} onClick={() => setPreRegModalOpen(false)}>✕</button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '12px', background: 'var(--bg-card-subtle)', padding: '10px 12px', borderRadius: '10px', border: '1px solid var(--border-color)' }}>
              <label className="form-label" style={{ margin: 0, fontSize: '12px' }}>Production Domain / Base URL (for QR)</label>
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                <input
                  className="form-control"
                  style={{ flex: 1, minWidth: '200px', fontSize: '12.5px' }}
                  placeholder="https://expo.firstcircle.in"
                  value={preRegBaseUrl}
                  onChange={e => setPreRegBaseUrl(e.target.value)}
                />
                <button type="button" className="btn-primary" style={{ fontSize: '12px', padding: '6px 12px' }} onClick={() => generatePreRegQr(preRegBaseUrl)}>
                  🔄 Generate QR
                </button>
              </div>
              <div style={{ fontSize: '11.5px', wordBreak: 'break-all', color: '#0f766e', fontWeight: 700 }}>
                Link: {`${String(preRegBaseUrl || window.location.origin).trim().replace(/\/+$/, '')}/?exhibition=${activeEvent.slug}`}
              </div>
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn-secondary"
                  style={{ fontSize: '11.5px', padding: '4px 10px' }}
                  onClick={() => {
                    const url = `${String(preRegBaseUrl || window.location.origin).trim().replace(/\/+$/, '')}/?exhibition=${activeEvent.slug}`;
                    navigator.clipboard?.writeText(url);
                    setPreRegCopied(true);
                    setTimeout(() => setPreRegCopied(false), 2000);
                  }}
                >
                  {preRegCopied ? '✅ Link Copied!' : '🔗 Copy Pre-Reg URL'}
                </button>
                <button
                  type="button"
                  className="btn-secondary"
                  style={{ fontSize: '11.5px', padding: '4px 10px' }}
                  onClick={() => generatePreRegQr(window.location.origin)}
                >
                  🌐 Use Current Host
                </button>
                {isSuperAdmin && (
                  <button
                    type="button"
                    className="btn-secondary"
                    style={{ fontSize: '11.5px', padding: '4px 10px' }}
                    onClick={async () => {
                      const clean = String(preRegBaseUrl || '').trim().replace(/\/+$/, '');
                      await exApi(`/admin/master-data/${activeEvent.id}`, {
                        method: 'PUT',
                        body: JSON.stringify({ ...masterForm, public_base_url: clean })
                      });
                      setMasterForm(p => ({ ...p, public_base_url: clean }));
                      setAdminMsg(`Saved Public Base URL: ${clean || '(auto host)'}`);
                      loadInitialData();
                    }}
                  >
                    💾 Save as Event URL
                  </button>
                )}
              </div>
            </div>

            {preRegQrSrc && (
              <BrandedQrCard
                branding={activeEvent?.branding || { eventName: activeEvent?.name, venue: activeEvent?.venue, startDate: activeEvent?.start_date, endDate: activeEvent?.end_date }}
                qrSrc={preRegQrSrc}
                category="DELEGATE"
                badgeText="SCAN TO PRE-REGISTER ONLINE"
                headline={activeEvent?.name ? activeEvent.name.replace(/^First Circle\s+/i, '') : 'Udyami Vokkaliga Expo 2027'}
                subline="Register in 15 Seconds • Get Instant Smart Pass"
              />
            )}

            <div style={{ display: 'flex', gap: '8px', marginTop: '12px' }}>
              {preRegQrSrc && (
                <button
                  type="button"
                  className="btn-primary"
                  style={{ flex: 1 }}
                  onClick={() => downloadBrandedQrPng({
                    branding: activeEvent?.branding || { eventName: activeEvent?.name, venue: activeEvent?.venue, startDate: activeEvent?.start_date, endDate: activeEvent?.end_date },
                    qrSrc: preRegQrSrc,
                    category: 'DELEGATE',
                    badgeText: 'SCAN TO PRE-REGISTER',
                    headline: activeEvent?.name ? activeEvent.name.replace(/^First Circle\s+/i, '') : 'Udyami Vokkaliga Expo 2027',
                    subline: 'Register in 15 Seconds • Get Instant Smart Pass',
                    codeText: 'SCAN TO PRE-REGISTER',
                    footerNote: '',
                    filename: `${activeEvent.slug}-prereg-qr.png`
                  })}
                >
                  ⬇️ Download Pre-Reg QR (PNG)
                </button>
              )}
              <button type="button" className="btn-secondary" style={{ flex: 1 }} onClick={() => setPreRegModalOpen(false)}>Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
