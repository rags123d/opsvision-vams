import React from 'react';

export const CATEGORY_PASS_THEMES = {
  VIP: {
    label: 'VIP GUEST',
    start: '#b45309',
    end: '#f59e0b',
    accent: '#d97706',
    ring: '#fbbf24',
    tintBg: '#fffbeb',
    badgeBg: '#fef3c7',
    badgeText: '#92400e',
    gradient: 'linear-gradient(135deg, #b45309 0%, #f59e0b 100%)'
  },
  FARMER: {
    label: 'FARMER / AGRI',
    start: '#15803d',
    end: '#22c55e',
    accent: '#16a34a',
    ring: '#4ade80',
    tintBg: '#f0fdf4',
    badgeBg: '#dcfce7',
    badgeText: '#166534',
    gradient: 'linear-gradient(135deg, #15803d 0%, #22c55e 100%)'
  },
  TRADE_BUYER: {
    label: 'TRADE BUYER',
    start: '#047857',
    end: '#10b981',
    accent: '#059669',
    ring: '#34d399',
    tintBg: '#ecfdf5',
    badgeBg: '#d1fae5',
    badgeText: '#065f46',
    gradient: 'linear-gradient(135deg, #047857 0%, #10b981 100%)'
  },
  SPEAKER: {
    label: 'SPEAKER',
    start: '#6d28d9',
    end: '#8b5cf6',
    accent: '#7c3aed',
    ring: '#a78bfa',
    tintBg: '#f5f3ff',
    badgeBg: '#ede9fe',
    badgeText: '#5b21b6',
    gradient: 'linear-gradient(135deg, #6d28d9 0%, #8b5cf6 100%)'
  },
  MEDIA: {
    label: 'MEDIA / PRESS',
    start: '#be185d',
    end: '#ec4899',
    accent: '#db2777',
    ring: '#f472b6',
    tintBg: '#fdf2f8',
    badgeBg: '#fce7f3',
    badgeText: '#9d174d',
    gradient: 'linear-gradient(135deg, #be185d 0%, #ec4899 100%)'
  },
  DELEGATE: {
    label: 'DELEGATE',
    start: '#1d4ed8',
    end: '#3b82f6',
    accent: '#2563eb',
    ring: '#60a5fa',
    tintBg: '#eff6ff',
    badgeBg: '#dbeafe',
    badgeText: '#1e40af',
    gradient: 'linear-gradient(135deg, #1d4ed8 0%, #3b82f6 100%)'
  },
  GENERAL: {
    label: 'VISITOR',
    start: '#1e3a8a',
    end: '#4f46e5',
    accent: '#4338ca',
    ring: '#818cf8',
    tintBg: '#eef2ff',
    badgeBg: '#e0e7ff',
    badgeText: '#3730a3',
    gradient: 'linear-gradient(135deg, #1e3a8a 0%, #4f46e5 100%)'
  },
  GROUP: {
    label: 'GROUP / DELEGATION',
    start: '#b45309',
    end: '#d97706',
    accent: '#d97706',
    ring: '#f59e0b',
    tintBg: '#fffbeb',
    badgeBg: '#fef3c7',
    badgeText: '#92400e',
    gradient: 'linear-gradient(135deg, #b45309 0%, #d97706 100%)'
  },
  EXHIBITOR: {
    label: 'EXHIBITOR STALL',
    start: '#312e81',
    end: '#4f46e5',
    accent: '#4f46e5',
    ring: '#818cf8',
    tintBg: '#eef2ff',
    badgeBg: '#e0e7ff',
    badgeText: '#3730a3',
    gradient: 'linear-gradient(135deg, #312e81 0%, #4f46e5 100%)'
  },
  DEFAULT: {
    label: 'EXHIBITION PASS',
    start: '#0f766e',
    end: '#1e3a8a',
    accent: '#0f766e',
    ring: '#14b8a6',
    tintBg: '#f8fafc',
    badgeBg: '#e0f2fe',
    badgeText: '#075985',
    gradient: 'linear-gradient(135deg, #0f766e 0%, #1e3a8a 100%)'
  }
};

