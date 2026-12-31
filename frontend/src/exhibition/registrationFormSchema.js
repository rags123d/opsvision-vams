export const REGISTRATION_PAGES = [
  { id: 'pre_reg', label: 'Pre-Reg', fullLabel: 'Public Pre-Registration', desc: 'Online public registration link / QR' },
  { id: 'walk_in', label: 'Walk-In', fullLabel: 'Walk-In Kiosk', desc: 'Self-service walk-in gate QR form' },
  { id: 'assisted_walkin', label: 'Assisted', fullLabel: 'Assisted Walk-In', desc: 'Volunteer / Admin gate desk check-in' },
  { id: 'assisted_prereg', label: 'Desk Pre-Reg', fullLabel: 'Assisted Pre-Registration', desc: 'Admin pre-registration desk mode' },
  { id: 'dpdp_correction', label: 'Pass Edit', fullLabel: 'Smart Pass Correction', desc: 'Visitor self-edit inside Digital Pass' }
];

export const CUSTOM_FIELD_TYPES = [
  { value: 'text', label: 'Text (Single line)' },
  { value: 'textarea', label: 'Paragraph / Long Text' },
  { value: 'number', label: 'Number' },
  { value: 'email', label: 'Email' },
  { value: 'tel', label: 'Phone / Mobile' },
  { value: 'date', label: 'Date' },
  { value: 'checkbox', label: 'Checkbox (Yes / No)' },
  { value: 'radio', label: 'Radio Button (Single choice)' },
  { value: 'dropdown', label: 'Dropdown (Select list)' }
];

const ALL_PAGES = REGISTRATION_PAGES.map(p => p.id);
const REG_PAGES = ['pre_reg', 'walk_in', 'assisted_walkin', 'assisted_prereg'];

function buildPages(defaultVisible = true, defaultRequired = false, overrides = {}) {
  const pages = {};
  for (const pid of ALL_PAGES) {
    pages[pid] = {
      visible: overrides[pid]?.visible !== undefined ? Boolean(overrides[pid].visible) : defaultVisible,
      required: overrides[pid]?.required !== undefined ? Boolean(overrides[pid].required) : defaultRequired
    };
    if (!pages[pid].visible) pages[pid].required = false;
  }
  return pages;
}

export const BUILTIN_FIELDS = [
  {
    key: 'name',
    label: 'Full Name',
    labelKn: 'ಪೂರ್ಣ ಹೆಸರು',
    type: 'text',
    builtIn: true,
    order: 10,
    lockVisiblePages: ALL_PAGES,
    lockRequiredPages: ALL_PAGES,
    pages: buildPages(true, true)
  },
  {
    key: 'mobile',
    label: 'Mobile Number',
    labelKn: 'ಮೊಬೈಲ್ ಸಂಖ್ಯೆ',
    type: 'tel',
    builtIn: true,
    order: 20,
    lockVisiblePages: REG_PAGES,
    lockRequiredPages: REG_PAGES,
    disabledPages: ['dpdp_correction'],
    pages: buildPages(true, true, { dpdp_correction: { visible: false, required: false } })
  },
  {
    key: 'email',
    label: 'Email Address',
    labelKn: 'ಇಮೇಲ್ ವಿಳಾಸ',
    type: 'email',
    builtIn: true,
    order: 30,
    pages: buildPages(true, false)
  },
  {
    key: 'category',
    label: 'Visitor Category',
    labelKn: 'ಸಂದರ್ಶಕರ ವರ್ಗ',
    type: 'dropdown',
    builtIn: true,
    order: 40,
    disabledPages: ['dpdp_correction'],
    pages: buildPages(true, false, { dpdp_correction: { visible: false, required: false } })
  },
  {
    key: 'company',
    label: 'Company / Organization',
    labelKn: 'ಸಂಸ್ಥೆ / ಕಂಪನಿ',
    type: 'text',
    builtIn: true,
    order: 50,
    pages: buildPages(true, false)
  },
  {
    key: 'designation',
    label: 'Designation / Role',
    labelKn: 'ಹುದ್ದೆ',
    type: 'text',
    builtIn: true,
    order: 60,
    pages: buildPages(true, false)
  },
  {
    key: 'district',
    label: 'District',
    labelKn: 'ಜಿಲ್ಲೆ',
    type: 'district',
    builtIn: true,
    order: 70,
    pages: buildPages(true, false)
  },
  {
    key: 'taluk',
    label: 'Taluk',
    labelKn: 'ತಾಲ್ಲೂಕು',
    type: 'taluk',
    builtIn: true,
    order: 80,
    pages: buildPages(true, false)
  },
  {
    key: 'consent_entry',
    label: 'DPDP Entry Consent',
    labelKn: 'DPDP ಪ್ರವೇಶ ಸಮ್ಮತಿ',
    type: 'checkbox',
    builtIn: true,
    order: 90,
    lockVisiblePages: REG_PAGES,
    lockRequiredPages: REG_PAGES,
    disabledPages: ['dpdp_correction'],
    pages: buildPages(true, true, { dpdp_correction: { visible: false, required: false } })
  },
  {
    key: 'consent_exhibitor',
    label: 'DPDP Exhibitor Lead Share Opt-in',
    labelKn: 'ಪ್ರದರ್ಶಕರ ಸಂಪರ್ಕ ಹಂಚಿಕೆ ಸಮ್ಮತಿ',
    type: 'checkbox',
    builtIn: true,
    order: 100,
    disabledPages: ['dpdp_correction'],
    pages: buildPages(true, false, { dpdp_correction: { visible: false, required: false } })
  },
  {
    key: 'consent_updates',
    label: 'DPDP Future Expo Updates Opt-in',
    labelKn: 'ಮುಂದಿನ ಎಕ್ಸ್‌ಪೋ ಮಾಹಿತಿ ಸಮ್ಮತಿ',
    type: 'checkbox',
    builtIn: true,
    order: 110,
    disabledPages: ['dpdp_correction'],
    pages: buildPages(true, false, { dpdp_correction: { visible: false, required: false } })
  }
];

