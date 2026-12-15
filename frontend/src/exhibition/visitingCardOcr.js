import { KARNATAKA_DISTRICTS } from './karnatakaDistricts.js';
import { indianizeName } from './exhibitionI18nVoice.js';

const DISTRICT_ALIASES = {
  bangalore: 'Bengaluru Urban',
  bengaluru: 'Bengaluru Urban',
  'bangalore urban': 'Bengaluru Urban',
  'bangalore rural': 'Bengaluru Rural',
  mysore: 'Mysuru',
  mangalore: 'Dakshina Kannada',
  mangaluru: 'Dakshina Kannada',
  shimoga: 'Shivamogga',
  tumkur: 'Tumakuru',
  belgaum: 'Belagavi',
  gulbarga: 'Kalaburagi',
  bellary: 'Ballari',
  bijapur: 'Vijayapura',
  chikmagalur: 'Chikkamagaluru',
  bagalkot: 'Bagalkote',
  chamarajanagar: 'Chamarajanagara',
  chikkaballapur: 'Chikkaballapura',
  coorg: 'Kodagu',
  hubli: 'Dharwad',
  hubballi: 'Dharwad',
  davanagere: 'Davanagere',
  davangere: 'Davanagere',
  vijayanagar: 'Vijayanagara',
  karwar: 'Uttara Kannada',
  hosapete: 'Vijayanagara',
  hospet: 'Vijayanagara'
};

const TALUK_ALIASES = {
  'kr pet': { district: 'Mandya', taluk: 'K.R. Pet' },
  krishnarajapet: { district: 'Mandya', taluk: 'K.R. Pet' },
  'kr nagar': { district: 'Mysuru', taluk: 'K.R. Nagar' },
  krishnarajanagara: { district: 'Mysuru', taluk: 'K.R. Nagar' },
  'hd kote': { district: 'Mysuru', taluk: 'H.D. Kote' },
  heggadadevanakote: { district: 'Mysuru', taluk: 'H.D. Kote' },
  't narasipura': { district: 'Mysuru', taluk: 'T. Narasipura' },
  'tirumakudalu narasipura': { district: 'Mysuru', taluk: 'T. Narasipura' },
  savadatti: { district: 'Belagavi', taluk: 'Saundatti' },
  kgf: { district: 'Kolar', taluk: 'KGF (Robertsonpet)' },
  robertsonpet: { district: 'Kolar', taluk: 'KGF (Robertsonpet)' },
  'bangalore east': { district: 'Bengaluru Urban', taluk: 'Bengaluru East' },
  'bangalore north': { district: 'Bengaluru Urban', taluk: 'Bengaluru North' },
  'bangalore south': { district: 'Bengaluru Urban', taluk: 'Bengaluru South' }
};

const DESIGNATION_REGEX = /\b(chief executive officer|ceo|managing director|managing partner|director|founder|co-founder|co founder|proprietor|partner|owner|chairman|chairperson|president|vice president|general manager|senior manager|regional manager|area manager|sales manager|marketing manager|operations manager|manager|head of|head|team lead|lead|executive|consultant|advisor|architect|engineer|advocate|doctor|secretary|treasurer|trustee|coordinator|dealer|distributor|agriculturist|farmer|cmd|cfo|cto|coo|vp|gm|md)\b/i;

const COMPANY_REGEX = /\b(pvt\.?\s*ltd\.?|private limited|limited|llp|inc\.?|corp\.?|corporation|agro|farms?|fpo|industries|industrial|enterprises?|traders?|trading|exports?|imports?|solutions|technologies|technology|tech|systems|services|associates|builders|constructions?|infra|infrastructure|hospitality|foods?|dairy|seeds?|nursery|foundation|trust|society|group|co-op|cooperative|bank|motors|jewellers|jewellery|textiles|silks|fertilizers?|chemicals|agencies|distributors?|studio|clinic|hospital|college|school|university|holdings|ventures|logistics|media|communications?|organics?|naturals?|works|estate|plantations?|coffee|spices?|hardware|electricals?|electronics?|garments?|diagnostics|pharma|medicals|bakery|sweets|restaurant|hotel|resorts?|developers|realty|properties|consultancy|academy|institute)\b/i;

