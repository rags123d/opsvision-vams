import React, { useEffect, useRef, useState } from 'react';
import { tx } from './exhibitionI18nVoice.js';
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
 * Visiting Card OCR bar: supports live camera snapshot (cropped to alignment box)
 * and image file upload, extracting Name, Mobile, Email, Company, Designation,
 * District & Taluk via Tesseract.js, plus quick line-assign and Clear controls.
 */
export function VisitingCardOcrBar({ lang = 'en', onFill, onClear, fontFamily }) {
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

  const clearOcr = () => {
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
    // Pre-warm Tesseract worker while volunteer aligns the card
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
      if (!text) {
        setError(tx(lang, 'cardOcrEmpty'));
        return;
      }
      if (keys.length === 0) {
        setShowRaw(true);
        setError(tx(lang, 'cardOcrEmpty'));
        return;
      }
      onFill?.(fields, text);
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

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    stopCamera();
    await runOcr(file);
  };

  const assignLine = (field, lineText) => {
    let val = lineText;
    if (field === 'mobile') {
      const digits = lineText.replace(/\D/g, '');
      val = digits.length >= 10 ? digits.slice(-10) : digits;
    }
    if (!val) return;
    onFill?.({ [field]: val }, rawText);
  };

  const hasOcrState = Boolean(summary || error || rawText);

  return (
    <div style={{
      background: 'rgba(238, 242, 255, 0.72)',
      border: '1px solid #cbd5e1',
      borderRadius: '10px',
      padding: '9px 12px',
      fontFamily
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
        <div style={{ minWidth: '160px' }}>
          <div style={{ fontSize: '12px', fontWeight: 700, color: '#0f172a' }}>🪪 {tx(lang, 'cardOcrTitle')}</div>
          <div style={{ fontSize: '11px', color: '#475569' }}>{tx(lang, 'cardOcrHint')}</div>
        </div>
        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
          {!cameraOpen ? (
            <button
              type="button"
              disabled={scanning}
              className="btn-primary"
              style={{ fontSize: '11.5px', padding: '5px 11px', background: '#4f46e5', fontFamily }}
              onClick={openCamera}
            >
              {tx(lang, 'cardOcrCameraBtn')}
            </button>
          ) : (
            <button
              type="button"
              className="btn-secondary"
              style={{ fontSize: '11.5px', padding: '5px 10px', fontFamily }}
              onClick={stopCamera}
            >
              {tx(lang, 'cardOcrCancelBtn')}
            </button>
          )}
          <button
            type="button"
            disabled={scanning}
            className="btn-secondary"
            style={{ fontSize: '11.5px', padding: '5px 10px', fontFamily }}
            onClick={() => { warmVisitingCardOcr(); fileInputRef.current?.click(); }}
          >
            {tx(lang, 'cardOcrUploadBtn')}
          </button>
          {(hasOcrState || onClear) && (
            <button
              type="button"
              disabled={scanning}
              className="btn-secondary"
              title="Clear scanned values and reset"
              style={{ fontSize: '11.5px', padding: '5px 10px', color: '#b91c1c', borderColor: '#fecaca', background: '#fef2f2', fontFamily }}
              onClick={clearOcr}
            >
              {tx(lang, 'cardOcrClearBtn')}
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

      {cameraOpen && (
        <div style={{ marginTop: '10px', display: 'flex', flexDirection: 'column', gap: '8px', alignItems: 'flex-start' }}>
          <div style={{ position: 'relative', borderRadius: '12px', overflow: 'hidden', background: '#0f172a', border: '2px solid #4f46e5', width: '100%', maxWidth: '420px', aspectRatio: '16 / 10' }}>
            <video ref={videoRef} playsInline muted style={{ width: '100%', height: '100%', display: 'block', objectFit: 'cover' }} />
            <div style={{
              position: 'absolute', inset: '10% 7%', border: '2px dashed rgba(255,255,255,0.88)', borderRadius: '10px', pointerEvents: 'none'
            }} />
            <div style={{
              position: 'absolute', bottom: '6px', left: '10px', right: '10px', textAlign: 'center',
              background: 'rgba(15,23,42,0.78)', color: '#fff', fontSize: '10.5px', padding: '3px 8px', borderRadius: '999px'
            }}>
              Fill the dashed rectangle with the card (good light, no glare)
            </div>
          </div>
          <button
            type="button"
            disabled={scanning}
            className="btn-primary"
            style={{ fontSize: '12.5px', padding: '7px 14px', background: '#4f46e5', fontFamily }}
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
        <div style={{ marginTop: '6px', fontSize: '11.5px', fontWeight: 700, color: '#047857', display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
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
            Tap a button beside any scanned line to quickly assign it:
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