export const DEFAULT_REGISTRATION_FORM = {
  collapseOptionalOnWalkIn: true,
  fields: BUILTIN_FIELDS.map(f => ({
    ...f,
    pages: { ...f.pages }
  }))
};

const BUILTIN_MAP = new Map(BUILTIN_FIELDS.map(f => [f.key, f]));
const VALID_TYPES = new Set(CUSTOM_FIELD_TYPES.map(t => t.value));

export function slugifyFieldKey(label, existingKeys = []) {
  const base = String(label || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 36) || 'field';
  const taken = new Set(existingKeys.map(k => String(k).toLowerCase()));
  if (!taken.has(base) && !BUILTIN_MAP.has(base)) return base;
  let i = 2;
  while (taken.has(`${base}_${i}`) || BUILTIN_MAP.has(`${base}_${i}`)) i++;
  return `${base}_${i}`;
}

export function normalizeRegistrationForm(raw) {
  const input = raw && typeof raw === 'object' ? raw : {};
  const rawFields = Array.isArray(input.fields) ? input.fields : [];
  const collapseOptionalOnWalkIn = input.collapseOptionalOnWalkIn !== false;

  const byKey = new Map();
  for (const f of rawFields) {
    if (!f || typeof f !== 'object') continue;
    const key = String(f.key || '').trim();
    if (!key) continue;
    byKey.set(key, f);
  }

  const out = [];

  // Always include every built-in field with locks enforced
  for (const def of BUILTIN_FIELDS) {
    const saved = byKey.get(def.key) || {};
    const pages = {};
    for (const pid of ALL_PAGES) {
      const disabled = Array.isArray(def.disabledPages) && def.disabledPages.includes(pid);
      const lockVis = Array.isArray(def.lockVisiblePages) && def.lockVisiblePages.includes(pid);
      const lockReq = Array.isArray(def.lockRequiredPages) && def.lockRequiredPages.includes(pid);
      if (disabled) {
        pages[pid] = { visible: false, required: false };
      } else {
        const sp = saved.pages?.[pid] || {};
        const visible = lockVis ? true : (sp.visible !== undefined ? Boolean(sp.visible) : def.pages[pid].visible);
        const required = lockReq ? true : (visible ? (sp.required !== undefined ? Boolean(sp.required) : def.pages[pid].required) : false);
        pages[pid] = { visible, required };
      }
    }
    out.push({
      key: def.key,
      label: typeof saved.label === 'string' && saved.label.trim() ? saved.label.trim().slice(0, 80) : def.label,
      labelKn: typeof saved.labelKn === 'string' ? saved.labelKn.trim().slice(0, 120) : (def.labelKn || ''),
      placeholder: typeof saved.placeholder === 'string' ? saved.placeholder.trim().slice(0, 120) : '',
      type: def.type,
      builtIn: true,
      order: Number.isFinite(Number(saved.order)) ? Number(saved.order) : def.order,
      lockVisiblePages: def.lockVisiblePages || [],
      lockRequiredPages: def.lockRequiredPages || [],
      disabledPages: def.disabledPages || [],
      options: [],
      pages
    });
  }

  // Append custom fields
  let customIdx = 200;
  for (const f of rawFields) {
    if (!f || typeof f !== 'object') continue;
    const key = String(f.key || '').trim().toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 40);
    if (!key || BUILTIN_MAP.has(key)) continue;
    if (out.some(x => x.key === key)) continue;

    const type = VALID_TYPES.has(f.type) ? f.type : 'text';
    const label = String(f.label || key).trim().slice(0, 80) || key;
    const labelKn = String(f.labelKn || '').trim().slice(0, 120);
    const placeholder = String(f.placeholder || '').trim().slice(0, 120);
    const options = (type === 'dropdown' || type === 'radio')
      ? Array.from(new Set(
          (Array.isArray(f.options) ? f.options : String(f.options || '').split(/\r?\n|,/))
            .map(o => String(o || '').trim().slice(0, 80))
            .filter(Boolean)
        )).slice(0, 60)
      : [];
    const pages = {};
    for (const pid of ALL_PAGES) {
      const sp = f.pages?.[pid] || {};
      const visible = sp.visible !== undefined ? Boolean(sp.visible) : true;
      const required = visible ? Boolean(sp.required) : false;
      pages[pid] = { visible, required };
    }
    out.push({
      key,
      label,
      labelKn,
      placeholder,
      type,
      builtIn: false,
      order: Number.isFinite(Number(f.order)) ? Number(f.order) : customIdx++,
      lockVisiblePages: [],
      lockRequiredPages: [],
      disabledPages: [],
      options,
      defaultValue: type === 'checkbox' ? Boolean(f.defaultValue) : String(f.defaultValue || '').slice(0, 120),
      pages
    });
  }

  out.sort((a, b) => a.order - b.order);
  return {
    collapseOptionalOnWalkIn,
    fields: out
  };
}

