import express from 'express';
import { DatabaseSync } from 'node:sqlite';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import QRCode from 'qrcode';
import ExcelJS from 'exceljs';
import crypto from 'crypto';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

import {
  BUILTIN_FIELDS,
  CUSTOM_FIELD_TYPES,
  normalizeRegistrationForm as sharedNormalizeRegistrationForm
} from '../../frontend/src/exhibition/registrationFormSchema.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXHIBITION_DB_PATH = process.env.EXHIBITION_DB_PATH || path.join(__dirname, '../exhibitions.db');
const EXHIBITION_KEY_PATH = process.env.EXHIBITION_KEY_PATH || path.join(__dirname, '../.exhibition.key');
const EXHIBITION_CARDS_DIR = process.env.EXHIBITION_CARDS_DIR || path.join(__dirname, '../../state/exhibition-cards');
const EXHIBITION_DOCS_DIR = process.env.EXHIBITION_DOCS_DIR || path.join(__dirname, '../../state/exhibition-docs');
try { fs.mkdirSync(EXHIBITION_CARDS_DIR, { recursive: true }); } catch {}
try { fs.mkdirSync(EXHIBITION_DOCS_DIR, { recursive: true }); } catch {}

const ALLOWED_DOC_MIMES = new Set([
  'application/pdf',
  'image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/gif',
  'text/plain', 'text/csv',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation'
]);
const MAX_REF_DOC_BYTES = 12 * 1024 * 1024; // 12 MB per document

function sanitizeDocFilename(name) {
  return String(name || 'document')
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .replace(/^[._]+/, '')
    .slice(0, 80) || 'document';
}

function getEventDocsDir(eventId) {
  const idNum = Number(eventId);
  if (!Number.isInteger(idNum) || idNum <= 0) return null;
  const dir = path.join(EXHIBITION_DOCS_DIR, String(idNum));
  try { fs.mkdirSync(dir, { recursive: true }); } catch {}
  return dir;
}

function parseEventReferenceDocs(ev) {
  try {
    const arr = JSON.parse(ev?.reference_docs_json || '[]');
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

function parseCustomFieldsJson(raw) {
  try {
    const obj = JSON.parse(raw || '{}');
    return obj && typeof obj === 'object' && !Array.isArray(obj) ? obj : {};
  } catch {
    return {};
  }
}

function parseDataUrl(dataUrl) {
  const str = String(dataUrl || '').trim();
  const m = str.match(/^data:([^;]+);base64,([\s\S]+)$/);
  if (!m) return null;
  return { mimeType: m[1].toLowerCase().trim(), base64: m[2].replace(/\s+/g, '') };
}

function saveReferenceDocFile(eventId, { title, fileName, dataUrl, mimeType, uploadedBy = 'Super Admin' }) {
  const parsed = parseDataUrl(dataUrl);
  const rawBase64 = parsed ? parsed.base64 : String(dataUrl || '').replace(/\s+/g, '');
  const resolvedMime = (parsed?.mimeType || String(mimeType || '').toLowerCase().trim() || 'application/octet-stream');
  if (!rawBase64) return { error: 'Empty file data' };
  if (!ALLOWED_DOC_MIMES.has(resolvedMime)) {
    return { error: `Unsupported file type (${resolvedMime}). Allowed: PDF, Images, DOC/DOCX, XLS/XLSX, PPT/PPTX, CSV, TXT.` };
  }
  const buf = Buffer.from(rawBase64, 'base64');
  if (!buf.length) return { error: 'Decoded file is empty' };
  if (buf.length > MAX_REF_DOC_BYTES) {
    return { error: `File too large (${(buf.length / (1024 * 1024)).toFixed(1)} MB). Maximum is 12 MB.` };
  }
  const dir = getEventDocsDir(eventId);
  if (!dir) return { error: 'Invalid event ID' };

  const docId = 'DOC-' + crypto.randomBytes(6).toString('hex').toUpperCase();
  const safeName = sanitizeDocFilename(fileName || title || 'reference-doc');
  const storedName = `${docId}-${safeName}`;
  const fullPath = path.join(dir, storedName);
  fs.writeFileSync(fullPath, buf);

  return {
    doc: {
      id: docId,
      title: String(title || fileName || 'Reference Document').trim().slice(0, 120),
      originalName: String(fileName || safeName).slice(0, 120),
      mimeType: resolvedMime,
      size: buf.length,
      storedName,
      uploadedAt: new Date().toISOString(),
      uploadedBy: String(uploadedBy || 'Admin').slice(0, 60)
    }
  };
}

function deleteReferenceDocFile(eventId, storedName) {
  try {
    const dir = path.join(EXHIBITION_DOCS_DIR, String(Number(eventId)));
    const safe = path.basename(String(storedName || ''));
    if (!safe) return;
    const p = path.join(dir, safe);
    if (p.startsWith(dir) && fs.existsSync(p)) fs.unlinkSync(p);
  } catch {}
}

function deleteEventDocsDir(eventId) {
  try {
    const idNum = Number(eventId);
    if (!Number.isInteger(idNum) || idNum <= 0) return;
    const dir = path.join(EXHIBITION_DOCS_DIR, String(idNum));
    if (fs.existsSync(dir)) fs.rmSync(dir, { recursive: true, force: true });
  } catch {}
}

function getEventRegistrationForm(ev) {
  const cfg = getEventConfig(ev);
  return sharedNormalizeRegistrationForm(cfg.registrationForm || null);
}

function validateAndCollectCustomFields(formConfig, pageKey, body) {
  const incomingCustom = (body && typeof body.custom_fields === 'object' && body.custom_fields !== null)
    ? body.custom_fields
    : ((body && typeof body.customFields === 'object' && body.customFields !== null) ? body.customFields : {});
  const cleaned = {};
  const visibleCustom = formConfig.fields.filter(f => !f.builtIn && f.pages?.[pageKey]?.visible);
  for (const f of visibleCustom) {
    const isReq = Boolean(f.pages?.[pageKey]?.required);
    const raw = incomingCustom[f.key];
    if (f.type === 'checkbox') {
      const boolVal = raw === true || raw === 'true' || raw === 1 || raw === '1';
      if (isReq && !boolVal) {
        return { error: `Please check "${f.label}".` };
      }
      cleaned[f.key] = boolVal;
      continue;
    }
    const str = raw === null || raw === undefined ? '' : String(raw).trim();
    if (isReq && !str) {
      return { error: `"${f.label}" is required.` };
    }
    if (!str) {
      cleaned[f.key] = '';
      continue;
    }
    if (f.type === 'email') {
      const ec = normalizeAndValidateEmail(str);
      if (ec.error) return { error: `${f.label}: ${ec.error}` };
      cleaned[f.key] = ec.email;
    } else if (f.type === 'number') {
      if (Number.isNaN(Number(str))) return { error: `"${f.label}" must be a valid number.` };
      cleaned[f.key] = str.slice(0, 40);
    } else if (f.type === 'dropdown' || f.type === 'radio') {
      if (Array.isArray(f.options) && f.options.length > 0 && !f.options.includes(str)) {
        return { error: `Please select a valid option for "${f.label}".` };
      }
      cleaned[f.key] = str.slice(0, 120);
    } else if (f.type === 'textarea') {
      cleaned[f.key] = str.slice(0, 600);
    } else {
      cleaned[f.key] = str.slice(0, 160);
    }
  }
  return { values: cleaned };
}

function normalizeAndValidateIndianMobile(raw, { required = true } = {}) {
  const original = String(raw || '').trim();
  if (!original) {
    return required ? { error: 'A valid 10-digit Indian mobile number is required' } : { mobile: '', strippedPrefix: false };
  }
  if (/[^0-9+\s\-().]/.test(original)) {
    return { error: 'Mobile number must contain digits only (no letters or symbols)' };
  }
  const hasPlus91 = /^\s*\+\s*91/.test(original);
  const digits = original.replace(/\D/g, '');
  if (digits && /^0+$/.test(digits)) {
    return { error: 'Invalid mobile number: zeros (like 0000000000) are not allowed.' };
  }
  let clean10 = digits;
  let strippedPrefix = false;

  if (hasPlus91 && digits.length === 12 && digits.startsWith('91')) {
    clean10 = digits.slice(2);
    strippedPrefix = true;
  } else if (digits.length === 14 && digits.startsWith('0091')) {
    clean10 = digits.slice(4);
    strippedPrefix = true;
  } else if (digits.length === 12 && digits.startsWith('91')) {
    clean10 = digits.slice(2);
    strippedPrefix = true;
  } else if (digits.length === 11 && digits.startsWith('0')) {
    return { error: 'Invalid mobile number: do not start with 0. Enter a 10-digit Indian mobile starting with 6–9.' };
  }

  if (clean10.length !== 10) {
    return { error: 'A valid 10-digit mobile number is required (without +91 or extra digits).' };
  }
  if (!/^[6-9]\d{9}$/.test(clean10)) {
    return { error: 'Invalid Indian mobile number: must be 10 digits starting with 6, 7, 8, or 9.' };
  }
  if (/^(\d)\1{9}$/.test(clean10)) {
    return { error: 'Invalid mobile number: repeated dummy digits are not allowed.' };
  }
  return { mobile: clean10, strippedPrefix };
}

function normalizeAndValidateEmail(raw) {
  const clean = String(raw || '').trim().toLowerCase();
  if (!clean) return { email: '' };
  if (/\s/.test(clean) || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(clean)) {
    return { error: 'Please enter a valid email address (e.g. name@company.com).' };
  }
  if (clean.length > 160) {
    return { error: 'Email address is too long.' };
  }
  return { email: clean };
}

function formatDateDMY(iso) {
  if (!iso) return '';
  const m = String(iso).trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return String(iso).trim();
  return `${m[3]}-${m[2]}-${m[1]}`;
}

function formatEventDateRangeDMY(startIso, endIso) {
  const s = formatDateDMY(startIso);
  const e = formatDateDMY(endIso);
  if (!s && !e) return '';
  if (!e || s === e) return s;
  return `${s} to ${e}`;
}

function getEventConfig(ev) {
  try {
    return JSON.parse(ev?.config_json || '{}') || {};
  } catch {
    return {};
  }
}

function getCardFilePath(passToken) {
  const safe = String(passToken || '').replace(/[^A-Za-z0-9_-]/g, '');
  if (!safe) return null;
  return path.join(EXHIBITION_CARDS_DIR, `${safe}.png`);
}

function deleteCardFile(passToken) {
  try {
    const p = getCardFilePath(passToken);
    if (p && fs.existsSync(p)) fs.unlinkSync(p);
  } catch {}
}

const EN_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const KN_MONTHS = ['ಜನವರಿ', 'ಫೆಬ್ರವರಿ', 'ಮಾರ್ಚ್', 'ಏಪ್ರಿಲ್', 'ಮೇ', 'ಜೂನ್', 'ಜುಲೈ', 'ಆಗಸ್ಟ್', 'ಸೆಪ್ಟೆಂಬರ್', 'ಅಕ್ಟೋಬರ್', 'ನವೆಂಬರ್', 'ಡಿಸೆಂಬರ್'];

function parseIsoDateParts(iso) {
  const m = String(iso || '').trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return null;
  const year = Number(m[1]);
  const monthIdx = Number(m[2]) - 1;
  const day = Number(m[3]);
  if (monthIdx < 0 || monthIdx > 11 || day < 1 || day > 31) return null;
  return { year, monthIdx, day };
}

function formatEventDateRangeEN(startIso, endIso) {
  const s = parseIsoDateParts(startIso);
  const e = parseIsoDateParts(endIso);
  if (!s && !e) return '';
  if (!s) return `${e.day} ${EN_MONTHS[e.monthIdx]} ${e.year}`;
  if (!e || (s.year === e.year && s.monthIdx === e.monthIdx && s.day === e.day)) {
    return `${s.day} ${EN_MONTHS[s.monthIdx]} ${s.year}`;
  }
  if (s.year === e.year && s.monthIdx === e.monthIdx) {
    return `${s.day} to ${e.day} ${EN_MONTHS[s.monthIdx]} ${s.year}`;
  }
  if (s.year === e.year) {
    return `${s.day} ${EN_MONTHS[s.monthIdx]} to ${e.day} ${EN_MONTHS[e.monthIdx]} ${s.year}`;
  }
  return `${s.day} ${EN_MONTHS[s.monthIdx]} ${s.year} to ${e.day} ${EN_MONTHS[e.monthIdx]} ${e.year}`;
}

function formatEventDateRangeKN(startIso, endIso) {
  const s = parseIsoDateParts(startIso);
  const e = parseIsoDateParts(endIso);
  if (!s && !e) return '';
  if (!s) return `${e.year}ರ ${KN_MONTHS[e.monthIdx]} ${e.day}`;
  if (!e || (s.year === e.year && s.monthIdx === e.monthIdx && s.day === e.day)) {
    return `${s.year}ರ ${KN_MONTHS[s.monthIdx]} ${s.day}`;
  }
  if (s.year === e.year && s.monthIdx === e.monthIdx) {
    const span = e.day - s.day;
    if (span >= 1 && span <= 6) {
      const days = [];
      for (let d = s.day; d <= e.day; d++) days.push(String(d));
      return `${s.year}ರ ${KN_MONTHS[s.monthIdx]} ${days.slice(0, -1).join(', ')} ಮತ್ತು ${days[days.length - 1]}`;
    }
    return `${s.year}ರ ${KN_MONTHS[s.monthIdx]} ${s.day} ರಿಂದ ${e.day} ರವರೆಗೆ`;
  }
  if (s.year === e.year) {
    return `${s.year}ರ ${KN_MONTHS[s.monthIdx]} ${s.day} ರಿಂದ ${KN_MONTHS[e.monthIdx]} ${e.day} ರವರೆಗೆ`;
  }
  return `${s.year}ರ ${KN_MONTHS[s.monthIdx]} ${s.day} ರಿಂದ ${e.year}ರ ${KN_MONTHS[e.monthIdx]} ${e.day} ರವರೆಗೆ`;
}

function getExhibitionVenueKn(venueEn, cfg = {}) {
  if (cfg && cfg.venueKn && String(cfg.venueKn).trim()) return String(cfg.venueKn).trim();
  const v = String(venueEn || '');
  if (/gayatri grand/i.test(v) || /palace grounds/i.test(v)) {
    return 'ಗೇಟ್ ಸಂಖ್ಯೆ 4, ಗಾಯತ್ರಿ ಗ್ರ್ಯಾಂಡ್ ಮತ್ತು ಗಾಯತ್ರಿ ವೃಕ್ಷ, ಅರಮನೆ ಮೈದಾನ, ಬೆಂಗಳೂರು';
  }
  return v || '-';
}

function getExhibitionEditionShort(editionLabel) {
  const raw = String(editionLabel || '5th Edition').split('•')[0].trim();
  return raw || '5th Edition';
}

function getExhibitionEditionKn(editionShort) {
  const m = String(editionShort || '').match(/(\d+)/);
  if (m) return `${m[1]}ನೇ ಆವೃತ್ತಿ`;
  return String(editionShort || '5ನೇ ಆವೃತ್ತಿ');
}

function buildExhibitionAckText({
  visitorName,
  eventName,
  editionShort,
  editionKn,
  organizerName,
  entryCode,
  dateRangeEN,
  dateRangeKN,
  venueEN,
  venueKN,
  passUrl,
  scheduleUrl,
  teamEn,
  teamKn
}) {
  const isFirstCircle = /first circle/i.test(String(organizerName || 'First Circle'));
  const eventKnTitle = /udyami vokkaliga/i.test(String(eventName || ''))
    ? `ಫಸ್ಟ್ ಸರ್ಕಲ್ ಉದ್ಯಮಿ ಒಕ್ಕಲಿಗ ಎಕ್ಸ್‌ಪೋ ${String(eventName).match(/20\d{2}/)?.[0] || '2027'}`
    : `${eventName}`;
  const greetingOrgKn = isFirstCircle ? 'ಫಸ್ಟ್ ಸರ್ಕಲ್' : String(organizerName || 'ಫಸ್ಟ್ ಸರ್ಕಲ್');
  const displayName = visitorName || 'Visitor';
  const salutationKn = visitorName ? `ಆತ್ಮೀಯ ${visitorName} ಅವರೇ,` : 'ಆತ್ಮೀಯ ಅತಿಥಿಗಳೇ,';
  const editionKnPhrase = /ಆವೃತ್ತಿ$/.test(String(editionKn || '').trim()) ? `${String(editionKn).trim()}ಯ` : `(${editionKn})`;

  return [
    `Dear ${displayName},`,
    '',
    `Warm greetings from ${organizerName || 'First Circle'}!`,
    '',
    `Thank you for registering for the ${eventName} (${editionShort}). We are delighted to welcome you.`,
    '',
    'YOUR VISITOR PASS',
    `Express Entry Code : ${entryCode}`,
    `Dates              : ${dateRangeEN}`,
    `Venue              : ${venueEN || '-'}`,
    `Digital Smart Pass : ${passUrl}`,
    '',
    'Your ID card is attached. Please show it, or your Digital Smart Pass, at the entrance.',
    '',
    'Event schedule:',
    scheduleUrl,
    '',
    'We look forward to seeing you!',
    '',
    'Warm regards,',
    teamEn,
    '',
    '----------------------------------------',
    '',
    salutationKn,
    '',
    `${greetingOrgKn} ವತಿಯಿಂದ ನಿಮಗೆ ಆದರದ ಸ್ವಾಗತ.`,
    '',
    `${editionKnPhrase} ${eventKnTitle} ಕಾರ್ಯಕ್ರಮಕ್ಕೆ ನೀವು ನೋಂದಾಯಿಸಿಕೊಂಡಿರುವುದಕ್ಕೆ ಧನ್ಯವಾದಗಳು. ನಿಮ್ಮ ಆಗಮನದ ನಿರೀಕ್ಷೆಯಲ್ಲಿ ನಾವು.`,
    '',
    'ನಿಮ್ಮ ಪ್ರವೇಶ ಪತ್ರದ ವಿವರ',
    `ತ್ವರಿತ ಪ್ರವೇಶ ಸಂಖ್ಯೆ: ${entryCode}`,
    `ದಿನಾಂಕ: ${dateRangeKN}`,
    `ಸ್ಥಳ: ${venueKN || '-'}`,
    `ಡಿಜಿಟಲ್ ಸ್ಮಾರ್ಟ್ ಪಾಸ್: ${passUrl}`,
    '',
    'ನಿಮ್ಮ ಗುರುತಿನ ಚೀಟಿಯನ್ನು ಇದರೊಂದಿಗೆ ಲಗತ್ತಿಸಿದ್ದೇವೆ. ಪ್ರವೇಶದ್ವಾರದಲ್ಲಿ ಈ ಚೀಟಿ ಅಥವಾ ಡಿಜಿಟಲ್ ಸ್ಮಾರ್ಟ್ ಪಾಸ್ ಅನ್ನು ದಯವಿಟ್ಟು ತೋರಿಸಿ.',
    '',
    `ಕಾರ್ಯಕ್ರಮದ ವೇಳಾಪಟ್ಟಿ: ${scheduleUrl}`,
    '',
    'ಬನ್ನಿ, ಎಕ್ಸ್‌ಪೋದಲ್ಲಿ ಭೇಟಿಯಾಗೋಣ!',
    '',
    'ಆದರಪೂರ್ವಕ ವಂದನೆಗಳೊಂದಿಗೆ,',
    teamKn,
    '',
    'ಇದು ಸ್ವಯಂಚಾಲಿತವಾಗಿ ಕಳುಹಿಸಲಾದ ಇಮೇಲ್. ಬರುವಾಗ ನಿಮ್ಮ ಗುರುತಿನ ಚೀಟಿ ಅಥವಾ ಡಿಜಿಟಲ್ ಸ್ಮಾರ್ಟ್ ಪಾಸ್ ಜೊತೆಗಿರಲಿ.'
  ].join('\n');
}

function buildExhibitionVisitorEmailHtml({
  visitorName,
  eventName,
  editionShort,
  editionKn,
  organizerName,
  entryCode,
  dateRangeEN,
  dateRangeKN,
  venueEN,
  venueKN,
  passUrl,
  scheduleUrl,
  teamEn,
  teamKn,
  logoTextSrc = 'cid:swagatham_logo_text',
  watermarkSrc = 'cid:swagatham_watermark',
  fcLogoSrc = 'cid:fc_logo',
  spandanaLogoSrc = 'cid:spandana_logo',
  esc = (s) => String(s || '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
}) {
  const isFirstCircle = /first circle/i.test(String(organizerName || 'First Circle'));
  const eventYear = String(eventName || '').match(/20\d{2}/)?.[0] || '2027';
  const eventKnTitle = /udyami vokkaliga/i.test(String(eventName || ''))
    ? `ಫಸ್ಟ್ ಸರ್ಕಲ್ ಉದ್ಯಮಿ ಒಕ್ಕಲಿಗ ಎಕ್ಸ್‌ಪೋ ${eventYear}`
    : eventName;
  const greetingOrgKn = isFirstCircle ? 'ಫಸ್ಟ್ ಸರ್ಕಲ್' : String(organizerName || 'ಫಸ್ಟ್ ಸರ್ಕಲ್');
  const displayName = visitorName || 'Visitor';
  const salutationKnHtml = visitorName
    ? `ಆತ್ಮೀಯ <strong>${esc(visitorName)}</strong> ಅವರೇ,`
    : 'ಆತ್ಮೀಯ <strong>ಅತಿಥಿಗಳೇ</strong>,';
  const editionKnPhrase = /ಆವೃತ್ತಿ$/.test(String(editionKn || '').trim()) ? `${String(editionKn).trim()}ಯ` : `(${editionKn})`;

  return `<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(eventName)} — Visitor Pass (${esc(entryCode)})</title>
<!--[if gte mso 9]>
<xml>
  <o:OfficeDocumentSettings>
    <o:AllowPNG/>
    <o:PixelsPerInch>96</o:PixelsPerInch>
  </o:OfficeDocumentSettings>
</xml>
<![endif]-->
<style>
  @import url('https://fonts.googleapis.com/css2?family=Noto+Sans+Kannada:wght@400;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap');
  body {
    margin: 0;
    padding: 0;
    background-color: #f5f3ff;
    font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Noto Sans Kannada', Arial, sans-serif;
    color: #1e293b;
    -webkit-font-smoothing: antialiased;
  }
</style>
</head>
<body style="margin: 0; padding: 0; background-color: #f5f3ff; font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Noto Sans Kannada', Arial, sans-serif; color: #1e293b;">
  <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: #f5f3ff; padding: 24px 10px;">
    <tr>
      <td align="center">
        <!-- MAIN OUTER CARD CONTAINER WITH SWAGATHAM WATERMARK COVERING FULL EMAIL -->
        <table width="100%" cellpadding="0" cellspacing="0" border="0" background="${watermarkSrc}" style="max-width: 600px; background-color: #ffffff; background-image: url('${watermarkSrc}'); background-repeat: no-repeat; background-position: center center; background-size: 460px auto; border-radius: 20px; overflow: hidden; box-shadow: 0 12px 28px -5px rgba(109, 78, 232, 0.12), 0 8px 10px -6px rgba(0,0,0,0.04); border: 1px solid #e0d7fe;">
          <!--[if gte mso 9]>
          <v:rect xmlns:v="urn:schemas-microsoft-com:vml" fill="true" stroke="false" style="width:600px;">
            <v:fill type="frame" src="${watermarkSrc}" color="#ffffff" />
            <v:textbox inset="0,0,0,0">
          <![endif]-->

          <!-- LIGHT TOP HEADER WITH FIRST CIRCLE LOGO (TOP-LEFT) & SWAGATHAM LOGO -->
          <tr>
            <td style="background: linear-gradient(180deg, #f5f0ff 0%, rgba(255, 255, 255, 0.78) 100%); padding: 16px 24px 20px 24px; border-bottom: 1px solid rgba(237, 233, 254, 0.9);">
              <table width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td align="left" valign="top" style="padding-bottom: 8px;">
                    <img src="${fcLogoSrc}" alt="First Circle" width="120" height="34" style="display: block; width: 120px; height: 34px; max-width: 100%; border: 0; background: transparent;" />
                  </td>
                </tr>
                <tr>
                  <td align="center" valign="middle">
                    <img src="${logoTextSrc}" alt="Swagatham" width="210" style="display: block; margin: 0 auto; max-width: 210px; width: 210px; height: auto; border: 0; background: transparent;" />
                    <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 2.5px; color: #6d4ee8; font-weight: 700; margin-top: 6px;">EXHIBITION VISITOR SUITE</div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- MAIN CONTENT BODY (TRANSPARENT LAYERS SO WATERMARK REMAINS VISIBLE) -->
          <tr>
            <td style="padding: 28px 28px 24px 28px; background: transparent;">

              <!-- ENGLISH SECTION -->
              <div style="margin-bottom: 14px;">
                <span style="display: inline-block; padding: 5px 14px; background-color: #ecfdf5; color: #047857; border-radius: 9999px; font-size: 11px; font-weight: 700; letter-spacing: 0.8px; text-transform: uppercase;">VISITOR PASS CONFIRMED</span>
              </div>

              <h2 style="margin: 0 0 14px 0; color: #0f172a; font-size: 20px; font-weight: 700; line-height: 1.3;">${esc(eventName)}</h2>
              <p style="margin: 0 0 12px 0; font-size: 14px; color: #334155; line-height: 1.65;">Dear <strong>${esc(displayName)}</strong>,</p>
              <p style="margin: 0 0 12px 0; font-size: 14px; color: #334155; line-height: 1.65;">Warm greetings from <strong>${esc(organizerName || 'First Circle')}</strong>!</p>
              <p style="margin: 0 0 18px 0; font-size: 14px; color: #334155; line-height: 1.65;">Thank you for registering for the <strong>${esc(eventName)} (${esc(editionShort)})</strong>. We are delighted to welcome you.</p>

              <!-- VISITOR PASS CARD (ENGLISH) -->
              <table width="100%" cellpadding="0" cellspacing="0" border="0" style="width: 100%; border-collapse: collapse; margin: 18px 0; background: rgba(248, 250, 252, 0.58); border-radius: 12px; overflow: hidden; border: 1px solid rgba(203, 213, 225, 0.85);">
                <tr>
                  <td colspan="2" style="padding: 10px 16px; background: rgba(237, 233, 254, 0.65); color: #4c1d95; font-size: 11px; font-weight: 700; letter-spacing: 1px; text-transform: uppercase; border-bottom: 1px solid rgba(203, 213, 225, 0.7);">YOUR VISITOR PASS</td>
                </tr>
                <tr>
                  <td style="padding: 11px 16px; font-weight: 600; color: #64748b; width: 38%; border-bottom: 1px solid rgba(226, 232, 240, 0.7); font-size: 13px; vertical-align: top;">Express Entry Code</td>
                  <td style="padding: 11px 16px; color: #2563eb; font-weight: 700; border-bottom: 1px solid rgba(226, 232, 240, 0.7); font-size: 16px; letter-spacing: 0.4px;">${esc(entryCode)}</td>
                </tr>
                <tr>
                  <td style="padding: 11px 16px; font-weight: 600; color: #64748b; border-bottom: 1px solid rgba(226, 232, 240, 0.7); font-size: 13px; vertical-align: top;">Dates</td>
                  <td style="padding: 11px 16px; color: #0f172a; font-weight: 600; border-bottom: 1px solid rgba(226, 232, 240, 0.7); font-size: 13px;">${esc(dateRangeEN)}</td>
                </tr>
                <tr>
                  <td style="padding: 11px 16px; font-weight: 600; color: #64748b; border-bottom: 1px solid rgba(226, 232, 240, 0.7); font-size: 13px; vertical-align: top;">Venue</td>
                  <td style="padding: 11px 16px; color: #0f172a; font-weight: 600; border-bottom: 1px solid rgba(226, 232, 240, 0.7); font-size: 13px; line-height: 1.5;">${esc(venueEN || '-')}</td>
                </tr>
                <tr>
                  <td style="padding: 11px 16px; font-weight: 600; color: #64748b; font-size: 13px; vertical-align: top;">Digital Smart Pass</td>
                  <td style="padding: 11px 16px; font-size: 13px; font-weight: 700;">
                    <a href="${esc(passUrl)}" target="_blank" style="color: #6d4ee8; text-decoration: underline;">Open Digital Smart Pass</a>
                  </td>
                </tr>
              </table>

              <p style="margin: 0 0 14px 0; font-size: 13.5px; color: #334155; line-height: 1.6;">Your ID card is attached. Please show it, or your Digital Smart Pass, at the entrance.</p>

              <p style="margin: 0 0 16px 0; font-size: 13.5px; color: #334155; line-height: 1.6;">
                <strong>Event schedule:</strong><br/>
                <a href="${esc(scheduleUrl)}" target="_blank" style="color: #2563eb; text-decoration: underline; word-break: break-all;">${esc(scheduleUrl)}</a>
              </p>

              <div style="margin: 18px 0 20px 0;">
                <a href="${esc(scheduleUrl)}" target="_blank" style="display: inline-block; padding: 10px 20px; background: linear-gradient(135deg, #6d4ee8 0%, #4c1d95 100%); color: #ffffff !important; text-decoration: none; border-radius: 8px; font-size: 13px; font-weight: 700; letter-spacing: 0.3px;">View Event Schedule</a>
                &nbsp;&nbsp;
                <a href="${esc(passUrl)}" target="_blank" style="display: inline-block; padding: 9px 18px; background: rgba(255, 255, 255, 0.9); color: #4c1d95 !important; text-decoration: none; border-radius: 8px; font-size: 13px; font-weight: 700; border: 1.5px solid #c4b5fd;">Open Smart Pass</a>
              </div>

              <p style="margin: 0 0 10px 0; font-size: 14px; color: #334155;">We look forward to seeing you!</p>
              <p style="margin: 0 0 6px 0; font-size: 14px; color: #334155; line-height: 1.6;">Warm regards,<br/><strong>${esc(teamEn)}</strong></p>

              <!-- BILINGUAL DIVIDER -->
              <div style="margin: 26px 0; border-top: 1px dashed #cbd5e1;"></div>

              <!-- KANNADA SECTION -->
              <div lang="kn" style="font-family: 'Noto Sans Kannada', 'Plus Jakarta Sans', Arial, sans-serif; color: #1e293b;">
                <div style="margin-bottom: 12px;">
                  <span style="display: inline-block; padding: 5px 14px; background-color: #ecfdf5; color: #047857; border-radius: 9999px; font-size: 11px; font-weight: 700;">ನೋಂದಣಿ ದೃಢಪಟ್ಟಿದೆ</span>
                </div>

                <p style="margin: 0 0 12px 0; font-size: 14px; color: #334155; line-height: 1.75;">${salutationKnHtml}</p>
                <p style="margin: 0 0 12px 0; font-size: 14px; color: #334155; line-height: 1.75;"><strong>${esc(greetingOrgKn)}</strong> ವತಿಯಿಂದ ನಿಮಗೆ ಆದರದ ಸ್ವಾಗತ.</p>
                <p style="margin: 0 0 16px 0; font-size: 14px; color: #334155; line-height: 1.75;"><strong>${esc(editionKnPhrase)} ${esc(eventKnTitle)}</strong> ಕಾರ್ಯಕ್ರಮಕ್ಕೆ ನೀವು ನೋಂದಾಯಿಸಿಕೊಂಡಿರುವುದಕ್ಕೆ ಧನ್ಯವಾದಗಳು. ನಿಮ್ಮ ಆಗಮನದ ನಿರೀಕ್ಷೆಯಲ್ಲಿ ನಾವು.</p>

                <!-- VISITOR PASS CARD (KANNADA) -->
                <table width="100%" cellpadding="0" cellspacing="0" border="0" style="width: 100%; border-collapse: collapse; margin: 16px 0; background: rgba(248, 250, 252, 0.58); border-radius: 12px; overflow: hidden; border: 1px solid rgba(203, 213, 225, 0.85);">
                  <tr>
                    <td colspan="2" style="padding: 10px 16px; background: rgba(237, 233, 254, 0.65); color: #4c1d95; font-size: 12px; font-weight: 700; border-bottom: 1px solid rgba(203, 213, 225, 0.7);">ನಿಮ್ಮ ಪ್ರವೇಶ ಪತ್ರದ ವಿವರ</td>
                  </tr>
                  <tr>
                    <td style="padding: 11px 16px; font-weight: 600; color: #64748b; width: 42%; border-bottom: 1px solid rgba(226, 232, 240, 0.7); font-size: 13px; vertical-align: top;">ತ್ವರಿತ ಪ್ರವೇಶ ಸಂಖ್ಯೆ</td>
                    <td style="padding: 11px 16px; color: #2563eb; font-weight: 700; border-bottom: 1px solid rgba(226, 232, 240, 0.7); font-size: 15px;">${esc(entryCode)}</td>
                  </tr>
                  <tr>
                    <td style="padding: 11px 16px; font-weight: 600; color: #64748b; border-bottom: 1px solid rgba(226, 232, 240, 0.7); font-size: 13px; vertical-align: top;">ದಿನಾಂಕ</td>
                    <td style="padding: 11px 16px; color: #0f172a; font-weight: 600; border-bottom: 1px solid rgba(226, 232, 240, 0.7); font-size: 13px;">${esc(dateRangeKN)}</td>
                  </tr>
                  <tr>
                    <td style="padding: 11px 16px; font-weight: 600; color: #64748b; border-bottom: 1px solid rgba(226, 232, 240, 0.7); font-size: 13px; vertical-align: top;">ಸ್ಥಳ</td>
                    <td style="padding: 11px 16px; color: #0f172a; font-weight: 600; border-bottom: 1px solid rgba(226, 232, 240, 0.7); font-size: 13px; line-height: 1.65;">${esc(venueKN || '-')}</td>
                  </tr>
                  <tr>
                    <td style="padding: 11px 16px; font-weight: 600; color: #64748b; font-size: 13px; vertical-align: top;">ಡಿಜಿಟಲ್ ಸ್ಮಾರ್ಟ್ ಪಾಸ್</td>
                    <td style="padding: 11px 16px; font-size: 13px; font-weight: 700;">
                      <a href="${esc(passUrl)}" target="_blank" style="color: #6d4ee8; text-decoration: underline;">ಇಲ್ಲಿ ತೆರೆಯಿರಿ</a>
                    </td>
                  </tr>
                </table>

                <p style="margin: 0 0 14px 0; font-size: 13.5px; color: #334155; line-height: 1.75;">ನಿಮ್ಮ ಗುರುತಿನ ಚೀಟಿಯನ್ನು ಇದರೊಂದಿಗೆ ಲಗತ್ತಿಸಿದ್ದೇವೆ. ಪ್ರವೇಶದ್ವಾರದಲ್ಲಿ ಈ ಚೀಟಿ ಅಥವಾ ಡಿಜಿಟಲ್ ಸ್ಮಾರ್ಟ್ ಪಾಸ್ ಅನ್ನು ದಯವಿಟ್ಟು ತೋರಿಸಿ.</p>

                <p style="margin: 0 0 14px 0; font-size: 13.5px; color: #334155; line-height: 1.75;">
                  <strong>ಕಾರ್ಯಕ್ರಮದ ವೇಳಾಪಟ್ಟಿ:</strong><br/>
                  <a href="${esc(scheduleUrl)}" target="_blank" style="color: #2563eb; text-decoration: underline; word-break: break-all;">${esc(scheduleUrl)}</a>
                </p>

                <p style="margin: 0 0 10px 0; font-size: 14px; color: #334155; line-height: 1.75;">ಬನ್ನಿ, ಎಕ್ಸ್‌ಪೋದಲ್ಲಿ ಭೇಟಿಯಾಗೋಣ!</p>
                <p style="margin: 0; font-size: 14px; color: #334155; line-height: 1.75;">ಆದರಪೂರ್ವಕ ವಂದನೆಗಳೊಂದಿಗೆ,<br/><strong>${esc(teamKn)}</strong></p>
              </div>

            </td>
          </tr>

          <!-- BRANDED SIGNATURE & FOOTER WITH SWAGATHAM VMS -->
          <tr>
            <td style="background-color: rgba(245, 243, 255, 0.78); padding: 22px 24px; border-top: 1px solid rgba(237, 233, 254, 0.9); text-align: center;">
              <div style="margin-bottom: 6px;">
                <img src="${logoTextSrc}" alt="Swagatham" width="128" style="display: inline-block; vertical-align: middle; max-width: 128px; height: auto; border: 0; background: transparent;" />
                <span style="display: inline-block; vertical-align: middle; font-size: 11px; font-weight: 800; color: #6d4ee8; margin-left: 6px; padding: 2px 8px; background: #ede9fe; border-radius: 4px; letter-spacing: 0.9px;">EXHIBITION</span>
              </div>
              <div style="font-size: 12px; color: #6b21a8; font-weight: 600;">Visitor Access Management System</div>

              <div style="margin: 14px 0 10px 0; height: 1px; background: linear-gradient(90deg, transparent, #ddd6fe, transparent);"></div>

              <div style="font-size: 11px; color: #64748b; line-height: 1.6;">
                This is an automated visitor pass email. Please carry your attached ID card or Digital Smart Pass.
              </div>
              <div lang="kn" style="margin-top: 4px; font-family: 'Noto Sans Kannada', 'Plus Jakarta Sans', Arial, sans-serif; font-size: 11px; color: #64748b; line-height: 1.7;">
                ಇದು ಸ್ವಯಂಚಾಲಿತವಾಗಿ ಕಳುಹಿಸಲಾದ ಇಮೇಲ್. ಬರುವಾಗ ನಿಮ್ಮ ಗುರುತಿನ ಚೀಟಿ ಅಥವಾ ಡಿಜಿಟಲ್ ಸ್ಮಾರ್ಟ್ ಪಾಸ್ ಜೊತೆಗಿರಲಿ.
              </div>
              <div style="margin-top: 8px; font-size: 11px; color: #64748b; line-height: 1;">
                <span style="display: inline-block; vertical-align: middle; margin-right: 6px;">Powered by</span>
                <img src="${spandanaLogoSrc}" alt="Spandana Innovative Technologies" width="79" height="32" style="display: inline-block; vertical-align: middle; width: 79px; height: 32px; border: 0; background: transparent;" />
              </div>
            </td>
          </tr>

          <!--[if gte mso 9]>
            </v:textbox>
          </v:rect>
          <![endif]-->
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function buildAckTextMessage({ visitorName, eventName, dateRange, signOff }) {
  return [
    `Dear ${visitorName},`,
    '',
    `Your ID card for ${eventName} scheduled on ${dateRange} has been generated and is attached with this message.`,
    '',
    'Please use this ID card for event entry and related purposes.',
    '',
    'This message is shared for your reference.',
    '',
    'Regards,',
    signOff
  ].join('\n');
}

function buildAckKannadaTextMessage({ visitorName, eventName, dateRange, signOff }) {
  const salutation = visitorName ? `ಆತ್ಮೀಯ ${visitorName} ಅವರೇ,` : 'ಆತ್ಮೀಯ ಅತಿಥಿಗಳೇ,';
  return [
    salutation,
    '',
    `${dateRange} ರಂದು ನಡೆಯಲಿರುವ ${eventName} ಕಾರ್ಯಕ್ರಮದ ನಿಮ್ಮ ಗುರುತಿನ ಚೀಟಿಯನ್ನು (ID ಕಾರ್ಡ್) ಸಿದ್ಧಪಡಿಸಿ ಈ ಇಮೇಲ್‌ನೊಂದಿಗೆ ಲಗತ್ತಿಸಲಾಗಿದೆ.`,
    '',
    'ಕಾರ್ಯಕ್ರಮದ ಪ್ರವೇಶ ಮತ್ತು ಸಂಬಂಧಿತ ಸೌಲಭ್ಯಗಳಿಗಾಗಿ ದಯವಿಟ್ಟು ಈ ID ಕಾರ್ಡ್ ಅನ್ನು ಬಳಸಿ.',
    '',
    'ನಿಮ್ಮ ಮಾಹಿತಿಗಾಗಿ ಇದನ್ನು ಕಳುಹಿಸಲಾಗಿದೆ.',
    '',
    'ಸಾದರ ವಂದನೆಗಳೊಂದಿಗೆ,',
    signOff
  ].join('\n');
}

// Load or generate dedicated AES-256 encryption key for Exhibition PII (isolated from vams.db)
function getEncryptionKey() {
  if (process.env.EXHIBITION_DATA_KEY && process.env.EXHIBITION_DATA_KEY.length >= 64) {
    return Buffer.from(process.env.EXHIBITION_DATA_KEY.slice(0, 64), 'hex');
  }
  if (fs.existsSync(EXHIBITION_KEY_PATH)) {
    const hex = fs.readFileSync(EXHIBITION_KEY_PATH, 'utf8').trim();
    if (/^[0-9a-fA-F]{64}$/.test(hex)) return Buffer.from(hex, 'hex');
  }
  const newKey = crypto.randomBytes(32);
  fs.writeFileSync(EXHIBITION_KEY_PATH, newKey.toString('hex'), { mode: 0o600 });
  return newKey;
}

const DATA_KEY = getEncryptionKey();
const EX_JWT_SECRET = process.env.EXHIBITION_JWT_SECRET || crypto.createHmac('sha256', DATA_KEY).update('SWAGATHAM_EXHIBITION_JWT_V1').digest('hex');

function encryptPII(plaintext) {
  if (!plaintext) return null;
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', DATA_KEY, iv);
  const encrypted = Buffer.concat([cipher.update(String(plaintext), 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
}

function decryptPII(payload) {
  if (!payload || !String(payload).includes(':')) return null;
  try {
    const [ivHex, tagHex, encHex] = String(payload).split(':');
    const decipher = crypto.createDecipheriv('aes-256-gcm', DATA_KEY, Buffer.from(ivHex, 'hex'));
    decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
    const decrypted = Buffer.concat([decipher.update(Buffer.from(encHex, 'hex')), decipher.final()]);
    return decrypted.toString('utf8');
  } catch {
    return null;
  }
}

function hmacPII(val) {
  if (!val) return null;
  return crypto.createHmac('sha256', DATA_KEY).update(String(val).trim().toLowerCase()).digest('hex');
}

function maskMobile(mobile) {
  const s = String(mobile || '').replace(/\D/g, '');
  if (s.length < 4) return '******';
  return `${s.slice(0, 2)}${'X'.repeat(Math.max(2, s.length - 4))}${s.slice(-2)}`;
}

function maskEmail(email) {
  if (!email || !String(email).includes('@')) return null;
  const [user, domain] = String(email).split('@');
  const u = user.length <= 2 ? user[0] + '*' : user.slice(0, 2) + '***';
  return `${u}@${domain}`;
}

const DEFAULT_PUBLIC_BASE_URL = 'https://vams.spandanatech.in';

function getConfiguredPublicBaseUrl(getSetting = null) {
  const envUrl = process.env.APP_PUBLIC_URL || process.env.APP_URL;
  if (envUrl && String(envUrl).trim()) return String(envUrl).trim().replace(/\/+$/, '');
  if (typeof getSetting === 'function') {
    const settingUrl = getSetting('app_url');
    if (settingUrl && String(settingUrl).trim()) return String(settingUrl).trim().replace(/\/+$/, '');
  }
  return '';
}

function getAppBaseUrl(req, getSetting = null) {
  const configured = getConfiguredPublicBaseUrl(getSetting);
  if (configured) return configured;
  if (req && req.headers) {
    const origin = req.headers.origin;
    if (origin) return String(origin).trim().replace(/\/+$/, '');
    const referer = req.headers.referer;
    if (referer) {
      try {
        const u = new URL(referer);
        return `${u.protocol}//${u.host}`;
      } catch {}
    }
    const host = req.headers['x-forwarded-host'] || req.headers.host;
    if (host) {
      const proto = req.headers['x-forwarded-proto'] || req.protocol || 'https';
      return `${proto}://${host}`.replace(':8000', ':5180').replace(/\/+$/, '');
    }
  }
  return DEFAULT_PUBLIC_BASE_URL;
}