const ADDRESS_OR_NOISE_REGEX = /\b(no\.?\s*\d+|#\s*\d+|floor|flr|cross|main|road|rd\.?|street|st\.?|layout|nagar|colony|extension|extn|stage|phase|sector|block|near|opp\.?|opposite|behind|beside|pin|pincode|karnataka|india|gstin|gst|cin|pan|website|www\.|http|email|e-mail|tel|fax|toll free|taluk|dist\.?|district)\b/i;

function escapeRegex(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function normalizeOcrPhoneToken(raw) {
  return String(raw || '')
    .replace(/[OoQD]/g, '0')
    .replace(/[Il|!]/g, '1')
    .replace(/[Zz]/g, '2')
    .replace(/[Ss]/g, '5')
    .replace(/[Bb]/g, '8');
}

function extractMobile(text) {
  // Strip GSTIN / PAN / CIN codes before scanning digits so their numbers aren't misread as phones
  const sanitized = String(text || '').replace(/\b\d{2}[A-Z]{5}\d{4}[A-Z]\d[A-Z0-9]{2}\b/gi, ' ');
  const lines = sanitized.split(/\r?\n/);
  const candidates = [];

  for (const line of lines) {
    const isPhoneHinted = /\b(mob|mobile|cell|ph|phone|whatsapp|wa|call|contact|m:|m\.|c:)\b|\+91/i.test(line);
    // Normalize OCR lookalikes when line has phone cue OR contains 7+ digits already
    const hasManyDigits = (line.match(/\d/g) || []).length >= 7;
    const cleanedLine = (isPhoneHinted || hasManyDigits) ? normalizeOcrPhoneToken(line) : line;

    const matches = cleanedLine.match(/(?:\+?91[\s.-]*|0)?[6-9](?:[\s.-]*\d){9}/g) || [];
    for (const m of matches) {
      const digits = m.replace(/\D/g, '');
      const ten = digits.length >= 10 ? digits.slice(-10) : '';
      if (/^[6-9]\d{9}$/.test(ten)) {
        candidates.push({ ten, score: isPhoneHinted ? 2 : 1 });
      }
    }
  }

  if (candidates.length === 0) {
    const collapsed = normalizeOcrPhoneToken(sanitized).replace(/[^\d+]/g, ' ');
    const matches = collapsed.match(/(?:\+?91|0)?[6-9]\d{9}/g) || [];
    for (const m of matches) {
      const ten = m.replace(/\D/g, '').slice(-10);
      if (/^[6-9]\d{9}$/.test(ten)) candidates.push({ ten, score: 0 });
    }
  }

  candidates.sort((a, b) => b.score - a.score);
  return candidates[0]?.ten || '';
}

function extractEmail(text) {
  const prepped = String(text || '')
    .replace(/\s*@\s*/g, '@')
    .replace(/@([a-z0-9-]+)\s+\.\s*([a-z]{2,})/gi, '@$1.$2');
  const m = prepped.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  if (!m) return '';
  return m[0]
    .toLowerCase()
    .replace(/\.+$/, '')
    .replace(/@(gma[i1l]l|gmai1|gmall)\./, '@gmail.')
    .replace(/@yah[0o]{2}\./, '@yahoo.');
}

function extractDistrictAndTaluk(text) {
  const lower = String(text || '').toLowerCase();
  let matchedDistrict = '';
  let matchedTaluk = '';

  for (const [alias, target] of Object.entries(TALUK_ALIASES)) {
    if (new RegExp(`\\b${escapeRegex(alias)}\\b`, 'i').test(lower)) {
      matchedTaluk = target.taluk;
      matchedDistrict = target.district;
      break;
    }
  }

  if (!matchedDistrict) {
    for (const d of KARNATAKA_DISTRICTS) {
      if (new RegExp(`\\b${escapeRegex(d.name.toLowerCase())}\\b`, 'i').test(lower)) {
        matchedDistrict = d.name;
        break;
      }
    }
  }
  if (!matchedDistrict) {
    for (const [alias, canonical] of Object.entries(DISTRICT_ALIASES)) {
      if (new RegExp(`\\b${escapeRegex(alias)}\\b`, 'i').test(lower)) {
        matchedDistrict = canonical;
        break;
      }
    }
  }

  if (!matchedTaluk) {
    const searchDistricts = matchedDistrict
      ? KARNATAKA_DISTRICTS.filter(d => d.name === matchedDistrict)
      : KARNATAKA_DISTRICTS;

    // Prefer specific taluks over homonymous district-headquarter taluk (e.g. "Sakleshpur, Hassan" -> Sakleshpur, not Hassan)
    for (const passSameName of [false, true]) {
      for (const d of searchDistricts) {
        for (const t of d.taluks) {
          const isSameAsDistrict = t.toLowerCase() === d.name.toLowerCase();
          if (isSameAsDistrict !== passSameName) continue;
          const cleanTaluk = t.replace(/\s*\(.*?\)/g, '').trim();
          if (new RegExp(`\\b${escapeRegex(cleanTaluk.toLowerCase())}\\b`, 'i').test(lower)) {
            matchedTaluk = t;
            if (!matchedDistrict) matchedDistrict = d.name;
            break;
          }
        }
        if (matchedTaluk) break;
      }
      if (matchedTaluk) break;
    }
  }

  if (matchedDistrict === 'Bengaluru Urban' && matchedTaluk) {
    const rural = KARNATAKA_DISTRICTS.find(d => d.name === 'Bengaluru Rural');
    if (rural?.taluks.includes(matchedTaluk)) {
      matchedDistrict = 'Bengaluru Rural';
    }
  }

  if (!matchedDistrict && /\b560\s?\d{3}\b/.test(text)) {
    matchedDistrict = 'Bengaluru Urban';
  }

  return { district: matchedDistrict, taluk: matchedTaluk };
}

function cleanLine(line) {
  return String(line || '')
    .replace(/[|~_*•»«]+/g, ' ')
    .replace(/^[,.\-:\s]+|[,:\s]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function splitOcrLines(rawText) {
  return String(rawText || '')
    .split(/\r?\n/)
    .map(cleanLine)
    .filter(l => l.length >= 2);
}

function isLikelyPersonName(line) {
  if (!line || line.length < 3 || line.length > 52) return false;
  if (/\d/.test(line) || /@|www\.|http/i.test(line)) return false;
  if (ADDRESS_OR_NOISE_REGEX.test(line)) return false;
  if (COMPANY_REGEX.test(line)) return false;
  if (DESIGNATION_REGEX.test(line)) return false;
  const cleaned = line.replace(/^(mr|mrs|ms|dr|sri|smt|er|adv)\.?\s+/i, '').replace(/,/g, ' ').trim();
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length < 1 || words.length > 5) return false;
  return words.every(w => /^[a-zA-Z.]{1,22}$/.test(w));
}

function formatPersonName(line) {
  const stripped = line.replace(/^(mr|mrs|ms|sri|smt)\.?\s+/i, '').replace(/,+$/g, '').trim();
  return indianizeName(stripped);
}

/**
 * Parse raw OCR text from an Indian visiting card into registration fields.
 */
export function parseVisitingCardText(rawText) {
  const text = String(rawText || '').trim();
  if (!text) return {};

  const mobile = extractMobile(text);
  const email = extractEmail(text);
  const { district, taluk } = extractDistrictAndTaluk(text);
  const rawLines = splitOcrLines(text);

  let name = '';
  let designation = '';
  let company = '';
  let designationIdx = -1;

  for (let i = 0; i < rawLines.length; i++) {
    const line = rawLines[i];
    if (/@|www\.|http/i.test(line)) continue;
    if (DESIGNATION_REGEX.test(line)) {
      const splitMatch = line.match(/^(.+?)\s*[-–|,/]\s*(.+)$/);
      if (splitMatch && DESIGNATION_REGEX.test(splitMatch[2]) && isLikelyPersonName(splitMatch[1])) {
        name = formatPersonName(splitMatch[1]);
        designation = splitMatch[2].trim();
      } else if (!ADDRESS_OR_NOISE_REGEX.test(line) && line.length <= 60) {
        designation = line.replace(/^(designation|role)\s*:\s*/i, '').trim();
      }
      designationIdx = i;
      break;
    }
  }

  for (let i = 0; i < rawLines.length; i++) {
    const line = rawLines[i];
    if (i === designationIdx) continue;
    if (/@|www\.|http/i.test(line)) continue;
    if (COMPANY_REGEX.test(line) && !ADDRESS_OR_NOISE_REGEX.test(line)) {
      company = line;
      break;
    }
  }

  if (!name && designationIdx > 0 && isLikelyPersonName(rawLines[designationIdx - 1])) {
    name = formatPersonName(rawLines[designationIdx - 1]);
  }
  if (!name) {
    const honorificLine = rawLines.find(l => /^(mr|mrs|ms|dr|sri|smt|adv)\.?\s+[a-zA-Z]/i.test(l) && !/@|\d/.test(l));
    if (honorificLine) name = formatPersonName(honorificLine);
  }
  if (!name) {
    for (let i = 0; i < rawLines.length; i++) {
      const line = rawLines[i];
      if (line === company || i === designationIdx) continue;
      if (isLikelyPersonName(line)) {
        name = formatPersonName(line);
        break;
      }
    }
  }

  if (!company) {
    for (let i = 0; i < Math.min(rawLines.length, 4); i++) {
      const line = rawLines[i];
      if (i === designationIdx) continue;
      if (name && formatPersonName(line).toLowerCase() === name.toLowerCase()) continue;
      if (/@|www\.|http|\d{5,}/i.test(line)) continue;
      if (ADDRESS_OR_NOISE_REGEX.test(line)) continue;
      if (line.length >= 3 && line.length <= 65) {
        company = line;
        break;
      }
    }
  }

  const patch = {};
  if (name) patch.name = name;
  if (mobile) patch.mobile = mobile;
  if (email) patch.email = email;
  if (company) patch.company = company;
  if (designation) patch.designation = designation;
  if (district) patch.district = district;
  if (taluk) patch.taluk = taluk;
  return patch;
}

/**
 * Draw image/video frame to an offscreen canvas with optional ROI crop, optimal OCR sizing,
 * histogram normalization, dark-card auto-inversion, and edge sharpening.
 */
export function prepareCardCanvas(source, cropBox = null) {
  const fullW = source.videoWidth || source.naturalWidth || source.width;
  const fullH = source.videoHeight || source.naturalHeight || source.height;
  if (!fullW || !fullH) throw new Error('Image source has zero dimensions');

  const sx = cropBox ? Math.round(fullW * cropBox.x) : 0;
  const sy = cropBox ? Math.round(fullH * cropBox.y) : 0;
  const sw = cropBox ? Math.max(10, Math.round(fullW * cropBox.w)) : fullW;
  const sh = cropBox ? Math.max(10, Math.round(fullH * cropBox.h)) : fullH;

  let targetW = sw;
  if (sw < 850) targetW = Math.min(1100, Math.round(sw * 1.4));
  else if (sw > 1150) targetW = 1150;
  const targetH = Math.max(1, Math.round((sh * targetW) / sw));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(source, sx, sy, sw, sh, 0, 0, targetW, targetH);

  const img = ctx.getImageData(0, 0, targetW, targetH);
  const d = img.data;
  const totalPixels = targetW * targetH;
  const gray = new Uint8Array(totalPixels);
  const hist = new Uint32Array(256);

  let lumSum = 0;
  for (let i = 0, p = 0; i < d.length; i += 4, p++) {
    const l = Math.round(0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]);
    gray[p] = l;
    hist[l]++;
    lumSum += l;
  }

  // Auto-invert dark-background cards so Tesseract always receives dark text on light background
  const invert = (lumSum / totalPixels) < 110;

  // 2%..98% percentile stretch removes glare/shadow compression
  const lowCut = Math.floor(totalPixels * 0.02);
  const highCut = Math.floor(totalPixels * 0.98);
  let acc = 0;
  let minL = 0;
  let maxL = 255;
  for (let v = 0; v < 256; v++) {
    acc += hist[v];
    if (acc <= lowCut) minL = v;
    if (acc <= highCut) maxL = v;
  }
  const span = Math.max(20, maxL - minL);

  const norm = new Uint8Array(totalPixels);
  for (let p = 0; p < totalPixels; p++) {
    let v = Math.round(((gray[p] - minL) * 255) / span);
    if (v < 0) v = 0;
    else if (v > 255) v = 255;
    norm[p] = invert ? (255 - v) : v;
  }

  // Light 3x3 unsharp pass to crisp up small card fonts
  for (let y = 0; y < targetH; y++) {
    for (let x = 0; x < targetW; x++) {
      const p = y * targetW + x;
      let val = norm[p];
      if (x > 0 && x < targetW - 1 && y > 0 && y < targetH - 1) {
        const neighbors = norm[p - 1] + norm[p + 1] + norm[p - targetW] + norm[p + targetW];
        val = Math.max(0, Math.min(255, Math.round(norm[p] * 1.6 - neighbors * 0.15)));
      }
      const idx = p * 4;
      d[idx] = val;
      d[idx + 1] = val;
      d[idx + 2] = val;
    }
  }

  ctx.putImageData(img, 0, 0);
  return canvas;
}

export function loadFileToOcrCanvas(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        resolve(prepareCardCanvas(img));
      } catch (e) {
        reject(e);
      } finally {
        URL.revokeObjectURL(url);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Could not read the selected image file.'));
    };
    img.src = url;
  });
}

