import React, { useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import { tx } from './exhibitionI18nVoice.js';
import { exApi } from './exhibitionApi.js';
import { scanVisitingCardOcr, warmVisitingCardOcr } from './visitingCardOcr.js';

export function ClearBtn({ onClick, visible, title = 'Clear field' }) {
  if (!visible) return null;
  return (
    <button
      type="button"
      className="btn-secondary"
      title={title}
      onClick={onClick}
      style={{ padding: '0 8px', flexShrink: 0, color: '#64748b', fontSize: '13px', fontWeight: 700 }}
    >
      ✕
    </button>
  );
}

/**
 * Compact 1-row Quick-Fill toolbar combining Voice-Fill and Visiting Card OCR
 * with concise icon buttons and full descriptions on mouseover tooltips.
 */
export function QuickFillBar({
  lang = 'en',
  voice = null,
  voiceNotice = '',
  onSelectAltName = null,
  onCardFill,
  onClear,
  fontFamily
}) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const fileInputRef = useRef(null);

  const [cameraOpen, setCameraOpen] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');
  const [summary, setSummary] = useState('');
  const [rawText, setRawText] = useState('');
  const [ocrLines, setOcrLines] = useState([]);
  const [showRaw, setShowRaw] = useState(false);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop());
      streamRef.current = null;
    }
    setCameraOpen(false);
  };

  useEffect(() => () => stopCamera(), []);

  const clearAll = () => {
    setError('');
    setSummary('');
    setRawText('');
    setOcrLines([]);
    setShowRaw(false);
    onClear?.();
  };

  const openCamera = async () => {
    setError('');
    setSummary('');
    warmVisitingCardOcr();
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      fileInputRef.current?.click();
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 800 } }
      });
      streamRef.current = stream;
      setCameraOpen(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      }, 80);
    } catch (err) {
      setError('Camera unavailable: ' + err.message);
      setCameraOpen(false);
    }
  };

  const runOcr = async (source) => {
    setScanning(true);
    setProgress(5);
    setError('');
    setSummary('');
    setRawText('');
    setOcrLines([]);
    setShowRaw(false);
    try {
      const { rawText: text, fields, lines } = await scanVisitingCardOcr(source, p => setProgress(p));
      setRawText(text);
      setOcrLines(lines || []);
      const keys = Object.keys(fields);
      if (!text || keys.length === 0) {
        if (text) setShowRaw(true);
        setError(tx(lang, 'cardOcrEmpty'));
        return;
      }
      onCardFill?.(fields, text);
      setSummary(`${tx(lang, 'cardOcrOk')} (${keys.join(', ')})`);
    } catch (err) {
      setError('OCR error: ' + (err.message || 'Could not read visiting card'));
    } finally {
      setScanning(false);
      setProgress(0);
    }
  };

  const captureFromVideo = async () => {
    if (!videoRef.current || videoRef.current.readyState < 2) return;
    await runOcr(videoRef.current);
    stopCamera();
  };

  const tryDecodeQrFromFile = async (file) => {
    try {
      const url = URL.createObjectURL(file);
      const img = await new Promise((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = reject;
        el.src = url;
      });
      URL.revokeObjectURL(url);
      const maxDim = 900;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height, 1));
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, w, h);
      const imgData = ctx.getImageData(0, 0, w, h);
      const qr = jsQR(imgData.data, w, h, { inversionAttempts: 'attemptBoth' });
      return qr?.data || null;
    } catch {
      return null;
    }
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    stopCamera();
    if (!file.type || !file.type.startsWith('image/')) {
      setError('Only image files (JPG, PNG, WebP) are allowed. PDF, Excel, and other formats are not supported.');
      return;
    }
    // Check if image contains a known exhibition pass QR before falling back to visiting card OCR
    const qrRaw = await tryDecodeQrFromFile(file);
    if (qrRaw) {
      let token = '';
      if (qrRaw.includes('exhibitionPass=')) {
        try { token = new URL(qrRaw).searchParams.get('exhibitionPass') || ''; } catch {}
      } else if (/^EXPASS-/i.test(qrRaw.trim())) {
        token = qrRaw.trim();
      } else if (qrRaw.trim().startsWith('{')) {
        try {
          const parsed = JSON.parse(qrRaw);
          if (parsed.t === 'SWAGATHAM_EX' && parsed.p) token = parsed.p;
        } catch {}
      }
      if (token) {
        try {
          const passData = await exApi(`/public/pass/${encodeURIComponent(token)}`);
          const v = passData?.visitor;
          if (v && !v.dpdpErased) {
            const patch = {};
            if (v.name) patch.name = v.name;
            if (v.company) patch.company = v.company;
            if (v.designation) patch.designation = v.designation;
            if (v.district) patch.district = v.district;
            if (v.taluk) patch.taluk = v.taluk;
            if (v.category) patch.category = v.category;
            if (v.mobile) patch.mobile = v.mobile;
            if (v.email) patch.email = v.email;
            onCardFill?.(patch, qrRaw);
            setSummary(`Loaded visitor details from QR (${v.expressCode})`);
            return;
          }
          setError('This QR pass has been erased under DPDP Act.');
          return;
        } catch {
          setError('Invalid or unknown exhibition pass QR code.');
          return;
        }
      }
      setError('Invalid QR: This QR code is not a valid exhibition visitor pass.');
      return;
    }
    await runOcr(file);
  };

  const assignLine = (field, lineText) => {
    let val = lineText;
    if (field === 'mobile') {
      const digits = lineText.replace(/\D/g, '');
      val = digits.length >= 10 ? digits.slice(-10) : digits;
    }
    if (!val) return;
    onCardFill?.({ [field]: val }, rawText);
  };

  return (
    <div style={{
      background: 'rgba(241, 245, 249, 0.78)',
      border: '1px solid #cbd5e1',
      borderRadius: '10px',
      padding: '7px 10px',
      fontFamily
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
        <span
          title={`${tx(lang, 'voiceBarHint')} | ${tx(lang, 'cardOcrHint')}`}
          style={{ fontSize: '11.5px', fontWeight: 700, color: '#334155', display: 'inline-flex', alignItems: 'center', gap: '4px', cursor: 'help' }}
        >
          ⚡ {lang === 'kn' ? 'ತ್ವರಿತ ತುಂಬುವಿಕೆ' : 'Quick Fill'}
        </span>

        <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap', alignItems: 'center' }}>
          {voice && (
            voice.listeningField === 'ALL' ? (
              <button
                type="button"
                className="btn-secondary"
                title="Stop voice input"
                style={{ background: '#fee2e2', color: '#b91c1c', borderColor: '#fca5a5', fontSize: '11.5px', padding: '4px 9px', fontFamily }}
                onClick={voice.stopListening}
              >
                ⏹ {lang === 'kn' ? 'ನಿಲ್ಲಿಸಿ' : 'Stop'}
              </button>
            ) : (
              <button
                type="button"
                className="btn-primary"
                title={tx(lang, 'voiceBarHint')}
                style={{ fontSize: '11.5px', padding: '4px 9px', background: '#059669', fontFamily }}
                onClick={() => voice.startListening('ALL')}
              >
                🎙️ {lang === 'kn' ? 'ಮಾತನಾಡಿ' : 'Speak'}
              </button>
            )
          )}

          {!cameraOpen ? (
            <button
              type="button"
              disabled={scanning}
              className="btn-primary"
              title="Scan Visiting Card (Camera OCR) — snap card to auto-fill Name, Mobile, Company, Role & District"
              style={{ fontSize: '11.5px', padding: '4px 9px', background: '#4f46e5', fontFamily }}
              onClick={openCamera}
            >
              📷 {lang === 'kn' ? 'ಕಾರ್ಡ್' : 'Card'}
            </button>
          ) : (
            <button
              type="button"
              className="btn-secondary"
              title="Close camera"
              style={{ fontSize: '11.5px', padding: '4px 9px', fontFamily }}
              onClick={stopCamera}
            >
              ✕
            </button>
          )}

          <button
            type="button"
            disabled={scanning}
            className="btn-secondary"
            title="Upload Visiting / Business Card or Pass QR Image (JPG/PNG; gov IDs like PAN/DL are not stored for DPDP compliance)"
            style={{ fontSize: '11.5px', padding: '4px 9px', fontFamily }}
            onClick={() => { warmVisitingCardOcr(); fileInputRef.current?.click(); }}
          >
            🖼️ {lang === 'kn' ? 'ಫೋಟೋ' : 'Photo'}
          </button>

          {onClear && (
            <button
              type="button"
              disabled={scanning}
              className="btn-secondary"
              title="Clear filled details"
              style={{ fontSize: '11.5px', padding: '4px 8px', color: '#b91c1c', borderColor: '#fecaca', background: '#fef2f2', fontFamily }}
              onClick={clearAll}
            >
              🗑️
            </button>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            style={{ display: 'none' }}
            onChange={handleFileChange}
          />
        </div>
      </div>

      {/* Live Feedback Areas (only shown when active) */}
      {voice?.listeningField && (
        <div style={{ marginTop: '6px', fontSize: '11.5px', fontWeight: 700, color: '#dc2626' }}>
          ● {tx(lang, 'voiceListening')} {voice.transcript ? `— "${voice.transcript}"` : ''}
        </div>
      )}
      {voice?.voiceError && <div style={{ marginTop: '5px', fontSize: '11px', color: '#b45309' }}>{voice.voiceError}</div>}
      {voiceNotice && !voice?.listeningField && (
        <div style={{ marginTop: '5px', fontSize: '11px', fontWeight: 700, color: '#047857', display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
          <span>✅ {voiceNotice}</span>
          {onSelectAltName && voice?.altNames?.length > 0 && (
            <span style={{ color: '#475569', fontWeight: 400 }}>
              Alt:
              {voice.altNames.map(alt => (
                <button
                  key={alt}
                  type="button"
                  onClick={() => onSelectAltName(alt)}
                  style={{ marginLeft: '4px', background: '#fff', border: '1px solid #cbd5e1', borderRadius: '999px', padding: '1px 8px', fontSize: '11px', cursor: 'pointer', color: '#0f172a', fontFamily }}
                >
                  {alt}
                </button>
              ))}
            </span>
          )}
        </div>
      )}

      {cameraOpen && (
        <div style={{ marginTop: '8px', display: 'flex', flexDirection: 'column', gap: '7px', alignItems: 'flex-start' }}>
          <div style={{ position: 'relative', borderRadius: '12px', overflow: 'hidden', background: '#0f172a', border: '2px solid #4f46e5', width: '100%', maxWidth: '420px', aspectRatio: '16 / 10' }}>
            <video ref={videoRef} playsInline muted style={{ width: '100%', height: '100%', display: 'block', objectFit: 'cover' }} />
            <div style={{
              position: 'absolute', inset: '10% 7%', border: '2px dashed rgba(255,255,255,0.88)', borderRadius: '10px', pointerEvents: 'none'
            }} />
          </div>
          <button
            type="button"
            disabled={scanning}
            className="btn-primary"
            style={{ fontSize: '12px', padding: '6px 12px', background: '#4f46e5', fontFamily }}
            onClick={captureFromVideo}
          >
            {scanning ? `${tx(lang, 'cardOcrScanning')} ${progress}%` : tx(lang, 'cardOcrCaptureBtn')}
          </button>
        </div>
      )}

      {scanning && !cameraOpen && (
        <div style={{ marginTop: '6px', fontSize: '11.5px', fontWeight: 700, color: '#4338ca' }}>
          ⏳ {tx(lang, 'cardOcrScanning')} {progress}%
        </div>
      )}

      {error && (
        <div style={{ marginTop: '6px', fontSize: '11.5px', color: '#b45309', fontWeight: 600 }}>
          ⚠️ {error}
        </div>
      )}

      {summary && (
        <div style={{ marginTop: '6px', fontSize: '11px', fontWeight: 700, color: '#047857', display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <span>✅ {summary}</span>
          {rawText && (
            <button
              type="button"
              onClick={() => setShowRaw(s => !s)}
              style={{ background: 'none', border: 'none', padding: 0, color: '#4338ca', textDecoration: 'underline', cursor: 'pointer', fontSize: '11px', fontFamily }}
            >
              {showRaw ? 'Hide' : tx(lang, 'cardOcrShowRaw')}
            </button>
          )}
        </div>
      )}

      {showRaw && ocrLines.length > 0 && (
        <div style={{
          marginTop: '6px', padding: '8px', borderRadius: '8px',
          background: 'rgba(255,255,255,0.92)', border: '1px solid #cbd5e1',
          fontSize: '11px', color: '#334155', maxHeight: '165px', overflowY: 'auto',
          display: 'flex', flexDirection: 'column', gap: '4px'
        }}>
          <div style={{ fontWeight: 700, color: '#475569', fontSize: '10.5px' }}>
            Tap a button beside any scanned line to assign it:
          </div>
          {ocrLines.map((line, idx) => (
            <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', padding: '3px 0', borderBottom: '1px dashed #e2e8f0' }}>
              <span style={{ wordBreak: 'break-word', flex: 1 }}>{line}</span>
              <span style={{ display: 'flex', gap: '3px', flexShrink: 0 }}>
                {[
                  { k: 'name', label: 'Name' },
                  { k: 'mobile', label: 'Mob' },
                  { k: 'company', label: 'Co' },
                  { k: 'designation', label: 'Role' }
                ].map(btn => (
                  <button
                    key={btn.k}
                    type="button"
                    onClick={() => assignLine(btn.k, line)}
                    style={{
                      background: '#eef2ff', border: '1px solid #c7d2fe', borderRadius: '4px',
                      padding: '1px 5px', fontSize: '10px', fontWeight: 700, color: '#3730a3', cursor: 'pointer', fontFamily
                    }}
                  >
                    {btn.label}
                  </button>
                ))}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// Backwards-compatible alias if imported directly
export const VisitingCardOcrBar = QuickFillBar;