function initExhibitionDb() {
  const exDb = new DatabaseSync(EXHIBITION_DB_PATH);
  exDb.exec('PRAGMA foreign_keys = ON');
  exDb.exec('PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL; PRAGMA busy_timeout = 5000;');
  exDb.exec(`
    CREATE TABLE IF NOT EXISTS exhibition_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      edition_label TEXT DEFAULT '5th Edition • Udyami Vokkaliga',
      organizer_name TEXT NOT NULL DEFAULT 'First Circle',
      processor_name TEXT NOT NULL DEFAULT 'Spandana Innovative Technologies',
      organizer_logo TEXT DEFAULT '/exhibition/first-circle-logo.png',
      swagatham_logo TEXT DEFAULT '/logo.png',
      spandana_logo TEXT DEFAULT '/exhibition/spandana-logo-blue.png',
      banner_image TEXT DEFAULT '/exhibition/first-circle-expo-2027-banner.jpg',
      public_base_url TEXT,
      venue TEXT,
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'ACTIVE',
      reentry_policy TEXT NOT NULL DEFAULT 'FLAG_DUPLICATE',
      retention_days INTEGER NOT NULL DEFAULT 30,
      retention_expires_at TEXT,
      dpo_name TEXT DEFAULT 'Data Protection Officer',
      dpo_email TEXT DEFAULT 'privacy@spandanatech.in',
      notice_version TEXT DEFAULT 'v1.0-DPDP-2023',
      sessions_json TEXT DEFAULT '[]',
      categories_json TEXT DEFAULT '["GENERAL","TRADE_BUYER","VIP","SPEAKER","MEDIA","DELEGATE"]',
      config_json TEXT DEFAULT '{}',
      pass_layout_json TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS exhibition_users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event_id INTEGER NOT NULL,
      username TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      name TEXT NOT NULL,
      role TEXT NOT NULL,
      stall_number TEXT,
      company_name TEXT,
      stall_token TEXT UNIQUE,
      active INTEGER DEFAULT 1,
      last_login TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(event_id) REFERENCES exhibition_events(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS exhibition_visitors (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event_id INTEGER NOT NULL,
      express_code TEXT UNIQUE NOT NULL,
      pass_token TEXT UNIQUE NOT NULL,
      share_pin TEXT NOT NULL,
      name TEXT NOT NULL,
      mobile_enc TEXT,
      mobile_hmac TEXT,
      mobile_masked TEXT,
      mobile_last4 TEXT,
      email_enc TEXT,
      email_masked TEXT,
      company TEXT,
      designation TEXT,
      district TEXT,
      taluk TEXT,
      category TEXT DEFAULT 'GENERAL',
      is_vip INTEGER DEFAULT 0,
      registration_type TEXT DEFAULT 'PRE_REGISTERED',
      counter_id TEXT,
      registered_by_user_id INTEGER,
      entry_status TEXT DEFAULT 'REGISTERED',
      entry_count INTEGER DEFAULT 0,
      first_entry_at TEXT,
      last_entry_at TEXT,
      exit_at TEXT,
      dpdp_erased INTEGER DEFAULT 0,
      erased_at TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(event_id) REFERENCES exhibition_events(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_ex_visitors_event_hmac ON exhibition_visitors(event_id, mobile_hmac);
    CREATE INDEX IF NOT EXISTS idx_ex_visitors_event_last4 ON exhibition_visitors(event_id, mobile_last4);

    CREATE TABLE IF NOT EXISTS exhibition_entries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event_id INTEGER NOT NULL,
      visitor_id INTEGER NOT NULL,
      scan_type TEXT NOT NULL DEFAULT 'ENTRY',
      counter_name TEXT DEFAULT 'Main Gate',
      session_name TEXT,
      scanned_by_user_id INTEGER,
      flag_status TEXT DEFAULT 'OK',
      client_scan_id TEXT UNIQUE,
      scanned_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(event_id) REFERENCES exhibition_events(id) ON DELETE CASCADE,
      FOREIGN KEY(visitor_id) REFERENCES exhibition_visitors(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS dpdp_consent_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event_id INTEGER NOT NULL,
      visitor_id INTEGER NOT NULL,
      purpose_code TEXT NOT NULL,
      target_exhibitor_id INTEGER,
      granted INTEGER NOT NULL DEFAULT 1,
      notice_version TEXT NOT NULL,
      consent_channel TEXT DEFAULT 'WEB_FORM',
      withdrawn_at TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(event_id) REFERENCES exhibition_events(id) ON DELETE CASCADE,
      FOREIGN KEY(visitor_id) REFERENCES exhibition_visitors(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS exhibitor_leads (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event_id INTEGER NOT NULL,
      exhibitor_id INTEGER NOT NULL,
      visitor_id INTEGER NOT NULL,
      capture_mode TEXT NOT NULL,
      shared_fields_json TEXT NOT NULL DEFAULT '["name","mobile","email","company"]',
      consent_log_id INTEGER,
      lead_status TEXT NOT NULL DEFAULT 'NEW',
      notes TEXT,
      captured_at TEXT DEFAULT CURRENT_TIMESTAMP,
      withdrawn_at TEXT,
      UNIQUE(event_id, exhibitor_id, visitor_id),
      FOREIGN KEY(event_id) REFERENCES exhibition_events(id) ON DELETE CASCADE,
      FOREIGN KEY(exhibitor_id) REFERENCES exhibition_users(id) ON DELETE CASCADE,
      FOREIGN KEY(visitor_id) REFERENCES exhibition_visitors(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS dpdp_grievances (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event_id INTEGER NOT NULL,
      ref_code TEXT UNIQUE NOT NULL,
      visitor_id INTEGER,
      complainant_name TEXT NOT NULL,
      contact_masked TEXT,
      category TEXT NOT NULL,
      description TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'OPEN',
      resolution_notes TEXT,
      resolved_at TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(event_id) REFERENCES exhibition_events(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS exhibition_audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event_id INTEGER,
      actor_user_id INTEGER,
      actor_role TEXT,
      action TEXT NOT NULL,
      entity TEXT NOT NULL,
      entity_id INTEGER,
      details TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS exhibition_group_passes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event_id INTEGER NOT NULL,
      group_code TEXT UNIQUE NOT NULL,
      group_token TEXT UNIQUE NOT NULL,
      group_name TEXT NOT NULL,
      coordinator_name TEXT,
      coordinator_mobile_enc TEXT,
      coordinator_mobile_masked TEXT,
      category TEXT NOT NULL DEFAULT 'OFFICIAL_DELEGATION',
      max_slots INTEGER NOT NULL DEFAULT 40,
      used_slots INTEGER NOT NULL DEFAULT 0,
      active INTEGER NOT NULL DEFAULT 1,
      notes TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(event_id) REFERENCES exhibition_events(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS exhibition_group_scans (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event_id INTEGER NOT NULL,
      group_pass_id INTEGER NOT NULL,
      headcount_increment INTEGER NOT NULL DEFAULT 1,
      counter_name TEXT DEFAULT 'VIP Entry Gate',
      scanned_by_user_id INTEGER,
      flag_status TEXT NOT NULL DEFAULT 'GROUP_SLOT_OK',
      client_scan_id TEXT UNIQUE,
      scanned_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(event_id) REFERENCES exhibition_events(id) ON DELETE CASCADE,
      FOREIGN KEY(group_pass_id) REFERENCES exhibition_group_passes(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS footfall_reconciliation_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event_id INTEGER NOT NULL,
      window_date TEXT NOT NULL,
      window_label TEXT NOT NULL,
      qr_verified_entries INTEGER NOT NULL DEFAULT 0,
      qr_unique_visitors INTEGER NOT NULL DEFAULT 0,
      group_qr_headcount INTEGER NOT NULL DEFAULT 0,
      dfmd_count INTEGER,
      cctv_ai_count INTEGER,
      wifi_device_count INTEGER,
      gap_notes TEXT,
      recorded_by_user_id INTEGER,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(event_id) REFERENCES exhibition_events(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS exhibition_cctv_api_keys (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event_id INTEGER NOT NULL,
      label TEXT NOT NULL,
      key_prefix TEXT NOT NULL,
      key_hash TEXT NOT NULL UNIQUE,
      active INTEGER NOT NULL DEFAULT 1,
      last_used_at TEXT,
      created_by_user_id INTEGER,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(event_id) REFERENCES exhibition_events(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS cctv_footfall_counts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event_id INTEGER NOT NULL,
      camera_id TEXT NOT NULL,
      camera_name TEXT,
      zone TEXT DEFAULT 'MAIN_GATE',
      event_date TEXT NOT NULL,
      window_start TEXT NOT NULL,
      window_end TEXT,
      in_count INTEGER NOT NULL DEFAULT 0,
      out_count INTEGER NOT NULL DEFAULT 0,
      occupancy_estimate INTEGER,
      count_mode TEXT NOT NULL DEFAULT 'INCREMENTAL',
      external_record_id TEXT,
      meta_json TEXT,
      api_key_id INTEGER,
      recorded_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(event_id) REFERENCES exhibition_events(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_cctv_event_date ON cctv_footfall_counts(event_id, event_date, camera_id);
    CREATE UNIQUE INDEX IF NOT EXISTS idx_cctv_event_ext_id ON cctv_footfall_counts(event_id, external_record_id) WHERE external_record_id IS NOT NULL;

    CREATE TABLE IF NOT EXISTS exhibition_notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event_id INTEGER NOT NULL,
      visitor_id INTEGER NOT NULL,
      channel TEXT NOT NULL,
      template_name TEXT,
      status TEXT NOT NULL DEFAULT 'QUEUED',
      provider_message_id TEXT,
      attempts INTEGER NOT NULL DEFAULT 0,
      error_message TEXT,
      next_attempt_at TEXT,
      sent_at TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(event_id) REFERENCES exhibition_events(id) ON DELETE CASCADE,
      FOREIGN KEY(visitor_id) REFERENCES exhibition_visitors(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_ex_notif_status ON exhibition_notifications(status, next_attempt_at);
    CREATE INDEX IF NOT EXISTS idx_ex_notif_visitor ON exhibition_notifications(visitor_id, channel);
  `);

  // Safe schema upgrades for existing exhibitions.db files
  try { exDb.exec("ALTER TABLE exhibition_users ADD COLUMN stall_type TEXT DEFAULT 'MAIN_STALL'"); } catch {}
  try { exDb.exec("ALTER TABLE exhibition_events ADD COLUMN edition_label TEXT DEFAULT '5th Edition • Udyami Vokkaliga'"); } catch {}
  try { exDb.exec("ALTER TABLE exhibition_events ADD COLUMN organizer_logo TEXT DEFAULT '/exhibition/first-circle-logo.png'"); } catch {}
  try { exDb.exec("ALTER TABLE exhibition_events ADD COLUMN swagatham_logo TEXT DEFAULT '/logo.png'"); } catch {}
  try { exDb.exec("ALTER TABLE exhibition_events ADD COLUMN spandana_logo TEXT DEFAULT '/exhibition/spandana-logo-blue.png'"); } catch {}
  try { exDb.exec("UPDATE exhibition_events SET spandana_logo='/exhibition/spandana-logo-blue.png' WHERE spandana_logo IN ('/exhibition/spandana-logo.svg', '/exhibition/spandana-logo.png') OR spandana_logo IS NULL"); } catch {}
  try { exDb.exec("ALTER TABLE exhibition_events ADD COLUMN banner_image TEXT DEFAULT '/exhibition/first-circle-expo-2027-banner.jpg'"); } catch {}
  try { exDb.exec("ALTER TABLE exhibition_events ADD COLUMN public_base_url TEXT"); } catch {}
  try { exDb.exec("ALTER TABLE exhibition_events ADD COLUMN pass_layout_json TEXT"); } catch {}
  try { exDb.exec("ALTER TABLE exhibition_events ADD COLUMN reference_docs_json TEXT DEFAULT '[]'"); } catch {}
  try { exDb.exec("ALTER TABLE exhibition_visitors ADD COLUMN district TEXT"); } catch {}
  try { exDb.exec("ALTER TABLE exhibition_visitors ADD COLUMN taluk TEXT"); } catch {}
  try { exDb.exec("ALTER TABLE exhibition_visitors ADD COLUMN email_hmac TEXT"); } catch {}
  try { exDb.exec("ALTER TABLE exhibition_visitors ADD COLUMN custom_fields_json TEXT DEFAULT '{}'"); } catch {}
  try { exDb.exec("CREATE INDEX IF NOT EXISTS idx_ex_visitors_event_email_hmac ON exhibition_visitors(event_id, email_hmac)"); } catch {}
  // Backfill email_hmac for any existing non-erased rows missing it
  try {
    const missingEmailHmac = exDb.prepare('SELECT id, email_enc FROM exhibition_visitors WHERE email_enc IS NOT NULL AND email_hmac IS NULL AND dpdp_erased = 0').all();
    const updHmac = exDb.prepare('UPDATE exhibition_visitors SET email_hmac=? WHERE id=?');
    for (const row of missingEmailHmac) {
      const dec = decryptPII(row.email_enc);
      if (dec) updHmac.run(hmacPII(dec), row.id);
    }
  } catch {}

  seedDemoExhibitionIfEmpty(exDb);
  upgradeLegacySeededDefaults(exDb);
  return exDb;
}

const STRONG_DEMO_PASSWORDS = {
  'fc.admin': { weak: 'admin123', strong: 'Fc#9mK2$pL7!vR4w' },
  'ex.volunteer': { weak: 'vol123', strong: 'ExV@8nP4!wZ6#mT2' },
  'ex.vip': { weak: 'vip123', strong: 'Vip#5kQ9$bN3!xL8' },
  'stall.a01': { weak: 'stall123', strong: 'StlA#7rW4!mK8$p2' },
  'stall.b04': { weak: 'stall123', strong: 'StlB$6tY2#nM9!v5' }
};

function upgradeLegacySeededDefaults(exDb) {
  // Auto-rotate weak seeded passwords in existing exhibitions.db to strong passwords
  for (const [uname, pair] of Object.entries(STRONG_DEMO_PASSWORDS)) {
    const row = exDb.prepare('SELECT id, password_hash FROM exhibition_users WHERE username=?').get(uname);
    if (row && bcrypt.compareSync(pair.weak, row.password_hash)) {
      exDb.prepare('UPDATE exhibition_users SET password_hash=? WHERE id=?').run(bcrypt.hashSync(pair.strong, 10), row.id);
    }
  }
  // Align seeded event defaults with First Circle Expo 2027 banner + MOM
  const ev = exDb.prepare("SELECT * FROM exhibition_events WHERE slug IN ('first-circle-expo-2027', 'first-circle-2026') ORDER BY id ASC LIMIT 1").get();
  if (ev) {
    const cats = JSON.parse(ev.categories_json || '[]');
    if (!cats.includes('FARMER')) {
      cats.splice(1, 0, 'FARMER');
      exDb.prepare('UPDATE exhibition_events SET categories_json=? WHERE id=?').run(JSON.stringify(cats), ev.id);
    }
    const isOldSeeded = ev.venue === 'Spoorthy Convention Pavilion, Bengaluru' || ev.venue === 'Crimson Lotus Building Conference Hall';
    if (isOldSeeded) {
      exDb.prepare(`
        UPDATE exhibition_events
        SET slug = 'first-circle-expo-2027',
            name = 'First Circle Udyami Vokkaliga Expo 2027',
            edition_label = '5th Edition • Udyami Vokkaliga',
            organizer_name = 'First Circle',
            processor_name = 'Spandana Innovative Technologies',
            venue = 'Gate No. 4, Gayatri Grand & Gayatri Vriksha, Palace Grounds, Bengaluru',
            start_date = '2027-01-08',
            end_date = '2027-01-10',
            retention_expires_at = '2027-02-09',
            reentry_policy = 'ALLOW_MULTIPLE',
            organizer_logo = COALESCE(organizer_logo, '/exhibition/first-circle-logo.png'),
            swagatham_logo = COALESCE(swagatham_logo, '/logo.png'),
            spandana_logo = '/exhibition/spandana-logo-blue.png',
            banner_image = COALESCE(banner_image, '/exhibition/first-circle-expo-2027-banner.jpg')
        WHERE id = ?
      `).run(ev.id);
    }
  }
}