export function getFieldRule(formConfig, key, pageKey) {
  const norm = normalizeRegistrationForm(formConfig);
  const f = norm.fields.find(x => x.key === key);
  if (!f) return { visible: false, required: false, field: null };
  const p = f.pages?.[pageKey] || { visible: false, required: false };
  return { visible: Boolean(p.visible), required: Boolean(p.visible && p.required), field: f };
}

export function getCustomFieldsForPage(formConfig, pageKey) {
  const norm = normalizeRegistrationForm(formConfig);
  return norm.fields
    .filter(f => !f.builtIn && f.pages?.[pageKey]?.visible)
    .map(f => ({
      ...f,
      required: Boolean(f.pages?.[pageKey]?.required)
    }));
}

export function buildInitialCustomValues(formConfig) {
  const norm = normalizeRegistrationForm(formConfig);
  const vals = {};
  for (const f of norm.fields) {
    if (f.builtIn) continue;
    vals[f.key] = f.type === 'checkbox' ? Boolean(f.defaultValue) : String(f.defaultValue || '');
  }
  return vals;
}

export function getFieldLabel(field, lang = 'en') {
  if (!field) return '';
  if (lang === 'kn' && field.labelKn) return field.labelKn;
  return field.label;
}

export function validateCustomFieldsClient(formConfig, pageKey, customValues = {}, lang = 'en') {
  const fields = getCustomFieldsForPage(formConfig, pageKey);
  for (const f of fields) {
    const val = customValues?.[f.key];
    const label = getFieldLabel(f, lang);
    if (f.type === 'checkbox') {
      if (f.required && !val) {
        return lang === 'kn' ? `ದಯವಿಟ್ಟು "${label}" ಆಯ್ಕೆಯನ್ನು ದೃಢೀಕರಿಸಿ.` : `Please check "${label}".`;
      }
      continue;
    }
    const str = val === null || val === undefined ? '' : String(val).trim();
    if (f.required && !str) {
      return lang === 'kn' ? `"${label}" ಅಗತ್ಯವಿದೆ.` : `"${label}" is required.`;
    }
    if (!str) continue;
    if (f.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(str)) {
      return `"${label}" must be a valid email address.`;
    }
    if (f.type === 'number' && Number.isNaN(Number(str))) {
      return `"${label}" must be a valid number.`;
    }
    if ((f.type === 'dropdown' || f.type === 'radio') && f.options.length > 0 && !f.options.includes(str)) {
      return `Please choose a valid option for "${label}".`;
    }
  }
  return '';
}
