import React from 'react';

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
  headline = '',
  subline = '',
  codeText = '',
  footerNote = '',
  filename = 'swagatham-expo-qr.png'
}) {
  if (!qrSrc) return;
  const W = 800;
  const H = 1080;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // Background
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(24, 24, W - 48, H - 48);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 3;
  ctx.strokeRect(24, 24, W - 48, H - 48);

  // Top Centre Event Header Band
  const grad = ctx.createLinearGradient(24, 24, W - 24, 180);
  grad.addColorStop(0, '#0f766e');
  grad.addColorStop(1, '#1e3a8a');
  ctx.fillStyle = grad;
  ctx.fillRect(24, 24, W - 48, 175);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 28px sans-serif';
  let nextY = wrapCenterText(ctx, branding.eventName || 'First Circle Udyami Vokkaliga Expo 2027', W / 2, 72, W - 110, 34);

  ctx.font = 'bold 16px sans-serif';
  ctx.fillStyle = '#fde68a';
  const datesLine = [branding.editionLabel, branding.startDate && branding.endDate ? `${branding.startDate} to ${branding.endDate}` : ''].filter(Boolean).join(' • ');
  if (datesLine) {
    ctx.fillText(datesLine, W / 2, nextY + 6);
    nextY += 26;
  }
  ctx.font = '14px sans-serif';
  ctx.fillStyle = '#e2e8f0';
  if (branding.venue) {
    wrapCenterText(ctx, branding.venue, W / 2, nextY + 4, W - 120, 20);
  }

  // Load Logos + QR
  const [orgImg, qrImg, swImg, spImg] = await Promise.all([
    loadImg(branding.organizerLogo || '/exhibition/first-circle-logo.png'),
    loadImg(qrSrc),
    loadImg(branding.swagathamLogo || '/logo.png'),
    loadImg(branding.spandanaLogo || '/exhibition/spandana-logo.png')
  ]);

  // Prominent Organizer Logo (First Circle)
  if (orgImg) {
    drawContain(ctx, orgImg, W / 2, 222, 420, 115);
  } else {
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText(branding.organizerName || 'First Circle', W / 2, 290);
  }

  // Headline & Subline
  if (headline) {
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText(headline, W / 2, 378);
  }
  if (subline) {
    ctx.fillStyle = '#475569';
    ctx.font = '18px sans-serif';
    ctx.fillText(subline, W / 2, 410);
  }

  // QR Frame
  const qrSize = 350;
  const qrX = (W - qrSize) / 2;
  const qrY = 435;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(qrX - 16, qrY - 16, qrSize + 32, qrSize + 32);
  ctx.strokeStyle = '#0f766e';
  ctx.lineWidth = 4;
  ctx.strokeRect(qrX - 16, qrY - 16, qrSize + 32, qrSize + 32);
  if (qrImg) ctx.drawImage(qrImg, qrX, qrY, qrSize, qrSize);

  // Express / Group / Stall Code
  if (codeText) {
    ctx.fillStyle = '#1e3a8a';
    ctx.font = 'bold 34px monospace';
    ctx.fillText(codeText, W / 2, 845);
  }
  if (footerNote) {
    ctx.fillStyle = '#64748b';
    ctx.font = '15px sans-serif';
    wrapCenterText(ctx, footerNote, W / 2, 882, W - 120, 22);
  }

  // Bottom Footer: Swagatham Logo + Powered by + Spandana Logo
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(24, H - 144, W - 48, 120);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(24, H - 144);
  ctx.lineTo(W - 24, H - 144);
  ctx.stroke();

  if (swImg) drawContain(ctx, swImg, 165, H - 130, 210, 92);
  ctx.fillStyle = '#64748b';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText('POWERED BY', W / 2 - 20, H - 80);
  if (spImg) drawContain(ctx, spImg, W - 185, H - 132, 260, 96);

  const a = document.createElement('a');
  a.href = canvas.toDataURL('image/png');
  a.download = filename;
  a.click();
}

export function BrandedQrCard({
  branding = {},
  qrSrc,
  badgeText = '',
  headline = '',
  subline = '',
  codeText = '',
  children = null,
  accentColor = '#0f766e'
}) {
  const orgLogo = branding.organizerLogo || '/exhibition/first-circle-logo.png';
  const swLogo = branding.swagathamLogo || '/logo.png';
  const spLogo = branding.spandanaLogo || '/exhibition/spandana-logo.png';

  return (
    <div style={{
      background: '#ffffff',
      color: '#0f172a',
      borderRadius: '18px',
      border: `2px solid ${accentColor}`,
      overflow: 'hidden',
      boxShadow: 'var(--shadow-lg)',
      textAlign: 'center'
    }}>
      {/* Event Name at Top Centre */}
      <div style={{
        background: 'linear-gradient(135deg, #0f766e 0%, #1e3a8a 100%)',
        color: '#ffffff',
        padding: '16px 18px',
        textAlign: 'center'
      }}>
        {badgeText && (
          <div style={{
            display: 'inline-block',
            background: 'rgba(255,255,255,0.2)',
            padding: '3px 12px',
            borderRadius: '999px',
            fontSize: '10px',
            fontWeight: 800,
            letterSpacing: '0.8px',
            marginBottom: '6px'
          }}>
            {badgeText}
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
          <div style={{ fontSize: '11px', opacity: 0.92, marginTop: '3px' }}>
            📍 {branding.venue}
          </div>
        )}
      </div>

      {/* Prominent Organizer Logo (First Circle) */}
      <div style={{ padding: '16px 18px 8px' }}>
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '10px' }}>
          <img
            src={orgLogo}
            alt={branding.organizerName || 'First Circle'}
            style={{ maxHeight: '72px', maxWidth: '280px', objectFit: 'contain' }}
          />
        </div>

        {headline && <h2 style={{ margin: '4px 0 2px', fontSize: '20px', fontWeight: 800, color: '#0f172a' }}>{headline}</h2>}
        {subline && <div style={{ fontSize: '13px', color: '#475569', marginBottom: '10px' }}>{subline}</div>}

        {qrSrc && (
          <div style={{
            display: 'inline-block',
            padding: '12px',
            background: '#ffffff',
            borderRadius: '14px',
            border: `2.5px solid ${accentColor}`,
            marginTop: '4px'
          }}>
            <img src={qrSrc} alt="Exhibition QR Code" style={{ width: '215px', height: '215px', display: 'block' }} />
          </div>
        )}

        {codeText && (
          <div style={{ marginTop: '10px', fontSize: '24px', fontWeight: 900, fontFamily: 'var(--font-mono)', color: '#1e3a8a' }}>
            {codeText}
          </div>
        )}

        {children && <div style={{ marginTop: '10px' }}>{children}</div>}
      </div>

      {/* Bottom Branding: Swagatham Logo & Spandana Logo */}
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
          <img src={spLogo} alt="Powered by" style={{ height: '52px', maxWidth: '195px', objectFit: 'contain' }} />
        </div>
      </div>
    </div>
  );
}