export function getCategoryPassTheme(category) {
  const key = String(category || '').toUpperCase();
  if (CATEGORY_PASS_THEMES[key]) return CATEGORY_PASS_THEMES[key];
  if (key.includes('VIP') || key.includes('MINISTER') || key.includes('DELEGATION') || key.includes('BUSLOAD') || key.includes('GROUP')) {
    return CATEGORY_PASS_THEMES.VIP;
  }
  return CATEGORY_PASS_THEMES.DEFAULT;
}

function loadImg(src) {
  return new Promise((resolve) => {
    if (!src) return resolve(null);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawContain(ctx, img, cx, cy, maxW, maxH) {
  if (!img || !img.width || !img.height) return;
  const scale = Math.min(maxW / img.width, maxH / img.height);
  const w = img.width * scale;
  const h = img.height * scale;
  ctx.drawImage(img, cx - w / 2, cy - h / 2, w, h);
}

function drawRoundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, w, h, r);
  } else {
    ctx.rect(x, y, w, h);
  }
}

function wrapCenterText(ctx, text, x, y, maxWidth, lineHeight) {
  if (!text) return y;
  const words = String(text).split(' ');
  let line = '';
  let curY = y;
  for (let i = 0; i < words.length; i++) {
    const test = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, curY);
      line = words[i];
      curY += lineHeight;
    } else {
      line = test;
    }
  }
  if (line) {
    ctx.fillText(line, x, curY);
    curY += lineHeight;
  }
  return curY;
}

export const DEFAULT_WM_CONFIG = {
  passSingle: { xPct: 50, yPct: 53, widthPct: 100, opacity: 0.36 },
  regFull: { xPct: 50, yPct: 54, widthPct: 105, opacity: 0.28 }
};

export const DEFAULT_PASS_LAYOUT = {
  watermark:    { xPct: 50, yPct: 53, widthPct: 100, opacity: 0.36, visible: true },
  orgLogo:      { xPct: 35, yPct: 5.5, widthPct: 31, visible: true },
  eventTag:     { xPct: 68, yPct: 5.5, fontSize: 22, text: 'Expo 2027', visible: true },
  name:         { xPct: 50, yPct: 14.5, fontSize: 32, visible: true },
  type:         { xPct: 50, yPct: 21, fontSize: 20, visible: true },
  qr:           { xPct: 50, yPct: 47, sizePct: 42, visible: true },
  codeBox:      { xPct: 50, yPct: 82, widthPct: 86, fontSize: 28, visible: true },
  spoorthyLogo: { xPct: 18, yPct: 95.2, widthPct: 22, visible: true },
  spandanaLogo: { xPct: 82, yPct: 95.2, widthPct: 23, visible: true },
  regFull:      { xPct: 50, yPct: 54, widthPct: 105, opacity: 0.28, visible: true }
};

export function mergePassLayout(prodLayout = null) {
  let localLayout = null;
  let legacyWm = null;
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem('swagatham_pass_layout_v1') : null;
    if (raw) localLayout = JSON.parse(raw);
    const wmRaw = typeof localStorage !== 'undefined' ? localStorage.getItem('swagatham_wm_config_v2') : null;
    if (wmRaw) legacyWm = JSON.parse(wmRaw);
  } catch {}

  const base = JSON.parse(JSON.stringify(DEFAULT_PASS_LAYOUT));
  const applyLayer = (src) => {
    if (!src || typeof src !== 'object') return;
    for (const key of Object.keys(base)) {
      if (src[key] && typeof src[key] === 'object') {
        base[key] = { ...base[key], ...src[key] };
      }
    }
    if (src.passSingle && typeof src.passSingle === 'object') {
      base.watermark = { ...base.watermark, ...src.passSingle };
    }
  };
  if (prodLayout && typeof prodLayout === 'object') {
    applyLayer(prodLayout);
  } else {
    applyLayer(legacyWm);
    applyLayer(localLayout);
  }
  return base;
}

export function getSavedWatermarkConfig() {
  try {
    const layout = mergePassLayout(null);
    return {
      passSingle: {
        xPct: layout.watermark.xPct,
        yPct: layout.watermark.yPct,
        widthPct: layout.watermark.widthPct,
        opacity: layout.watermark.opacity
      },
      regFull: {
        xPct: layout.regFull.xPct,
        yPct: layout.regFull.yPct,
        widthPct: layout.regFull.widthPct,
        opacity: layout.regFull.opacity
      }
    };
  } catch {
    return DEFAULT_WM_CONFIG;
  }
}

