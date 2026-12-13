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

function drawContain(ctx, img, cx, y, maxW, maxH) {
  if (!img || !img.width || !img.height) return;
  const scale = Math.min(maxW / img.width, maxH / img.height);
  const w = img.width * scale;
  const h = img.height * scale;
  ctx.drawImage(img, cx - w / 2, y + (maxH - h) / 2, w, h);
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

export function getSavedWatermarkConfig() {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem('swagatham_wm_config_v2') : null;
    if (!raw) return DEFAULT_WM_CONFIG;
    const parsed = JSON.parse(raw);
    return {
      passSingle: { ...DEFAULT_WM_CONFIG.passSingle, ...(parsed.passSingle || {}) },
      regFull: { ...DEFAULT_WM_CONFIG.regFull, ...(parsed.regFull || {}) }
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
  wmConfig: wmOverride = null
}) {
  if (!qrSrc) return null;
  const theme = customTheme || getCategoryPassTheme(category);
  const wm = wmOverride || getSavedWatermarkConfig();

  const W = 800;
  const H = 1120;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // Load Logos + QR upfront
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

  // Outer category-tinted frame
  ctx.fillStyle = theme.tintBg;
  ctx.fillRect(0, 0, W, H);

  // Colored accent frame around card
  drawRoundRect(ctx, 20, 20, W - 40, H - 40, 24);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.strokeStyle = theme.accent;
  ctx.lineWidth = 6;
  ctx.stroke();

  // Clip interior & draw SINGLE unified Swagatham logo + text watermark centered behind QR
  ctx.save();
  drawRoundRect(ctx, 23, 23, W - 46, H - 46, 20);
  ctx.clip();
  if (swFullImg && wm.passSingle.opacity > 0) {
    const sW = (W - 46) * (wm.passSingle.widthPct / 100);
    const sH = sW * (swFullImg.height / swFullImg.width);
    const sX = 23 + (W - 46) * (wm.passSingle.xPct / 100) - sW / 2;
    const sY = 23 + (H - 46) * (wm.passSingle.yPct / 100) - sH / 2;
    ctx.save();
    ctx.globalAlpha = wm.passSingle.opacity;
    ctx.drawImage(swFullImg, sX, sY, sW, sH);
    ctx.restore();
  }
  ctx.restore();

  // Option 1 Top White Bar: Exact proportional match to Designer (height 90px on 800x1120 == 54px on 480x672)
  const topBarH = 90;
  ctx.save();
  drawRoundRect(ctx, 23, 23, W - 46, topBarH, [20, 20, 0, 0]);
  ctx.clip();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.fillRect(23, 23, W - 46, topBarH);
  ctx.restore();

  if (orgImg) {
    drawContain(ctx, orgImg, W / 2 - 75, 44, 180, 47);
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(W / 2 + 32, 48);
    ctx.lineTo(W / 2 + 32, 88);
    ctx.stroke();
    ctx.textAlign = 'left';
    ctx.fillStyle = theme.start;
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText('Expo 2027', W / 2 + 48, 76);
    ctx.textAlign = 'center';
  } else {
    ctx.textAlign = 'center';
    ctx.fillStyle = theme.start;
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText('First Circle Expo 2027', W / 2, 78);
  }

  // Category-colored accent stripe directly under top bar
  const stripeGrad = ctx.createLinearGradient(23, 0, W - 23, 0);
  stripeGrad.addColorStop(0, theme.start);
  stripeGrad.addColorStop(1, theme.end);
  ctx.fillStyle = stripeGrad;
  ctx.fillRect(23, 23 + topBarH, W - 46, 8);

  // Headline & Category-colored Subline
  ctx.textAlign = 'center';
  if (headline) {
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 32px sans-serif';
    ctx.fillText(headline, W / 2, 166);
  }
  if (subline) {
    ctx.fillStyle = theme.accent;
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText(subline, W / 2, 198);
  }

  // QR Halo Box centered at exact 43% vertical coordinate matching Designer
  const qrSize = 320;
  const qrX = (W - qrSize) / 2;
  const qrY = Math.round(23 + (H - 46) * 0.43 - qrSize / 2);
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

  if (qrImg) ctx.drawImage(qrImg, qrX, qrY, qrSize, qrSize);

  // Express / Group / Stall Code pill matching Designer bottom spacing
  if (codeText) {
    drawRoundRect(ctx, 88, 924, W - 176, 62, 14);
    ctx.fillStyle = 'rgba(248, 250, 252, 0.88)';
    ctx.fill();
    ctx.strokeStyle = theme.ring;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = theme.start;
    ctx.font = 'bold 28px monospace';
    ctx.fillText(codeText, W / 2, 965);
  }
  if (footerNote) {
    ctx.fillStyle = '#475569';
    ctx.font = '14px sans-serif';
    wrapCenterText(ctx, footerNote, W / 2, 995, W - 120, 20);
  }

  // Slim 2-Logo Micro Footer: Exact proportional match to Designer (77px tall, 43px/45px logos)
  const footH = 77;
  ctx.save();
  drawRoundRect(ctx, 23, H - 23 - footH, W - 46, footH, [0, 0, 20, 20]);
  ctx.clip();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.90)';
  ctx.fillRect(23, H - 23 - footH, W - 46, footH);
  ctx.restore();

  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(23, H - 23 - footH);
  ctx.lineTo(W - 23, H - 23 - footH);
  ctx.stroke();

  if (spoorthyImg) drawContain(ctx, spoorthyImg, 118, H - 23 - footH + 16, 130, 44);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#64748b';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText('POWERED BY', W / 2, H - 23 - footH + 44);
  if (spImg) drawContain(ctx, spImg, W - 122, H - 23 - footH + 16, 140, 45);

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

  const catLabel = String(category || 'VISITOR').replace(/_/g, ' ');
  const caption = lang === 'kn'
    ? `First Circle Expo 2027 • ${visitorName} (${catLabel})\nExpress Code: ${expressCode}${sharePin ? ` | Stall PIN: ${sharePin}` : ''}`
    : `First Circle Expo 2027 • ${visitorName} (${catLabel})\nExpress Code: ${expressCode}${sharePin ? ` | Stall PIN: ${sharePin}` : ''}`;

  const file = new File([blob], filename, { type: 'image/png' });

  // 1. Mobile & native Web Share API supporting image files (attaches Colored PNG straight to WhatsApp)
  if (typeof navigator !== 'undefined' && navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: `${visitorName} - Expo 2027 Pass`, text: caption });
      return { status: 'SHARED_NATIVE' };
    } catch (err) {
      if (err?.name === 'AbortError') return { status: 'CANCELLED' };
    }
  }

  // 2. Desktop fallback: Copy Colored PNG image to clipboard + download PNG + open WhatsApp chat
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

  const wm = getSavedWatermarkConfig();
  const resolvedAccent = accentColor || theme.accent;
  const resolvedGradient = headerGradient || (category ? theme.gradient : 'linear-gradient(135deg, #0f766e 0%, #1e3a8a 100%)');

  return (
    <div style={{
      position: 'relative',
      background: '#ffffff',
      color: '#0f172a',
      borderRadius: '18px',
      border: `2.5px solid ${resolvedAccent}`,
      overflow: 'hidden',
      boxShadow: 'var(--shadow-lg)',
      textAlign: 'center'
    }}>
      {/* Single Unified Swagatham Watermark (Logo + Text as one image centered behind QR) */}
      <img
        src={swLogo}
        alt=""
        style={{
          position: 'absolute',
          left: `${wm.passSingle.xPct}%`,
          top: `${wm.passSingle.yPct}%`,
          transform: 'translate(-50%, -50%)',
          width: `${wm.passSingle.widthPct}%`,
          opacity: wm.passSingle.opacity,
          pointerEvents: 'none',
          zIndex: 0,
          objectFit: 'contain'
        }}
      />

      {/* Option 1 Clean White Top Strip: First Circle Logo | Expo 2027 */}
      <div style={{
        position: 'relative',
        zIndex: 1,
        background: 'rgba(255,255,255,0.92)',
        borderBottom: '1px solid #e2e8f0',
        padding: '10px 16px',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        gap: '10px'
      }}>
        <img
          src={orgLogo}
          alt={branding.organizerName || 'First Circle'}
          style={{ height: '32px', maxWidth: '150px', objectFit: 'contain' }}
        />
        <span style={{
          fontSize: '13.5px',
          fontWeight: 800,
          color: category ? theme.start : '#1e3a8a',
          borderLeft: '1.5px solid #cbd5e1',
          paddingLeft: '10px',
          whiteSpace: 'nowrap'
        }}>
          Expo 2027
        </span>
      </div>

      {/* Category-Colored Accent Stripe */}
      <div style={{ position: 'relative', zIndex: 1, height: '5px', background: resolvedGradient }} />

      {/* Center QR & Visitor Details */}
      <div style={{ position: 'relative', zIndex: 1, padding: '12px 18px 14px' }}>
        {headline && <h2 style={{ margin: '2px 0 4px', fontSize: '20px', fontWeight: 800, color: '#0f172a' }}>{headline}</h2>}
        {(badgeText || category) && (
          <div style={{ marginBottom: '4px' }}>
            <span style={{
              display: 'inline-block',
              background: theme.badgeBg,
              color: theme.badgeText,
              border: `1px solid ${theme.ring}`,
              padding: '2px 11px',
              borderRadius: '999px',
              fontSize: '11px',
              fontWeight: 800,
              letterSpacing: '0.6px',
              textTransform: 'uppercase'
            }}>
              {badgeText || theme.label}
            </span>
          </div>
        )}
        {subline && <div style={{ fontSize: '12px', fontWeight: 600, color: '#475569', marginBottom: '8px' }}>{subline}</div>}

        {qrSrc && (
          <div style={{
            display: 'inline-block',
            padding: '8px',
            background: '#ffffff',
            borderRadius: '14px',
            border: `2.5px solid ${resolvedAccent}`,
            marginTop: '4px',
            marginBottom: '92px',
            boxShadow: '0 2px 10px rgba(15,23,42,0.06)'
          }}>
            <img src={qrSrc} alt="Exhibition QR Code" style={{ width: '184px', height: '184px', display: 'block', borderRadius: '8px', background: '#fff', padding: '3px' }} />
          </div>
        )}

        {codeText && (
          <div style={{ marginTop: '4px', fontSize: '24px', fontWeight: 900, fontFamily: 'var(--font-mono)', color: category ? theme.start : '#1e3a8a' }}>
            {codeText}
          </div>
        )}

        {children && <div style={{ marginTop: '4px' }}>{children}</div>}
      </div>

      {/* Slim 2-Logo Micro Footer: Spoorthy + Powered by Spandana */}
      <div style={{
        position: 'relative',
        zIndex: 1,
        background: 'rgba(255,255,255,0.84)',
        borderTop: '1px solid #e2e8f0',
        padding: '8px 16px',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: '10px',
        flexWrap: 'wrap'
      }}>
        <div style={{ display: 'flex', alignItems: 'center' }}>
          <img
            src={branding.partnerLogo || '/exhibition/spoorthy-logo.png'}
            alt="Spoorthy Integrated Solutions"
            style={{ height: '25px', maxWidth: '120px', objectFit: 'contain' }}
          />
        </div>
        <div style={{ fontSize: '8.5px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.8px' }}>
          Powered by
        </div>
        <div style={{ display: 'flex', alignItems: 'center' }}>
          <img src={spLogo} alt="Spandana Innovative Technologies" style={{ height: '26px', maxWidth: '130px', objectFit: 'contain' }} />
        </div>
      </div>
    </div>
  );
}
