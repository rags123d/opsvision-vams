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

export async function downloadBrandedQrPng({
  branding = {},
  qrSrc,
  category = '',
  badgeText = '',
  theme: customTheme = null,
  headline = '',
  subline = '',
  codeText = '',
  footerNote = '',
  filename = 'swagatham-expo-qr.png'
}) {
  if (!qrSrc) return;
  const theme = customTheme || getCategoryPassTheme(category);
  const resolvedBadge = badgeText || theme.label;

  const W = 800;
  const H = 1120;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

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

  // Top Centre Category-Colored Event Header Band
  const grad = ctx.createLinearGradient(23, 23, W - 23, 225);
  grad.addColorStop(0, theme.start);
  grad.addColorStop(1, theme.end);
  ctx.save();
  drawRoundRect(ctx, 23, 23, W - 46, 202, [20, 20, 0, 0]);
  ctx.clip();
  ctx.fillStyle = grad;
  ctx.fillRect(23, 23, W - 46, 202);
  ctx.restore();

  ctx.textAlign = 'center';

  // Category Pill Badge inside Top Header
  let curY = 58;
  if (resolvedBadge) {
    ctx.font = 'bold 14px sans-serif';
    const badgeW = Math.max(150, ctx.measureText(resolvedBadge).width + 40);
    drawRoundRect(ctx, (W - badgeW) / 2, 38, badgeW, 30, 15);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.fillText(resolvedBadge, W / 2, 58);
    curY = 100;
  }

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 27px sans-serif';
  let nextY = wrapCenterText(ctx, branding.eventName || 'First Circle Udyami Vokkaliga Expo 2027', W / 2, curY, W - 110, 33);

  ctx.font = 'bold 15px sans-serif';
  ctx.fillStyle = '#fef3c7';
  const datesLine = [branding.editionLabel, branding.startDate && branding.endDate ? `${branding.startDate} to ${branding.endDate}` : ''].filter(Boolean).join(' • ');
  if (datesLine) {
    ctx.fillText(datesLine, W / 2, nextY + 6);
    nextY += 24;
  }
  ctx.font = '14px sans-serif';
  ctx.fillStyle = '#f1f5f9';
  if (branding.venue) {
    wrapCenterText(ctx, branding.venue, W / 2, nextY + 4, W - 120, 20);
  }

  // Category accent ribbon directly under header
  ctx.fillStyle = theme.ring;
  ctx.fillRect(23, 225, W - 46, 6);

  // Load Logos + QR
  const spandanaSrc = branding.spandanaLogo === '/exhibition/spandana-logo.png'
    ? '/exhibition/spandana-logo-blue.png'
    : (branding.spandanaLogo || '/exhibition/spandana-logo-blue.png');

  const [orgImg, qrImg, swImg, spImg] = await Promise.all([
    loadImg(branding.organizerLogo || '/exhibition/first-circle-logo.png'),
    loadImg(qrSrc),
    loadImg(branding.swagathamLogo || '/logo.png'),
    loadImg(spandanaSrc)
  ]);

  // Prominent Organizer Logo (First Circle)
  if (orgImg) {
    drawContain(ctx, orgImg, W / 2, 248, 410, 108);
  } else {
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText(branding.organizerName || 'First Circle', W / 2, 308);
  }

  // Headline & Category-colored Subline
  if (headline) {
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText(headline, W / 2, 392);
  }
  if (subline) {
    ctx.fillStyle = theme.accent;
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText(subline, W / 2, 424);
  }

  // Category-Colored QR Halo Box
  const qrSize = 344;
  const qrX = (W - qrSize) / 2;
  const qrY = 450;
  drawRoundRect(ctx, qrX - 24, qrY - 24, qrSize + 48, qrSize + 48, 22);
  ctx.fillStyle = theme.tintBg;
  ctx.fill();
  ctx.strokeStyle = theme.ring;
  ctx.lineWidth = 4;
  ctx.stroke();

  drawRoundRect(ctx, qrX - 12, qrY - 12, qrSize + 24, qrSize + 24, 14);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.strokeStyle = theme.accent;
  ctx.lineWidth = 3;
  ctx.stroke();

  if (qrImg) ctx.drawImage(qrImg, qrX, qrY, qrSize, qrSize);

  // Express / Group / Stall Code pill
  if (codeText) {
    drawRoundRect(ctx, 85, 836, W - 170, 58, 14);
    ctx.fillStyle = theme.tintBg;
    ctx.fill();
    ctx.strokeStyle = theme.ring;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = theme.start;
    ctx.font = 'bold 30px monospace';
    ctx.fillText(codeText, W / 2, 875);
  }
  if (footerNote) {
    ctx.fillStyle = '#475569';
    ctx.font = '15px sans-serif';
    wrapCenterText(ctx, footerNote, W / 2, 922, W - 120, 22);
  }

  // Bottom Footer: Swagatham Logo + Powered by + Blue Spandana Logo
  ctx.save();
  drawRoundRect(ctx, 23, H - 146, W - 46, 123, [0, 0, 20, 20]);
  ctx.clip();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(23, H - 146, W - 46, 123);
  ctx.restore();

  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(23, H - 146);
  ctx.lineTo(W - 23, H - 146);
  ctx.stroke();

  if (swImg) drawContain(ctx, swImg, 165, H - 132, 210, 92);
  ctx.fillStyle = '#64748b';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText('POWERED BY', W / 2 - 18, H - 80);
  if (spImg) drawContain(ctx, spImg, W - 185, H - 134, 260, 96);

  const a = document.createElement('a');
  a.href = canvas.toDataURL('image/png');
  a.download = filename;
  a.click();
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

  const resolvedAccent = accentColor || theme.accent;
  const resolvedGradient = headerGradient || (category ? theme.gradient : 'linear-gradient(135deg, #0f766e 0%, #1e3a8a 100%)');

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
      {/* Event Name at Top Centre */}
      <div style={{
        background: resolvedGradient,
        color: '#ffffff',
        padding: '16px 18px',
        textAlign: 'center'
      }}>
        {(badgeText || category) && (
          <div style={{
            display: 'inline-block',
            background: 'rgba(255,255,255,0.22)',
            border: '1px solid rgba(255,255,255,0.4)',
            padding: '3px 12px',
            borderRadius: '999px',
            fontSize: '10.5px',
            fontWeight: 800,
            letterSpacing: '0.8px',
            marginBottom: '6px'
          }}>
            {badgeText || theme.label}
          </div>
        )}
        <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 900, lineHeight: 1.25 }}>
          {branding.eventName || 'First Circle Udyami Vokkaliga Expo 2027'}
        </h3>
        {(branding.editionLabel || branding.startDate) && (
          <div style={{ fontSize: '12px', fontWeight: 700, color: '#fde68a', marginTop: '4px' }}>
            {[branding.editionLabel, branding.startDate && branding.endDate ? `${branding.startDate} to ${branding.endDate}` : ''].filter(Boolean).join(' • ')}
          </div>
        )}
        {branding.venue && (
          <div style={{ fontSize: '11px', opacity: 0.94, marginTop: '3px' }}>
            📍 {branding.venue}
          </div>
        )}
      </div>

      {/* Prominent Organizer Logo (First Circle) */}
      <div style={{ padding: '16px 18px 10px' }}>
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '10px' }}>
          <img
            src={orgLogo}
            alt={branding.organizerName || 'First Circle'}
            style={{ maxHeight: '72px', maxWidth: '280px', objectFit: 'contain' }}
          />
        </div>

        {headline && <h2 style={{ margin: '4px 0 2px', fontSize: '20px', fontWeight: 800, color: '#0f172a' }}>{headline}</h2>}
        {subline && <div style={{ fontSize: '13px', fontWeight: 600, color: category ? resolvedAccent : '#475569', marginBottom: '10px' }}>{subline}</div>}

        {qrSrc && (
          <div style={{
            display: 'inline-block',
            padding: '12px',
            background: category ? theme.tintBg : '#ffffff',
            borderRadius: '14px',
            border: `2.5px solid ${resolvedAccent}`,
            marginTop: '4px'
          }}>
            <img src={qrSrc} alt="Exhibition QR Code" style={{ width: '215px', height: '215px', display: 'block', borderRadius: '8px', background: '#fff', padding: '4px' }} />
          </div>
        )}

        {codeText && (
          <div style={{ marginTop: '10px', fontSize: '24px', fontWeight: 900, fontFamily: 'var(--font-mono)', color: category ? theme.start : '#1e3a8a' }}>
            {codeText}
          </div>
        )}

        {children && <div style={{ marginTop: '10px' }}>{children}</div>}
      </div>

      {/* Bottom Branding: Swagatham Logo & Blue Spandana Logo */}
      <div style={{
        background: '#ffffff',
        borderTop: '1px solid #e2e8f0',
        padding: '12px 18px',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: '12px',
        flexWrap: 'wrap'
      }}>
        <div style={{ display: 'flex', alignItems: 'center' }}>
          <img src={swLogo} alt="Swagatham" style={{ height: '48px', maxWidth: '150px', objectFit: 'contain' }} />
        </div>
        <div style={{ fontSize: '10px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.8px' }}>
          Powered by
        </div>
        <div style={{ display: 'flex', alignItems: 'center' }}>
          <img src={spLogo} alt="Spandana Innovative Technologies" style={{ height: '50px', maxWidth: '195px', objectFit: 'contain' }} />
        </div>
      </div>
    </div>
  );
}