export async function renderBrandedQrCanvas({
  branding = {},
  qrSrc,
  category = '',
  theme: customTheme = null,
  headline = '',
  subline = '',
  codeText = '',
  footerNote = '',
  wmConfig: wmOverride = null,
  passLayout: layoutOverride = null
}) {
  if (!qrSrc) return null;
  const theme = customTheme || getCategoryPassTheme(category);
  const layout = mergePassLayout(layoutOverride || branding.passLayout || null);
  if (wmOverride?.passSingle) {
    layout.watermark = { ...layout.watermark, ...wmOverride.passSingle };
  }

  // Render at 2x HD (1600 x 2240) using an 800 x 1120 logical coordinate space
  const W = 800;
  const H = 1120;
  const SCALE = 2;
  const canvas = document.createElement('canvas');
  canvas.width = W * SCALE;
  canvas.height = H * SCALE;
  const ctx = canvas.getContext('2d');
  ctx.scale(SCALE, SCALE);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  const spandanaSrc = branding.spandanaLogo === '/exhibition/spandana-logo.png'
    ? '/exhibition/spandana-logo-blue.png'
    : (branding.spandanaLogo || '/exhibition/spandana-logo-blue.png');

  const [orgImg, spoorthyImg, qrImg, swFullImg, spImg] = await Promise.all([
    loadImg(branding.organizerLogo || '/exhibition/first-circle-logo.png'),
    loadImg(branding.partnerLogo || '/exhibition/spoorthy-logo.png'),
    loadImg(qrSrc),
    loadImg(branding.swagathamLogo || '/logo.png'),
    loadImg(spandanaSrc)
  ]);

  ctx.fillStyle = theme.tintBg;
  ctx.fillRect(0, 0, W, H);

  drawRoundRect(ctx, 20, 20, W - 40, H - 40, 24);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.strokeStyle = theme.accent;
  ctx.lineWidth = 6;
  ctx.stroke();

  const innerW = W - 46;
  const innerH = H - 46;

  // Clip interior & draw Swagatham Watermark
  ctx.save();
  drawRoundRect(ctx, 23, 23, innerW, innerH, 20);
  ctx.clip();
  if (swFullImg && layout.watermark.visible !== false && layout.watermark.opacity > 0) {
    const sW = innerW * (layout.watermark.widthPct / 100);
    const sH = sW * (swFullImg.height / swFullImg.width);
    const sX = 23 + innerW * (layout.watermark.xPct / 100) - sW / 2;
    const sY = 23 + innerH * (layout.watermark.yPct / 100) - sH / 2;
    ctx.save();
    ctx.globalAlpha = layout.watermark.opacity;
    ctx.drawImage(swFullImg, sX, sY, sW, sH);
    ctx.restore();
  }
  ctx.restore();

  // Top Header Strip + Accent Stripe
  const topBarH = 96;
  ctx.save();
  drawRoundRect(ctx, 23, 23, innerW, topBarH, [20, 20, 0, 0]);
  ctx.clip();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.fillRect(23, 23, innerW, topBarH);
  ctx.restore();

  if (orgImg && layout.orgLogo.visible !== false) {
    const orgCx = 23 + innerW * (layout.orgLogo.xPct / 100);
    const orgCy = 23 + innerH * (layout.orgLogo.yPct / 100);
    const orgW = innerW * (layout.orgLogo.widthPct / 100);
    drawContain(ctx, orgImg, orgCx, orgCy, orgW, 73);
  }
  if (layout.eventTag.visible !== false) {
    const tagText = layout.eventTag.text || 'Expo 2027';
    const tagX = 23 + innerW * (layout.eventTag.xPct / 100);
    const tagY = 23 + innerH * (layout.eventTag.yPct / 100);
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = theme.start;
    ctx.font = `bold ${Math.round(layout.eventTag.fontSize || 22)}px sans-serif`;
    ctx.fillText(tagText, tagX, tagY);
    ctx.restore();
  }

  const stripeGrad = ctx.createLinearGradient(23, 0, W - 23, 0);
  stripeGrad.addColorStop(0, theme.start);
  stripeGrad.addColorStop(1, theme.end);
  ctx.fillStyle = stripeGrad;
  ctx.fillRect(23, 23 + topBarH, innerW, 8);

  // Visitor Name & Type (wrapped & clamped so excessively long names never overflow)
  const drawClampedText = (text, cx, cy, maxWidth, fontSize, lineHeight, maxLines = 2) => {
    const raw = String(text || '').trim();
    if (!raw) return;
    ctx.font = `bold ${Math.round(fontSize)}px sans-serif`;
    const words = raw.split(/\s+/);
    const lines = [];
    let current = '';
    for (const word of words) {
      let piece = word;
      // Break overly long unbroken tokens (e.g. AAAAA...)
      if (ctx.measureText(piece).width > maxWidth) {
        if (current) { lines.push(current); current = ''; }
        let chunk = '';
        for (const ch of Array.from(piece)) {
          if (ctx.measureText(chunk + ch).width > maxWidth && chunk) {
            lines.push(chunk);
            chunk = ch;
            if (lines.length >= maxLines) break;
          } else {
            chunk += ch;
          }
        }
        piece = chunk;
      }
      if (lines.length >= maxLines) break;
      const test = current ? `${current} ${piece}` : piece;
      if (ctx.measureText(test).width > maxWidth && current) {
        lines.push(current);
        current = piece;
        if (lines.length >= maxLines) break;
      } else {
        current = test;
      }
    }
    if (current && lines.length < maxLines) lines.push(current);
    const clipped = lines.slice(0, maxLines);
    const origCollapsed = words.join(' ');
    if (clipped.join(' ').length < origCollapsed.length && clipped.length > 0) {
      let last = clipped[clipped.length - 1];
      while (last.length > 1 && ctx.measureText(last + '…').width > maxWidth) {
        last = last.slice(0, -1);
      }
      clipped[clipped.length - 1] = last + '…';
    }
    const startY = cy - ((clipped.length - 1) * lineHeight) / 2;
    ctx.textBaseline = 'middle';
    clipped.forEach((ln, idx) => ctx.fillText(ln, cx, startY + idx * lineHeight));
    ctx.textBaseline = 'alphabetic';
  };

  ctx.textAlign = 'center';
  if (headline && layout.name.visible !== false) {
    const nx = 23 + innerW * (layout.name.xPct / 100);
    const ny = 23 + innerH * (layout.name.yPct / 100);
    const nfs = Math.round(layout.name.fontSize || 32);
    ctx.fillStyle = '#0f172a';
    drawClampedText(headline, nx, ny, innerW - 64, nfs, nfs * 1.15, 2);
  }
  if (subline && layout.type.visible !== false) {
    const txPos = 23 + innerW * (layout.type.xPct / 100);
    const tyPos = 23 + innerH * (layout.type.yPct / 100);
    const sfs = Math.round(layout.type.fontSize || 20);
    ctx.fillStyle = theme.accent;
    drawClampedText(subline, txPos, tyPos, innerW - 64, sfs, sfs * 1.2, 2);
  }

  // QR Code Box
  if (qrImg && layout.qr.visible !== false) {
    const qrSize = Math.round(innerW * ((layout.qr.sizePct || 42) / 100));
    const qrCx = 23 + innerW * (layout.qr.xPct / 100);
    const qrCy = 23 + innerH * (layout.qr.yPct / 100);
    const qrX = Math.round(qrCx - qrSize / 2);
    const qrY = Math.round(qrCy - qrSize / 2);

    drawRoundRect(ctx, qrX - 16, qrY - 16, qrSize + 32, qrSize + 32, 20);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
    ctx.fill();
    ctx.strokeStyle = theme.ring;
    ctx.lineWidth = 4;
    ctx.stroke();

    drawRoundRect(ctx, qrX - 8, qrY - 8, qrSize + 16, qrSize + 16, 12);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.drawImage(qrImg, qrX, qrY, qrSize, qrSize);
  }

  // Express / Group / Stall Code pill
  if (codeText && layout.codeBox.visible !== false) {
    const boxW = innerW * ((layout.codeBox.widthPct || 82) / 100);
    const boxCx = 23 + innerW * (layout.codeBox.xPct / 100);
    const boxCy = 23 + innerH * (layout.codeBox.yPct / 100);
    drawRoundRect(ctx, boxCx - boxW / 2, boxCy - 31, boxW, 62, 14);
    ctx.fillStyle = 'rgba(248, 250, 252, 0.88)';
    ctx.fill();
    ctx.strokeStyle = theme.ring;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = theme.start;
    ctx.font = `bold ${Math.round(layout.codeBox.fontSize || 28)}px monospace`;
    ctx.textBaseline = 'middle';
    ctx.fillText(codeText, boxCx, boxCy);
    ctx.textBaseline = 'alphabetic';
  }
  if (footerNote) {
    ctx.fillStyle = '#475569';
    ctx.font = '14px sans-serif';
    wrapCenterText(ctx, footerNote, W / 2, 995, W - 120, 20);
  }

  // Slim 2-Logo Micro Footer: Spoorthy Group + Powered by Spandana
  const footH = 84;
  ctx.save();
  drawRoundRect(ctx, 23, H - 23 - footH, innerW, footH, [0, 0, 20, 20]);
  ctx.clip();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.90)';
  ctx.fillRect(23, H - 23 - footH, innerW, footH);
  ctx.restore();

  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(23, H - 23 - footH);
  ctx.lineTo(W - 23, H - 23 - footH);
  ctx.stroke();

  if (spoorthyImg && layout.spoorthyLogo.visible !== false) {
    const spX = 23 + innerW * (layout.spoorthyLogo.xPct / 100);
    const spY = 23 + innerH * (layout.spoorthyLogo.yPct / 100);
    const spW = innerW * (layout.spoorthyLogo.widthPct / 100);
    drawContain(ctx, spoorthyImg, spX, spY, spW, 65);
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = '#64748b';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText('POWERED BY', W / 2, H - 23 - footH + 48);
  if (spImg && layout.spandanaLogo.visible !== false) {
    const sX = 23 + innerW * (layout.spandanaLogo.xPct / 100);
    const sY = 23 + innerH * (layout.spandanaLogo.yPct / 100);
    const sW = innerW * (layout.spandanaLogo.widthPct / 100);
    drawContain(ctx, spImg, sX, sY, sW, 67);
  }

  return canvas;
}