let cachedWorkerPromise = null;
let activeProgressCb = null;

async function getOcrWorker() {
  if (!cachedWorkerPromise) {
    cachedWorkerPromise = (async () => {
      const { createWorker, PSM } = await import('tesseract.js');
      const worker = await createWorker('eng', 1, {
        logger: (m) => {
          if (m.status === 'recognizing text' && typeof m.progress === 'number') {
            activeProgressCb?.(Math.round(m.progress * 100));
          }
        }
      });
      await worker.setParameters({
        tessedit_pageseg_mode: PSM.AUTO,
        preserve_interword_spaces: '1',
        user_defined_dpi: '300'
      });
      return worker;
    })().catch((err) => {
      cachedWorkerPromise = null;
      throw err;
    });
  }
  return cachedWorkerPromise;
}

/**
 * Pre-initialize Tesseract worker while user aligns card / picks photo.
 */
export function warmVisitingCardOcr() {
  getOcrWorker().catch(() => {});
}

/**
 * Run client-side Tesseract OCR on a File, Blob, HTMLCanvasElement, or HTMLVideoElement.
 * Returns { rawText, fields, lines }.
 */
export async function scanVisitingCardOcr(input, onProgress = null, cropBox = null) {
  let sourceCanvas;
  if (input instanceof HTMLCanvasElement) {
    sourceCanvas = input;
  } else if (typeof HTMLVideoElement !== 'undefined' && input instanceof HTMLVideoElement) {
    sourceCanvas = prepareCardCanvas(input, cropBox || { x: 0.07, y: 0.1, w: 0.86, h: 0.8 });
  } else if (input instanceof Blob) {
    sourceCanvas = await loadFileToOcrCanvas(input);
  } else {
    throw new Error('Unsupported OCR input source');
  }

  activeProgressCb = onProgress;
  try {
    activeProgressCb?.(5);
    const worker = await getOcrWorker();
    activeProgressCb?.(15);
    const { data } = await worker.recognize(sourceCanvas);
    const rawText = String(data?.text || '').trim();
    const fields = parseVisitingCardText(rawText);
    const lines = splitOcrLines(rawText);
    return { rawText, fields, lines };
  } finally {
    activeProgressCb = null;
  }
}