function seedDemoExhibitionIfEmpty(exDb) {
  const count = exDb.prepare('SELECT COUNT(*) c FROM exhibition_events').get().c;
  if (count > 0) return;

  const ev = exDb.prepare(`
    INSERT INTO exhibition_events (
      slug, name, edition_label, organizer_name, processor_name,
      organizer_logo, swagatham_logo, spandana_logo, banner_image,
      venue, start_date, end_date,
      status, reentry_policy, retention_days, retention_expires_at,
      dpo_name, dpo_email, notice_version, sessions_json, categories_json
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'ACTIVE', 'ALLOW_MULTIPLE', 30, ?, ?, ?, 'v1.0-DPDP-2023', ?, ?)
  `).run(
    'first-circle-expo-2027',
    'First Circle Udyami Vokkaliga Expo 2027',
    '5th Edition • Udyami Vokkaliga',
    'First Circle',
    'Spandana Innovative Technologies',
    '/exhibition/first-circle-logo.png',
    '/logo.png',
    '/exhibition/spandana-logo-blue.png',
    '/exhibition/first-circle-expo-2027-banner.jpg',
    'Gate No. 4, Gayatri Grand & Gayatri Vriksha, Palace Grounds, Bengaluru',
    '2027-01-08',
    '2027-01-10',
    '2027-02-09',
    'DPO - First Circle & Spandana',
    'dpo@spandanatech.in',
    JSON.stringify(['Main Stage — Inauguration & Keynote', 'Main Stage — District & Sector Samavesha', 'Business Stage — MSME, Start-Ups & NRI Forum', 'Main Exhibition Hall (144 Stalls)', 'Farmers Market & Santhe Marketplace']),
    JSON.stringify(['GENERAL', 'FARMER', 'TRADE_BUYER', 'VIP', 'SPEAKER', 'MEDIA', 'DELEGATE'])
  );
  const eventId = Number(ev.lastInsertRowid);

  const hash = (pw) => bcrypt.hashSync(pw, 10);
  const insUser = exDb.prepare(`
    INSERT INTO exhibition_users (event_id, username, password_hash, name, role, stall_number, company_name, stall_token, stall_type)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insUser.run(eventId, 'fc.admin', hash(STRONG_DEMO_PASSWORDS['fc.admin'].strong), 'First Circle Organizer', 'FIRST_CIRCLE_ADMIN', null, 'First Circle', null, null);
  insUser.run(eventId, 'ex.volunteer', hash(STRONG_DEMO_PASSWORDS['ex.volunteer'].strong), 'Gate Volunteer Counter 1', 'REG_VOLUNTEER', null, 'Registration Desk', null, null);
  insUser.run(eventId, 'ex.vip', hash(STRONG_DEMO_PASSWORDS['ex.vip'].strong), 'VIP Escort Lead', 'VIP_HANDLER', null, 'VIP Protocol Team', null, null);
  insUser.run(eventId, 'stall.a01', hash(STRONG_DEMO_PASSWORDS['stall.a01'].strong), 'Ananya Rao', 'EXHIBITOR', 'A-01', 'Spanadana Tech Solutions', 'STALL-' + crypto.randomBytes(6).toString('hex').toUpperCase(), 'MAIN_STALL');
  insUser.run(eventId, 'stall.b04', hash(STRONG_DEMO_PASSWORDS['stall.b04'].strong), 'Vikram Mehta', 'EXHIBITOR', 'S-04', 'Spoorthy Santhe Crafts', 'STALL-' + crypto.randomBytes(6).toString('hex').toUpperCase(), 'SANTHE');
}

function generateExpressCode(exDb) {
  for (let i = 0; i < 10; i++) {
    const num = crypto.randomInt(1000, 9999);
    const code = `FC-${num}`;
    const exists = exDb.prepare('SELECT id FROM exhibition_visitors WHERE express_code=?').get(code);
    if (!exists) return code;
  }
  return 'FC-' + crypto.randomBytes(3).toString('hex').toUpperCase();
}

function csvEscape(val) {
  const s = val == null ? '' : String(val);
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function mountExhibitionModule(app, { secret, sendEmail = null, getSetting = null }) {
  if (process.env.ENABLE_EXHIBITION_MODULE === 'false') {
    console.log('[Swagatham Exhibition] Module disabled by ENABLE_EXHIBITION_MODULE=false');
    return;
  }

  const exDb = initExhibitionDb();
  const router = express.Router();

  // ==================== MSG91 WHATSAPP / SMS & EMAIL ACKNOWLEDGEMENT DISPATCHER ====================
  let notifWorkerBusy = false;

  function enqueueVisitorAcknowledgements({ event, visitorId, hasEmail, delaySeconds = 8, channels = null }) {
    const cfg = getEventConfig(event);
    if (cfg.ackEnabled === false && !channels) return;
    const sendWa = channels ? channels.includes('WHATSAPP') : (cfg.ackWhatsappEnabled !== false);
    const sendMail = channels ? channels.includes('EMAIL') : (cfg.ackEmailEnabled !== false && hasEmail);
    const sendSms = channels ? channels.includes('SMS') : false;

    const nextAt = new Date(Date.now() + Math.max(0, delaySeconds) * 1000).toISOString();
    const waTemplate = cfg.waTemplateName || process.env.MSG91_WA_TEMPLATE_NAME || 'exhibition_pass_ack';
    const ins = exDb.prepare(`
      INSERT INTO exhibition_notifications (event_id, visitor_id, channel, template_name, status, next_attempt_at)
      VALUES (?, ?, ?, ?, 'QUEUED', ?)
    `);
    if (sendWa) ins.run(event.id, visitorId, 'WHATSAPP', waTemplate, nextAt);
    if (sendMail && hasEmail) ins.run(event.id, visitorId, 'EMAIL', 'exhibition_pass_ack_email', nextAt);
    if (sendSms) ins.run(event.id, visitorId, 'SMS', process.env.MSG91_SMS_TEMPLATE_ID || 'exhibition_pass_sms', nextAt);
  }

  async function buildCardPngBuffer(passToken, expressCode, baseUrl) {
    const cardPath = getCardFilePath(passToken);
    if (cardPath && fs.existsSync(cardPath)) {
      return fs.readFileSync(cardPath);
    }
    const passUrl = `${baseUrl}/?exhibitionPass=${passToken}`;
    return QRCode.toBuffer(passUrl || expressCode, { margin: 2, width: 480 });
  }

  async function sendMsg91WhatsApp({ mobile10, visitorName, eventName, dateRange, signOff, passToken, cardImageUrl, templateName, langCode }) {
    const authKey = process.env.MSG91_AUTH_KEY || '';
    const integratedNumber = String(process.env.MSG91_WHATSAPP_INTEGRATED_NUMBER || '').replace(/\D/g, '');
    const tplName = templateName || process.env.MSG91_WA_TEMPLATE_NAME || 'exhibition_pass_ack';
    const tplLang = langCode || process.env.MSG91_WA_TEMPLATE_LANG || 'en';
    const hasUrlBtn = process.env.MSG91_WA_HAS_URL_BUTTON === 'true';

    const components = {
      header_1: {
        type: 'image',
        value: cardImageUrl
      },
      body_1: { type: 'text', value: String(visitorName || 'Visitor').slice(0, 80) },
      body_2: { type: 'text', value: String(eventName || 'Exhibition').slice(0, 120) },
      body_3: { type: 'text', value: String(dateRange || '').slice(0, 60) },
      body_4: { type: 'text', value: String(signOff || 'Organizer').slice(0, 60) }
    };
    if (hasUrlBtn) {
      components.button_1 = { subtype: 'url', type: 'text', value: passToken };
    }

    const body = {
      integrated_number: integratedNumber,
      content_type: 'template',
      payload: {
        messaging_product: 'whatsapp',
        type: 'template',
        template: {
          name: tplName,
          language: { code: tplLang, policy: 'deterministic' },
          to_and_components: [
            {
              to: [`91${mobile10}`],
              components
            }
          ]
        }
      }
    };

    if (!authKey || !integratedNumber) {
      const preview = buildAckTextMessage({ visitorName, eventName, dateRange, signOff });
      console.log(`[EXHIBITION WHATSAPP SIMULATION -> ${maskMobile(mobile10)}]\n${preview}\nCard URL: ${cardImageUrl}`);
      return { ok: true, simulated: true, providerMessageId: `SIM-WA-${Date.now()}` };
    }

    const resp = await fetch('https://control.msg91.com/api/v5/whatsapp/whatsapp-outbound-message/bulk', {
      method: 'POST',
      headers: {
        accept: 'application/json',
        'content-type': 'application/json',
        authkey: authKey
      },
      body: JSON.stringify(body)
    });
    const text = await resp.text();
    let data = {};
    try { data = JSON.parse(text); } catch {}
    if (!resp.ok || data.hasError || data.status === 'fail' || data.type === 'error') {
      return { ok: false, error: data.message || data.errors || `HTTP ${resp.status}: ${text.slice(0, 160)}` };
    }
    const msgId = data.request_id || data.data?.request_id || data.data?.message_uuid || data.message_id || null;
    return { ok: true, providerMessageId: msgId ? String(msgId) : null };
  }

  async function sendMsg91SmsFallback({ mobile10, visitorName, eventName, expressCode, passUrl }) {
    const authKey = process.env.MSG91_AUTH_KEY || '';
    const templateId = process.env.MSG91_SMS_TEMPLATE_ID || '';
    if (!authKey || !templateId) {
      console.log(`[EXHIBITION SMS SIMULATION -> ${maskMobile(mobile10)}] Pass ${expressCode} for ${eventName}: ${passUrl}`);
      return { ok: true, simulated: true, providerMessageId: `SIM-SMS-${Date.now()}` };
    }
    const resp = await fetch('https://control.msg91.com/api/v5/flow/', {
      method: 'POST',
      headers: {
        accept: 'application/json',
        'content-type': 'application/json',
        authkey: authKey
      },
      body: JSON.stringify({
        template_id: templateId,
        sender: process.env.MSG91_SMS_SENDER_ID || undefined,
        short_url: '0',
        recipients: [
          {
            mobiles: `91${mobile10}`,
            name: String(visitorName || 'Visitor').slice(0, 30),
            event: String(eventName || 'Exhibition').slice(0, 30),
            code: expressCode,
            link: passUrl
          }
        ]
      })
    });
    const text = await resp.text();
    let data = {};
    try { data = JSON.parse(text); } catch {}
    if (!resp.ok || data.type === 'error') {
      return { ok: false, error: data.message || `SMS HTTP ${resp.status}` };
    }
    return { ok: true, providerMessageId: data.request_id || data.message || null };
  }

  function escapeHtml(s) {
    return String(s || '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  async function processSingleNotification(job) {
    const v = exDb.prepare(`
      SELECT v.*, e.name as event_name, e.edition_label, e.organizer_name, e.start_date, e.end_date, e.venue, e.public_base_url, e.config_json
      FROM exhibition_visitors v
      JOIN exhibition_events e ON e.id = v.event_id
      WHERE v.id = ?
    `).get(job.visitor_id);

    if (!v || v.dpdp_erased) {
      exDb.prepare("UPDATE exhibition_notifications SET status='CANCELLED', error_message='Visitor erased or removed' WHERE id=?").run(job.id);
      return;
    }

    const cfg = getEventConfig(v);
    const signOff = cfg.ackSignOff || v.organizer_name || 'Easy Events';
    const dateRange = formatEventDateRangeDMY(v.start_date, v.end_date);
    const baseUrl = getEventBaseUrl(null, v);
    const passUrl = `${baseUrl}/?exhibitionPass=${v.pass_token}`;
    const cardImageUrl = `${baseUrl}/api/exhibition/public/pass/${encodeURIComponent(v.pass_token)}/card.png`;
    const attempts = (job.attempts || 0) + 1;

    try {
      let result;
      if (job.channel === 'WHATSAPP') {
        const mobile10 = decryptPII(v.mobile_enc);
        if (!mobile10) {
          exDb.prepare("UPDATE exhibition_notifications SET status='SKIPPED', attempts=?, error_message='No mobile number' WHERE id=?").run(attempts, job.id);
          return;
        }
        result = await sendMsg91WhatsApp({
          mobile10,
          visitorName: v.name,
          eventName: v.event_name,
          dateRange,
          signOff,
          passToken: v.pass_token,
          cardImageUrl,
          templateName: job.template_name || cfg.waTemplateName,
          langCode: cfg.waTemplateLang || process.env.MSG91_WA_TEMPLATE_LANG || 'en'
        });
      } else if (job.channel === 'EMAIL') {
        const email = decryptPII(v.email_enc);
        if (!email || !sendEmail) {
          exDb.prepare("UPDATE exhibition_notifications SET status='SKIPPED', attempts=?, error_message=? WHERE id=?").run(
            attempts,
            !email ? 'No email address' : 'Email transport not configured',
            job.id
          );
          return;
        }
        const pngBuffer = await buildCardPngBuffer(v.pass_token, v.express_code, baseUrl);
        const organizerName = v.organizer_name || 'First Circle';
        const editionShort = getExhibitionEditionShort(v.edition_label);
        const editionKn = getExhibitionEditionKn(editionShort);
        const dateRangeEN = formatEventDateRangeEN(v.start_date, v.end_date);
        const dateRangeKN = formatEventDateRangeKN(v.start_date, v.end_date);
        const venueEN = v.venue || 'Gate No. 4, Gayatri Grand & Gayatri Vriksha, Palace Grounds, Bengaluru';
        const venueKN = getExhibitionVenueKn(venueEN, cfg);
        const scheduleUrl = (cfg.scheduleUrl && String(cfg.scheduleUrl).trim()) || `${baseUrl}/api/exhibition/public/schedule`;
        const teamEn = cfg.ackTeamEn || (/first circle/i.test(organizerName) ? 'Team First Circle' : `Team ${organizerName}`);
        const teamKn = cfg.ackTeamKn || (/first circle/i.test(organizerName) ? 'ಫಸ್ಟ್ ಸರ್ಕಲ್ ಬಳಗ' : `${organizerName} ಬಳಗ`);

        const textBody = buildExhibitionAckText({
          visitorName: v.name,
          eventName: v.event_name,
          editionShort,
          editionKn,
          organizerName,
          entryCode: v.express_code,
          dateRangeEN,
          dateRangeKN,
          venueEN,
          venueKN,
          passUrl,
          scheduleUrl,
          teamEn,
          teamKn
        });
        const htmlBody = buildExhibitionVisitorEmailHtml({
          visitorName: v.name,
          eventName: v.event_name,
          editionShort,
          editionKn,
          organizerName,
          entryCode: v.express_code,
          dateRangeEN,
          dateRangeKN,
          venueEN,
          venueKN,
          passUrl,
          scheduleUrl,
          teamEn,
          teamKn,
          esc: escapeHtml
        });
        const emailRes = await sendEmail({
          to: email,
          subject: `Your Visitor Pass for ${v.event_name} (${v.express_code}) | ನಿಮ್ಮ ಪ್ರವೇಶ ಪಾಸ್`,
          html: htmlBody,
          text: textBody,
          attachments: [
            {
              filename: `ID-Card-${v.express_code}.png`,
              content: pngBuffer,
              contentType: 'image/png'
            }
          ]
        });
        result = emailRes.success
          ? { ok: true, simulated: Boolean(emailRes.simulated), providerMessageId: emailRes.messageId || null }
          : { ok: false, error: emailRes.error || emailRes.reason || 'Email send failed' };
      } else if (job.channel === 'SMS') {
        const mobile10 = decryptPII(v.mobile_enc);
        if (!mobile10) {
          exDb.prepare("UPDATE exhibition_notifications SET status='SKIPPED', attempts=?, error_message='No mobile number' WHERE id=?").run(attempts, job.id);
          return;
        }
        result = await sendMsg91SmsFallback({
          mobile10,
          visitorName: v.name,
          eventName: v.event_name,
          expressCode: v.express_code,
          passUrl
        });
      } else {
        exDb.prepare("UPDATE exhibition_notifications SET status='SKIPPED', attempts=?, error_message='Unsupported channel' WHERE id=?").run(attempts, job.id);
        return;
      }

      if (result.ok) {
        const finalStatus = result.simulated ? 'SIMULATED' : 'SENT';
        exDb.prepare(`
          UPDATE exhibition_notifications
          SET status=?, provider_message_id=?, attempts=?, error_message=NULL, sent_at=CURRENT_TIMESTAMP
          WHERE id=?
        `).run(finalStatus, result.providerMessageId || null, attempts, job.id);
      } else {
        const shouldRetry = attempts < 3;
        const retryAt = new Date(Date.now() + attempts * 30000).toISOString();
        exDb.prepare(`
          UPDATE exhibition_notifications
          SET status=?, attempts=?, error_message=?, next_attempt_at=?
          WHERE id=?
        `).run(shouldRetry ? 'QUEUED' : 'FAILED', attempts, String(result.error || 'Send failed').slice(0, 240), shouldRetry ? retryAt : null, job.id);

        // Automatic SMS fallback via same MSG91 account when WhatsApp permanently fails and SMS template is configured
        if (!shouldRetry && job.channel === 'WHATSAPP' && process.env.MSG91_SMS_TEMPLATE_ID) {
          exDb.prepare(`
            INSERT INTO exhibition_notifications (event_id, visitor_id, channel, template_name, status, next_attempt_at)
            VALUES (?, ?, 'SMS', ?, 'QUEUED', ?)
          `).run(job.event_id, job.visitor_id, process.env.MSG91_SMS_TEMPLATE_ID, new Date().toISOString());
        }
      }
    } catch (err) {
      const shouldRetry = attempts < 3;
      const retryAt = new Date(Date.now() + attempts * 30000).toISOString();
      exDb.prepare(`
        UPDATE exhibition_notifications
        SET status=?, attempts=?, error_message=?, next_attempt_at=?
        WHERE id=?
      `).run(shouldRetry ? 'QUEUED' : 'FAILED', attempts, String(err?.message || 'Unexpected error').slice(0, 240), shouldRetry ? retryAt : null, job.id);
    }
  }

  async function processPendingNotifications(forceImmediateForToken = null) {
    if (notifWorkerBusy) return;
    notifWorkerBusy = true;
    try {
      const nowIso = new Date().toISOString();
      let jobs = [];
      if (forceImmediateForToken) {
        jobs = exDb.prepare(`
          SELECT n.*
          FROM exhibition_notifications n
          JOIN exhibition_visitors v ON v.id = n.visitor_id
          WHERE n.status = 'QUEUED' AND v.pass_token = ?
          ORDER BY n.id ASC LIMIT 10
        `).all(forceImmediateForToken);
      } else {
        jobs = exDb.prepare(`
          SELECT * FROM exhibition_notifications
          WHERE status = 'QUEUED' AND (next_attempt_at IS NULL OR next_attempt_at <= ?)
          ORDER BY id ASC LIMIT 20
        `).all(nowIso);
      }
      for (const job of jobs) {
        await processSingleNotification(job);
      }
    } catch (err) {
      console.error('[Exhibition Notification Worker Error]', err.message);
    } finally {
      notifWorkerBusy = false;
    }
  }

  const notifTimer = setInterval(() => {
    processPendingNotifications().catch(() => {});
  }, 15000);
  if (typeof notifTimer.unref === 'function') notifTimer.unref();

  function exAudit(eventId, actorId, actorRole, action, entity, entityId, details = '') {
    try {
      exDb.prepare(`
        INSERT INTO exhibition_audit_logs(event_id, actor_user_id, actor_role, action, entity, entity_id, details)
        VALUES(?, ?, ?, ?, ?, ?, ?)
      `).run(eventId || null, actorId || null, actorRole || 'PUBLIC', action, entity, entityId || null, String(details || ''));
    } catch {}
  }

  // Accepts either an Exhibition-scoped JWT OR a core Swagatham ADMIN / SUPER_ADMIN JWT
  function exAuth(...allowedRoles) {
    return (req, res, next) => {
      const h = req.headers.authorization || '';
      const token = h.replace('Bearer ', '').trim();
      if (!token) return res.status(401).json({ message: 'Exhibition authentication required' });
      try {
        let decoded = null;
        try {
          decoded = jwt.verify(token, EX_JWT_SECRET);
        } catch {
          decoded = jwt.verify(token, secret);
        }
        const isCoreAdmin = !decoded.scope && (decoded.role === 'SUPER_ADMIN' || decoded.role === 'ADMIN');
        const isExUser = decoded.scope === 'EXHIBITION';
        if (!isCoreAdmin && !isExUser) {
          return res.status(403).json({ message: 'Forbidden: Core office token cannot access Exhibition Portal unless Admin' });
        }
        if (isExUser) {
          const fresh = exDb.prepare('SELECT id, event_id, username, name, role, stall_number, company_name, stall_token, active FROM exhibition_users WHERE id=?').get(decoded.id);
          if (!fresh || !fresh.active) return res.status(401).json({ message: 'Exhibition account inactive or removed' });
          req.exUser = { ...fresh, isCoreAdmin: false };
        } else {
          req.exUser = { id: decoded.id, username: decoded.username, name: decoded.name, role: decoded.role, event_id: null, isCoreAdmin: true };
        }
        if (allowedRoles.length > 0 && !req.exUser.isCoreAdmin && req.exUser.role !== 'SUPER_ADMIN' && !allowedRoles.includes(req.exUser.role)) {
          return res.status(403).json({ message: 'Forbidden: Insufficient exhibition role permissions' });
        }
        next();
      } catch {
        return res.status(401).json({ message: 'Invalid or expired exhibition token' });
      }
    };
  }

  function formatEventNotice(ev) {
    return {
      fiduciary: ev.organizer_name,
      processor: ev.processor_name,
      dpoName: ev.dpo_name,
      dpoEmail: ev.dpo_email,
      retentionDays: ev.retention_days,
      retentionExpiresAt: ev.retention_expires_at,
      noticeVersion: ev.notice_version,
      summary: `${ev.organizer_name} (Data Fiduciary) and ${ev.processor_name} (Data Processor) collect only event-necessary visitor details for registration, paperless entry validation, and optional exhibitor lead sharing under the Digital Personal Data Protection Act, 2023. You may view, correct, withdraw consent, or erase your personal data at any time via your Digital Pass.`
    };
  }

  function formatEventBranding(ev) {
    let passLayout = null;
    try {
      if (ev.pass_layout_json) passLayout = JSON.parse(ev.pass_layout_json);
    } catch {}
    return {
      eventName: ev.event_name || ev.name,
      editionLabel: ev.edition_label || '5th Edition • Udyami Vokkaliga',
      venue: ev.event_venue || ev.venue || '',
      startDate: ev.start_date,
      endDate: ev.end_date,
      organizerName: ev.organizer_name || 'First Circle',
      processorName: ev.processor_name || 'Spandana Innovative Technologies',
      organizerLogo: ev.organizer_logo || '/exhibition/first-circle-logo.png',
      swagathamLogo: ev.swagatham_logo || '/logo.png',
      spandanaLogo: ev.spandana_logo || '/exhibition/spandana-logo-blue.png',
      bannerImage: (ev.banner_image !== null && ev.banner_image !== undefined) ? ev.banner_image : '/exhibition/first-circle-expo-2027-banner.jpg',
      publicBaseUrl: ev.public_base_url || '',
      passLayout
    };
  }

  function findEventBySlugOrAlias(slug) {
    if (!slug) return exDb.prepare("SELECT * FROM exhibition_events WHERE status='ACTIVE' ORDER BY id ASC LIMIT 1").get();
    let ev = exDb.prepare('SELECT * FROM exhibition_events WHERE slug=?').get(slug);
    if (!ev && (slug === 'first-circle-2026' || slug === 'first-circle-expo-2027')) {
      ev = exDb.prepare("SELECT * FROM exhibition_events WHERE slug IN ('first-circle-expo-2027','first-circle-2026') ORDER BY id ASC LIMIT 1").get();
    }
    return ev;
  }

  function getEventBaseUrl(req, ev) {
    if (ev && ev.public_base_url && String(ev.public_base_url).trim()) {
      return String(ev.public_base_url).trim().replace(/\/+$/, '');
    }
    return getAppBaseUrl(req, getSetting);
  }

  const ALLOWED_LEAD_SHARE_FIELDS = ['name', 'mobile', 'email', 'company', 'designation', 'district', 'taluk'];

  // ==================== STATUS & ISOLATION HEALTH ====================
  router.get('/status', (req, res) => {
    let dbSizeBytes = 0;
    try { dbSizeBytes = fs.statSync(EXHIBITION_DB_PATH).size; } catch {}
    const totalEvents = exDb.prepare('SELECT COUNT(*) c FROM exhibition_events').get().c;
    const activeEvents = exDb.prepare("SELECT COUNT(*) c FROM exhibition_events WHERE status='ACTIVE'").get().c;
    res.json({
      enabled: true,
      isolatedDb: path.basename(EXHIBITION_DB_PATH),
      dbSizeBytes,
      totalEvents,
      activeEvents
    });
  });

  router.get('/public/schedule', (req, res) => {
    const schedulePath = path.join(__dirname, '../../frontend/public/exhibition/FC Udyami Vokkaliga Expo 2027 Schedule.html');
    if (!fs.existsSync(schedulePath)) {
      return res.status(404).send('Event schedule file not found');
    }
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.sendFile(schedulePath);
  });

  router.get('/public/email-preview', (req, res) => {
    const ev = findEventBySlugOrAlias(req.query.slug) || {
      name: 'First Circle Udyami Vokkaliga Expo 2027',
      edition_label: '5th Edition • Udyami Vokkaliga',
      organizer_name: 'First Circle',
      venue: 'Gate No. 4, Gayatri Grand & Gayatri Vriksha, Palace Grounds, Bengaluru',
      start_date: '2027-01-08',
      end_date: '2027-01-10',
      config_json: '{}'
    };
    const cfg = getEventConfig(ev);
    const baseUrl = getEventBaseUrl(req, ev);
    const organizerName = ev.organizer_name || 'First Circle';
    const editionShort = getExhibitionEditionShort(ev.edition_label);
    const editionKn = getExhibitionEditionKn(editionShort);
    const venueEN = ev.venue || 'Gate No. 4, Gayatri Grand & Gayatri Vriksha, Palace Grounds, Bengaluru';
    const venueKN = getExhibitionVenueKn(venueEN, cfg);
    const passUrl = `${baseUrl}/?exhibitionPass=DEMO-TOKEN`;
    const scheduleUrl = (cfg.scheduleUrl && String(cfg.scheduleUrl).trim()) || `${baseUrl}/api/exhibition/public/schedule`;
    const html = buildExhibitionVisitorEmailHtml({
      visitorName: String(req.query.name || 'Arpitha D').trim(),
      eventName: ev.name,
      editionShort,
      editionKn,
      organizerName,
      entryCode: String(req.query.code || 'FC-3143').trim(),
      dateRangeEN: formatEventDateRangeEN(ev.start_date, ev.end_date),
      dateRangeKN: formatEventDateRangeKN(ev.start_date, ev.end_date),
      venueEN,
      venueKN,
      passUrl,
      scheduleUrl,
      teamEn: cfg.ackTeamEn || (/first circle/i.test(organizerName) ? 'Team First Circle' : `Team ${organizerName}`),
      teamKn: cfg.ackTeamKn || (/first circle/i.test(organizerName) ? 'ಫಸ್ಟ್ ಸರ್ಕಲ್ ಬಳಗ' : `${organizerName} ಬಳಗ`),
      logoTextSrc: '/email_logo_text.png',
      watermarkSrc: '/email_watermark.png',
      fcLogoSrc: '/exhibition/email_fc_logo.png',
      spandanaLogoSrc: '/exhibition/email_spandana_logo.png',
      esc: escapeHtml
    });
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(html);
  });

  router.get('/public/qr', async (req, res) => {
    const text = String(req.query.text || '').trim();
    if (!text || text.length > 500) return res.status(400).json({ message: 'Valid text parameter required' });
    const qr = await QRCode.toDataURL(text, { margin: 1, width: 320 });
    res.json({ qr });
  });

  // ==================== EXHIBITION-SCOPED AUTH ====================
  router.post('/auth/login', (req, res) => {
    const { username, password } = req.body || {};
    if (!username || !password) return res.status(400).json({ message: 'Username and password required' });
    const u = exDb.prepare('SELECT * FROM exhibition_users WHERE LOWER(username)=LOWER(?) AND active=1').get(String(username).trim());
    if (!u || !bcrypt.compareSync(password, u.password_hash)) {
      return res.status(401).json({ message: 'Invalid exhibition credentials' });
    }
    exDb.prepare('UPDATE exhibition_users SET last_login=CURRENT_TIMESTAMP WHERE id=?').run(u.id);
    const payload = {
      id: u.id,
      username: u.username,
      name: u.name,
      role: u.role,
      event_id: u.event_id,
      stall_number: u.stall_number,
      company_name: u.company_name,
      scope: 'EXHIBITION'
    };
    const token = jwt.sign(payload, EX_JWT_SECRET, { expiresIn: '12h' });
    exAudit(u.event_id, u.id, u.role, 'EXHIBITION_LOGIN', 'USER', u.id, `Logged in as ${u.username}`);
    res.json({ token, user: { ...payload, stall_token: u.stall_token } });
  });

  router.get('/auth/me', exAuth(), (req, res) => {
    res.json({ user: req.exUser });
  });

  // ==================== PUBLIC EVENT & DPDP NOTICE ====================
  router.get('/public/events', (req, res) => {
    const rows = exDb.prepare("SELECT * FROM exhibition_events WHERE status IN ('ACTIVE','DRAFT') ORDER BY id DESC").all();
    res.json(rows.map(ev => ({
      id: ev.id,
      slug: ev.slug,
      name: ev.name,
      edition_label: ev.edition_label,
      organizer_name: ev.organizer_name,
      venue: ev.venue,
      start_date: ev.start_date,
      end_date: ev.end_date,
      status: ev.status,
      reentry_policy: ev.reentry_policy,
      sessions: JSON.parse(ev.sessions_json || '[]'),
      categories: JSON.parse(ev.categories_json || '[]').filter(c => String(c).toUpperCase() !== 'DELEGATE'),
      registrationForm: getEventRegistrationForm(ev),
      branding: formatEventBranding(ev),
      dpdpNotice: formatEventNotice(ev)
    })));
  });

  router.get('/public/event/:slug', (req, res) => {
    const ev = findEventBySlugOrAlias(req.params.slug);
    if (!ev) return res.status(404).json({ message: 'Exhibition event not found' });
    res.json({
      id: ev.id,
      slug: ev.slug,
      name: ev.name,
      edition_label: ev.edition_label,
      organizer_name: ev.organizer_name,
      venue: ev.venue,
      start_date: ev.start_date,
      end_date: ev.end_date,
      status: ev.status,
      reentry_policy: ev.reentry_policy,
      sessions: JSON.parse(ev.sessions_json || '[]'),
      categories: JSON.parse(ev.categories_json || '[]').filter(c => String(c).toUpperCase() !== 'DELEGATE'),
      registrationForm: getEventRegistrationForm(ev),
      branding: formatEventBranding(ev),
      dpdpNotice: formatEventNotice(ev)
    });
  });

  // ==================== PUBLIC REGISTRATION (PRE-REG & ZERO-TYPING WALK-IN KIOSK) ====================
  function registerVisitorCore({ event, body, actorUserId = null, actorRole = 'VISITOR', isCoreAdmin = false, req }) {
    const {
      name,
      mobile,
      email = '',
      company = '',
      designation = '',
      district = '',
      taluk = '',
      category = 'GENERAL',
      registration_type = 'PRE_REGISTERED',
      counter_id = null,
      auto_checkin = false,
      consent_entry,
      consent_exhibitor = false,
      consent_updates = false
    } = body || {};

    const cleanName = String(name || '').trim();
    if (!cleanName) return { error: 400, message: 'Full name is required' };
    if (cleanName.length > 35) return { error: 400, message: 'Full name must be 35 characters or fewer' };

    const normalizedCategory = String(category || 'GENERAL').trim().toUpperCase();
    const isAdminOrAbove = Boolean(isCoreAdmin) || ['SUPER_ADMIN', 'ADMIN', 'FIRST_CIRCLE_ADMIN'].includes(String(actorRole || '').toUpperCase());
    if (normalizedCategory === 'DELEGATE' && !isAdminOrAbove) {
      return { error: 403, message: 'Delegate passes can only be generated by an Admin or higher role after logging in.' };
    }

    const mobCheck = normalizeAndValidateIndianMobile(mobile, { required: true });
    if (mobCheck.error) return { error: 400, message: mobCheck.error };
    const cleanMobile = mobCheck.mobile;

    const emailCheck = normalizeAndValidateEmail(email);
    if (emailCheck.error) return { error: 400, message: emailCheck.error };
    const cleanEmail = emailCheck.email;

    // Enforce dynamic Registration Form rules configured by Super Admin
    const regTypeForRules = ['PRE_REGISTERED', 'WALK_IN', 'ASSISTED', 'VIP_INVITE'].includes(registration_type)
      ? registration_type
      : 'PRE_REGISTERED';
    const pageKey = body?.form_page || (
      regTypeForRules === 'WALK_IN' ? 'walk_in'
        : (regTypeForRules === 'PRE_REGISTERED' && actorUserId ? 'assisted_prereg'
          : (regTypeForRules === 'ASSISTED' || regTypeForRules === 'VIP_INVITE' ? 'assisted_walkin' : 'pre_reg'))
    );
    const formConfig = getEventRegistrationForm(event);
    const ruleFor = (k) => {
      const fld = formConfig.fields.find(f => f.key === k);
      const p = fld?.pages?.[pageKey];
      return { visible: Boolean(p?.visible), required: Boolean(p?.visible && p?.required), label: fld?.label || k };
    };
    const emailRule = ruleFor('email');
    if (emailRule.required && !cleanEmail) return { error: 400, message: `"${emailRule.label}" is required.` };
    const catRule = ruleFor('category');
    if (catRule.required && !String(category || '').trim()) return { error: 400, message: `"${catRule.label}" is required.` };
    const companyRule = ruleFor('company');
    if (companyRule.required && !String(company || '').trim()) return { error: 400, message: `"${companyRule.label}" is required.` };
    const desigRule = ruleFor('designation');
    if (desigRule.required && !String(designation || '').trim()) return { error: 400, message: `"${desigRule.label}" is required.` };
    const districtRule = ruleFor('district');
    if (districtRule.required && !String(district || '').trim()) return { error: 400, message: `"${districtRule.label}" is required.` };
    const talukRule = ruleFor('taluk');
    if (talukRule.required && !String(taluk || '').trim()) return { error: 400, message: `"${talukRule.label}" is required.` };
    const exhConsentRule = ruleFor('consent_exhibitor');
    if (exhConsentRule.required && consent_exhibitor !== true) return { error: 400, message: `Please check "${exhConsentRule.label}".` };
    const updConsentRule = ruleFor('consent_updates');
    if (updConsentRule.required && consent_updates !== true) return { error: 400, message: `Please check "${updConsentRule.label}".` };

    const customCheck = validateAndCollectCustomFields(formConfig, pageKey, body);
    if (customCheck.error) return { error: 400, message: customCheck.error };
    const customFieldsJson = JSON.stringify(customCheck.values || {});

    if (consent_entry !== true) {
      return { error: 400, message: 'DPDP Consent: You must explicitly consent to Event Registration & Entry Management to generate a digital pass.' };
    }

    const mHmac = hmacPII(cleanMobile);
    const existing = exDb.prepare('SELECT id, express_code, dpdp_erased FROM exhibition_visitors WHERE event_id=? AND mobile_hmac=?').get(event.id, mHmac);
    if (existing && !existing.dpdp_erased) {
      return {
        error: 409,
        alreadyRegistered: true,
        expressCodeHint: existing.express_code.slice(0, 5) + '**',
        message: 'This mobile number is already registered for this exhibition. Please use your saved Digital Pass link or visit the Assisted Counter.'
      };
    }

    const eHmac = cleanEmail ? hmacPII(cleanEmail) : null;
    if (eHmac) {
      const existingEmail = exDb.prepare('SELECT id, express_code, dpdp_erased FROM exhibition_visitors WHERE event_id=? AND email_hmac=?').get(event.id, eHmac);
      if (existingEmail && !existingEmail.dpdp_erased) {
        return {
          error: 409,
          alreadyRegistered: true,
          alreadyRegisteredEmail: true,
          expressCodeHint: existingEmail.express_code.slice(0, 5) + '**',
          message: 'This email address is already registered for this exhibition. Please use a different email or open your existing Digital Pass.'
        };
      }
    }

    const expressCode = generateExpressCode(exDb);
    const passToken = 'EXPASS-' + crypto.randomBytes(12).toString('hex').toUpperCase();
    const sharePin = String(crypto.randomInt(1000, 9999));
    const isVip = normalizedCategory === 'VIP' ? 1 : 0;
    const regType = ['PRE_REGISTERED', 'WALK_IN', 'ASSISTED', 'VIP_INVITE'].includes(registration_type)
      ? registration_type
      : 'PRE_REGISTERED';
    const checkInNow = Boolean(auto_checkin);
    const entryStatus = checkInNow ? 'CHECKED_IN' : 'REGISTERED';

    let visitorId;
    exDb.exec('BEGIN');
    try {
      const ins = exDb.prepare(`
        INSERT INTO exhibition_visitors (
          event_id, express_code, pass_token, share_pin, name,
          mobile_enc, mobile_hmac, mobile_masked, mobile_last4,
          email_enc, email_hmac, email_masked, company, designation, district, taluk, category, is_vip,
          registration_type, counter_id, registered_by_user_id,
          entry_status, entry_count, first_entry_at, last_entry_at, custom_fields_json
        ) VALUES (
          ?, ?, ?, ?, ?,
          ?, ?, ?, ?,
          ?, ?, ?, ?, ?, ?, ?, ?, ?,
          ?, ?, ?,
          ?, ?, ?, ?, ?
        )
      `).run(
        event.id, expressCode, passToken, sharePin, cleanName,
        encryptPII(cleanMobile), mHmac, maskMobile(cleanMobile), cleanMobile.slice(-4),
        cleanEmail ? encryptPII(cleanEmail) : null, eHmac, cleanEmail ? maskEmail(cleanEmail) : null,
        company ? String(company).trim().slice(0, 120) : null,
        designation ? String(designation).trim().slice(0, 120) : null,
        district ? String(district).trim().slice(0, 80) : null,
        taluk ? String(taluk).trim().slice(0, 80) : null,
        normalizedCategory, isVip,
        regType, counter_id || null, actorUserId,
        entryStatus, checkInNow ? 1 : 0,
        checkInNow ? new Date().toISOString() : null,
        checkInNow ? new Date().toISOString() : null,
        customFieldsJson
      );
      visitorId = Number(ins.lastInsertRowid);

      const channel = regType === 'ASSISTED' ? 'ASSISTED_DESK' : (regType === 'WALK_IN' ? 'WALKIN_KIOSK_QR' : 'ONLINE_PRE_REG');
      const insConsent = exDb.prepare(`
        INSERT INTO dpdp_consent_logs (event_id, visitor_id, purpose_code, granted, notice_version, consent_channel)
        VALUES (?, ?, ?, ?, ?, ?)
      `);
      insConsent.run(event.id, visitorId, 'ENTRY_REGISTRATION', 1, event.notice_version, channel);
      insConsent.run(event.id, visitorId, 'EXHIBITOR_LEAD_SHARE', consent_exhibitor ? 1 : 0, event.notice_version, channel);
      insConsent.run(event.id, visitorId, 'POST_EVENT_UPDATES', consent_updates ? 1 : 0, event.notice_version, channel);

      if (checkInNow) {
        exDb.prepare(`
          INSERT INTO exhibition_entries (event_id, visitor_id, scan_type, counter_name, scanned_by_user_id, flag_status)
          VALUES (?, ?, 'ENTRY', ?, ?, ?)
        `).run(event.id, visitorId, counter_id || 'Self Walk-In Gate', actorUserId, isVip ? 'VIP_PRIORITY' : 'OK');
      }

      enqueueVisitorAcknowledgements({ event, visitorId, hasEmail: Boolean(cleanEmail), delaySeconds: 8 });
      exDb.exec('COMMIT');
    } catch (err) {
      exDb.exec('ROLLBACK');
      throw err;
    }

    exAudit(event.id, actorUserId, actorRole, 'VISITOR_REGISTERED', 'VISITOR', visitorId, `${regType} (${normalizedCategory}) via ${counter_id || 'Online'}`);
    const baseUrl = getEventBaseUrl(req, event);
    const passUrl = `${baseUrl}/?exhibitionPass=${passToken}`;
    return {
      ok: true,
      visitorId,
      expressCode,
      passToken,
      sharePin,
      passUrl,
      entryStatus,
      registrationType: regType,
      isVip: Boolean(isVip),
      category: normalizedCategory,
      strippedMobilePrefix: mobCheck.strippedPrefix
    };
  }

  router.post('/public/register', async (req, res) => {
    try {
      const slug = req.body?.eventSlug || 'first-circle-expo-2027';
      const ev = findEventBySlugOrAlias(slug);
      if (!ev) return res.status(404).json({ message: 'Exhibition event not found' });
      if (ev.status !== 'ACTIVE') return res.status(400).json({ message: 'Registration is closed for this exhibition' });

      const result = registerVisitorCore({ event: ev, body: req.body, req });
      if (result.error) return res.status(result.error).json(result);

      const qr = await QRCode.toDataURL(result.passUrl, { margin: 1, width: 320 });
      res.status(201).json({ ...result, qr, eventName: ev.name, venue: ev.venue, branding: formatEventBranding(ev) });
    } catch (err) {
      res.status(500).json({ message: err.message || 'Registration failed' });
    }
  });

  // ==================== DIGITAL SMART PASS & DPDP DATA PRINCIPAL RIGHTS ====================
  async function buildPassPayload(passToken, req = null) {
    const v = exDb.prepare(`
      SELECT v.*, e.slug event_slug, e.name event_name, e.edition_label, e.venue event_venue, e.start_date, e.end_date,
             e.organizer_name, e.processor_name, e.organizer_logo, e.swagatham_logo, e.spandana_logo, e.banner_image, e.public_base_url, e.pass_layout_json, e.config_json,
             e.dpo_name, e.dpo_email, e.retention_days, e.retention_expires_at, e.notice_version
      FROM exhibition_visitors v
      JOIN exhibition_events e ON e.id = v.event_id
      WHERE v.pass_token = ?
    `).get(passToken);
    if (!v) return null;

    const consents = exDb.prepare(`
      SELECT purpose_code, granted, notice_version, consent_channel, withdrawn_at, created_at
      FROM dpdp_consent_logs
      WHERE visitor_id = ? AND target_exhibitor_id IS NULL
      ORDER BY id DESC
    `).all(v.id);

    const latestConsent = {};
    for (const c of consents) {
      if (!(c.purpose_code in latestConsent)) latestConsent[c.purpose_code] = c;
    }

    const sharedWith = exDb.prepare(`
      SELECT l.id as lead_id, l.exhibitor_id, l.capture_mode, l.shared_fields_json, l.lead_status, l.captured_at, l.withdrawn_at,
             u.company_name, u.stall_number, u.name as exhibitor_name
      FROM exhibitor_leads l
      JOIN exhibition_users u ON u.id = l.exhibitor_id
      WHERE l.visitor_id = ?
      ORDER BY l.id DESC
    `).all(v.id);

    const grievances = exDb.prepare(`
      SELECT ref_code, category, description, status, resolution_notes, created_at, resolved_at
      FROM dpdp_grievances
      WHERE visitor_id = ?
      ORDER BY id DESC
    `).all(v.id);

    const baseUrl = getEventBaseUrl(req, v);
    const passUrl = `${baseUrl}/?exhibitionPass=${v.pass_token}`;
    const qr = v.dpdp_erased ? null : await QRCode.toDataURL(passUrl, { margin: 1, width: 320 });

    return {
      visitor: {
        id: v.id,
        expressCode: v.express_code,
        passToken: v.pass_token,
        sharePin: v.dpdp_erased ? null : v.share_pin,
        name: v.name,
        mobile: v.dpdp_erased ? null : decryptPII(v.mobile_enc),
        mobileMasked: v.mobile_masked,
        email: v.dpdp_erased ? null : decryptPII(v.email_enc),
        company: v.company,
        designation: v.designation,
        district: v.district,
        taluk: v.taluk,
        customFields: v.dpdp_erased ? {} : parseCustomFieldsJson(v.custom_fields_json),
        category: v.category,
        isVip: Boolean(v.is_vip),
        registrationType: v.registration_type,
        entryStatus: v.entry_status,
        entryCount: v.entry_count,
        firstEntryAt: v.first_entry_at,
        lastEntryAt: v.last_entry_at,
        dpdpErased: Boolean(v.dpdp_erased),
        erasedAt: v.erased_at,
        createdAt: v.created_at
      },
      event: {
        id: v.event_id,
        slug: v.event_slug,
        name: v.event_name,
        venue: v.event_venue,
        startDate: v.start_date,
        endDate: v.end_date,
        registrationForm: getEventRegistrationForm(v),
        branding: formatEventBranding(v),
        dpdpNotice: formatEventNotice(v)
      },
      consents: latestConsent,
      sharedWith: sharedWith.map(s => ({
        ...s,
        sharedFields: JSON.parse(s.shared_fields_json || '[]')
      })),
      grievances,
      qr
    };
  }

  router.get('/public/pass/:passToken', async (req, res) => {
    const data = await buildPassPayload(req.params.passToken, req);
    if (!data) return res.status(404).json({ message: 'Digital Pass not found' });
    res.json(data);
  });

  // Upload rendered branded ID card PNG (used as WhatsApp Business API image header & email attachment)
  router.post('/public/pass/:passToken/card-image', (req, res) => {
    const v = exDb.prepare('SELECT id, pass_token, dpdp_erased FROM exhibition_visitors WHERE pass_token=?').get(req.params.passToken);
    if (!v) return res.status(404).json({ message: 'Digital Pass not found' });
    if (v.dpdp_erased) return res.status(410).json({ message: 'Pass erased under DPDP Act' });

    const dataUrl = String(req.body?.imageDataUrl || '');
    const match = dataUrl.match(/^data:image\/png;base64,([A-Za-z0-9+/=\r\n]+)$/);
    if (!match) return res.status(400).json({ message: 'Valid PNG data URL required' });

    const buf = Buffer.from(match[1], 'base64');
    if (buf.length < 100 || buf.length > 4 * 1024 * 1024) {
      return res.status(400).json({ message: 'PNG size must be between 100 bytes and 4 MB' });
    }
    // Check PNG magic bytes
    if (buf[0] !== 0x89 || buf[1] !== 0x50 || buf[2] !== 0x4E || buf[3] !== 0x47) {
      return res.status(400).json({ message: 'Invalid PNG file signature' });
    }
    const filePath = getCardFilePath(v.pass_token);
    fs.writeFileSync(filePath, buf);

    // Trigger any queued acknowledgement immediately now that the branded PNG is saved
    processPendingNotifications(v.pass_token).catch(() => {});
    res.json({ ok: true, sizeBytes: buf.length });
  });

  // Publicly fetchable ID card PNG for Meta/MSG91 WhatsApp header media download
  router.get('/public/pass/:passToken/card.png', async (req, res) => {
    const v = exDb.prepare(`
      SELECT v.pass_token, v.express_code, v.dpdp_erased, e.public_base_url
      FROM exhibition_visitors v
      JOIN exhibition_events e ON e.id = v.event_id
      WHERE v.pass_token = ?
    `).get(req.params.passToken);
    if (!v) return res.status(404).send('Not found');
    if (v.dpdp_erased) return res.status(410).send('Pass erased under DPDP Act');

    const baseUrl = getEventBaseUrl(req, v);
    const buf = await buildCardPngBuffer(v.pass_token, v.express_code, baseUrl);
    res.setHeader('Content-Type', 'image/png');
    res.setHeader('Cache-Control', 'private, max-age=300');
    res.send(buf);
  });

  // MSG91 WhatsApp delivery status webhook (optional secret verification via header or query)
  router.post('/webhooks/msg91-whatsapp', (req, res) => {
    const expected = process.env.MSG91_WEBHOOK_SECRET;
    if (expected) {
      const provided = req.headers['x-webhook-secret'] || req.query.secret || '';
      if (provided !== expected) return res.status(401).json({ message: 'Unauthorized webhook' });
    }
    const body = req.body || {};
    const requestId = body.request_id || body.requestId || body.message_uuid || body.data?.request_id || null;
    const rawStatus = String(body.eventName || body.status || body.event || body.data?.status || '').toUpperCase();
    if (requestId && rawStatus) {
      let nextStatus = null;
      if (rawStatus.includes('DELIVER')) nextStatus = 'DELIVERED';
      else if (rawStatus.includes('READ')) nextStatus = 'READ';
      else if (rawStatus.includes('FAIL') || rawStatus.includes('UNDELIV')) nextStatus = 'FAILED';

      if (nextStatus) {
        const row = exDb.prepare('SELECT * FROM exhibition_notifications WHERE provider_message_id=?').get(String(requestId));
        if (row) {
          exDb.prepare('UPDATE exhibition_notifications SET status=?, error_message=? WHERE id=?').run(
            nextStatus,
            nextStatus === 'FAILED' ? String(body.reason || body.error || rawStatus).slice(0, 240) : row.error_message,
            row.id
          );
          if (nextStatus === 'FAILED' && row.channel === 'WHATSAPP' && process.env.MSG91_SMS_TEMPLATE_ID) {
            const hasSms = exDb.prepare("SELECT id FROM exhibition_notifications WHERE visitor_id=? AND channel='SMS'").get(row.visitor_id);
            if (!hasSms) {
              exDb.prepare(`
                INSERT INTO exhibition_notifications (event_id, visitor_id, channel, template_name, status, next_attempt_at)
                VALUES (?, ?, 'SMS', ?, 'QUEUED', ?)
              `).run(row.event_id, row.visitor_id, process.env.MSG91_SMS_TEMPLATE_ID, new Date().toISOString());
              processPendingNotifications().catch(() => {});
            }
          }
        }
      }
    }
    res.json({ ok: true });
  });

  // DPDP Data Principal Self-Service Rights (Access, Correction, Consent Withdrawal, Erasure)
  router.put('/public/pass/:passToken/dpdp', async (req, res) => {
    const v = exDb.prepare(`
      SELECT v.*, e.notice_version, e.config_json
      FROM exhibition_visitors v
      JOIN exhibition_events e ON e.id = v.event_id
      WHERE v.pass_token = ?
    `).get(req.params.passToken);
    if (!v) return res.status(404).json({ message: 'Digital Pass not found' });
    if (v.dpdp_erased) return res.status(400).json({ message: 'Personal data for this pass has already been erased under DPDP.' });

    const { action } = req.body || {};

    if (action === 'CORRECT_DATA') {
      const { name, email, company, designation, district, taluk } = req.body;
      const formConfig = getEventRegistrationForm(v);
      let nextCustomFields = parseCustomFieldsJson(v.custom_fields_json);
      if (req.body.custom_fields && typeof req.body.custom_fields === 'object') {
        const cc = validateAndCollectCustomFields(formConfig, 'dpdp_correction', req.body);
        if (cc.error) return res.status(400).json({ message: cc.error });
        nextCustomFields = { ...nextCustomFields, ...cc.values };
      }
      let nextName = v.name;
      if (name !== undefined) {
        const trimmedName = String(name).trim();
        if (!trimmedName) return res.status(400).json({ message: 'Full name cannot be empty.' });
        if (trimmedName.length > 35) return res.status(400).json({ message: 'Full name must be 35 characters or fewer.' });
        nextName = trimmedName;
      }

      let nextEmailEnc = v.email_enc;
      let nextEmailHmac = v.email_hmac;
      let nextEmailMasked = v.email_masked;
      if (email !== undefined) {
        const emailCheck = normalizeAndValidateEmail(email);
        if (emailCheck.error) return res.status(400).json({ message: emailCheck.error });
        const cleanEmail = emailCheck.email;
        if (cleanEmail) {
          const eHmac = hmacPII(cleanEmail);
          const dup = exDb.prepare('SELECT id FROM exhibition_visitors WHERE event_id=? AND email_hmac=? AND id!=? AND dpdp_erased=0').get(v.event_id, eHmac, v.id);
          if (dup) return res.status(409).json({ message: 'This email address is already registered to another visitor pass.' });
          nextEmailEnc = encryptPII(cleanEmail);
          nextEmailHmac = eHmac;
          nextEmailMasked = maskEmail(cleanEmail);
        } else {
          nextEmailEnc = null;
          nextEmailHmac = null;
          nextEmailMasked = null;
        }
      }

      exDb.prepare(`
        UPDATE exhibition_visitors
        SET name=?, email_enc=?, email_hmac=?, email_masked=?, company=?, designation=?, district=?, taluk=?, custom_fields_json=?, updated_at=CURRENT_TIMESTAMP
        WHERE id=?
      `).run(
        nextName,
        nextEmailEnc,
        nextEmailHmac,
        nextEmailMasked,
        company !== undefined ? (company ? String(company).trim().slice(0, 120) : null) : v.company,
        designation !== undefined ? (designation ? String(designation).trim().slice(0, 120) : null) : v.designation,
        district !== undefined ? (district ? String(district).trim().slice(0, 80) : null) : v.district,
        taluk !== undefined ? (taluk ? String(taluk).trim().slice(0, 80) : null) : v.taluk,
        JSON.stringify(nextCustomFields),
        v.id
      );
      exAudit(v.event_id, null, 'DATA_PRINCIPAL', 'DPDP_CORRECTION', 'VISITOR', v.id, 'Visitor updated personal details via Digital Pass');
      return res.json({ message: 'Personal details corrected successfully.', pass: await buildPassPayload(v.pass_token, req) });
    }

    if (action === 'UPDATE_CONSENT') {
      const { purpose_code, granted } = req.body;
      if (!['EXHIBITOR_LEAD_SHARE', 'POST_EVENT_UPDATES'].includes(purpose_code)) {
        return res.status(400).json({ message: 'Invalid optional consent purpose code' });
      }
      const g = granted ? 1 : 0;
      exDb.prepare(`
        INSERT INTO dpdp_consent_logs (event_id, visitor_id, purpose_code, granted, notice_version, consent_channel, withdrawn_at)
        VALUES (?, ?, ?, ?, ?, 'PASS_PRIVACY_CENTER', ?)
      `).run(v.event_id, v.id, purpose_code, g, v.notice_version, g ? null : new Date().toISOString());

      exAudit(v.event_id, null, 'DATA_PRINCIPAL', g ? 'DPDP_CONSENT_GRANTED' : 'DPDP_CONSENT_WITHDRAWN', 'CONSENT', v.id, `${purpose_code} = ${g}`);
      return res.json({ message: g ? 'Consent granted.' : 'Consent withdrawn successfully.', pass: await buildPassPayload(v.pass_token, req) });
    }

    if (action === 'REVOKE_EXHIBITOR') {
      const { lead_id } = req.body;
      const lead = exDb.prepare('SELECT * FROM exhibitor_leads WHERE id=? AND visitor_id=?').get(lead_id, v.id);
      if (!lead) return res.status(404).json({ message: 'Lead sharing record not found' });

      exDb.exec('BEGIN');
      try {
        exDb.prepare("UPDATE exhibitor_leads SET lead_status='CONSENT_WITHDRAWN', withdrawn_at=CURRENT_TIMESTAMP WHERE id=?").run(lead.id);
        exDb.prepare(`
          INSERT INTO dpdp_consent_logs (event_id, visitor_id, purpose_code, target_exhibitor_id, granted, notice_version, consent_channel, withdrawn_at)
          VALUES (?, ?, 'SPECIFIC_EXHIBITOR', ?, 0, ?, 'PASS_PRIVACY_CENTER', CURRENT_TIMESTAMP)
        `).run(v.event_id, v.id, lead.exhibitor_id, v.notice_version);
        exDb.exec('COMMIT');
      } catch (err) {
        exDb.exec('ROLLBACK');
        throw err;
      }
      exAudit(v.event_id, null, 'DATA_PRINCIPAL', 'DPDP_EXHIBITOR_REVOKED', 'LEAD', lead.id, `Visitor revoked lead access for exhibitor #${lead.exhibitor_id}`);
      return res.json({ message: 'Exhibitor lead access revoked immediately under DPDP Act.', pass: await buildPassPayload(v.pass_token, req) });
    }

    if (action === 'ERASE_DATA') {
      const now = new Date().toISOString();
      exDb.exec('BEGIN');
      try {
        exDb.prepare(`
          UPDATE exhibition_visitors
          SET name='[Erased under DPDP Act]',
              mobile_enc=NULL, mobile_hmac=NULL, mobile_masked='ERASED', mobile_last4=NULL,
              email_enc=NULL, email_hmac=NULL, email_masked=NULL,
              company=NULL, designation=NULL, district=NULL, taluk=NULL, custom_fields_json='{}',
              dpdp_erased=1, erased_at=?, updated_at=CURRENT_TIMESTAMP
          WHERE id=?
        `).run(now, v.id);
        exDb.prepare("UPDATE exhibitor_leads SET lead_status='CONSENT_WITHDRAWN', withdrawn_at=? WHERE visitor_id=?").run(now, v.id);
        exDb.prepare("UPDATE exhibition_notifications SET status='CANCELLED', error_message='Visitor data erased under DPDP' WHERE visitor_id=? AND status='QUEUED'").run(v.id);
        exDb.prepare(`
          INSERT INTO dpdp_consent_logs (event_id, visitor_id, purpose_code, granted, notice_version, consent_channel, withdrawn_at)
          VALUES (?, ?, 'DATA_ERASURE_EXECUTED', 0, ?, 'PASS_PRIVACY_CENTER', ?)
        `).run(v.event_id, v.id, v.notice_version, now);
        exDb.exec('COMMIT');
      } catch (err) {
        exDb.exec('ROLLBACK');
        throw err;
      }
      deleteCardFile(v.pass_token);
      exAudit(v.event_id, null, 'DATA_PRINCIPAL', 'DPDP_RIGHT_TO_ERASURE', 'VISITOR', v.id, 'Visitor erased all personal data; anonymized footfall count preserved');
      return res.json({ message: 'Your personal data has been permanently erased and redacted from all exhibitor leads.', pass: await buildPassPayload(v.pass_token, req) });
    }

    res.status(400).json({ message: 'Unsupported DPDP action' });
  });

  // DPDP Grievance Submission
  router.post('/public/grievance', (req, res) => {
    const { eventSlug = 'first-circle-expo-2027', passToken, complainant_name, contact, category = 'CONSENT_OR_PRIVACY', description } = req.body || {};
    const ev = findEventBySlugOrAlias(eventSlug);
    if (!ev) return res.status(404).json({ message: 'Event not found' });
    if (!complainant_name || !description) return res.status(400).json({ message: 'Name and grievance description are required' });

    let visitorId = null;
    if (passToken) {
      const v = exDb.prepare('SELECT id FROM exhibition_visitors WHERE pass_token=? AND event_id=?').get(passToken, ev.id);
      if (v) visitorId = v.id;
    }

    const refCode = 'GRV-' + crypto.randomBytes(3).toString('hex').toUpperCase();
    const maskedContact = contact ? (String(contact).includes('@') ? maskEmail(contact) : maskMobile(contact)) : null;
    const ins = exDb.prepare(`
      INSERT INTO dpdp_grievances (event_id, ref_code, visitor_id, complainant_name, contact_masked, category, description)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(ev.id, refCode, visitorId, String(complainant_name).trim(), maskedContact, category, String(description).trim());

    exAudit(ev.id, null, 'DATA_PRINCIPAL', 'DPDP_GRIEVANCE_FILED', 'GRIEVANCE', Number(ins.lastInsertRowid), refCode);
    res.status(201).json({ refCode, status: 'OPEN', message: 'Your DPDP grievance has been logged for DPO review.' });
  });

  // ==================== REVERSE CONNECT: VISITOR SCANS EXHIBITOR STALL QR ====================
  router.get('/public/stall/:stallToken', (req, res) => {
    const exUser = exDb.prepare(`
      SELECT u.id, u.name, u.stall_number, u.company_name, u.stall_token, e.slug as event_slug, e.name as event_name,
             e.edition_label, e.venue as event_venue, e.start_date, e.end_date,
             e.organizer_name, e.processor_name, e.organizer_logo, e.swagatham_logo, e.spandana_logo, e.banner_image, e.public_base_url, e.pass_layout_json,
             e.dpo_name, e.dpo_email, e.retention_days, e.retention_expires_at, e.notice_version
      FROM exhibition_users u
      JOIN exhibition_events e ON e.id = u.event_id
      WHERE u.stall_token = ? AND u.active = 1 AND u.role = 'EXHIBITOR'
    `).get(req.params.stallToken);
    if (!exUser) return res.status(404).json({ message: 'Exhibitor stall QR is invalid or inactive' });
    res.json({
      exhibitor: {
        id: exUser.id,
        name: exUser.name,
        stallNumber: exUser.stall_number,
        companyName: exUser.company_name,
        stallToken: exUser.stall_token
      },
      event: {
        slug: exUser.event_slug,
        name: exUser.event_name,
        branding: formatEventBranding(exUser),
        dpdpNotice: formatEventNotice(exUser)
      }
    });
  });

  router.post('/public/stall/:stallToken/connect', (req, res) => {
    const exUser = exDb.prepare(`
      SELECT u.*, e.notice_version, e.id as ev_id
      FROM exhibition_users u
      JOIN exhibition_events e ON e.id = u.event_id
      WHERE u.stall_token = ? AND u.active = 1 AND u.role = 'EXHIBITOR'
    `).get(req.params.stallToken);
    if (!exUser) return res.status(404).json({ message: 'Exhibitor stall not found' });

    const { passToken, expressCode, mobileLast4, sharedFields = ['name', 'mobile', 'email', 'company'], explicitConsent } = req.body || {};
    if (explicitConsent !== true) {
      return res.status(400).json({ message: 'Explicit DPDP consent is required to share your details with this exhibitor.' });
    }

    let visitor = null;
    if (passToken) {
      visitor = exDb.prepare('SELECT * FROM exhibition_visitors WHERE pass_token=? AND event_id=?').get(passToken, exUser.ev_id);
    } else if (expressCode && mobileLast4) {
      visitor = exDb.prepare('SELECT * FROM exhibition_visitors WHERE UPPER(express_code)=UPPER(?) AND mobile_last4=? AND event_id=?').get(String(expressCode).trim(), String(mobileLast4).trim(), exUser.ev_id);
    }

    if (!visitor) {
      return res.status(404).json({ message: 'Visitor pass not found. Check your Express Code (e.g. FC-1234) and last 4 mobile digits, or register first.' });
    }
    if (visitor.dpdp_erased) {
      return res.status(400).json({ message: 'This pass has been erased under DPDP.' });
    }

    const filteredFields = Array.isArray(sharedFields) ? sharedFields.filter(f => ALLOWED_LEAD_SHARE_FIELDS.includes(f)) : ['name', 'company'];
    if (!filteredFields.includes('name')) filteredFields.unshift('name');

    exDb.exec('BEGIN');
    let leadId;
    try {
      const cIns = exDb.prepare(`
        INSERT INTO dpdp_consent_logs (event_id, visitor_id, purpose_code, target_exhibitor_id, granted, notice_version, consent_channel)
        VALUES (?, ?, 'SPECIFIC_EXHIBITOR', ?, 1, ?, 'STALL_REVERSE_QR')
      `).run(exUser.ev_id, visitor.id, exUser.id, exUser.notice_version);
      const consentLogId = Number(cIns.lastInsertRowid);

      const existingLead = exDb.prepare('SELECT id FROM exhibitor_leads WHERE event_id=? AND exhibitor_id=? AND visitor_id=?').get(exUser.ev_id, exUser.id, visitor.id);
      if (existingLead) {
        exDb.prepare(`
          UPDATE exhibitor_leads
          SET capture_mode='VISITOR_SCANNED_STALL', shared_fields_json=?, consent_log_id=?, lead_status='NEW', withdrawn_at=NULL, captured_at=CURRENT_TIMESTAMP
          WHERE id=?
        `).run(JSON.stringify(filteredFields), consentLogId, existingLead.id);
        leadId = existingLead.id;
      } else {
        const lIns = exDb.prepare(`
          INSERT INTO exhibitor_leads (event_id, exhibitor_id, visitor_id, capture_mode, shared_fields_json, consent_log_id, lead_status)
          VALUES (?, ?, ?, 'VISITOR_SCANNED_STALL', ?, ?, 'NEW')
        `).run(exUser.ev_id, exUser.id, visitor.id, JSON.stringify(filteredFields), consentLogId);
        leadId = Number(lIns.lastInsertRowid);
      }
      exDb.exec('COMMIT');
    } catch (err) {
      exDb.exec('ROLLBACK');
      throw err;
    }

    exAudit(exUser.ev_id, null, 'DATA_PRINCIPAL', 'LEAD_SHARED_REVERSE_QR', 'LEAD', leadId, `Visitor ${visitor.express_code} shared [${filteredFields.join(',')}] with ${exUser.company_name}`);
    res.json({
      message: `Your selected details have been shared with ${exUser.company_name} (Stall ${exUser.stall_number || '-'}) with your DPDP consent receipt.`,
      leadId,
      sharedFields: filteredFields
    });
  });

  // ==================== GATE / VOLUNTEER / VIP ENDPOINTS ====================
  function resolveVisitorForScan(eventId, query) {
    if (!query) return null;
    let raw = String(query).trim();
    if (raw.startsWith('{')) {
      try {
        const parsed = JSON.parse(raw);
        if (parsed.p) raw = parsed.p;
        else if (parsed.c) raw = parsed.c;
      } catch {}
    }
    if (raw.includes('exhibitionPass=')) {
      try {
        const u = new URL(raw);
        raw = u.searchParams.get('exhibitionPass') || raw;
      } catch {}
    }

    let v = exDb.prepare('SELECT * FROM exhibition_visitors WHERE pass_token=?').get(raw);
    if (v) return v;
    v = exDb.prepare('SELECT * FROM exhibition_visitors WHERE UPPER(express_code)=UPPER(?) AND (? IS NULL OR event_id=?)').get(raw, eventId, eventId);
    if (v) return v;
    const digits = raw.replace(/\D/g, '');
    if (digits.length === 10) {
      v = exDb.prepare('SELECT * FROM exhibition_visitors WHERE mobile_hmac=? AND (? IS NULL OR event_id=?)').get(hmacPII(digits), eventId, eventId);
    }
    return v || null;
  }

  function processGateScan({ visitor, event, counterName, scanType, sessionName, actorUserId, actorRole, clientScanId }) {
    if (clientScanId) {
      const dupClient = exDb.prepare('SELECT id, flag_status, scanned_at FROM exhibition_entries WHERE client_scan_id=?').get(clientScanId);
      if (dupClient) {
        return {
          alreadySynced: true,
          flagStatus: dupClient.flag_status,
          message: 'Offline scan already synced.',
          visitorSummary: buildGateVisitorSummary(visitor)
        };
      }
    }

    if (visitor.dpdp_erased) {
      return { error: 410, message: 'Pass invalidated: Visitor data erased under DPDP Act.' };
    }

    let flagStatus = visitor.is_vip ? 'VIP_PRIORITY' : 'OK';
    let effectiveScanType = scanType || 'ENTRY';

    if (effectiveScanType === 'ENTRY') {
      if (visitor.entry_count > 0) {
        if (event.reentry_policy === 'SINGLE_ENTRY') {
          return {
            error: 409,
            flagStatus: 'DUPLICATE_BLOCKED',
            message: `Duplicate Entry Blocked: ${visitor.name} (${visitor.express_code}) already checked in at ${visitor.first_entry_at}. Policy is Single Entry.`,
            visitorSummary: buildGateVisitorSummary(visitor)
          };
        }
        if (event.reentry_policy === 'FLAG_DUPLICATE') {
          flagStatus = 'DUPLICATE_FLAGGED';
        }
        effectiveScanType = 'RE_ENTRY';
      }

      exDb.exec('BEGIN');
      try {
        exDb.prepare(`
          UPDATE exhibition_visitors
          SET entry_status='CHECKED_IN',
              entry_count=entry_count+1,
              first_entry_at=COALESCE(first_entry_at, CURRENT_TIMESTAMP),
              last_entry_at=CURRENT_TIMESTAMP,
              updated_at=CURRENT_TIMESTAMP
          WHERE id=?
        `).run(visitor.id);

        exDb.prepare(`
          INSERT INTO exhibition_entries (event_id, visitor_id, scan_type, counter_name, session_name, scanned_by_user_id, flag_status, client_scan_id)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `).run(event.id, visitor.id, effectiveScanType, counterName || 'Main Gate', sessionName || null, actorUserId, flagStatus, clientScanId || null);
        exDb.exec('COMMIT');
      } catch (err) {
        exDb.exec('ROLLBACK');
        throw err;
      }
    } else if (effectiveScanType === 'EXIT') {
      exDb.exec('BEGIN');
      try {
        exDb.prepare("UPDATE exhibition_visitors SET entry_status='EXITED', exit_at=CURRENT_TIMESTAMP, updated_at=CURRENT_TIMESTAMP WHERE id=?").run(visitor.id);
        exDb.prepare(`
          INSERT INTO exhibition_entries (event_id, visitor_id, scan_type, counter_name, scanned_by_user_id, flag_status, client_scan_id)
          VALUES (?, ?, 'EXIT', ?, ?, 'OK', ?)
        `).run(event.id, visitor.id, counterName || 'Exit Gate', actorUserId, clientScanId || null);
        exDb.exec('COMMIT');
      } catch (err) {
        exDb.exec('ROLLBACK');
        throw err;
      }
    } else if (effectiveScanType === 'SESSION') {
      exDb.prepare(`
        INSERT INTO exhibition_entries (event_id, visitor_id, scan_type, counter_name, session_name, scanned_by_user_id, flag_status, client_scan_id)
        VALUES (?, ?, 'SESSION', ?, ?, ?, ?, ?)
      `).run(event.id, visitor.id, counterName || 'Session Hall', sessionName || 'General Session', actorUserId, flagStatus, clientScanId || null);
    }

    const updated = exDb.prepare('SELECT * FROM exhibition_visitors WHERE id=?').get(visitor.id);
    exAudit(event.id, actorUserId, actorRole, `GATE_${effectiveScanType}`, 'VISITOR', visitor.id, `Counter: ${counterName || 'Main Gate'}, Flag: ${flagStatus}`);

    return {
      ok: true,
      flagStatus,
      scanType: effectiveScanType,
      message: flagStatus === 'DUPLICATE_FLAGGED'
        ? `Re-entry Flagged: ${updated.name} (Entry #${updated.entry_count})`
        : (updated.is_vip ? `VIP Priority Entry Confirmed: ${updated.name}` : `Entry Validated: ${updated.name}`),
      visitorSummary: buildGateVisitorSummary(updated)
    };
  }

  function buildGateVisitorSummary(v) {
    return {
      id: v.id,
      expressCode: v.express_code,
      name: v.name,
      mobileMasked: v.mobile_masked,
      company: v.company,
      designation: v.designation,
      district: v.district,
      taluk: v.taluk,
      category: v.category,
      isVip: Boolean(v.is_vip),
      registrationType: v.registration_type,
      entryStatus: v.entry_status,
      entryCount: v.entry_count,
      firstEntryAt: v.first_entry_at,
      lastEntryAt: v.last_entry_at
    };
  }

  function resolveGroupPassForScan(eventId, query) {
    if (!query) return null;
    let raw = String(query).trim();
    if (raw.startsWith('{')) {
      try {
        const parsed = JSON.parse(raw);
        if (parsed.t === 'SWAGATHAM_GRP' && parsed.g) raw = parsed.g;
        else if (parsed.gc) raw = parsed.gc;
      } catch {}
    }
    if (raw.includes('groupPass=')) {
      try {
        const u = new URL(raw);
        raw = u.searchParams.get('groupPass') || raw;
      } catch {}
    }
    let gp = exDb.prepare('SELECT * FROM exhibition_group_passes WHERE group_token=?').get(raw);
    if (gp) return gp;
    gp = exDb.prepare('SELECT * FROM exhibition_group_passes WHERE UPPER(group_code)=UPPER(?) AND (? IS NULL OR event_id=?)').get(raw, eventId, eventId);
    return gp || null;
  }

  function processGroupGateScan({ groupPass, event, counterName, headcountIncrement = 1, allowCapacityOverride = false, actorUserId, actorRole, clientScanId }) {
    if (clientScanId) {
      const dupClient = exDb.prepare('SELECT id, flag_status, scanned_at FROM exhibition_group_scans WHERE client_scan_id=?').get(clientScanId);
      if (dupClient) {
        return {
          alreadySynced: true,
          isGroupPass: true,
          flagStatus: dupClient.flag_status,
          message: 'Offline group scan already synced.',
          groupSummary: {
            id: groupPass.id,
            groupCode: groupPass.group_code,
            groupName: groupPass.group_name,
            category: groupPass.category,
            usedSlots: groupPass.used_slots,
            maxSlots: groupPass.max_slots
          }
        };
      }
    }
    if (!groupPass.active) {
      return { error: 410, message: `Group QR ${groupPass.group_code} is inactive.` };
    }
    const inc = Math.max(1, Math.min(50, Number(headcountIncrement) || 1));
    const nextUsed = groupPass.used_slots + inc;
    if (nextUsed > groupPass.max_slots && !allowCapacityOverride) {
      return {
        error: 409,
        isGroupPass: true,
        capacityReached: true,
        flagStatus: 'GROUP_CAPACITY_REACHED',
        message: `Group Capacity Reached: ${groupPass.group_name} (${groupPass.used_slots}/${groupPass.max_slots} slots used). Cannot add ${inc} more without supervisor override.`,
        groupSummary: {
          id: groupPass.id,
          groupCode: groupPass.group_code,
          groupName: groupPass.group_name,
          category: groupPass.category,
          usedSlots: groupPass.used_slots,
          maxSlots: groupPass.max_slots
        }
      };
    }

    const flagStatus = nextUsed > groupPass.max_slots ? 'CAPACITY_EXCEEDED_OVERRIDE' : 'GROUP_SLOT_OK';
    exDb.exec('BEGIN');
    try {
      exDb.prepare('UPDATE exhibition_group_passes SET used_slots = used_slots + ? WHERE id=?').run(inc, groupPass.id);
      exDb.prepare(`
        INSERT INTO exhibition_group_scans (event_id, group_pass_id, headcount_increment, counter_name, scanned_by_user_id, flag_status, client_scan_id)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(event.id, groupPass.id, inc, counterName || 'VIP Entry Gate', actorUserId, flagStatus, clientScanId || null);
      exDb.exec('COMMIT');
    } catch (err) {
      exDb.exec('ROLLBACK');
      throw err;
    }

    const updated = exDb.prepare('SELECT * FROM exhibition_group_passes WHERE id=?').get(groupPass.id);
    exAudit(event.id, actorUserId, actorRole, 'GATE_GROUP_SLOT_ENTRY', 'GROUP_PASS', groupPass.id, `${groupPass.group_code} +${inc} -> ${updated.used_slots}/${updated.max_slots}`);
    return {
      ok: true,
      isGroupPass: true,
      flagStatus,
      scanType: 'GROUP_SLOT',
      message: `Group Entry +${inc}: ${updated.group_name} (${updated.used_slots}/${updated.max_slots} slots used)`,
      groupSummary: {
        id: updated.id,
        groupCode: updated.group_code,
        groupName: updated.group_name,
        category: updated.category,
        coordinatorName: updated.coordinator_name,
        usedSlots: updated.used_slots,
        maxSlots: updated.max_slots,
        remainingSlots: Math.max(0, updated.max_slots - updated.used_slots)
      }
    };
  }

  router.post('/gate/scan', exAuth('FIRST_CIRCLE_ADMIN', 'REG_VOLUNTEER', 'VIP_HANDLER'), (req, res) => {
    const {
      eventId, qrPayload, counterName = 'Main Gate', scanType = 'ENTRY', sessionName = null,
      clientScanId = null, headcountIncrement = 1, allowCapacityOverride = false
    } = req.body || {};
    const targetEventId = req.exUser.event_id || eventId || null;

    const groupPass = resolveGroupPassForScan(targetEventId, qrPayload);
    if (groupPass) {
      if (targetEventId && Number(groupPass.event_id) !== Number(targetEventId)) {
        return res.status(403).json({
          error: 403,
          wrongEvent: true,
          message: 'Invalid Pass for This Event: This Group QR belongs to a different exhibition event.'
        });
      }
      const event = exDb.prepare('SELECT * FROM exhibition_events WHERE id=?').get(groupPass.event_id);
      const out = processGroupGateScan({
        groupPass,
        event,
        counterName,
        headcountIncrement,
        allowCapacityOverride,
        actorUserId: req.exUser.id,
        actorRole: req.exUser.role,
        clientScanId
      });
      if (out.error) return res.status(out.error).json(out);
      return res.json(out);
    }

    const visitor = resolveVisitorForScan(targetEventId, qrPayload);
    if (!visitor) return res.status(404).json({ message: 'Pass not found for this event. Try Express Code (FC-XXXX), Group Code (GRP-XXXX), or 10-digit mobile.' });
    if (targetEventId && Number(visitor.event_id) !== Number(targetEventId)) {
      return res.status(403).json({
        error: 403,
        wrongEvent: true,
        message: 'Invalid Pass for This Event: This QR belongs to a different exhibition event.'
      });
    }

    const event = exDb.prepare('SELECT * FROM exhibition_events WHERE id=?').get(visitor.event_id);
    const out = processGateScan({
      visitor,
      event,
      counterName,
      scanType,
      sessionName,
      actorUserId: req.exUser.id,
      actorRole: req.exUser.role,
      clientScanId
    });
    if (out.error) return res.status(out.error).json(out);
    res.json(out);
  });

  router.post('/gate/sync-offline', exAuth('FIRST_CIRCLE_ADMIN', 'REG_VOLUNTEER', 'VIP_HANDLER'), (req, res) => {
    const { scans = [], eventId } = req.body || {};
    const results = [];
    for (const s of scans) {
      const targetEventId = req.exUser.event_id || eventId || null;
      const groupPass = resolveGroupPassForScan(targetEventId, s.qrPayload);
      if (groupPass) {
        if (targetEventId && Number(groupPass.event_id) !== Number(targetEventId)) {
          results.push({ clientScanId: s.clientScanId, ok: false, wrongEvent: true, message: 'Group QR belongs to a different event' });
          continue;
        }
        const event = exDb.prepare('SELECT * FROM exhibition_events WHERE id=?').get(groupPass.event_id);
        const out = processGroupGateScan({
          groupPass,
          event,
          counterName: s.counterName || 'Offline Counter',
          headcountIncrement: s.headcountIncrement || 1,
          allowCapacityOverride: true,
          actorUserId: req.exUser.id,
          actorRole: req.exUser.role,
          clientScanId: s.clientScanId
        });
        results.push({ clientScanId: s.clientScanId, ...out });
        continue;
      }
      const visitor = resolveVisitorForScan(targetEventId, s.qrPayload);
      if (!visitor) {
        results.push({ clientScanId: s.clientScanId, ok: false, message: 'Pass not found' });
        continue;
      }
      if (targetEventId && Number(visitor.event_id) !== Number(targetEventId)) {
        results.push({ clientScanId: s.clientScanId, ok: false, wrongEvent: true, message: 'Pass belongs to a different event' });
        continue;
      }
      const event = exDb.prepare('SELECT * FROM exhibition_events WHERE id=?').get(visitor.event_id);
      const out = processGateScan({
        visitor,
        event,
        counterName: s.counterName || 'Offline Counter',
        scanType: s.scanType || 'ENTRY',
        sessionName: s.sessionName || null,
        actorUserId: req.exUser.id,
        actorRole: req.exUser.role,
        clientScanId: s.clientScanId
      });
      results.push({ clientScanId: s.clientScanId, ...out });
    }
    res.json({ synced: results.length, results });
  });

  router.post('/gate/assisted-register', exAuth('FIRST_CIRCLE_ADMIN', 'REG_VOLUNTEER', 'VIP_HANDLER'), async (req, res) => {
    try {
      const eventId = req.exUser.event_id || req.body?.eventId;
      const ev = eventId
        ? exDb.prepare('SELECT * FROM exhibition_events WHERE id=?').get(eventId)
        : exDb.prepare("SELECT * FROM exhibition_events WHERE status='ACTIVE' ORDER BY id DESC LIMIT 1").get();
      if (!ev) return res.status(404).json({ message: 'No active exhibition found' });

      const normalizedCat = String(req.body?.category || 'GENERAL').trim().toUpperCase();
      const isPreRegOnly = req.body?.auto_checkin === false || String(req.body?.registration_type || '').toUpperCase() === 'PRE_REGISTERED';
      const regType = isPreRegOnly
        ? 'PRE_REGISTERED'
        : (normalizedCat === 'VIP' ? 'VIP_INVITE' : 'ASSISTED');
      const autoCheckIn = isPreRegOnly ? false : (req.body?.auto_checkin !== false);

      const result = registerVisitorCore({
        event: ev,
        body: { ...req.body, registration_type: regType, auto_checkin: autoCheckIn },
        actorUserId: req.exUser.id,
        actorRole: req.exUser.role,
        isCoreAdmin: Boolean(req.exUser.isCoreAdmin),
        req
      });
      if (result.error) return res.status(result.error).json(result);
      res.status(201).json(result);
    } catch (err) {
      res.status(500).json({ message: err.message });
    }
  });

  router.get('/gate/lookup', exAuth('FIRST_CIRCLE_ADMIN', 'REG_VOLUNTEER', 'VIP_HANDLER'), (req, res) => {
    const q = String(req.query.q || '').trim();
    const eventId = req.exUser.event_id || Number(req.query.eventId) || exDb.prepare('SELECT id FROM exhibition_events ORDER BY id DESC LIMIT 1').get()?.id;
    if (!q || !eventId) return res.json([]);

    const digits = q.replace(/\D/g, '');
    let rows = [];
    if (digits.length === 10) {
      rows = exDb.prepare('SELECT * FROM exhibition_visitors WHERE event_id=? AND mobile_hmac=? AND dpdp_erased=0 LIMIT 10').all(eventId, hmacPII(digits));
    } else if (digits.length === 4) {
      rows = exDb.prepare('SELECT * FROM exhibition_visitors WHERE event_id=? AND mobile_last4=? AND dpdp_erased=0 LIMIT 15').all(eventId, digits);
    } else {
      rows = exDb.prepare('SELECT * FROM exhibition_visitors WHERE event_id=? AND dpdp_erased=0 AND (UPPER(express_code) LIKE UPPER(?) OR LOWER(name) LIKE LOWER(?)) ORDER BY id DESC LIMIT 15').all(eventId, `%${q}%`, `%${q}%`);
    }
    res.json(rows.map(buildGateVisitorSummary));
  });

  router.get('/gate/recent', exAuth('FIRST_CIRCLE_ADMIN', 'REG_VOLUNTEER', 'VIP_HANDLER'), (req, res) => {
    const eventId = req.exUser.event_id || Number(req.query.eventId) || exDb.prepare('SELECT id FROM exhibition_events ORDER BY id DESC LIMIT 1').get()?.id;
    if (!eventId) return res.json([]);
    const individualRows = exDb.prepare(`
      SELECT e.id, e.scan_type, e.counter_name, e.session_name, e.flag_status, e.scanned_at,
             v.express_code, v.name, v.mobile_masked, v.company, v.category, v.is_vip, v.registration_type, v.entry_count,
             0 as is_group
      FROM exhibition_entries e
      JOIN exhibition_visitors v ON v.id = e.visitor_id
      WHERE e.event_id = ?
      ORDER BY e.id DESC LIMIT 35
    `).all(eventId);
    const groupRows = exDb.prepare(`
      SELECT gs.id + 1000000 as id, ('GROUP +' || gs.headcount_increment) as scan_type, gs.counter_name,
             NULL as session_name, gs.flag_status, gs.scanned_at,
             gp.group_code as express_code, gp.group_name as name,
             (gp.used_slots || '/' || gp.max_slots || ' slots') as mobile_masked,
             gp.coordinator_name as company, gp.category, 1 as is_vip, 'GROUP_QR' as registration_type,
             gp.used_slots as entry_count, 1 as is_group
      FROM exhibition_group_scans gs
      JOIN exhibition_group_passes gp ON gp.id = gs.group_pass_id
      WHERE gs.event_id = ?
      ORDER BY gs.id DESC LIMIT 15
    `).all(eventId);
    const combined = [...individualRows, ...groupRows].sort((a, b) => String(b.scanned_at).localeCompare(String(a.scanned_at))).slice(0, 40);
    res.json(combined);
  });

  // ==================== GROUP QR PASSES (MINISTERS, VIP DELEGATIONS, BUSLOADS) ====================
  router.get('/public/group-pass/:groupToken', async (req, res) => {
    const gp = exDb.prepare(`
      SELECT gp.*, e.slug as event_slug, e.name as event_name, e.edition_label, e.venue as event_venue, e.start_date, e.end_date,
             e.organizer_name, e.processor_name, e.organizer_logo, e.swagatham_logo, e.spandana_logo, e.banner_image, e.public_base_url, e.pass_layout_json,
             e.dpo_name, e.dpo_email, e.retention_days, e.retention_expires_at, e.notice_version
      FROM exhibition_group_passes gp
      JOIN exhibition_events e ON e.id = gp.event_id
      WHERE gp.group_token = ?
    `).get(req.params.groupToken);
    if (!gp) return res.status(404).json({ message: 'Group Pass not found' });
    const qrPayload = JSON.stringify({ t: 'SWAGATHAM_GRP', g: gp.group_token, gc: gp.group_code });
    const qr = await QRCode.toDataURL(qrPayload, { margin: 1, width: 320 });
    res.json({
      groupPass: {
        id: gp.id,
        groupCode: gp.group_code,
        groupToken: gp.group_token,
        groupName: gp.group_name,
        coordinatorName: gp.coordinator_name,
        coordinatorMobileMasked: gp.coordinator_mobile_masked,
        category: gp.category,
        maxSlots: gp.max_slots,
        usedSlots: gp.used_slots,
        remainingSlots: Math.max(0, gp.max_slots - gp.used_slots),
        active: Boolean(gp.active),
        notes: gp.notes
      },
      event: {
        slug: gp.event_slug,
        name: gp.event_name,
        venue: gp.event_venue,
        startDate: gp.start_date,
        endDate: gp.end_date,
        branding: formatEventBranding(gp),
        dpdpNotice: formatEventNotice(gp)
      },
      qr
    });
  });

  router.get('/admin/group-passes/:eventId', exAuth('FIRST_CIRCLE_ADMIN', 'VIP_HANDLER'), (req, res) => {
    const eventId = Number(req.params.eventId);
    if (!req.exUser.isCoreAdmin && req.exUser.event_id !== eventId) return res.status(403).json({ message: 'Forbidden' });
    const rows = exDb.prepare(`
      SELECT id, event_id, group_code, group_token, group_name, coordinator_name, coordinator_mobile_masked,
             category, max_slots, used_slots, active, notes, created_at
      FROM exhibition_group_passes
      WHERE event_id = ?
      ORDER BY id DESC
    `).all(eventId);
    const ev = exDb.prepare('SELECT public_base_url FROM exhibition_events WHERE id=?').get(eventId);
    const baseUrl = getEventBaseUrl(req, ev);
    res.json(rows.map(r => ({
      ...r,
      remaining_slots: Math.max(0, r.max_slots - r.used_slots),
      groupUrl: `${baseUrl}/?groupPass=${r.group_token}`
    })));
  });

  router.post('/admin/group-passes', exAuth('FIRST_CIRCLE_ADMIN', 'VIP_HANDLER'), async (req, res) => {
    const eventId = req.exUser.isCoreAdmin ? Number(req.body?.event_id) : req.exUser.event_id;
    const { group_name, coordinator_name = '', coordinator_mobile = '', category = 'OFFICIAL_DELEGATION', max_slots = 40, notes = '' } = req.body || {};
    if (!eventId || !group_name) return res.status(400).json({ message: 'event_id and group_name are required' });

    const slots = Math.max(2, Math.min(500, Number(max_slots) || 40));
    const coordMobCheck = normalizeAndValidateIndianMobile(coordinator_mobile, { required: false });
    if (coordMobCheck.error) return res.status(400).json({ message: coordMobCheck.error });
    const cleanMob = coordMobCheck.mobile;
    const groupCode = 'GRP-' + crypto.randomInt(1000, 9999);
    const groupToken = 'EXGRP-' + crypto.randomBytes(10).toString('hex').toUpperCase();

    const ins = exDb.prepare(`
      INSERT INTO exhibition_group_passes (
        event_id, group_code, group_token, group_name, coordinator_name,
        coordinator_mobile_enc, coordinator_mobile_masked, category, max_slots, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      eventId, groupCode, groupToken, String(group_name).trim(), coordinator_name || null,
      cleanMob ? encryptPII(cleanMob) : null, cleanMob ? maskMobile(cleanMob) : null,
      category, slots, notes || null
    );

    const ev = exDb.prepare('SELECT public_base_url FROM exhibition_events WHERE id=?').get(eventId);
    const groupUrl = `${getEventBaseUrl(req, ev)}/?groupPass=${groupToken}`;
    const qrPayload = JSON.stringify({ t: 'SWAGATHAM_GRP', g: groupToken, gc: groupCode });
    const qr = await QRCode.toDataURL(qrPayload, { margin: 1, width: 320 });
    exAudit(eventId, req.exUser.id, req.exUser.role, 'GROUP_PASS_CREATED', 'GROUP_PASS', Number(ins.lastInsertRowid), `${groupCode} (${slots} slots)`);
    res.status(201).json({ id: Number(ins.lastInsertRowid), groupCode, groupToken, groupUrl, qr, maxSlots: slots });
  });

  router.put('/admin/group-passes/:id', exAuth('FIRST_CIRCLE_ADMIN', 'VIP_HANDLER'), (req, res) => {
    const gp = exDb.prepare('SELECT * FROM exhibition_group_passes WHERE id=?').get(req.params.id);
    if (!gp) return res.status(404).json({ message: 'Group pass not found' });
    if (!req.exUser.isCoreAdmin && req.exUser.event_id !== gp.event_id) return res.status(403).json({ message: 'Forbidden' });
    const { max_slots, active, notes } = req.body || {};
    exDb.prepare('UPDATE exhibition_group_passes SET max_slots=?, active=?, notes=? WHERE id=?').run(
      max_slots != null ? Math.max(1, Number(max_slots)) : gp.max_slots,
      active !== undefined ? (active ? 1 : 0) : gp.active,
      notes !== undefined ? notes : gp.notes,
      gp.id
    );
    res.json({ message: 'Group pass updated' });
  });

  router.get('/vip/guests', exAuth('FIRST_CIRCLE_ADMIN', 'VIP_HANDLER'), (req, res) => {
    const eventId = req.exUser.event_id || Number(req.query.eventId) || exDb.prepare('SELECT id FROM exhibition_events ORDER BY id DESC LIMIT 1').get()?.id;
    if (!eventId) return res.json([]);
    const rows = exDb.prepare(`
      SELECT id, express_code, pass_token, name, mobile_masked, company, designation, district, taluk, category, is_vip, entry_status, entry_count, first_entry_at, last_entry_at, created_at
      FROM exhibition_visitors
      WHERE event_id = ? AND (is_vip = 1 OR category = 'VIP' OR category = 'SPEAKER') AND dpdp_erased = 0
      ORDER BY id DESC
    `).all(eventId);
    res.json(rows);
  });

  // ==================== EXHIBITOR PORTAL (ISOLATED LEAD CAPTURE) ====================
  router.get('/exhibitor/profile', exAuth('EXHIBITOR'), async (req, res) => {
    if (req.exUser.isCoreAdmin) {
      return res.json({ adminPreview: true, message: 'Logged in as Core Admin. Select an exhibitor account in Admin console or log in as Exhibitor.' });
    }
    const u = exDb.prepare(`
      SELECT u.id, u.name, u.username, u.stall_number, u.stall_type, u.company_name, u.stall_token, u.event_id,
             e.name as event_name, e.slug as event_slug, e.edition_label, e.venue as event_venue, e.start_date, e.end_date,
             e.organizer_name, e.processor_name, e.organizer_logo, e.swagatham_logo, e.spandana_logo, e.banner_image, e.public_base_url, e.pass_layout_json
      FROM exhibition_users u
      JOIN exhibition_events e ON e.id = u.event_id
      WHERE u.id = ?
    `).get(req.exUser.id);
    const stallUrl = `${getEventBaseUrl(req, u)}/?stallConnect=${u.stall_token}`;
    const stallQr = await QRCode.toDataURL(stallUrl, { margin: 1, width: 320 });
    res.json({ ...u, stallUrl, stallQr, branding: formatEventBranding(u) });
  });

  router.post('/exhibitor/scan-visitor', exAuth('EXHIBITOR'), (req, res) => {
    if (req.exUser.isCoreAdmin) return res.status(400).json({ message: 'Use an Exhibitor login to scan stall leads.' });
    const { qrPayload, sharePin, sharedFields = ALLOWED_LEAD_SHARE_FIELDS } = req.body || {};
    const visitor = resolveVisitorForScan(req.exUser.event_id, qrPayload);
    if (!visitor) return res.status(404).json({ message: 'Visitor pass not found for this exhibition.' });
    if (visitor.dpdp_erased) return res.status(400).json({ message: 'Visitor data has been erased under DPDP.' });

    // DPDP Verification: If visitor explicitly turned OFF Exhibitor Lead Sharing, block even with Share PIN
    const consentRow = exDb.prepare(`
      SELECT granted FROM dpdp_consent_logs
      WHERE visitor_id=? AND purpose_code='EXHIBITOR_LEAD_SHARE' AND target_exhibitor_id IS NULL
      ORDER BY id DESC LIMIT 1
    `).get(visitor.id);

    const hasGeneralConsent = consentRow && consentRow.granted === 1;
    const pinMatches = sharePin && String(sharePin).trim() === String(visitor.share_pin);

    if (!hasGeneralConsent) {
      return res.status(403).json({
        requireVisitorAction: true,
        consentDisabled: true,
        message: 'DPDP Consent Disabled: This visitor has turned OFF Exhibitor Stall Lead Sharing in their Digital Smart Pass. Lead capture is blocked until they re-enable consent.'
      });
    }
    if (!pinMatches) {
      return res.status(403).json({
        requireSharePin: true,
        visitorName: visitor.name,
        message: `Ask ${visitor.name} for their 4-digit Pass Share PIN shown on their phone to confirm explicit consent for your stall.`
      });
    }

    const ev = exDb.prepare('SELECT notice_version FROM exhibition_events WHERE id=?').get(req.exUser.event_id);
    const filteredFields = Array.isArray(sharedFields) ? sharedFields.filter(f => ALLOWED_LEAD_SHARE_FIELDS.includes(f)) : ALLOWED_LEAD_SHARE_FIELDS;
    if (!filteredFields.includes('name')) filteredFields.unshift('name');

    exDb.exec('BEGIN');
    let leadId;
    try {
      const cIns = exDb.prepare(`
        INSERT INTO dpdp_consent_logs (event_id, visitor_id, purpose_code, target_exhibitor_id, granted, notice_version, consent_channel)
        VALUES (?, ?, 'SPECIFIC_EXHIBITOR', ?, 1, ?, 'EXHIBITOR_SCAN_WITH_PIN')
      `).run(req.exUser.event_id, visitor.id, req.exUser.id, ev.notice_version);
      const consentLogId = Number(cIns.lastInsertRowid);

      const existingLead = exDb.prepare('SELECT id FROM exhibitor_leads WHERE event_id=? AND exhibitor_id=? AND visitor_id=?').get(req.exUser.event_id, req.exUser.id, visitor.id);
      if (existingLead) {
        exDb.prepare(`
          UPDATE exhibitor_leads
          SET capture_mode='EXHIBITOR_SCANNED_PASS', shared_fields_json=?, consent_log_id=?, lead_status='NEW', withdrawn_at=NULL, captured_at=CURRENT_TIMESTAMP
          WHERE id=?
        `).run(JSON.stringify(filteredFields), consentLogId, existingLead.id);
        leadId = existingLead.id;
      } else {
        const lIns = exDb.prepare(`
          INSERT INTO exhibitor_leads (event_id, exhibitor_id, visitor_id, capture_mode, shared_fields_json, consent_log_id, lead_status)
          VALUES (?, ?, ?, 'EXHIBITOR_SCANNED_PASS', ?, ?, 'NEW')
        `).run(req.exUser.event_id, req.exUser.id, visitor.id, JSON.stringify(filteredFields), consentLogId);
        leadId = Number(lIns.lastInsertRowid);
      }
      exDb.exec('COMMIT');
    } catch (err) {
      exDb.exec('ROLLBACK');
      throw err;
    }

    exAudit(req.exUser.event_id, req.exUser.id, 'EXHIBITOR', 'LEAD_CAPTURED_SCAN', 'LEAD', leadId, `Exhibitor ${req.exUser.company_name} scanned visitor ${visitor.express_code} with Share PIN`);
    res.status(201).json({
      message: `Lead captured for ${visitor.name} with verified DPDP consent.`,
      lead: formatLeadForExhibitor(
        exDb.prepare('SELECT * FROM exhibitor_leads WHERE id=?').get(leadId),
        visitor
      )
    });
  });

  function formatLeadForExhibitor(lead, visitor) {
    const withdrawn = lead.lead_status === 'CONSENT_WITHDRAWN' || visitor.dpdp_erased === 1;
    if (withdrawn) {
      return {
        id: lead.id,
        capture_mode: lead.capture_mode,
        lead_status: 'CONSENT_WITHDRAWN',
        captured_at: lead.captured_at,
        withdrawn_at: lead.withdrawn_at || visitor.erased_at,
        name: '[Redacted — Visitor Withdrew DPDP Consent]',
        mobile: null,
        email: null,
        company: null,
        designation: null,
        district: null,
        taluk: null,
        notes: lead.notes
      };
    }
    const fields = JSON.parse(lead.shared_fields_json || '["name"]');
    return {
      id: lead.id,
      express_code: visitor.express_code,
      capture_mode: lead.capture_mode,
      lead_status: lead.lead_status,
      shared_fields: fields,
      captured_at: lead.captured_at,
      name: fields.includes('name') ? visitor.name : 'Consented Visitor',
      mobile: fields.includes('mobile') ? decryptPII(visitor.mobile_enc) : null,
      email: fields.includes('email') ? decryptPII(visitor.email_enc) : null,
      company: fields.includes('company') ? visitor.company : null,
      designation: fields.includes('designation') ? visitor.designation : null,
      district: fields.includes('district') ? visitor.district : null,
      taluk: fields.includes('taluk') ? visitor.taluk : null,
      category: visitor.category,
      notes: lead.notes
    };
  }

  router.get('/exhibitor/leads', exAuth('EXHIBITOR'), (req, res) => {
    if (req.exUser.isCoreAdmin) return res.json([]);
    const rows = exDb.prepare(`
      SELECT l.*, v.express_code, v.name as v_name, v.mobile_enc, v.email_enc, v.company as v_company,
             v.designation as v_designation, v.district as v_district, v.taluk as v_taluk, v.category, v.dpdp_erased, v.erased_at
      FROM exhibitor_leads l
      JOIN exhibition_visitors v ON v.id = l.visitor_id
      WHERE l.exhibitor_id = ?
      ORDER BY l.id DESC
    `).all(req.exUser.id);

    const formatted = rows.map(r => formatLeadForExhibitor(r, {
      express_code: r.express_code,
      name: r.v_name,
      mobile_enc: r.mobile_enc,
      email_enc: r.email_enc,
      company: r.v_company,
      designation: r.v_designation,
      district: r.v_district,
      taluk: r.v_taluk,
      category: r.category,
      dpdp_erased: r.dpdp_erased,
      erased_at: r.erased_at
    }));
    res.json(formatted);
  });

  router.put('/exhibitor/leads/:leadId', exAuth('EXHIBITOR'), (req, res) => {
    const lead = exDb.prepare('SELECT * FROM exhibitor_leads WHERE id=? AND exhibitor_id=?').get(req.params.leadId, req.exUser.id);
    if (!lead) return res.status(404).json({ message: 'Lead not found in your stall account' });
    if (lead.lead_status === 'CONSENT_WITHDRAWN') return res.status(400).json({ message: 'Cannot modify a withdrawn lead' });
    const { lead_status, notes } = req.body || {};
    const validStatuses = ['NEW', 'CONTACTED', 'QUALIFIED'];
    const nextStatus = validStatuses.includes(lead_status) ? lead_status : lead.lead_status;
    exDb.prepare('UPDATE exhibitor_leads SET lead_status=?, notes=? WHERE id=?').run(nextStatus, notes !== undefined ? String(notes) : lead.notes, lead.id);
    res.json({ message: 'Lead updated' });
  });

  router.get('/exhibitor/leads/export', exAuth('EXHIBITOR'), (req, res) => {
    if (req.exUser.isCoreAdmin) return res.status(400).json({ message: 'Log in as Exhibitor to export stall leads.' });
    const rows = exDb.prepare(`
      SELECT l.*, v.express_code, v.name as v_name, v.mobile_enc, v.email_enc, v.company as v_company,
             v.designation as v_designation, v.district as v_district, v.taluk as v_taluk, v.category, v.dpdp_erased, v.erased_at
      FROM exhibitor_leads l
      JOIN exhibition_visitors v ON v.id = l.visitor_id
      WHERE l.exhibitor_id = ? AND l.lead_status != 'CONSENT_WITHDRAWN' AND v.dpdp_erased = 0
      ORDER BY l.id DESC
    `).all(req.exUser.id);

    const header = ['Express Code', 'Name', 'Mobile', 'Email', 'Company', 'Designation', 'District', 'Taluk', 'Category', 'Capture Mode', 'Status', 'Notes', 'Captured At'];
    const lines = [header.join(',')];
    for (const r of rows) {
      const f = formatLeadForExhibitor(r, {
        express_code: r.express_code,
        name: r.v_name,
        mobile_enc: r.mobile_enc,
        email_enc: r.email_enc,
        company: r.v_company,
        designation: r.v_designation,
        district: r.v_district,
        taluk: r.v_taluk,
        category: r.category,
        dpdp_erased: r.dpdp_erased,
        erased_at: r.erased_at
      });
      lines.push([f.express_code, f.name, f.mobile, f.email, f.company, f.designation, f.district, f.taluk, f.category, f.capture_mode, f.lead_status, f.notes, f.captured_at].map(csvEscape).join(','));
    }
    exAudit(req.exUser.event_id, req.exUser.id, 'EXHIBITOR', 'EXPORT_STALL_LEADS', 'EXPORT', req.exUser.id, `Exported ${rows.length} consented leads`);
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="stall-leads-${req.exUser.stall_number || req.exUser.id}.csv"`);
    res.send(lines.join('\n'));
  });

  // ==================== ORGANIZER & TECHNICAL ADMIN ROUTES ====================
  router.get('/admin/events', exAuth('FIRST_CIRCLE_ADMIN'), (req, res) => {
    const rows = req.exUser.isCoreAdmin
      ? exDb.prepare('SELECT * FROM exhibition_events ORDER BY id DESC').all()
      : exDb.prepare('SELECT * FROM exhibition_events WHERE id=?').all(req.exUser.event_id);
    res.json(rows.map(ev => ({
      ...ev,
      sessions: JSON.parse(ev.sessions_json || '[]'),
      categories: JSON.parse(ev.categories_json || '[]'),
      config: getEventConfig(ev),
      registrationForm: getEventRegistrationForm(ev),
      referenceDocs: parseEventReferenceDocs(ev),
      branding: formatEventBranding(ev),
      dpdpNotice: formatEventNotice(ev)
    })));
  });

  // SUPER ADMIN ONLY: Exhibition Master Data Configuration (Name, Venue, Dates, Logos, URL, Registration Forms)
  router.put('/admin/master-data/:id', exAuth(), (req, res) => {
    if (req.exUser.role !== 'SUPER_ADMIN') {
      return res.status(403).json({ message: 'Forbidden: Only Super Admin can update Exhibition Master Data.' });
    }
    const ev = exDb.prepare('SELECT * FROM exhibition_events WHERE id=?').get(req.params.id);
    if (!ev) return res.status(404).json({ message: 'Exhibition event not found' });

    const {
      name, edition_label, venue, start_date, end_date,
      organizer_name, processor_name, organizer_logo, swagatham_logo, spandana_logo, banner_image, public_base_url,
      pass_layout, passLayout, config
    } = req.body || {};

    const incomingLayout = pass_layout !== undefined ? pass_layout : passLayout;
    const nextLayoutJson = incomingLayout !== undefined
      ? (incomingLayout ? (typeof incomingLayout === 'string' ? incomingLayout : JSON.stringify(incomingLayout)) : null)
      : ev.pass_layout_json;
    const nextConfigObj = config && typeof config === 'object'
      ? { ...getEventConfig(ev), ...config }
      : getEventConfig(ev);
    if (config && typeof config === 'object' && 'registrationForm' in config) {
      nextConfigObj.registrationForm = sharedNormalizeRegistrationForm(config.registrationForm);
    }
    const mergedConfig = JSON.stringify(nextConfigObj);

    exDb.prepare(`
      UPDATE exhibition_events
      SET name=?, edition_label=?, venue=?, start_date=?, end_date=?,
          organizer_name=?, processor_name=?, organizer_logo=?, swagatham_logo=?, spandana_logo=?, banner_image=?, public_base_url=?, pass_layout_json=?, config_json=?
      WHERE id=?
    `).run(
      name && String(name).trim() ? String(name).trim() : ev.name,
      edition_label !== undefined ? edition_label : ev.edition_label,
      venue !== undefined ? venue : ev.venue,
      start_date || ev.start_date,
      end_date || ev.end_date,
      organizer_name && String(organizer_name).trim() ? String(organizer_name).trim() : ev.organizer_name,
      processor_name && String(processor_name).trim() ? String(processor_name).trim() : ev.processor_name,
      organizer_logo !== undefined ? (organizer_logo || '/exhibition/first-circle-logo.png') : ev.organizer_logo,
      swagatham_logo !== undefined ? (swagatham_logo || '/logo.png') : ev.swagatham_logo,
      spandana_logo !== undefined ? (spandana_logo || '/exhibition/spandana-logo-blue.png') : ev.spandana_logo,
      banner_image !== undefined ? banner_image : ev.banner_image,
      public_base_url !== undefined ? String(public_base_url || '').trim() : ev.public_base_url,
      nextLayoutJson,
      mergedConfig,
      ev.id
    );
    exAudit(ev.id, req.exUser.id, req.exUser.role, 'MASTER_DATA_UPDATED', 'EVENT', ev.id, `Updated Exhibition Master Data (${name || ev.name})`);
    const updated = exDb.prepare('SELECT * FROM exhibition_events WHERE id=?').get(ev.id);
    res.json({
      message: 'Exhibition Master Data updated by Super Admin.',
      branding: formatEventBranding(updated),
      registrationForm: getEventRegistrationForm(updated),
      referenceDocs: parseEventReferenceDocs(updated)
    });
  });

  // ==================== REFERENCE DOCUMENTS & BANNER UPLOAD / DELETE ====================
  router.get('/admin/events/:eventId/reference-docs', exAuth('FIRST_CIRCLE_ADMIN'), (req, res) => {
    const eventId = Number(req.params.eventId);
    if (!req.exUser.isCoreAdmin && req.exUser.role !== 'SUPER_ADMIN' && req.exUser.event_id !== eventId) {
      return res.status(403).json({ message: 'Forbidden' });
    }
    const ev = exDb.prepare('SELECT id, banner_image, reference_docs_json FROM exhibition_events WHERE id=?').get(eventId);
    if (!ev) return res.status(404).json({ message: 'Exhibition event not found' });
    res.json({
      banner_image: ev.banner_image !== null && ev.banner_image !== undefined ? ev.banner_image : '',
      docs: parseEventReferenceDocs(ev)
    });
  });

  router.post('/admin/events/:eventId/reference-docs', exAuth('FIRST_CIRCLE_ADMIN'), (req, res) => {
    const eventId = Number(req.params.eventId);
    if (!req.exUser.isCoreAdmin && req.exUser.role !== 'SUPER_ADMIN' && req.exUser.event_id !== eventId) {
      return res.status(403).json({ message: 'Forbidden' });
    }
    const ev = exDb.prepare('SELECT * FROM exhibition_events WHERE id=?').get(eventId);
    if (!ev) return res.status(404).json({ message: 'Exhibition event not found' });

    const { title, fileName, dataUrl, mimeType } = req.body || {};
    if (!dataUrl) return res.status(400).json({ message: 'File data is required' });

    const saved = saveReferenceDocFile(eventId, {
      title,
      fileName,
      dataUrl,
      mimeType,
      uploadedBy: req.exUser.name || req.exUser.username || req.exUser.role
    });
    if (saved.error) return res.status(400).json({ message: saved.error });

    const docs = parseEventReferenceDocs(ev);
    docs.unshift(saved.doc);
    exDb.prepare('UPDATE exhibition_events SET reference_docs_json=? WHERE id=?').run(JSON.stringify(docs), eventId);
    exAudit(eventId, req.exUser.id, req.exUser.role, 'REFERENCE_DOC_UPLOADED', 'EVENT', eventId, `${saved.doc.title} (${saved.doc.originalName})`);
    res.status(201).json({ message: `Uploaded "${saved.doc.title}"`, doc: saved.doc, docs });
  });

  router.get('/events/:eventId/reference-docs/:docId', exAuth('FIRST_CIRCLE_ADMIN', 'REG_VOLUNTEER', 'VIP_HANDLER', 'EXHIBITOR'), (req, res) => {
    const eventId = Number(req.params.eventId);
    if (!req.exUser.isCoreAdmin && req.exUser.role !== 'SUPER_ADMIN' && req.exUser.event_id !== eventId) {
      return res.status(403).json({ message: 'Forbidden' });
    }
    const ev = exDb.prepare('SELECT id, reference_docs_json FROM exhibition_events WHERE id=?').get(eventId);
    if (!ev) return res.status(404).json({ message: 'Exhibition event not found' });
    const docs = parseEventReferenceDocs(ev);
    const doc = docs.find(d => d.id === req.params.docId);
    if (!doc) return res.status(404).json({ message: 'Reference document not found' });

    const dir = path.join(EXHIBITION_DOCS_DIR, String(eventId));
    const safeName = path.basename(String(doc.storedName || ''));
    const fullPath = path.join(dir, safeName);
    if (!fullPath.startsWith(dir) || !fs.existsSync(fullPath)) {
      return res.status(404).json({ message: 'Document file missing on disk' });
    }
    res.setHeader('Content-Type', doc.mimeType || 'application/octet-stream');
    const disp = req.query.inline === '1' ? 'inline' : 'attachment';
    res.setHeader('Content-Disposition', `${disp}; filename="${sanitizeDocFilename(doc.originalName || doc.title)}"`);
    fs.createReadStream(fullPath).pipe(res);
  });

  router.delete('/admin/events/:eventId/reference-docs/:docId', exAuth('FIRST_CIRCLE_ADMIN'), (req, res) => {
    const eventId = Number(req.params.eventId);
    if (!req.exUser.isCoreAdmin && req.exUser.role !== 'SUPER_ADMIN' && req.exUser.event_id !== eventId) {
      return res.status(403).json({ message: 'Forbidden' });
    }
    const ev = exDb.prepare('SELECT id, reference_docs_json FROM exhibition_events WHERE id=?').get(eventId);
    if (!ev) return res.status(404).json({ message: 'Exhibition event not found' });
    const docs = parseEventReferenceDocs(ev);
    const idx = docs.findIndex(d => d.id === req.params.docId);
    if (idx === -1) return res.status(404).json({ message: 'Reference document not found' });

    const [removed] = docs.splice(idx, 1);
    deleteReferenceDocFile(eventId, removed.storedName);
    exDb.prepare('UPDATE exhibition_events SET reference_docs_json=? WHERE id=?').run(JSON.stringify(docs), eventId);
    exAudit(eventId, req.exUser.id, req.exUser.role, 'REFERENCE_DOC_DELETED', 'EVENT', eventId, `${removed.title} (${removed.originalName})`);
    res.json({ message: `Deleted "${removed.title}"`, docs });
  });

  router.delete('/admin/events/:eventId/banner', exAuth('FIRST_CIRCLE_ADMIN'), (req, res) => {
    const eventId = Number(req.params.eventId);
    if (!req.exUser.isCoreAdmin && req.exUser.role !== 'SUPER_ADMIN' && req.exUser.event_id !== eventId) {
      return res.status(403).json({ message: 'Forbidden' });
    }
    const ev = exDb.prepare('SELECT id, name FROM exhibition_events WHERE id=?').get(eventId);
    if (!ev) return res.status(404).json({ message: 'Exhibition event not found' });
    exDb.prepare("UPDATE exhibition_events SET banner_image='' WHERE id=?").run(eventId);
    exAudit(eventId, req.exUser.id, req.exUser.role, 'EVENT_BANNER_DELETED', 'EVENT', eventId, `Deleted reference banner for ${ev.name}`);
    const updated = exDb.prepare('SELECT * FROM exhibition_events WHERE id=?').get(eventId);
    res.json({ message: 'Reference banner deleted.', banner_image: '', branding: formatEventBranding(updated) });
  });

  // Save Pass & Watermark Layout to Production (Super Admin or Organizer Admin)
  router.put('/admin/pass-layout/:id', exAuth('FIRST_CIRCLE_ADMIN'), (req, res) => {
    const eventId = Number(req.params.id);
    if (!req.exUser.isCoreAdmin && req.exUser.role !== 'SUPER_ADMIN' && req.exUser.event_id !== eventId) {
      return res.status(403).json({ message: 'Forbidden' });
    }
    const ev = exDb.prepare('SELECT * FROM exhibition_events WHERE id=?').get(eventId);
    if (!ev) return res.status(404).json({ message: 'Exhibition event not found' });

    const incoming = req.body?.passLayout ?? req.body?.pass_layout ?? req.body;
    const nextJson = incoming && typeof incoming === 'object' ? JSON.stringify(incoming) : null;
    exDb.prepare('UPDATE exhibition_events SET pass_layout_json=? WHERE id=?').run(nextJson, ev.id);
    exAudit(ev.id, req.exUser.id, req.exUser.role, 'PASS_LAYOUT_UPDATED', 'EVENT', ev.id, nextJson ? 'Saved custom QR Pass layout to production' : 'Reset QR Pass layout to defaults');
    const updated = exDb.prepare('SELECT * FROM exhibition_events WHERE id=?').get(ev.id);
    res.json({ message: nextJson ? 'Pass layout saved to production!' : 'Pass layout reset to defaults.', branding: formatEventBranding(updated) });
  });

  router.post('/admin/events', exAuth(), (req, res) => {
    if (!req.exUser.isCoreAdmin && req.exUser.role !== 'FIRST_CIRCLE_ADMIN') {
      return res.status(403).json({ message: 'Admin privileges required to create exhibitions' });
    }
    const {
      slug, name, organizer_name = 'First Circle', processor_name = 'Spanadana Innovative Technologies',
      venue = 'Crimson Lotus Building Conference Hall', start_date, end_date, reentry_policy = 'ALLOW_MULTIPLE', retention_days = 30,
      dpo_name = 'Data Protection Officer', dpo_email = 'dpo@spandanatech.in',
      sessions = ['Keynote Hall', 'Main Exhibition Hall (144 Stalls)', 'Santhe Marketplace'],
      categories = ['GENERAL', 'FARMER', 'TRADE_BUYER', 'VIP', 'SPEAKER', 'MEDIA', 'DELEGATE'],
      banner_image = '',
      reference_docs = []
    } = req.body || {};

    if (!name || !start_date || !end_date) return res.status(400).json({ message: 'Event name, start date, and end date are required' });
    const cleanSlug = (slug || name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '-' + crypto.randomBytes(2).toString('hex');
    const expDate = new Date(new Date(end_date).getTime() + Number(retention_days) * 86400000).toISOString().slice(0, 10);

    const ins = exDb.prepare(`
      INSERT INTO exhibition_events (
        slug, name, organizer_name, processor_name, banner_image, venue, start_date, end_date,
        status, reentry_policy, retention_days, retention_expires_at,
        dpo_name, dpo_email, sessions_json, categories_json, reference_docs_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'ACTIVE', ?, ?, ?, ?, ?, ?, ?, '[]')
    `).run(
      cleanSlug, name.trim(), organizer_name, processor_name,
      typeof banner_image === 'string' ? banner_image : '',
      venue, start_date, end_date, reentry_policy, Number(retention_days), expDate, dpo_name, dpo_email,
      JSON.stringify(sessions), JSON.stringify(categories)
    );

    const newId = Number(ins.lastInsertRowid);
    const savedDocs = [];
    if (Array.isArray(reference_docs) && reference_docs.length > 0) {
      for (const item of reference_docs.slice(0, 20)) {
        if (!item?.dataUrl) continue;
        const saved = saveReferenceDocFile(newId, {
          title: item.title || item.fileName,
          fileName: item.fileName || item.title,
          dataUrl: item.dataUrl,
          mimeType: item.mimeType,
          uploadedBy: req.exUser.name || req.exUser.username || req.exUser.role
        });
        if (saved.doc) savedDocs.push(saved.doc);
      }
      if (savedDocs.length > 0) {
        exDb.prepare('UPDATE exhibition_events SET reference_docs_json=? WHERE id=?').run(JSON.stringify(savedDocs), newId);
      }
    }
    exAudit(newId, req.exUser.id, req.exUser.role, 'EVENT_CREATED', 'EVENT', newId, `${name} (${cleanSlug})${savedDocs.length ? ` with ${savedDocs.length} ref doc(s)` : ''}`);
    res.status(201).json({ id: newId, slug: cleanSlug, referenceDocs: savedDocs });
  });

  router.put('/admin/events/:id', exAuth('FIRST_CIRCLE_ADMIN'), (req, res) => {
    const ev = exDb.prepare('SELECT * FROM exhibition_events WHERE id=?').get(req.params.id);
    if (!ev) return res.status(404).json({ message: 'Event not found' });
    if (!req.exUser.isCoreAdmin && req.exUser.event_id !== ev.id) return res.status(403).json({ message: 'Forbidden' });

    const { status, reentry_policy, retention_days, dpo_name, dpo_email, venue, sessions } = req.body || {};
    const nextRetDays = retention_days != null ? Number(retention_days) : ev.retention_days;
    const expDate = new Date(new Date(ev.end_date).getTime() + nextRetDays * 86400000).toISOString().slice(0, 10);

    exDb.prepare(`
      UPDATE exhibition_events
      SET status=?, reentry_policy=?, retention_days=?, retention_expires_at=?, dpo_name=?, dpo_email=?, venue=?, sessions_json=?
      WHERE id=?
    `).run(
      status || ev.status,
      reentry_policy || ev.reentry_policy,
      nextRetDays,
      expDate,
      dpo_name || ev.dpo_name,
      dpo_email || ev.dpo_email,
      venue !== undefined ? venue : ev.venue,
      sessions ? JSON.stringify(sessions) : ev.sessions_json,
      ev.id
    );
    exAudit(ev.id, req.exUser.id, req.exUser.role, 'EVENT_UPDATED', 'EVENT', ev.id, `Status=${status || ev.status}, Policy=${reentry_policy || ev.reentry_policy}`);
    res.json({ message: 'Exhibition configuration updated' });
  });

  // Exhibition Users Management (Exhibitors, Volunteers, VIP Handlers, Organizers)
  router.get('/admin/users/:eventId', exAuth('FIRST_CIRCLE_ADMIN'), (req, res) => {
    const eventId = Number(req.params.eventId);
    if (!req.exUser.isCoreAdmin && req.exUser.event_id !== eventId) return res.status(403).json({ message: 'Forbidden' });
    const rows = exDb.prepare('SELECT id, event_id, username, name, role, stall_number, stall_type, company_name, stall_token, active, last_login, created_at FROM exhibition_users WHERE event_id=? ORDER BY id DESC').all(eventId);
    res.json(rows);
  });

  router.post('/admin/users', exAuth('FIRST_CIRCLE_ADMIN'), (req, res) => {
    const { event_id, username, password, name, role, stall_number = null, stall_type = 'MAIN_STALL', company_name = null } = req.body || {};
    const targetEventId = req.exUser.isCoreAdmin ? Number(event_id) : req.exUser.event_id;
    if (!targetEventId || !username || !password || !name || !role) {
      return res.status(400).json({ message: 'event_id, username, password, name, and role are required' });
    }
    const validRoles = ['FIRST_CIRCLE_ADMIN', 'REG_VOLUNTEER', 'VIP_HANDLER', 'EXHIBITOR'];
    if (!validRoles.includes(role)) return res.status(400).json({ message: 'Invalid exhibition role' });

    const stallToken = role === 'EXHIBITOR' ? 'STALL-' + crypto.randomBytes(6).toString('hex').toUpperCase() : null;
    const effectiveStallType = role === 'EXHIBITOR' ? (stall_type === 'SANTHE' ? 'SANTHE' : 'MAIN_STALL') : null;
    try {
      const ins = exDb.prepare(`
        INSERT INTO exhibition_users (event_id, username, password_hash, name, role, stall_number, stall_type, company_name, stall_token)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(targetEventId, username.trim(), bcrypt.hashSync(password, 10), name.trim(), role, stall_number, effectiveStallType, company_name, stallToken);
      exAudit(targetEventId, req.exUser.id, req.exUser.role, 'EXHIBITION_USER_CREATED', 'USER', Number(ins.lastInsertRowid), `${username} (${role})`);
      res.status(201).json({ id: Number(ins.lastInsertRowid), stallToken });
    } catch (err) {
      res.status(409).json({ message: err.message.includes('UNIQUE') ? 'Username already exists in exhibition portal' : err.message });
    }
  });

  // Bulk Onboard 144+ Main Stalls & Santhe Stalls
  router.post('/admin/stalls/bulk', exAuth('FIRST_CIRCLE_ADMIN'), (req, res) => {
    const targetEventId = req.exUser.isCoreAdmin ? Number(req.body?.event_id) : req.exUser.event_id;
    const { stalls = [] } = req.body || {};
    if (!targetEventId || !Array.isArray(stalls) || stalls.length === 0) {
      return res.status(400).json({ message: 'event_id and non-empty stalls array required' });
    }
    const ins = exDb.prepare(`
      INSERT INTO exhibition_users (event_id, username, password_hash, name, role, stall_number, stall_type, company_name, stall_token)
      VALUES (?, ?, ?, ?, 'EXHIBITOR', ?, ?, ?, ?)
    `);
    let created = 0;
    const skipped = [];
    const generated = [];
    for (const s of stalls) {
      const uname = String(s.username || '').trim();
      if (!uname || !s.name) { skipped.push({ username: uname, reason: 'Missing username or name' }); continue; }
      const rawPw = s.password && String(s.password).length >= 8
        ? String(s.password)
        : `Stl#${crypto.randomBytes(3).toString('hex')}!${crypto.randomInt(10, 99)}`;
      const stallToken = 'STALL-' + crypto.randomBytes(6).toString('hex').toUpperCase();
      const sType = s.stall_type === 'SANTHE' ? 'SANTHE' : 'MAIN_STALL';
      try {
        ins.run(targetEventId, uname, bcrypt.hashSync(rawPw, 10), String(s.name).trim(), s.stall_number || null, sType, s.company_name || s.name, stallToken);
        created++;
        generated.push({ username: uname, stall_number: s.stall_number || null, stall_type: sType, password: rawPw, stallToken });
      } catch (e) {
        skipped.push({ username: uname, reason: e.message.includes('UNIQUE') ? 'Duplicate username' : e.message });
      }
    }
    exAudit(targetEventId, req.exUser.id, req.exUser.role, 'BULK_STALLS_IMPORTED', 'USER', targetEventId, `Created=${created}, Skipped=${skipped.length}`);
    res.status(201).json({ created, skipped, generated });
  });

  router.put('/admin/users/:id', exAuth('FIRST_CIRCLE_ADMIN'), (req, res) => {
    const u = exDb.prepare('SELECT * FROM exhibition_users WHERE id=?').get(req.params.id);
    if (!u) return res.status(404).json({ message: 'Exhibition user not found' });
    if (!req.exUser.isCoreAdmin && req.exUser.event_id !== u.event_id) return res.status(403).json({ message: 'Forbidden' });
    const { active, password, stall_number, company_name, name } = req.body || {};
    exDb.prepare(`
      UPDATE exhibition_users
      SET active=?, password_hash=?, stall_number=?, company_name=?, name=?
      WHERE id=?
    `).run(
      active !== undefined ? (active ? 1 : 0) : u.active,
      password ? bcrypt.hashSync(password, 10) : u.password_hash,
      stall_number !== undefined ? stall_number : u.stall_number,
      company_name !== undefined ? company_name : u.company_name,
      name || u.name,
      u.id
    );
    res.json({ message: 'Exhibition user updated' });
  });

  // Event Analytics & Reporting (Section 4 + MOM Minute/Hourly/Peak/Group/Reconciliation)
  function toIstBuckets(ts) {
    let s = String(ts || '').trim();
    if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(s)) s = s.replace(' ', 'T') + 'Z';
    const d = new Date(s);
    if (isNaN(d.getTime())) return null;
    const ist = new Date(d.getTime() + 330 * 60000);
    const iso = ist.toISOString(); // YYYY-MM-DDTHH:MM:SS
    return { day: iso.slice(0, 10), hour: iso.slice(0, 13).replace('T', ' ') + ':00', minute: iso.slice(11, 16) + ' (' + iso.slice(5, 10) + ')' };
  }

  router.get('/admin/analytics/:eventId', exAuth('FIRST_CIRCLE_ADMIN'), (req, res) => {
    const eventId = Number(req.params.eventId);
    if (!req.exUser.isCoreAdmin && req.exUser.event_id !== eventId) return res.status(403).json({ message: 'Forbidden' });

    const totalRegistrations = exDb.prepare('SELECT COUNT(*) c FROM exhibition_visitors WHERE event_id=?').get(eventId).c;
    const activeRegistrations = exDb.prepare('SELECT COUNT(*) c FROM exhibition_visitors WHERE event_id=? AND dpdp_erased=0').get(eventId).c;
    const preRegistrations = exDb.prepare("SELECT COUNT(*) c FROM exhibition_visitors WHERE event_id=? AND registration_type='PRE_REGISTERED'").get(eventId).c;
    const walkinRegistrations = exDb.prepare("SELECT COUNT(*) c FROM exhibition_visitors WHERE event_id=? AND registration_type='WALK_IN'").get(eventId).c;
    const assistedRegistrations = exDb.prepare("SELECT COUNT(*) c FROM exhibition_visitors WHERE event_id=? AND registration_type='ASSISTED'").get(eventId).c;
    const vipInviteRegistrations = exDb.prepare("SELECT COUNT(*) c FROM exhibition_visitors WHERE event_id=? AND registration_type='VIP_INVITE'").get(eventId).c;
    const vipTotal = exDb.prepare('SELECT COUNT(*) c FROM exhibition_visitors WHERE event_id=? AND is_vip=1 AND dpdp_erased=0').get(eventId).c;
    const vipAndSpeakerTotal = exDb.prepare("SELECT COUNT(*) c FROM exhibition_visitors WHERE event_id=? AND (is_vip=1 OR category='VIP' OR category='SPEAKER') AND dpdp_erased=0").get(eventId).c;

    const uniqueEntries = exDb.prepare('SELECT COUNT(*) c FROM exhibition_visitors WHERE event_id=? AND entry_count > 0').get(eventId).c;
    const vipEntries = exDb.prepare('SELECT COUNT(*) c FROM exhibition_visitors WHERE event_id=? AND (is_vip=1 OR category=\'VIP\') AND entry_count > 0').get(eventId).c;
    const currentlyInside = exDb.prepare("SELECT COUNT(*) c FROM exhibition_visitors WHERE event_id=? AND entry_status='CHECKED_IN'").get(eventId).c;
    const totalScans = exDb.prepare("SELECT COUNT(*) c FROM exhibition_entries WHERE event_id=? AND scan_type IN ('ENTRY','RE_ENTRY')").get(eventId).c;
    const duplicateFlags = exDb.prepare("SELECT COUNT(*) c FROM exhibition_entries WHERE event_id=? AND flag_status='DUPLICATE_FLAGGED'").get(eventId).c;

    const groupStats = exDb.prepare(`
      SELECT COUNT(*) as totalGroupPasses,
             COALESCE(SUM(max_slots), 0) as totalAllocatedSlots,
             COALESCE(SUM(used_slots), 0) as totalGroupCheckins
      FROM exhibition_group_passes WHERE event_id=?
    `).get(eventId);

    const conversionRate = totalRegistrations > 0 ? Math.round((uniqueEntries / totalRegistrations) * 1000) / 10 : 0;

    const evRow = exDb.prepare('SELECT categories_json FROM exhibition_events WHERE id=?').get(eventId);
    let configuredCategories = [];
    try {
      configuredCategories = JSON.parse(evRow?.categories_json || '[]');
    } catch {}

    const rawByCategory = exDb.prepare(`
      SELECT COALESCE(NULLIF(TRIM(category), ''), 'GENERAL') as category,
             COUNT(*) as registered,
             SUM(CASE WHEN dpdp_erased = 0 THEN 1 ELSE 0 END) as active,
             SUM(CASE WHEN entry_count > 0 THEN 1 ELSE 0 END) as entered
      FROM exhibition_visitors
      WHERE event_id=?
      GROUP BY COALESCE(NULLIF(TRIM(category), ''), 'GENERAL')
      ORDER BY registered DESC
    `).all(eventId);

    const catMap = new Map();
    for (const rawCat of configuredCategories) {
      const key = String(rawCat || '').trim().toUpperCase();
      if (!key || catMap.has(key)) continue;
      catMap.set(key, { category: key, registered: 0, active: 0, entered: 0 });
    }
    for (const row of rawByCategory) {
      const key = String(row.category || 'GENERAL').trim().toUpperCase();
      const prev = catMap.get(key) || { category: key, registered: 0, active: 0, entered: 0 };
      prev.registered += Number(row.registered || 0);
      prev.active += Number(row.active || 0);
      prev.entered += Number(row.entered || 0);
      catMap.set(key, prev);
    }
    const byCategory = Array.from(catMap.values()).sort((a, b) => b.registered - a.registered || a.category.localeCompare(b.category));

    // Aggregate IST minute-by-minute, hourly, and daily footfall combining individual + group scans
    const rawEntries = exDb.prepare("SELECT visitor_id, scanned_at FROM exhibition_entries WHERE event_id=? AND scan_type IN ('ENTRY','RE_ENTRY') ORDER BY id ASC").all(eventId);
    const rawGroupScans = exDb.prepare('SELECT headcount_increment, scanned_at FROM exhibition_group_scans WHERE event_id=? ORDER BY id ASC').all(eventId);

    const hourMap = new Map();
    const minMap = new Map();
    const dayMap = new Map();

    const bump = (ts, inc, visitorId = null) => {
      const b = toIstBuckets(ts);
      if (!b) return;
      hourMap.set(b.hour, (hourMap.get(b.hour) || 0) + inc);
      minMap.set(b.minute, (minMap.get(b.minute) || 0) + inc);
      const dObj = dayMap.get(b.day) || { day: b.day, total_entries: 0, group_headcount: 0, uniqueSet: new Set() };
      dObj.total_entries += inc;
      if (visitorId) dObj.uniqueSet.add(visitorId);
      else dObj.group_headcount += inc;
      dayMap.set(b.day, dObj);
    };

    for (const r of rawEntries) bump(r.scanned_at, 1, r.visitor_id);
    for (const g of rawGroupScans) bump(g.scanned_at, g.headcount_increment, null);

    const hourlyFootfall = Array.from(hourMap.entries()).map(([hour_slot, count]) => ({ hour_slot, count })).slice(-48);
    const minuteFootfall = Array.from(minMap.entries()).map(([minute_slot, count]) => ({ minute_slot, count })).slice(-60);
    const dailyFootfall = Array.from(dayMap.values()).map(d => ({
      day: d.day,
      total_entries: d.total_entries,
      unique_visitors: d.uniqueSet.size,
      group_headcount: d.group_headcount
    }));

    let peakHour = null;
    for (const h of hourlyFootfall) {
      if (!peakHour || h.count > peakHour.count) peakHour = h;
    }
    let peakMinute = null;
    for (const m of minuteFootfall) {
      if (!peakMinute || m.count > peakMinute.count) peakMinute = m;
    }

    const sessionAttendance = exDb.prepare(`
      SELECT COALESCE(session_name, 'General') as session_name, COUNT(DISTINCT visitor_id) as unique_attendees, COUNT(*) as scans
      FROM exhibition_entries
      WHERE event_id=? AND scan_type='SESSION'
      GROUP BY session_name
    `).all(eventId);

    const exhibitorEngagement = exDb.prepare(`
      SELECT u.id, u.name, u.company_name, u.stall_number, u.stall_type,
             COUNT(l.id) as total_leads,
             SUM(CASE WHEN l.lead_status != 'CONSENT_WITHDRAWN' THEN 1 ELSE 0 END) as active_leads,
             SUM(CASE WHEN l.lead_status = 'CONSENT_WITHDRAWN' THEN 1 ELSE 0 END) as withdrawn_leads
      FROM exhibition_users u
      LEFT JOIN exhibitor_leads l ON l.exhibitor_id = u.id
      WHERE u.event_id=? AND u.role='EXHIBITOR'
      GROUP BY u.id
      ORDER BY active_leads DESC
    `).all(eventId);

    const dpdpStats = {
      erasedVisitors: exDb.prepare('SELECT COUNT(*) c FROM exhibition_visitors WHERE event_id=? AND dpdp_erased=1').get(eventId).c,
      exhibitorOptIns: exDb.prepare("SELECT COUNT(DISTINCT visitor_id) c FROM dpdp_consent_logs WHERE event_id=? AND purpose_code='EXHIBITOR_LEAD_SHARE' AND granted=1").get(eventId).c,
      consentWithdrawals: exDb.prepare("SELECT COUNT(*) c FROM dpdp_consent_logs WHERE event_id=? AND granted=0 AND withdrawn_at IS NOT NULL").get(eventId).c,
      openGrievances: exDb.prepare("SELECT COUNT(*) c FROM dpdp_grievances WHERE event_id=? AND status!='RESOLVED'").get(eventId).c
    };

    const cctvFootfall = computeCctvFootfallSummary(eventId);

    res.json({
      summary: {
        totalRegistrations,
        activeRegistrations,
        preRegistrations,
        walkinRegistrations,
        assistedRegistrations,
        vipInviteRegistrations,
        vipTotal,
        vipAndSpeakerTotal,
        uniqueEntries,
        vipEntries,
        currentlyInside,
        totalScans,
        totalVerifiedFootfall: totalScans + (groupStats.totalGroupCheckins || 0),
        duplicateFlags,
        conversionRate,
        ...groupStats
      },
      peakHour,
      peakMinute,
      byCategory,
      minuteFootfall,
      hourlyFootfall,
      dailyFootfall,
      sessionAttendance,
      exhibitorEngagement,
      dpdpStats,
      cctvFootfall
    });
  });

  // ==================== ON-PREMISE CCTV FOOTFALL COUNTER INGEST & ANALYTICS ====================
  function hashCctvKey(rawKey) {
    return crypto.createHash('sha256').update(String(rawKey || '')).digest('hex');
  }

  function safeHashEqual(a, b) {
    const ba = Buffer.from(String(a || ''), 'utf8');
    const bb = Buffer.from(String(b || ''), 'utf8');
    if (ba.length !== bb.length) return false;
    return crypto.timingSafeEqual(ba, bb);
  }

  function extractCctvApiKey(req) {
    const headerKey = String(req.headers['x-api-key'] || '').trim();
    if (headerKey) return headerKey;
    const authHeader = String(req.headers.authorization || '').trim();
    if (/^Bearer\s+/i.test(authHeader)) return authHeader.replace(/^Bearer\s+/i, '').trim();
    return '';
  }

  function cctvApiAuth(req, res, next) {
    const rawKey = extractCctvApiKey(req);
    if (!rawKey) {
      return res.status(401).json({ message: 'Missing API key. Pass X-API-Key header or Authorization: Bearer <key>.' });
    }

    const incomingHash = hashCctvKey(rawKey);
    const keyRow = exDb.prepare('SELECT id, event_id, label, active FROM exhibition_cctv_api_keys WHERE key_hash=?').get(incomingHash);
    if (keyRow && keyRow.active === 1) {
      exDb.prepare('UPDATE exhibition_cctv_api_keys SET last_used_at=CURRENT_TIMESTAMP WHERE id=?').run(keyRow.id);
      req.cctvAuth = { apiKeyId: keyRow.id, eventId: keyRow.event_id, label: keyRow.label, source: 'DB_KEY' };
      return next();
    }

    const envKey = String(process.env.CCTV_INGEST_API_KEY || '').trim();
    if (envKey && safeHashEqual(incomingHash, hashCctvKey(envKey))) {
      req.cctvAuth = { apiKeyId: null, eventId: null, label: 'ENV_CCTV_INGEST_API_KEY', source: 'ENV_KEY' };
      return next();
    }

    return res.status(401).json({ message: 'Invalid or revoked CCTV API key.' });
  }

  function parseNonNegInt(val, fallback = null) {
    if (val === undefined || val === null || val === '') return fallback;
    const n = Number(val);
    if (!Number.isFinite(n) || n < 0) return NaN;
    return Math.round(n);
  }

  function normalizeCctvReading(raw, defaultEventDate) {
    const cameraId = String(raw?.camera_id || raw?.cameraId || raw?.device_id || raw?.sensor_id || '').trim().slice(0, 80);
    if (!cameraId) return { error: 'camera_id is required' };

    const cameraName = String(raw?.camera_name || raw?.cameraName || raw?.name || cameraId).trim().slice(0, 120);
    const zone = String(raw?.zone || raw?.gate || raw?.location || 'MAIN_GATE').trim().slice(0, 80);

    const rawIn = raw?.in_count ?? raw?.inCount ?? raw?.in ?? raw?.entries ?? raw?.count ?? raw?.footfall ?? raw?.people_in;
    const inCount = parseNonNegInt(rawIn, null);
    if (inCount === null || Number.isNaN(inCount)) {
      return { error: 'in_count (or in/entries/count) must be a non-negative number' };
    }

    const rawOut = raw?.out_count ?? raw?.outCount ?? raw?.out ?? raw?.exits ?? raw?.people_out;
    const outCount = parseNonNegInt(rawOut, 0);
    if (Number.isNaN(outCount)) {
      return { error: 'out_count must be a non-negative number' };
    }

    const rawOcc = raw?.occupancy_estimate ?? raw?.occupancyEstimate ?? raw?.occupancy ?? raw?.inside;
    const occupancyEstimate = parseNonNegInt(rawOcc, null);
    if (occupancyEstimate !== null && Number.isNaN(occupancyEstimate)) {
      return { error: 'occupancy_estimate must be a non-negative number' };
    }

    const rawMode = String(raw?.count_mode || raw?.countMode || raw?.mode || 'INCREMENTAL').trim().toUpperCase();
    const countMode = rawMode === 'CUMULATIVE' ? 'CUMULATIVE' : 'INCREMENTAL';

    let windowStart = String(raw?.window_start || raw?.windowStart || raw?.timestamp || raw?.recorded_at || '').trim();
    if (!windowStart) windowStart = new Date().toISOString();
    else {
      const parsedDt = new Date(windowStart);
      if (isNaN(parsedDt.getTime())) return { error: `Invalid window_start/timestamp: "${windowStart}"` };
      windowStart = parsedDt.toISOString();
    }

    let windowEnd = raw?.window_end || raw?.windowEnd || null;
    if (windowEnd) {
      const parsedEnd = new Date(String(windowEnd).trim());
      if (isNaN(parsedEnd.getTime())) return { error: `Invalid window_end: "${windowEnd}"` };
      windowEnd = parsedEnd.toISOString();
    }

    const buckets = toIstBuckets(windowStart);
    const rawEventDate = String(raw?.event_date || raw?.eventDate || '').trim();
    const eventDate = /^\d{4}-\d{2}-\d{2}$/.test(rawEventDate) ? rawEventDate : (buckets?.day || defaultEventDate);

    const extIdRaw = raw?.external_record_id ?? raw?.externalRecordId ?? raw?.record_id ?? raw?.idempotency_key;
    const externalRecordId = extIdRaw != null && String(extIdRaw).trim() !== '' ? String(extIdRaw).trim().slice(0, 120) : null;
    const metaJson = raw?.meta && typeof raw.meta === 'object' ? JSON.stringify(raw.meta).slice(0, 2000) : null;

    return {
      cameraId,
      cameraName,
      zone,
      eventDate,
      windowStart,
      windowEnd,
      inCount,
      outCount,
      occupancyEstimate,
      countMode,
      externalRecordId,
      metaJson
    };
  }

  function computeCctvFootfallSummary(eventId) {
    const rows = exDb.prepare(`
      SELECT id, camera_id, camera_name, zone, event_date, window_start, window_end,
             in_count, out_count, occupancy_estimate, count_mode, external_record_id, recorded_at
      FROM cctv_footfall_counts
      WHERE event_id=?
      ORDER BY window_start ASC, id ASC
    `).all(eventId);

    const verifiedQrFootfall =
      exDb.prepare("SELECT COUNT(*) c FROM exhibition_entries WHERE event_id=? AND scan_type IN ('ENTRY','RE_ENTRY')").get(eventId).c +
      exDb.prepare('SELECT COALESCE(SUM(used_slots),0) c FROM exhibition_group_passes WHERE event_id=?').get(eventId).c;

    if (rows.length === 0) {
      return {
        totals: {
          totalIn: 0,
          totalOut: 0,
          estimatedInside: 0,
          cameraCount: 0,
          readingCount: 0,
          latestReadingAt: null,
          verifiedQrFootfall,
          varianceVsQr: 0 - verifiedQrFootfall
        },
        byCamera: [],
        hourly: [],
        daily: [],
        recentLogs: []
      };
    }

    // Group by camera + event_date so CUMULATIVE counters take MAX per day instead of double-counting
    const camDayMap = new Map();
    const camMetaMap = new Map();
    const hourMap = new Map();
    const dayMap = new Map();

    for (const r of rows) {
      const cdKey = `${r.camera_id}__${r.event_date}`;
      if (!camDayMap.has(cdKey)) {
        camDayMap.set(cdKey, {
          camera_id: r.camera_id,
          event_date: r.event_date,
          mode: r.count_mode,
          incIn: 0,
          incOut: 0,
          cumIn: 0,
          cumOut: 0,
          prevCumIn: 0,
          prevCumOut: 0
        });
      }
      const cd = camDayMap.get(cdKey);
      const b = toIstBuckets(r.window_start) || toIstBuckets(r.recorded_at);
      const hourSlot = b?.hour || 'Unknown';

      let deltaIn = 0;
      let deltaOut = 0;
      if (r.count_mode === 'CUMULATIVE') {
        cd.mode = 'CUMULATIVE';
        deltaIn = Math.max(0, r.in_count - cd.prevCumIn);
        deltaOut = Math.max(0, r.out_count - cd.prevCumOut);
        cd.prevCumIn = Math.max(cd.prevCumIn, r.in_count);
        cd.prevCumOut = Math.max(cd.prevCumOut, r.out_count);
        cd.cumIn = Math.max(cd.cumIn, r.in_count);
        cd.cumOut = Math.max(cd.cumOut, r.out_count);
      } else {
        deltaIn = r.in_count;
        deltaOut = r.out_count;
        cd.incIn += r.in_count;
        cd.incOut += r.out_count;
      }

      if (!hourMap.has(hourSlot)) hourMap.set(hourSlot, { hour_slot: hourSlot, in_count: 0, out_count: 0 });
      const hm = hourMap.get(hourSlot);
      hm.in_count += deltaIn;
      hm.out_count += deltaOut;

      if (!dayMap.has(r.event_date)) dayMap.set(r.event_date, { event_date: r.event_date, in_count: 0, out_count: 0 });
      const dm = dayMap.get(r.event_date);
      dm.in_count += deltaIn;
      dm.out_count += deltaOut;

      if (!camMetaMap.has(r.camera_id)) {
        camMetaMap.set(r.camera_id, {
          camera_id: r.camera_id,
          camera_name: r.camera_name || r.camera_id,
          zone: r.zone || 'MAIN_GATE',
          count_mode: r.count_mode,
          latest_occupancy: r.occupancy_estimate,
          last_seen_at: r.window_start || r.recorded_at,
          readings: 0,
          total_in: 0,
          total_out: 0
        });
      }
      const cm = camMetaMap.get(r.camera_id);
      cm.camera_name = r.camera_name || cm.camera_name;
      cm.zone = r.zone || cm.zone;
      cm.count_mode = r.count_mode;
      if (r.occupancy_estimate !== null && r.occupancy_estimate !== undefined) {
        cm.latest_occupancy = r.occupancy_estimate;
      }
      cm.last_seen_at = r.window_start || r.recorded_at;
      cm.readings += 1;
    }

    let totalIn = 0;
    let totalOut = 0;
    for (const cd of camDayMap.values()) {
      const effIn = cd.mode === 'CUMULATIVE' ? Math.max(cd.cumIn, cd.incIn) : cd.incIn;
      const effOut = cd.mode === 'CUMULATIVE' ? Math.max(cd.cumOut, cd.incOut) : cd.incOut;
      totalIn += effIn;
      totalOut += effOut;
      const cm = camMetaMap.get(cd.camera_id);
      if (cm) {
        cm.total_in += effIn;
        cm.total_out += effOut;
      }
    }

    const byCamera = Array.from(camMetaMap.values()).sort((a, b) => b.total_in - a.total_in);
    const hasExplicitOccupancy = byCamera.some(c => c.latest_occupancy !== null && c.latest_occupancy !== undefined);
    const estimatedInside = hasExplicitOccupancy
      ? byCamera.reduce((acc, c) => acc + (c.latest_occupancy ?? Math.max(0, c.total_in - c.total_out)), 0)
      : Math.max(0, totalIn - totalOut);

    const hourly = Array.from(hourMap.values()).sort((a, b) => a.hour_slot.localeCompare(b.hour_slot));
    const daily = Array.from(dayMap.values()).sort((a, b) => a.event_date.localeCompare(b.event_date));
    const latestRow = rows[rows.length - 1];
    const recentLogs = rows.slice(-40).reverse();

    return {
      totals: {
        totalIn,
        totalOut,
        estimatedInside,
        cameraCount: byCamera.length,
        readingCount: rows.length,
        latestReadingAt: latestRow?.window_start || latestRow?.recorded_at || null,
        verifiedQrFootfall,
        varianceVsQr: totalIn - verifiedQrFootfall
      },
      byCamera,
      hourly,
      daily,
      recentLogs
    };
  }

  // Machine-to-machine ingest endpoint for on-premise CCTV footfall counter
  router.post('/cctv/footfall', cctvApiAuth, (req, res) => {
    try {
      const body = req.body || {};
      let event = null;
      if (req.cctvAuth.eventId) {
        event = exDb.prepare('SELECT id, slug, name FROM exhibition_events WHERE id=?').get(req.cctvAuth.eventId);
      } else {
        const slugOrId = body.event_slug || body.eventSlug || body.event_id || body.eventId;
        if (slugOrId) {
          event = Number.isInteger(Number(slugOrId))
            ? exDb.prepare('SELECT id, slug, name FROM exhibition_events WHERE id=?').get(Number(slugOrId))
            : findEventBySlugOrAlias(slugOrId);
        } else {
          event = exDb.prepare("SELECT id, slug, name FROM exhibition_events WHERE status='ACTIVE' ORDER BY id DESC LIMIT 1").get();
        }
      }
      if (!event) return res.status(404).json({ message: 'Target exhibition event not found.' });

      const rawList = Array.isArray(body.readings) ? body.readings : (Array.isArray(body) ? body : [body]);
      if (rawList.length === 0) return res.status(400).json({ message: 'At least one CCTV footfall reading is required.' });
      if (rawList.length > 500) return res.status(400).json({ message: 'Maximum 500 readings per request.' });

      const defaultEventDate = toIstBuckets(new Date().toISOString())?.day || new Date().toISOString().slice(0, 10);
      const ins = exDb.prepare(`
        INSERT OR IGNORE INTO cctv_footfall_counts (
          event_id, camera_id, camera_name, zone, event_date,
          window_start, window_end, in_count, out_count, occupancy_estimate,
          count_mode, external_record_id, meta_json, api_key_id
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      let inserted = 0;
      let duplicates = 0;
      const errors = [];

      exDb.exec('BEGIN');
      try {
        for (let i = 0; i < rawList.length; i++) {
          const parsed = normalizeCctvReading(rawList[i], defaultEventDate);
          if (parsed.error) {
            errors.push({ index: i, message: parsed.error });
            continue;
          }
          const r = ins.run(
            event.id,
            parsed.cameraId,
            parsed.cameraName,
            parsed.zone,
            parsed.eventDate,
            parsed.windowStart,
            parsed.windowEnd,
            parsed.inCount,
            parsed.outCount,
            parsed.occupancyEstimate,
            parsed.countMode,
            parsed.externalRecordId,
            parsed.metaJson,
            req.cctvAuth.apiKeyId
          );
          if (Number(r.changes) > 0) inserted += 1;
          else duplicates += 1;
        }
        exDb.exec('COMMIT');
      } catch (err) {
        exDb.exec('ROLLBACK');
        throw err;
      }

      if (inserted === 0 && errors.length > 0 && duplicates === 0) {
        return res.status(400).json({ ok: false, inserted, duplicates, errors });
      }

      res.status(inserted > 0 ? 201 : 200).json({
        ok: true,
        eventId: event.id,
        eventSlug: event.slug,
        inserted,
        duplicates,
        errors
      });
    } catch (err) {
      res.status(500).json({ message: err.message || 'Failed to record CCTV footfall counts' });
    }
  });

  // Admin CCTV summary, export & API key management
  router.get('/admin/cctv/:eventId/summary', exAuth('FIRST_CIRCLE_ADMIN'), (req, res) => {
    const eventId = Number(req.params.eventId);
    if (!req.exUser.isCoreAdmin && req.exUser.event_id !== eventId) return res.status(403).json({ message: 'Forbidden' });
    res.json(computeCctvFootfallSummary(eventId));
  });

  router.get('/admin/cctv/:eventId/export', exAuth('FIRST_CIRCLE_ADMIN'), (req, res) => {
    const eventId = Number(req.params.eventId);
    if (!req.exUser.isCoreAdmin && req.exUser.event_id !== eventId) return res.status(403).json({ message: 'Forbidden' });
    const rows = exDb.prepare('SELECT * FROM cctv_footfall_counts WHERE event_id=? ORDER BY window_start ASC, id ASC').all(eventId);
    const header = ['Event Date', 'Window Start', 'Window End', 'Camera ID', 'Camera Name', 'Zone', 'Count Mode', 'IN Count', 'OUT Count', 'Occupancy Est', 'External Record ID', 'Recorded At'];
    const lines = [header.join(',')];
    for (const r of rows) {
      lines.push([r.event_date, r.window_start, r.window_end, r.camera_id, r.camera_name, r.zone, r.count_mode, r.in_count, r.out_count, r.occupancy_estimate, r.external_record_id, r.recorded_at].map(csvEscape).join(','));
    }
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="cctv-footfall-event-${eventId}.csv"`);
    res.send(lines.join('\n'));
  });

  router.get('/admin/cctv/:eventId/keys', exAuth('FIRST_CIRCLE_ADMIN'), (req, res) => {
    const eventId = Number(req.params.eventId);
    if (!req.exUser.isCoreAdmin && req.exUser.event_id !== eventId) return res.status(403).json({ message: 'Forbidden' });
    const keys = exDb.prepare(`
      SELECT id, event_id, label, key_prefix, active, last_used_at, created_at
      FROM exhibition_cctv_api_keys
      WHERE event_id=?
      ORDER BY id DESC
    `).all(eventId);
    res.json(keys);
  });

  router.post('/admin/cctv/:eventId/keys', exAuth('FIRST_CIRCLE_ADMIN'), (req, res) => {
    const eventId = Number(req.params.eventId);
    if (!req.exUser.isCoreAdmin && req.exUser.event_id !== eventId) return res.status(403).json({ message: 'Forbidden' });
    const ev = exDb.prepare('SELECT id, slug FROM exhibition_events WHERE id=?').get(eventId);
    if (!ev) return res.status(404).json({ message: 'Event not found' });

    const label = String(req.body?.label || 'On-Premise CCTV Counter').trim().slice(0, 80);
    const rawKey = `swg_cctv_${crypto.randomBytes(18).toString('hex')}`;
    const keyPrefix = rawKey.slice(0, 16) + '...';
    const keyHash = hashCctvKey(rawKey);

    const ins = exDb.prepare(`
      INSERT INTO exhibition_cctv_api_keys (event_id, label, key_prefix, key_hash, active, created_by_user_id)
      VALUES (?, ?, ?, ?, 1, ?)
    `).run(eventId, label, keyPrefix, keyHash, req.exUser.id);
    exAudit(eventId, req.exUser.id, req.exUser.role, 'CCTV_API_KEY_CREATED', 'CCTV_KEY', Number(ins.lastInsertRowid), `Created CCTV API key "${label}" (${keyPrefix})`);

    res.status(201).json({
      id: Number(ins.lastInsertRowid),
      event_id: eventId,
      label,
      key_prefix: keyPrefix,
      apiKey: rawKey,
      message: 'API key generated. Copy it now — it will not be shown again.'
    });
  });

  router.delete('/admin/cctv/keys/:keyId', exAuth('FIRST_CIRCLE_ADMIN'), (req, res) => {
    const keyId = Number(req.params.keyId);
    const row = exDb.prepare('SELECT id, event_id, label, key_prefix FROM exhibition_cctv_api_keys WHERE id=?').get(keyId);
    if (!row) return res.status(404).json({ message: 'API key not found' });
    if (!req.exUser.isCoreAdmin && req.exUser.event_id !== row.event_id) return res.status(403).json({ message: 'Forbidden' });
    exDb.prepare('UPDATE exhibition_cctv_api_keys SET active=0 WHERE id=?').run(keyId);
    exAudit(row.event_id, req.exUser.id, req.exUser.role, 'CCTV_API_KEY_REVOKED', 'CCTV_KEY', keyId, `Revoked CCTV API key "${row.label}" (${row.key_prefix})`);
    res.json({ ok: true, message: `API key "${row.label}" revoked.` });
  });

  // ==================== MULTI-SOURCE FOOTFALL RECONCILIATION (QR + DFMD + CCTV + WI-FI) ====================
  router.get('/admin/reconciliation/:eventId', exAuth('FIRST_CIRCLE_ADMIN'), (req, res) => {
    const eventId = Number(req.params.eventId);
    if (!req.exUser.isCoreAdmin && req.exUser.event_id !== eventId) return res.status(403).json({ message: 'Forbidden' });
    const logs = exDb.prepare('SELECT * FROM footfall_reconciliation_logs WHERE event_id=? ORDER BY id DESC LIMIT 100').all(eventId);
    const liveQrEntries = exDb.prepare("SELECT COUNT(*) c FROM exhibition_entries WHERE event_id=? AND scan_type IN ('ENTRY','RE_ENTRY')").get(eventId).c;
    const liveUniqueVisitors = exDb.prepare('SELECT COUNT(*) c FROM exhibition_visitors WHERE event_id=? AND entry_count > 0').get(eventId).c;
    const liveGroupHeadcount = exDb.prepare('SELECT COALESCE(SUM(used_slots),0) c FROM exhibition_group_passes WHERE event_id=?').get(eventId).c;
    res.json({
      liveSnapshot: { liveQrEntries, liveUniqueVisitors, liveGroupHeadcount, totalVerifiedQr: liveQrEntries + liveGroupHeadcount },
      logs
    });
  });

  router.post('/admin/reconciliation', exAuth('FIRST_CIRCLE_ADMIN'), (req, res) => {
    const eventId = req.exUser.isCoreAdmin ? Number(req.body?.event_id) : req.exUser.event_id;
    const { window_date, window_label, dfmd_count = null, cctv_ai_count = null, wifi_device_count = null, gap_notes = '' } = req.body || {};
    if (!eventId || !window_label) return res.status(400).json({ message: 'event_id and window_label are required' });

    const day = window_date || new Date().toISOString().slice(0, 10);
    const qrEntries = exDb.prepare("SELECT COUNT(*) c FROM exhibition_entries WHERE event_id=? AND scan_type IN ('ENTRY','RE_ENTRY')").get(eventId).c;
    const qrUnique = exDb.prepare('SELECT COUNT(*) c FROM exhibition_visitors WHERE event_id=? AND entry_count > 0').get(eventId).c;
    const groupHead = exDb.prepare('SELECT COALESCE(SUM(used_slots),0) c FROM exhibition_group_passes WHERE event_id=?').get(eventId).c;

    const ins = exDb.prepare(`
      INSERT INTO footfall_reconciliation_logs (
        event_id, window_date, window_label, qr_verified_entries, qr_unique_visitors, group_qr_headcount,
        dfmd_count, cctv_ai_count, wifi_device_count, gap_notes, recorded_by_user_id
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      eventId, day, String(window_label).trim(), qrEntries, qrUnique, groupHead,
      dfmd_count !== '' && dfmd_count != null ? Number(dfmd_count) : null,
      cctv_ai_count !== '' && cctv_ai_count != null ? Number(cctv_ai_count) : null,
      wifi_device_count !== '' && wifi_device_count != null ? Number(wifi_device_count) : null,
      gap_notes || null, req.exUser.id
    );
    exAudit(eventId, req.exUser.id, req.exUser.role, 'RECONCILIATION_LOGGED', 'RECONCILIATION', Number(ins.lastInsertRowid), `${day} ${window_label}`);
    res.status(201).json({ id: Number(ins.lastInsertRowid) });
  });

  router.get('/admin/reconciliation/:eventId/export', exAuth('FIRST_CIRCLE_ADMIN'), (req, res) => {
    const eventId = Number(req.params.eventId);
    if (!req.exUser.isCoreAdmin && req.exUser.event_id !== eventId) return res.status(403).json({ message: 'Forbidden' });
    const rows = exDb.prepare('SELECT * FROM footfall_reconciliation_logs WHERE event_id=? ORDER BY id ASC').all(eventId);
    const header = ['Date', 'Window', 'QR Verified Entries', 'QR Unique Visitors', 'Group QR Headcount', 'DFMD Count', 'CCTV/AI Count', 'Wi-Fi Devices', 'Data Gap Notes', 'Recorded At'];
    const lines = [header.join(',')];
    for (const r of rows) {
      lines.push([r.window_date, r.window_label, r.qr_verified_entries, r.qr_unique_visitors, r.group_qr_headcount, r.dfmd_count, r.cctv_ai_count, r.wifi_device_count, r.gap_notes, r.created_at].map(csvEscape).join(','));
    }
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="footfall-reconciliation-event-${eventId}.csv"`);
    res.send(lines.join('\n'));
  });

  // ==================== BULK EXCEL / CSV VISITOR REGISTRATION ====================
  // NOTE: Registered before /admin/visitors/:eventId so "bulk-template" is not captured as :eventId
  function excelCellToString(cellVal) {
    if (cellVal == null) return '';
    if (typeof cellVal === 'string') return cellVal.trim();
    if (typeof cellVal === 'number') {
      if (!Number.isFinite(cellVal)) return '';
      return Number.isInteger(cellVal) ? String(cellVal) : String(cellVal).trim();
    }
    if (typeof cellVal === 'boolean') return cellVal ? 'YES' : 'NO';
    if (cellVal instanceof Date) return cellVal.toISOString();
    if (typeof cellVal === 'object') {
      if (Array.isArray(cellVal.richText)) return cellVal.richText.map(p => p?.text || '').join('').trim();
      if (cellVal.result !== undefined) return excelCellToString(cellVal.result);
      if (cellVal.text !== undefined) return excelCellToString(cellVal.text);
      if (cellVal.hyperlink && typeof cellVal.hyperlink === 'string') return cellVal.hyperlink.replace(/^mailto:/i, '').trim();
    }
    return String(cellVal).trim();
  }

  function parseCsvLines(text) {
    const clean = String(text || '').replace(/^\uFEFF/, '');
    const rows = [];
    let row = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < clean.length; i++) {
      const ch = clean[i];
      if (inQuotes) {
        if (ch === '"') {
          if (clean[i + 1] === '"') { cur += '"'; i++; }
          else inQuotes = false;
        } else {
          cur += ch;
        }
      } else if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        row.push(cur.trim());
        cur = '';
      } else if (ch === '\r') {
        if (clean[i + 1] === '\n') i++;
        row.push(cur.trim());
        if (row.some(c => c !== '')) rows.push(row);
        row = [];
        cur = '';
      } else if (ch === '\n') {
        row.push(cur.trim());
        if (row.some(c => c !== '')) rows.push(row);
        row = [];
        cur = '';
      } else {
        cur += ch;
      }
    }
    row.push(cur.trim());
    if (row.some(c => c !== '')) rows.push(row);
    return rows;
  }

  function mapBulkHeaderKey(rawHeader) {
    const norm = String(rawHeader || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    if (['name', 'fullname', 'visitorname', 'attendeename', 'guestname', 'delegatename', 'personname'].includes(norm)) return 'name';
    if (['mobile', 'mobilenumber', 'mobileno', 'phone', 'phonenumber', 'phoneno', 'contact', 'contactnumber', 'contactno', 'whatsapp', 'whatsappno', 'whatsappnumber', 'cell', 'tel'].includes(norm)) return 'mobile';
    if (['email', 'emailaddress', 'emailid', 'mail', 'mailid', 'officialemail'].includes(norm)) return 'email';
    if (['company', 'companyname', 'organization', 'organisation', 'org', 'orgname', 'business', 'businessname', 'firm', 'institution', 'department'].includes(norm)) return 'company';
    if (['designation', 'title', 'jobtitle', 'role', 'position', 'occupation'].includes(norm)) return 'designation';
    if (['district', 'dist', 'city'].includes(norm)) return 'district';
    if (['taluk', 'taluka', 'block', 'tehsil', 'area', 'town'].includes(norm)) return 'taluk';
    if (['category', 'passtype', 'visitortype', 'type', 'passcategory', 'attendancetype'].includes(norm)) return 'category';
    if (['consentexhibitor', 'exhibitorsharing', 'leadsharing', 'stallsharing', 'exhibitoroptin', 'exhibitorconsent', 'stallleadshare'].includes(norm)) return 'consent_exhibitor';
    if (['consentupdates', 'expoupdates', 'futureupdates', 'updates', 'updatesoptin', 'updatesconsent', 'marketingupdates'].includes(norm)) return 'consent_updates';
    return null;
  }

  function parseOptionalBool(rawVal, fallback) {
    const s = String(rawVal ?? '').trim().toLowerCase();
    if (!s) return Boolean(fallback);
    if (['false', 'no', 'n', '0', 'off', 'unchecked', 'decline', 'declined'].includes(s)) return false;
    if (['true', 'yes', 'y', '1', 'on', 'checked', 'agree', 'agreed', 'optin', 'opt-in'].includes(s)) return true;
    return Boolean(fallback);
  }

  function normalizeBulkCategory(rawCat, allowedCats, fallbackCat) {
    const raw = String(rawCat || '').trim();
    if (!raw) return { category: fallbackCat };
    const token = raw.toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_|_$/g, '');
    if (allowedCats.includes(token)) return { category: token };
    const aliases = {
      VISITOR: 'GENERAL',
      PUBLIC: 'GENERAL',
      GEN: 'GENERAL',
      TRADE: 'TRADE_BUYER',
      BUYER: 'TRADE_BUYER',
      TRADEBUYER: 'TRADE_BUYER',
      PRESS: 'MEDIA',
      JOURNALIST: 'MEDIA',
      GUEST: 'VIP',
      KEYNOTE: 'SPEAKER'
    };
    const mapped = aliases[token];
    if (mapped && allowedCats.includes(mapped)) return { category: mapped };
    return { error: `Invalid category "${raw}". Allowed: ${allowedCats.join(', ')}` };
  }

  async function parseAndValidateBulkVisitors({
    event,
    fileName = 'visitors.xlsx',
    fileBase64,
    defaultCategory = 'GENERAL',
    defaultConsentExhibitor = false,
    defaultConsentUpdates = false
  }) {
    if (!fileBase64 || typeof fileBase64 !== 'string') {
      throw new Error('Please upload an .xlsx or .csv file.');
    }
    const base64Body = fileBase64.includes(',') ? fileBase64.split(',').pop() : fileBase64;
    const buffer = Buffer.from(base64Body, 'base64');
    if (!buffer.length) throw new Error('Uploaded file is empty.');
    if (buffer.length > 4 * 1024 * 1024) throw new Error('File exceeds 4 MB limit.');

    const lowerName = String(fileName || '').toLowerCase();
    const isCsv = lowerName.endsWith('.csv') || (!lowerName.endsWith('.xlsx') && buffer.slice(0, 2).toString('utf8') !== 'PK');

    let rawRows = [];
    if (isCsv) {
      rawRows = parseCsvLines(buffer.toString('utf8'));
    } else {
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(buffer);
      const sheet = workbook.worksheets.find(ws => !String(ws.name || '').toLowerCase().includes('instruction')) || workbook.worksheets[0];
      if (!sheet) throw new Error('No worksheet found in the Excel file.');
      sheet.eachRow({ includeEmpty: false }, (row) => {
        const vals = [];
        for (let c = 1; c <= Math.max(row.cellCount, 12); c++) {
          vals.push(excelCellToString(row.getCell(c).value));
        }
        if (vals.some(v => v !== '')) rawRows.push(vals);
      });
    }

    if (rawRows.length < 2) {
      throw new Error('Sheet must contain a header row and at least one visitor row.');
    }

    // Detect header row within first 5 rows in case the sheet has a title row above headers
    let headerIdx = -1;
    let colMap = {};
    for (let i = 0; i < Math.min(rawRows.length, 5); i++) {
      const candidate = {};
      rawRows[i].forEach((cell, colIdx) => {
        const key = mapBulkHeaderKey(cell);
        if (key && candidate[key] === undefined) candidate[key] = colIdx;
      });
      if (candidate.name !== undefined && candidate.mobile !== undefined) {
        headerIdx = i;
        colMap = candidate;
        break;
      }
    }
    if (headerIdx === -1) {
      throw new Error('Could not find required columns "Name" and "Mobile" in the header row. Download the template for the expected format.');
    }

    const allowedCats = (() => {
      try {
        const parsed = JSON.parse(event.categories_json || '[]');
        if (Array.isArray(parsed) && parsed.length > 0) return parsed.map(c => String(c).toUpperCase());
      } catch {}
      return ['GENERAL', 'FARMER', 'TRADE_BUYER', 'VIP', 'SPEAKER', 'MEDIA', 'DELEGATE'];
    })();
    const fallbackCat = allowedCats.includes(String(defaultCategory || '').toUpperCase())
      ? String(defaultCategory).toUpperCase()
      : 'GENERAL';

    // Load existing non-erased HMACs in one query for fast duplicate detection
    const existingMobileHmacs = new Set();
    const existingEmailHmacs = new Set();
    const existingRows = exDb.prepare('SELECT mobile_hmac, email_hmac FROM exhibition_visitors WHERE event_id=? AND dpdp_erased=0').all(event.id);
    for (const r of existingRows) {
      if (r.mobile_hmac) existingMobileHmacs.add(r.mobile_hmac);
      if (r.email_hmac) existingEmailHmacs.add(r.email_hmac);
    }

    const seenFileMobiles = new Set();
    const seenFileEmails = new Set();
    const validatedRows = [];
    const MAX_ROWS = 5000;
    const dataRows = rawRows.slice(headerIdx + 1);
    if (dataRows.length > MAX_ROWS) {
      throw new Error(`Too many rows (${dataRows.length}). Maximum supported per upload is ${MAX_ROWS}.`);
    }

    for (let i = 0; i < dataRows.length; i++) {
      const cells = dataRows[i];
      const getVal = (key) => (colMap[key] !== undefined ? String(cells[colMap[key]] ?? '').trim() : '');
      const rowNum = headerIdx + 2 + i;

      const rawName = getVal('name');
      const rawMobile = getVal('mobile');
      const rawEmail = getVal('email');
      const rawCompany = getVal('company');
      const rawDesignation = getVal('designation');
      const rawDistrict = getVal('district');
      const rawTaluk = getVal('taluk');
      const rawCategory = getVal('category');
      const rawConsentEx = getVal('consent_exhibitor');
      const rawConsentUp = getVal('consent_updates');

      if (!rawName && !rawMobile && !rawEmail && !rawCompany) continue; // skip blank trailing rows

      const item = {
        rowNum,
        name: rawName,
        mobile: rawMobile,
        email: rawEmail,
        company: rawCompany.slice(0, 120),
        designation: rawDesignation.slice(0, 120),
        district: rawDistrict.slice(0, 80),
        taluk: rawTaluk.slice(0, 80),
        category: fallbackCat,
        consent_exhibitor: parseOptionalBool(rawConsentEx, defaultConsentExhibitor),
        consent_updates: parseOptionalBool(rawConsentUp, defaultConsentUpdates),
        status: 'READY',
        message: 'Ready to import'
      };

      const errors = [];
      if (!rawName) errors.push('Name is required');
      else if (rawName.length > 35) errors.push('Name exceeds 35 characters');

      const mobCheck = normalizeAndValidateIndianMobile(rawMobile, { required: true });
      if (mobCheck.error) errors.push(mobCheck.error);
      else item.mobile = mobCheck.mobile;

      const emailCheck = normalizeAndValidateEmail(rawEmail);
      if (emailCheck.error) errors.push(emailCheck.error);
      else item.email = emailCheck.email;

      const catCheck = normalizeBulkCategory(rawCategory, allowedCats, fallbackCat);
      if (catCheck.error) errors.push(catCheck.error);
      else item.category = catCheck.category;

      if (errors.length > 0) {
        item.status = 'ERROR';
        item.message = errors.join('; ');
        validatedRows.push(item);
        continue;
      }

      const mHmac = hmacPII(item.mobile);
      const eHmac = item.email ? hmacPII(item.email) : null;
      item._mobileHmac = mHmac;
      item._emailHmac = eHmac;

      if (existingMobileHmacs.has(mHmac)) {
        item.status = 'DUPLICATE_DB';
        item.message = 'Mobile already registered in this event';
      } else if (eHmac && existingEmailHmacs.has(eHmac)) {
        item.status = 'DUPLICATE_DB';
        item.message = 'Email already registered in this event';
      } else if (seenFileMobiles.has(mHmac)) {
        item.status = 'DUPLICATE_IN_FILE';
        item.message = 'Duplicate mobile within uploaded file';
      } else if (eHmac && seenFileEmails.has(eHmac)) {
        item.status = 'DUPLICATE_IN_FILE';
        item.message = 'Duplicate email within uploaded file';
      } else {
        seenFileMobiles.add(mHmac);
        if (eHmac) seenFileEmails.add(eHmac);
      }

      validatedRows.push(item);
    }

    const summary = {
      total: validatedRows.length,
      ready: validatedRows.filter(r => r.status === 'READY').length,
      duplicateDb: validatedRows.filter(r => r.status === 'DUPLICATE_DB').length,
      duplicateFile: validatedRows.filter(r => r.status === 'DUPLICATE_IN_FILE').length,
      errors: validatedRows.filter(r => r.status === 'ERROR').length
    };
    const detectedColumns = Object.keys(colMap);
    return { rows: validatedRows, summary, detectedColumns, allowedCategories: allowedCats };
  }

  router.get('/admin/visitors/bulk-template', exAuth('FIRST_CIRCLE_ADMIN'), async (req, res) => {
    try {
      const workbook = new ExcelJS.Workbook();
      workbook.creator = 'Swagatham Suite';
      const ws = workbook.addWorksheet('Visitors', { views: [{ state: 'frozen', ySplit: 1 }] });

      ws.columns = [
        { header: 'Name *', key: 'name', width: 26 },
        { header: 'Mobile *', key: 'mobile', width: 16 },
        { header: 'Email', key: 'email', width: 28 },
        { header: 'Company', key: 'company', width: 26 },
        { header: 'Designation', key: 'designation', width: 20 },
        { header: 'District', key: 'district', width: 18 },
        { header: 'Taluk', key: 'taluk', width: 18 },
        { header: 'Category', key: 'category', width: 16 },
        { header: 'Consent Exhibitor', key: 'consent_exhibitor', width: 18 },
        { header: 'Consent Updates', key: 'consent_updates', width: 16 }
      ];

      const headerRow = ws.getRow(1);
      headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 };
      headerRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E293B' } };
      headerRow.alignment = { vertical: 'middle', horizontal: 'center' };
      headerRow.height = 24;

      ws.addRow({
        name: 'Ramesh Gowda',
        mobile: '9876543210',
        email: 'ramesh@example.com',
        company: 'Green Agro Farms',
        designation: 'Managing Director',
        district: 'Mysuru',
        taluk: 'Hunsur',
        category: 'FARMER',
        consent_exhibitor: 'YES',
        consent_updates: 'YES'
      });
      ws.addRow({
        name: 'Priya Nair',
        mobile: '9123456789',
        email: '',
        company: 'Kisan Trade Hub',
        designation: 'Procurement Lead',
        district: 'Bengaluru Urban',
        taluk: 'Yelahanka',
        category: 'TRADE_BUYER',
        consent_exhibitor: 'YES',
        consent_updates: 'NO'
      });

      // Keep Mobile column formatted as text so Excel preserves leading digits / avoids scientific notation
      ws.getColumn('mobile').numFmt = '@';

      for (let r = 2; r <= 500; r++) {
        ws.getCell(`H${r}`).dataValidation = {
          type: 'list',
          allowBlank: true,
          formulae: ['"GENERAL,FARMER,TRADE_BUYER,VIP,SPEAKER,MEDIA,DELEGATE"']
        };
        ws.getCell(`I${r}`).dataValidation = { type: 'list', allowBlank: true, formulae: ['"YES,NO"'] };
        ws.getCell(`J${r}`).dataValidation = { type: 'list', allowBlank: true, formulae: ['"YES,NO"'] };
      }

      const info = workbook.addWorksheet('Instructions');
      info.columns = [
        { header: 'Column', key: 'col', width: 22 },
        { header: 'Required', key: 'req', width: 12 },
        { header: 'Notes', key: 'notes', width: 70 }
      ];
      info.getRow(1).font = { bold: true };
      info.addRows([
        { col: 'Name *', req: 'Yes', notes: 'Full visitor name (max 35 characters). Delete sample rows before uploading.' },
        { col: 'Mobile *', req: 'Yes', notes: '10-digit Indian mobile number (starting 6-9). +91 / 0 prefix is automatically cleaned.' },
        { col: 'Email', req: 'No', notes: 'Optional valid email address. Duplicate emails within the same event are skipped.' },
        { col: 'Company', req: 'No', notes: 'Company / organization / institution name (up to 120 chars).' },
        { col: 'Designation', req: 'No', notes: 'Role / title / occupation (up to 120 chars).' },
        { col: 'District / Taluk', req: 'No', notes: 'Karnataka district and taluk (or city / area).' },
        { col: 'Category', req: 'No', notes: 'GENERAL, FARMER, TRADE_BUYER, VIP, SPEAKER, MEDIA, or DELEGATE. Uses UI default if blank.' },
        { col: 'Consent Exhibitor', req: 'No', notes: 'YES or NO (optional DPDP exhibitor stall lead sharing). Uses UI toggle default if blank.' },
        { col: 'Consent Updates', req: 'No', notes: 'YES or NO (optional DPDP future expo updates). Uses UI toggle default if blank.' }
      ]);

      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', 'attachment; filename="swagatham-bulk-visitors-template.xlsx"');
      await workbook.xlsx.write(res);
      res.end();
    } catch (err) {
      res.status(500).json({ message: err.message || 'Failed to generate Excel template' });
    }
  });

  router.post('/admin/visitors/bulk-preview', exAuth('FIRST_CIRCLE_ADMIN'), async (req, res) => {
    try {
      const targetEventId = req.exUser.isCoreAdmin ? Number(req.body?.eventId) : (req.exUser.event_id || Number(req.body?.eventId));
      const ev = targetEventId
        ? exDb.prepare('SELECT * FROM exhibition_events WHERE id=?').get(targetEventId)
        : exDb.prepare("SELECT * FROM exhibition_events WHERE status='ACTIVE' ORDER BY id DESC LIMIT 1").get();
      if (!ev) return res.status(404).json({ message: 'Exhibition event not found' });
      if (!req.exUser.isCoreAdmin && req.exUser.event_id !== ev.id) return res.status(403).json({ message: 'Forbidden' });

      const parsed = await parseAndValidateBulkVisitors({
        event: ev,
        fileName: req.body?.fileName,
        fileBase64: req.body?.fileBase64,
        defaultCategory: req.body?.defaultCategory || 'GENERAL',
        defaultConsentExhibitor: req.body?.defaultConsentExhibitor === true,
        defaultConsentUpdates: req.body?.defaultConsentUpdates === true
      });

      const sanitizedRows = parsed.rows.map(({ _mobileHmac, _emailHmac, ...rest }) => rest);
      res.json({
        eventId: ev.id,
        eventName: ev.name,
        summary: parsed.summary,
        detectedColumns: parsed.detectedColumns,
        allowedCategories: parsed.allowedCategories,
        rows: sanitizedRows
      });
    } catch (err) {
      res.status(400).json({ message: err.message || 'Failed to parse Excel/CSV file' });
    }
  });

  router.post('/admin/visitors/bulk-import', exAuth('FIRST_CIRCLE_ADMIN'), async (req, res) => {
    try {
      const targetEventId = req.exUser.isCoreAdmin ? Number(req.body?.eventId) : (req.exUser.event_id || Number(req.body?.eventId));
      const ev = targetEventId
        ? exDb.prepare('SELECT * FROM exhibition_events WHERE id=?').get(targetEventId)
        : exDb.prepare("SELECT * FROM exhibition_events WHERE status='ACTIVE' ORDER BY id DESC LIMIT 1").get();
      if (!ev) return res.status(404).json({ message: 'Exhibition event not found' });
      if (!req.exUser.isCoreAdmin && req.exUser.event_id !== ev.id) return res.status(403).json({ message: 'Forbidden' });

      const registrationMode = ['PRE_REGISTERED', 'ASSISTED', 'VIP_INVITE'].includes(String(req.body?.registrationMode || '').toUpperCase())
        ? String(req.body.registrationMode).toUpperCase()
        : 'PRE_REGISTERED';
      const autoCheckIn = registrationMode === 'ASSISTED' || req.body?.autoCheckIn === true;
      const sendAck = req.body?.sendAck === true;
      const fileName = String(req.body?.fileName || 'visitors.xlsx').slice(0, 120);

      const parsed = await parseAndValidateBulkVisitors({
        event: ev,
        fileName,
        fileBase64: req.body?.fileBase64,
        defaultCategory: req.body?.defaultCategory || 'GENERAL',
        defaultConsentExhibitor: req.body?.defaultConsentExhibitor === true,
        defaultConsentUpdates: req.body?.defaultConsentUpdates === true
      });

      const baseUrl = getEventBaseUrl(req, ev);
      const nowIso = new Date().toISOString();
      const imported = [];
      const skipped = [];

      const insVisitor = exDb.prepare(`
        INSERT INTO exhibition_visitors (
          event_id, express_code, pass_token, share_pin, name,
          mobile_enc, mobile_hmac, mobile_masked, mobile_last4,
          email_enc, email_hmac, email_masked, company, designation, district, taluk, category, is_vip,
          registration_type, counter_id, registered_by_user_id,
          entry_status, entry_count, first_entry_at, last_entry_at
        ) VALUES (
          ?, ?, ?, ?, ?,
          ?, ?, ?, ?,
          ?, ?, ?, ?, ?, ?, ?, ?, ?,
          ?, ?, ?,
          ?, ?, ?, ?
        )
      `);
      const insConsent = exDb.prepare(`
        INSERT INTO dpdp_consent_logs (event_id, visitor_id, purpose_code, granted, notice_version, consent_channel)
        VALUES (?, ?, ?, ?, ?, 'BULK_EXCEL_IMPORT')
      `);
      const insEntry = exDb.prepare(`
        INSERT INTO exhibition_entries (event_id, visitor_id, scan_type, counter_name, scanned_by_user_id, flag_status)
        VALUES (?, ?, 'ENTRY', 'Bulk Excel Import', ?, ?)
      `);

      exDb.exec('BEGIN');
      try {
        for (const row of parsed.rows) {
          if (row.status !== 'READY') {
            skipped.push({
              rowNum: row.rowNum,
              name: row.name,
              mobile: row.mobile,
              status: row.status,
              reason: row.message
            });
            continue;
          }

          const expressCode = generateExpressCode(exDb);
          const passToken = 'EXPASS-' + crypto.randomBytes(12).toString('hex').toUpperCase();
          const sharePin = String(crypto.randomInt(1000, 9999));
          const isVip = row.category === 'VIP' ? 1 : 0;
          const entryStatus = autoCheckIn ? 'CHECKED_IN' : 'REGISTERED';
          const regType = isVip && registrationMode === 'PRE_REGISTERED' ? 'VIP_INVITE' : registrationMode;

          const r = insVisitor.run(
            ev.id, expressCode, passToken, sharePin, row.name,
            encryptPII(row.mobile), row._mobileHmac, maskMobile(row.mobile), row.mobile.slice(-4),
            row.email ? encryptPII(row.email) : null, row._emailHmac, row.email ? maskEmail(row.email) : null,
            row.company || null,
            row.designation || null,
            row.district || null,
            row.taluk || null,
            row.category, isVip,
            regType, `Bulk Import (${fileName})`, req.exUser.id,
            entryStatus, autoCheckIn ? 1 : 0,
            autoCheckIn ? nowIso : null,
            autoCheckIn ? nowIso : null
          );
          const visitorId = Number(r.lastInsertRowid);

          insConsent.run(ev.id, visitorId, 'ENTRY_REGISTRATION', 1, ev.notice_version);
          insConsent.run(ev.id, visitorId, 'EXHIBITOR_LEAD_SHARE', row.consent_exhibitor ? 1 : 0, ev.notice_version);
          insConsent.run(ev.id, visitorId, 'POST_EVENT_UPDATES', row.consent_updates ? 1 : 0, ev.notice_version);

          if (autoCheckIn) {
            insEntry.run(ev.id, visitorId, req.exUser.id, isVip ? 'VIP_PRIORITY' : 'OK');
          }

          if (sendAck) {
            enqueueVisitorAcknowledgements({ event: ev, visitorId, hasEmail: Boolean(row.email), delaySeconds: 10 });
          }

          imported.push({
            rowNum: row.rowNum,
            visitorId,
            name: row.name,
            mobile: row.mobile,
            email: row.email || '',
            category: row.category,
            expressCode,
            sharePin,
            passToken,
            passUrl: `${baseUrl}/?exhibitionPass=${passToken}`,
            entryStatus,
            consent_exhibitor: row.consent_exhibitor,
            consent_updates: row.consent_updates
          });
        }
        exDb.exec('COMMIT');
      } catch (err) {
        exDb.exec('ROLLBACK');
        throw err;
      }

      exAudit(
        ev.id,
        req.exUser.id,
        req.exUser.role,
        'BULK_VISITORS_IMPORTED',
        'EVENT',
        ev.id,
        `File=${fileName}, Created=${imported.length}, Skipped=${skipped.length}, Mode=${registrationMode}, Ack=${sendAck ? 'ON' : 'OFF'}`
      );

      res.status(201).json({
        ok: true,
        eventId: ev.id,
        eventName: ev.name,
        fileName,
        createdCount: imported.length,
        skippedCount: skipped.length,
        imported,
        skipped
      });
    } catch (err) {
      res.status(400).json({ message: err.message || 'Bulk Excel import failed' });
    }
  });

  router.get('/admin/visitors/:eventId', exAuth('FIRST_CIRCLE_ADMIN'), (req, res) => {
    const eventId = Number(req.params.eventId);
    if (!req.exUser.isCoreAdmin && req.exUser.event_id !== eventId) return res.status(403).json({ message: 'Forbidden' });
    const isSuperAdmin = req.exUser.role === 'SUPER_ADMIN';
    const rawLimit = Number(req.query.limit);
    const hasLimit = Number.isInteger(rawLimit) && rawLimit > 0;
    const limitSql = hasLimit ? ` LIMIT ${Math.min(rawLimit, 50000)}` : '';
    const rows = exDb.prepare(`
      SELECT v.id, v.express_code, v.pass_token, v.name,
             v.mobile_enc, v.mobile_masked, v.email_enc, v.email_masked,
             v.company, v.designation, v.district, v.taluk, v.custom_fields_json,
             v.category, v.is_vip, v.registration_type, v.counter_id, v.entry_status, v.entry_count,
             v.first_entry_at, v.last_entry_at, v.exit_at, v.dpdp_erased, v.erased_at, v.created_at,
             (SELECT status FROM exhibition_notifications n WHERE n.visitor_id=v.id AND n.channel='WHATSAPP' ORDER BY n.id DESC LIMIT 1) as ack_wa_status,
             (SELECT status FROM exhibition_notifications n WHERE n.visitor_id=v.id AND n.channel='EMAIL' ORDER BY n.id DESC LIMIT 1) as ack_email_status,
             (SELECT status FROM exhibition_notifications n WHERE n.visitor_id=v.id AND n.channel='SMS' ORDER BY n.id DESC LIMIT 1) as ack_sms_status,
             (SELECT granted FROM dpdp_consent_logs c WHERE c.visitor_id=v.id AND c.purpose_code='EXHIBITOR_LEAD_SHARE' AND c.target_exhibitor_id IS NULL ORDER BY c.id DESC LIMIT 1) as consent_exhibitor,
             (SELECT granted FROM dpdp_consent_logs c WHERE c.visitor_id=v.id AND c.purpose_code='POST_EVENT_UPDATES' AND c.target_exhibitor_id IS NULL ORDER BY c.id DESC LIMIT 1) as consent_updates
      FROM exhibition_visitors v
      WHERE v.event_id=?
      ORDER BY v.id DESC${limitSql}
    `).all(eventId);

    const formatted = rows.map(r => {
      const base = {
        id: r.id,
        express_code: r.express_code,
        pass_token: r.pass_token,
        name: r.name,
        mobile_masked: r.mobile_masked,
        email_masked: r.email_masked,
        company: r.company,
        designation: r.designation,
        district: r.district,
        taluk: r.taluk,
        custom_fields: r.dpdp_erased ? {} : parseCustomFieldsJson(r.custom_fields_json),
        category: r.category,
        is_vip: r.is_vip,
        registration_type: r.registration_type,
        counter_id: r.counter_id,
        entry_status: r.entry_status,
        entry_count: r.entry_count,
        first_entry_at: r.first_entry_at,
        last_entry_at: r.last_entry_at,
        exit_at: r.exit_at,
        dpdp_erased: r.dpdp_erased,
        erased_at: r.erased_at,
        created_at: r.created_at,
        ack_wa_status: r.ack_wa_status,
        ack_email_status: r.ack_email_status,
        ack_sms_status: r.ack_sms_status,
        consent_exhibitor: r.consent_exhibitor === 1,
        consent_updates: r.consent_updates === 1
      };
      if (isSuperAdmin) {
        base.mobile = r.dpdp_erased ? null : decryptPII(r.mobile_enc);
        base.email = r.dpdp_erased ? null : decryptPII(r.email_enc);
      }
      return base;
    });

    if (isSuperAdmin && req.query.audit === '1') {
      exAudit(eventId, req.exUser.id, req.exUser.role, 'SUPER_ADMIN_VIEWED_VISITORS', 'EVENT', eventId, `Viewed ${formatted.length} unmasked visitor records`);
    }
    res.json(formatted);
  });

  // Manual resend of ID card acknowledgement (MSG91 WhatsApp / Email / SMS)
  router.post('/admin/visitors/:visitorId/resend-ack', exAuth('FIRST_CIRCLE_ADMIN', 'REG_VOLUNTEER', 'VIP_HANDLER'), async (req, res) => {
    const visitor = exDb.prepare('SELECT * FROM exhibition_visitors WHERE id=?').get(Number(req.params.visitorId));
    if (!visitor) return res.status(404).json({ message: 'Visitor not found' });
    if (!req.exUser.isCoreAdmin && req.exUser.event_id !== visitor.event_id) return res.status(403).json({ message: 'Forbidden' });
    if (visitor.dpdp_erased) return res.status(410).json({ message: 'Cannot send acknowledgement: visitor data erased under DPDP Act.' });

    const ev = exDb.prepare('SELECT * FROM exhibition_events WHERE id=?').get(visitor.event_id);
    const hasEmail = Boolean(visitor.email_enc);
    const requestedChannels = Array.isArray(req.body?.channels) ? req.body.channels : null;
    enqueueVisitorAcknowledgements({ event: ev, visitorId: visitor.id, hasEmail, delaySeconds: 0, channels: requestedChannels });
    await processPendingNotifications(visitor.pass_token);
    exAudit(ev.id, req.exUser.id, req.exUser.role, 'ACK_RESENT', 'VISITOR', visitor.id, `Resent ack for ${visitor.express_code}`);
    const statuses = exDb.prepare(`
      SELECT channel, status, error_message, sent_at
      FROM exhibition_notifications
      WHERE visitor_id=?
      ORDER BY id DESC LIMIT 5
    `).all(visitor.id);
    res.json({ message: `Acknowledgement queued/sent for ${visitor.name} (${visitor.express_code}).`, statuses });
  });

  // Hard-delete a single visitor (e.g., test registrations) and all linked records/card PNG
  router.delete('/admin/visitors/:visitorId', exAuth('FIRST_CIRCLE_ADMIN'), (req, res) => {
    const visitorId = Number(req.params.visitorId);
    if (!Number.isInteger(visitorId) || visitorId <= 0) {
      return res.status(400).json({ message: 'Invalid visitor ID' });
    }
    const visitor = exDb.prepare('SELECT id, event_id, express_code, name, pass_token FROM exhibition_visitors WHERE id=?').get(visitorId);
    if (!visitor) return res.status(404).json({ message: 'Visitor not found' });
    if (!req.exUser.isCoreAdmin && req.exUser.role !== 'SUPER_ADMIN' && req.exUser.event_id !== visitor.event_id) {
      return res.status(403).json({ message: 'Forbidden' });
    }

    exDb.exec('BEGIN');
    try {
      // dpdp_grievances has no ON DELETE CASCADE FK to exhibition_visitors
      exDb.prepare('DELETE FROM dpdp_grievances WHERE visitor_id=?').run(visitor.id);
      // Cascades to exhibition_entries, dpdp_consent_logs, exhibitor_leads, exhibition_notifications
      exDb.prepare('DELETE FROM exhibition_visitors WHERE id=?').run(visitor.id);
      exDb.exec('COMMIT');
    } catch (err) {
      exDb.exec('ROLLBACK');
      return res.status(500).json({ message: err.message || 'Failed to delete visitor' });
    }

    deleteCardFile(visitor.pass_token);
    exAudit(
      visitor.event_id,
      req.exUser.id,
      req.exUser.role,
      'VISITOR_DELETED',
      'VISITOR',
      visitor.id,
      `Deleted visitor ${visitor.name} (${visitor.express_code})`
    );
    res.json({
      ok: true,
      deletedId: visitor.id,
      message: `Deleted visitor ${visitor.name} (${visitor.express_code}) and linked records.`
    });
  });

  router.get('/admin/grievances/:eventId', exAuth('FIRST_CIRCLE_ADMIN'), (req, res) => {
    const eventId = Number(req.params.eventId);
    if (!req.exUser.isCoreAdmin && req.exUser.event_id !== eventId) return res.status(403).json({ message: 'Forbidden' });
    res.json(exDb.prepare('SELECT * FROM dpdp_grievances WHERE event_id=? ORDER BY id DESC').all(eventId));
  });

  router.put('/admin/grievances/:id', exAuth('FIRST_CIRCLE_ADMIN'), (req, res) => {
    const g = exDb.prepare('SELECT * FROM dpdp_grievances WHERE id=?').get(req.params.id);
    if (!g) return res.status(404).json({ message: 'Grievance not found' });
    if (!req.exUser.isCoreAdmin && req.exUser.event_id !== g.event_id) return res.status(403).json({ message: 'Forbidden' });
    const { status, resolution_notes } = req.body || {};
    const nextStatus = ['OPEN', 'IN_REVIEW', 'RESOLVED'].includes(status) ? status : g.status;
    const resolvedAt = nextStatus === 'RESOLVED' ? new Date().toISOString() : g.resolved_at;
    exDb.prepare('UPDATE dpdp_grievances SET status=?, resolution_notes=?, resolved_at=? WHERE id=?').run(nextStatus, resolution_notes || g.resolution_notes, resolvedAt, g.id);
    exAudit(g.event_id, req.exUser.id, req.exUser.role, 'DPDP_GRIEVANCE_UPDATED', 'GRIEVANCE', g.id, `${g.ref_code} -> ${nextStatus}`);
    res.json({ message: 'Grievance updated' });
  });

  router.get('/admin/audit/:eventId', exAuth('FIRST_CIRCLE_ADMIN'), (req, res) => {
    const eventId = Number(req.params.eventId);
    if (!req.exUser.isCoreAdmin && req.exUser.event_id !== eventId) return res.status(403).json({ message: 'Forbidden' });
    res.json(exDb.prepare('SELECT * FROM exhibition_audit_logs WHERE event_id=? OR event_id IS NULL ORDER BY id DESC LIMIT 300').all(eventId));
  });

  // ==================== DETACHABILITY & DPDP RETENTION LIFECYCLE ====================
  router.get('/admin/events/:eventId/export', exAuth('FIRST_CIRCLE_ADMIN'), (req, res) => {
    const eventId = Number(req.params.eventId);
    if (!req.exUser.isCoreAdmin && req.exUser.event_id !== eventId) return res.status(403).json({ message: 'Forbidden' });
    const ev = exDb.prepare('SELECT * FROM exhibition_events WHERE id=?').get(eventId);
    if (!ev) return res.status(404).json({ message: 'Event not found' });

    const formConfig = getEventRegistrationForm(ev);
    const customCols = formConfig.fields.filter(f => !f.builtIn);

    const format = req.query.format || 'json';
    const visitors = exDb.prepare(`
      SELECT v.*,
             (SELECT granted FROM dpdp_consent_logs c WHERE c.visitor_id=v.id AND c.purpose_code='EXHIBITOR_LEAD_SHARE' AND c.target_exhibitor_id IS NULL ORDER BY c.id DESC LIMIT 1) as consent_exhibitor,
             (SELECT granted FROM dpdp_consent_logs c WHERE c.visitor_id=v.id AND c.purpose_code='POST_EVENT_UPDATES' AND c.target_exhibitor_id IS NULL ORDER BY c.id DESC LIMIT 1) as consent_updates
      FROM exhibition_visitors v
      WHERE v.event_id=?
      ORDER BY v.id ASC
    `).all(eventId).map(v => ({
      express_code: v.express_code,
      name: v.name,
      mobile: v.dpdp_erased ? null : decryptPII(v.mobile_enc),
      email: v.dpdp_erased ? null : decryptPII(v.email_enc),
      company: v.company,
      designation: v.designation,
      district: v.district,
      taluk: v.taluk,
      custom_fields: v.dpdp_erased ? {} : parseCustomFieldsJson(v.custom_fields_json),
      category: v.category,
      is_vip: Boolean(v.is_vip),
      registration_type: v.registration_type,
      entry_status: v.entry_status,
      entry_count: v.entry_count,
      first_entry_at: v.first_entry_at,
      consent_exhibitor: v.consent_exhibitor === 1,
      consent_updates: v.consent_updates === 1,
      dpdp_erased: Boolean(v.dpdp_erased),
      created_at: v.created_at
    }));

    exAudit(eventId, req.exUser.id, req.exUser.role, 'EVENT_DATA_EXPORTED', 'EVENT', eventId, `Format=${format}, Rows=${visitors.length}`);

    if (format === 'csv') {
      const header = [
        'Express Code', 'Name', 'Mobile', 'Email', 'Company', 'Designation', 'District', 'Taluk',
        ...customCols.map(c => c.label),
        'Category', 'VIP', 'Reg Type', 'Entry Status', 'Entry Count', 'First Entry', 'Exhibitor Consent', 'Updates Consent', 'DPDP Erased', 'Created At'
      ];
      const lines = [header.map(csvEscape).join(',')];
      for (const v of visitors) {
        lines.push([
          v.express_code, v.name, v.mobile, v.email, v.company, v.designation, v.district, v.taluk,
          ...customCols.map(c => {
            const val = v.custom_fields?.[c.key];
            if (c.type === 'checkbox') return val ? 'YES' : 'NO';
            return val ?? '';
          }),
          v.category, v.is_vip, v.registration_type, v.entry_status, v.entry_count, v.first_entry_at, v.consent_exhibitor ? 'YES' : 'NO', v.consent_updates ? 'YES' : 'NO', v.dpdp_erased, v.created_at
        ].map(csvEscape).join(','));
      }
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', `attachment; filename="exhibition-${ev.slug}-export.csv"`);
      return res.send(lines.join('\n'));
    }

    const consents = exDb.prepare('SELECT * FROM dpdp_consent_logs WHERE event_id=?').all(eventId);
    const entries = exDb.prepare('SELECT * FROM exhibition_entries WHERE event_id=?').all(eventId);
    const grievances = exDb.prepare('SELECT * FROM dpdp_grievances WHERE event_id=?').all(eventId);
    const auditLogs = exDb.prepare('SELECT * FROM exhibition_audit_logs WHERE event_id=?').all(eventId);

    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename="exhibition-${ev.slug}-archive.json"`);
    res.send(JSON.stringify({ exportedAt: new Date().toISOString(), event: ev, visitors, consents, entries, grievances, auditLogs }, null, 2));
  });

  // DPDP Retention Purge: Anonymizes all visitor PII while retaining aggregate analytics
  router.post('/admin/events/:eventId/dpdp-purge', exAuth(), (req, res) => {
    if (!req.exUser.isCoreAdmin && req.exUser.role !== 'FIRST_CIRCLE_ADMIN') {
      return res.status(403).json({ message: 'Forbidden' });
    }
    const eventId = Number(req.params.eventId);
    const now = new Date().toISOString();
    let affected = 0;
    exDb.exec('BEGIN');
    try {
      const tokensToPurge = exDb.prepare('SELECT pass_token FROM exhibition_visitors WHERE event_id=? AND dpdp_erased=0').all(eventId);
      const r = exDb.prepare(`
        UPDATE exhibition_visitors
        SET name='[Purged per DPDP Retention]',
            mobile_enc=NULL, mobile_hmac=NULL, mobile_masked='PURGED', mobile_last4=NULL,
            email_enc=NULL, email_hmac=NULL, email_masked=NULL, company=NULL, designation=NULL, district=NULL, taluk=NULL, custom_fields_json='{}',
            dpdp_erased=1, erased_at=?, updated_at=CURRENT_TIMESTAMP
        WHERE event_id=? AND dpdp_erased=0
      `).run(now, eventId);
      affected = Number(r.changes);
      exDb.prepare("UPDATE exhibition_notifications SET status='CANCELLED', error_message='Purged per DPDP retention' WHERE event_id=? AND status='QUEUED'").run(eventId);
      exDb.prepare("UPDATE exhibitor_leads SET lead_status='CONSENT_WITHDRAWN', withdrawn_at=? WHERE event_id=? AND lead_status!='CONSENT_WITHDRAWN'").run(now, eventId);
      exDb.prepare("UPDATE exhibition_events SET status='ARCHIVED' WHERE id=?").run(eventId);
      exDb.exec('COMMIT');
      for (const row of tokensToPurge) deleteCardFile(row.pass_token);
    } catch (err) {
      exDb.exec('ROLLBACK');
      throw err;
    }
    exAudit(eventId, req.exUser.id, req.exUser.role, 'DPDP_RETENTION_PURGE', 'EVENT', eventId, `Anonymized ${affected} visitor records`);
    res.json({ message: `DPDP Retention Purge complete. ${affected} visitor PII records anonymized; aggregate counts preserved.`, affected });
  });

  // Clean Detach: Removes the entire event & all linked tables from exhibitions.db and VACUUMs
  router.delete('/admin/events/:eventId/detach', exAuth(), (req, res) => {
    if (!req.exUser.isCoreAdmin) {
      return res.status(403).json({ message: 'Only Core Swagatham Admin can detach an exhibition database slice.' });
    }
    const eventId = Number(req.params.eventId);
    const ev = exDb.prepare('SELECT id, slug, name FROM exhibition_events WHERE id=?').get(eventId);
    if (!ev) return res.status(404).json({ message: 'Event not found' });

    const tokensToDelete = exDb.prepare('SELECT pass_token FROM exhibition_visitors WHERE event_id=?').all(eventId);
    exDb.exec('BEGIN');
    try {
      exDb.prepare('DELETE FROM exhibition_audit_logs WHERE event_id=?').run(eventId);
      exDb.prepare('DELETE FROM exhibition_events WHERE id=?').run(eventId);
      exDb.exec('COMMIT');
    } catch (err) {
      exDb.exec('ROLLBACK');
      throw err;
    }
    for (const row of tokensToDelete) deleteCardFile(row.pass_token);
    deleteEventDocsDir(eventId);
    try { exDb.exec('VACUUM'); } catch {}
    res.json({ message: `Exhibition "${ev.name}" (${ev.slug}) cleanly detached and purged from exhibitions.db. Core vams.db untouched.` });
  });

  // Download the isolated exhibitions.db file directly for cold-storage / moving off-server
  router.get('/admin/db-download', exAuth(), (req, res) => {
    if (!req.exUser.isCoreAdmin) return res.status(403).json({ message: 'Core Swagatham Admin required' });
    res.download(EXHIBITION_DB_PATH, 'swagatham-exhibitions-detached.db');
  });

  app.use('/api/exhibition', router);
  console.log(`[Swagatham Exhibition] Standalone module mounted at /api/exhibition (DB: ${path.basename(EXHIBITION_DB_PATH)})`);
}