export async function downloadBrandedQrPng(opts) {
  const canvas = await renderBrandedQrCanvas(opts);
  if (!canvas) return;
  const a = document.createElement('a');
  a.href = canvas.toDataURL('image/png');
  a.download = opts.filename || 'swagatham-expo-qr.png';
  a.click();
}

/**
 * Render and upload the branded ID card PNG to the backend so MSG91 WhatsApp
 * Business API & Email acknowledgements attach the exact colored pass card.
 */
export async function uploadBrandedPassCardPng(passToken, opts) {
  if (!passToken || !opts?.qrSrc) return null;
  try {
    const hdCanvas = await renderBrandedQrCanvas(opts);
    if (!hdCanvas) return null;
    // Downscale to 800x1120 so upload & Meta/MSG91 fetch stay fast and crisp (~200-400KB)
    const out = document.createElement('canvas');
    out.width = 800;
    out.height = 1120;
    const octx = out.getContext('2d');
    octx.imageSmoothingEnabled = true;
    octx.imageSmoothingQuality = 'high';
    octx.drawImage(hdCanvas, 0, 0, 800, 1120);
    const imageDataUrl = out.toDataURL('image/png');
    const resp = await fetch(`/api/exhibition/public/pass/${encodeURIComponent(passToken)}/card-image`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ imageDataUrl })
    });
    if (!resp.ok) return null;
    return await resp.json();
  } catch {
    return null;
  }
}

function formatIsoToDMYLocal(iso) {
  const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : String(iso || '');
}

/**
 * Share the Colored Pass PNG image directly via WhatsApp (Web Share File on mobile,
 * or auto-copy PNG to clipboard + download + open WhatsApp chat on desktop browsers).
 */
export async function shareColoredPassOnWhatsApp({
  mobile = '',
  visitorName = '',
  category = 'VISITOR',
  expressCode = '',
  sharePin = '',
  filename = 'swagatham-expo-pass.png',
  lang = 'en',
  ...canvasOpts
}) {
  const canvas = await renderBrandedQrCanvas(canvasOpts);
  if (!canvas) return { status: 'NO_QR' };

  const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
  if (!blob) return { status: 'BLOB_FAILED' };

  const eventName = canvasOpts?.branding?.eventName || 'First Circle Udyami Vokkaliga Expo 2027';
  const startD = formatIsoToDMYLocal(canvasOpts?.branding?.startDate);
  const endD = formatIsoToDMYLocal(canvasOpts?.branding?.endDate);
  const dateRange = startD && endD && startD !== endD ? `${startD} to ${endD}` : (startD || '08-01-2027 to 10-01-2027');
  const signOff = canvasOpts?.branding?.organizerName || 'First Circle';
  const caption = lang === 'kn'
    ? `ಆತ್ಮೀಯ ${visitorName || 'ಅತಿಥಿಗಳೇ'},\n\n${dateRange} ರಂದು ನಡೆಯಲಿರುವ ${eventName} ಗಾಗಿ ನಿಮ್ಮ ID ಕಾರ್ಡ್ ಸಿದ್ಧವಾಗಿದೆ ಮತ್ತು ಈ ಸಂದೇಶದೊಂದಿಗೆ ಲಗತ್ತಿಸಲಾಗಿದೆ.\n\nದಯವಿಟ್ಟು ಪ್ರವೇಶಕ್ಕೆ ಈ ID ಕಾರ್ಡ್ ಬಳಸಿ.\n(Express Code: ${expressCode}${sharePin ? ` | Stall PIN: ${sharePin}` : ''})\n\nಧನ್ಯವಾದಗಳು,\n${signOff}`
    : `Dear ${visitorName || 'Visitor'},\n\nYour ID card for ${eventName} scheduled on ${dateRange} has been generated and is attached with this message.\n\nPlease use this ID card for event entry and related purposes.\n(Express Code: ${expressCode}${sharePin ? ` | Stall PIN: ${sharePin}` : ''})\n\nThis message is shared for your reference.\n\nRegards,\n${signOff}`;

  const file = new File([blob], filename, { type: 'image/png' });

  if (typeof navigator !== 'undefined' && navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: `${visitorName} - Expo 2027 Pass`, text: caption });
      return { status: 'SHARED_NATIVE' };
    } catch (err) {
      if (err?.name === 'AbortError') return { status: 'CANCELLED' };
    }
  }

  let copiedImage = false;
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard && typeof window.ClipboardItem !== 'undefined') {
      await navigator.clipboard.write([new window.ClipboardItem({ 'image/png': blob })]);
      copiedImage = true;
    }
  } catch {}

  const dlUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = dlUrl;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(dlUrl), 3000);

  const digits = String(mobile || '').replace(/\D/g, '');
  const clean10 = digits.length >= 10 ? digits.slice(-10) : '';
  const target = clean10 ? `https://wa.me/91${clean10}` : 'https://wa.me/';
  window.open(`${target}?text=${encodeURIComponent(caption)}`, '_blank', 'noopener,noreferrer');

  return { status: 'DESKTOP_FALLBACK', copiedImage };
}

export function BrandedQrCard({
  branding = {},
  qrSrc,
  category = '',
  badgeText = '',
  headline = '',
  subline = '',
  codeText = '',
  children = null,
  accentColor = '',
  headerGradient = ''
}) {
  const theme = getCategoryPassTheme(category);
  const orgLogo = branding.organizerLogo || '/exhibition/first-circle-logo.png';
  const swLogo = branding.swagathamLogo || '/logo.png';
  const spLogo = branding.spandanaLogo === '/exhibition/spandana-logo.png'
    ? '/exhibition/spandana-logo-blue.png'
    : (branding.spandanaLogo || '/exhibition/spandana-logo-blue.png');

  const layout = mergePassLayout(branding.passLayout || null);
  const resolvedAccent = accentColor || theme.accent;
  const resolvedGradient = headerGradient || (category ? theme.gradient : 'linear-gradient(135deg, #0f766e 0%, #1e3a8a 100%)');

  const cqw = (pxOn800) => `${((pxOn800 / 800) * 100).toFixed(2)}cqw`;
  const renderChildrenInsideCard = Boolean(children && !codeText);

  return (
    <div style={{
      background: '#ffffff',
      color: '#0f172a',
      borderRadius: '18px',
      border: `2.5px solid ${resolvedAccent}`,
      overflow: 'hidden',
      boxShadow: 'var(--shadow-lg)',
      textAlign: 'center'
    }}>
      {/* Exact 800:1120 proportional stage matching Pass Designer & HD PNG export */}
      <div style={{
        position: 'relative',
        width: '100%',
        aspectRatio: '800 / 1120',
        containerType: 'inline-size',
        overflow: 'hidden'
      }}>
        {/* Single Unified Swagatham Watermark */}
        {layout.watermark.visible !== false && (
          <img
            src={swLogo}
            alt=""
            style={{
              position: 'absolute',
              left: `${layout.watermark.xPct}%`,
              top: `${layout.watermark.yPct}%`,
              transform: 'translate(-50%, -50%)',
              width: `${layout.watermark.widthPct}%`,
              opacity: layout.watermark.opacity,
              pointerEvents: 'none',
              zIndex: 0,
              objectFit: 'contain'
            }}
          />
        )}

        {/* Top White Strip + Category Accent Stripe */}
        <div style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          height: '9.2%',
          background: 'rgba(255,255,255,0.92)',
          borderBottom: '1px solid #e2e8f0',
          zIndex: 2
        }} />
        <div style={{
          position: 'absolute',
          top: '9.2%',
          left: 0,
          right: 0,
          height: '0.7%',
          background: resolvedGradient,
          zIndex: 3
        }} />

        {/* First Circle / Organizer Logo */}
        {layout.orgLogo.visible !== false && (
          <img
            src={orgLogo}
            alt={branding.organizerName || 'First Circle'}
            style={{
              position: 'absolute',
              left: `${layout.orgLogo.xPct}%`,
              top: `${layout.orgLogo.yPct}%`,
              transform: 'translate(-50%, -50%)',
              width: `${layout.orgLogo.widthPct}%`,
              maxHeight: '8.5%',
              objectFit: 'contain',
              zIndex: 4
            }}
          />
        )}

        {/* Expo Tag */}
        {layout.eventTag.visible !== false && (
          <span style={{
            position: 'absolute',
            left: `${layout.eventTag.xPct}%`,
            top: `${layout.eventTag.yPct}%`,
            transform: 'translate(-50%, -50%)',
            fontSize: cqw(layout.eventTag.fontSize || 22),
            fontWeight: 800,
            color: category ? theme.start : '#1e3a8a',
            whiteSpace: 'nowrap',
            zIndex: 4
          }}>
            {layout.eventTag.text || 'Expo 2027'}
          </span>
        )}

        {/* Visitor Name */}
        {headline && layout.name.visible !== false && (
          <div style={{
            position: 'absolute',
            left: `${layout.name.xPct}%`,
            top: `${layout.name.yPct}%`,
            transform: 'translate(-50%, -50%)',
            width: '90%',
            fontSize: cqw(layout.name.fontSize || 32),
            fontWeight: 800,
            color: '#0f172a',
            lineHeight: 1.15,
            overflowWrap: 'anywhere',
            wordBreak: 'break-word',
            display: '-webkit-box',
            WebkitLineClamp: 2,
            WebkitBoxOrient: 'vertical',
            overflow: 'hidden',
            zIndex: 5
          }}>
            {headline}
          </div>
        )}

        {/* Type / Category Badge & Subline */}
        {layout.type.visible !== false && (badgeText || category || subline) && (
          <div style={{
            position: 'absolute',
            left: `${layout.type.xPct}%`,
            top: `${layout.type.yPct}%`,
            transform: 'translate(-50%, -50%)',
            width: '92%',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '0.6cqw',
            zIndex: 5
          }}>
            {(badgeText || category) && (
              <span style={{
                display: 'inline-block',
                background: theme.badgeBg,
                color: theme.badgeText,
                border: `1px solid ${theme.ring}`,
                padding: '0.4cqw 1.6cqw',
                borderRadius: '999px',
                fontSize: cqw(Math.max(14, (layout.type.fontSize || 20) - 2)),
                fontWeight: 800,
                letterSpacing: '0.5px',
                textTransform: 'uppercase',
                whiteSpace: 'nowrap'
              }}>
                {badgeText || theme.label}
              </span>
            )}
            {subline && (
              <div style={{
                fontSize: cqw(layout.type.fontSize || 20),
                fontWeight: 600,
                color: '#475569',
                lineHeight: 1.25,
                maxWidth: '100%',
                overflowWrap: 'anywhere',
                wordBreak: 'break-word',
                display: '-webkit-box',
                WebkitLineClamp: 2,
                WebkitBoxOrient: 'vertical',
                overflow: 'hidden'
              }}>
                {subline}
              </div>
            )}
          </div>
        )}

        {/* QR Code Box */}
        {qrSrc && layout.qr.visible !== false && (
          <div style={{
            position: 'absolute',
            left: `${layout.qr.xPct}%`,
            top: `${layout.qr.yPct}%`,
            transform: 'translate(-50%, -50%)',
            width: `${layout.qr.sizePct || 42}%`,
            aspectRatio: '1 / 1',
            padding: '1.2cqw',
            background: '#ffffff',
            borderRadius: '2cqw',
            border: `2.5px solid ${resolvedAccent}`,
            boxShadow: '0 2px 10px rgba(15,23,42,0.08)',
            zIndex: 4
          }}>
            <img src={qrSrc} alt="Exhibition QR Code" style={{ width: '100%', height: '100%', display: 'block', borderRadius: '1cqw', background: '#fff' }} />
          </div>
        )}

        {/* Express Code Pill OR Embedded Smart Pass Code/PIN Grid */}
        {codeText && layout.codeBox.visible !== false && (
          <div style={{
            position: 'absolute',
            left: `${layout.codeBox.xPct}%`,
            top: `${layout.codeBox.yPct}%`,
            transform: 'translate(-50%, -50%)',
            width: `${layout.codeBox.widthPct || 84}%`,
            background: 'rgba(248, 250, 252, 0.90)',
            border: `1.5px solid ${theme.ring}`,
            borderRadius: '1.5cqw',
            padding: '0.9cqw 1.5cqw',
            fontSize: cqw(layout.codeBox.fontSize || 28),
            fontWeight: 900,
            fontFamily: 'var(--font-mono)',
            color: category ? theme.start : '#1e3a8a',
            whiteSpace: 'nowrap',
            zIndex: 5
          }}>
            {codeText}
          </div>
        )}

        {renderChildrenInsideCard && layout.codeBox.visible !== false && (
          <div style={{
            position: 'absolute',
            left: `${layout.codeBox.xPct}%`,
            top: `${layout.codeBox.yPct}%`,
            transform: 'translate(-50%, -50%)',
            width: '92%',
            zIndex: 5
          }}>
            {children}
          </div>
        )}

        {/* Slim 2-Logo Micro Footer: Spoorthy Group + Powered by Spandana */}
        <div style={{
          position: 'absolute',
          bottom: 0,
          left: 0,
          right: 0,
          height: '8.2%',
          background: 'rgba(255,255,255,0.90)',
          borderTop: '1px solid #e2e8f0',
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          zIndex: 2
        }}>
          <span style={{ fontSize: cqw(13), fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.8px' }}>
            Powered by
          </span>
        </div>

        {layout.spoorthyLogo.visible !== false && (
          <img
            src={branding.partnerLogo || '/exhibition/spoorthy-logo.png'}
            alt="Spoorthy Group"
            style={{
              position: 'absolute',
              left: `${layout.spoorthyLogo.xPct}%`,
              top: `${layout.spoorthyLogo.yPct}%`,
              transform: 'translate(-50%, -50%)',
              width: `${layout.spoorthyLogo.widthPct}%`,
              maxHeight: '7.5%',
              objectFit: 'contain',
              zIndex: 4
            }}
          />
        )}

        {layout.spandanaLogo.visible !== false && (
          <img
            src={spLogo}
            alt="Spandana Innovative Technologies"
            style={{
              position: 'absolute',
              left: `${layout.spandanaLogo.xPct}%`,
              top: `${layout.spandanaLogo.yPct}%`,
              transform: 'translate(-50%, -50%)',
              width: `${layout.spandanaLogo.widthPct}%`,
              maxHeight: '7.5%',
              objectFit: 'contain',
              zIndex: 4
            }}
          />
        )}
      </div>

      {/* Extra children (e.g. Group Pass slot counter bar) rendered cleanly below when codeText is also shown */}
      {children && codeText && (
        <div style={{ padding: '10px 14px 12px', borderTop: '1px solid #e2e8f0', background: '#ffffff' }}>
          {children}
        </div>
      )}
    </div>
  );
}
