import React, { useEffect, useRef, useState } from 'react';

export function QrScannerBox({ onScan, placeholder = 'Scan QR or enter Express Code (e.g. FC-4829) / 10-digit mobile', buttonLabel = 'Validate' }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const rafRef = useRef(null);
  const lastCodeRef = useRef({ code: '', time: 0 });

  const [cameraOn, setCameraOn] = useState(false);
  const [camError, setCamError] = useState('');
  const [manualInput, setManualInput] = useState('');
  const hasBarcodeDetector = typeof window !== 'undefined' && 'BarcodeDetector' in window;

  const stopCamera = () => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop());
      streamRef.current = null;
    }
    setCameraOn(false);
  };

  useEffect(() => () => stopCamera(), []);

  const startCamera = async () => {
    setCamError('');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCamError('Camera API unavailable in this browser context. Use Express Code / USB 2D scanner below.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }
      });
      streamRef.current = stream;
      setCameraOn(true);

      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
        if (hasBarcodeDetector) {
          const detector = new window.BarcodeDetector({ formats: ['qr_code'] });
          const scanLoop = async () => {
            if (!videoRef.current || !streamRef.current) return;
            if (videoRef.current.readyState >= 2) {
              try {
                const codes = await detector.detect(videoRef.current);
                if (codes && codes.length > 0) {
                  const val = codes[0].rawValue;
                  const now = Date.now();
                  if (val && (val !== lastCodeRef.current.code || now - lastCodeRef.current.time > 2500)) {
                    lastCodeRef.current = { code: val, time: now };
                    onScan(val);
                  }
                }
              } catch {}
            }
            rafRef.current = requestAnimationFrame(scanLoop);
          };
          rafRef.current = requestAnimationFrame(scanLoop);
        } else {
          setCamError('Live camera preview active. Your browser lacks native BarcodeDetector — use Chrome/Edge/Android Chrome for auto-QR decode, or enter Express Code below.');
        }
      }, 100);
    } catch (err) {
      setCamError('Camera permission denied or unavailable: ' + err.message);
      setCameraOn(false);
    }
  };

  const handleManualSubmit = (e) => {
    e.preventDefault();
    const val = manualInput.trim();
    if (!val) return;
    onScan(val);
    setManualInput('');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
      <form onSubmit={handleManualSubmit} style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
        <input
          className="form-control"
          style={{ flex: 1, minWidth: '220px', fontFamily: 'var(--font-mono)', fontSize: '14px' }}
          placeholder={placeholder}
          value={manualInput}
          onChange={e => setManualInput(e.target.value)}
        />
        <button type="submit" className="btn-primary">{buttonLabel}</button>
        {!cameraOn ? (
          <button type="button" className="btn-secondary" onClick={startCamera}>
            📷 Open Camera Scanner
          </button>
        ) : (
          <button type="button" className="btn-secondary" onClick={stopCamera} style={{ color: '#ef4444', borderColor: '#fecaca' }}>
            ⏹ Stop Camera
          </button>
        )}
      </form>

      {camError && (
        <div className="alert-box" style={{ background: 'var(--warning-light)', color: '#92400e', border: '1px solid var(--warning-border)', fontSize: '12px' }}>
          {camError}
        </div>
      )}

      {cameraOn && (
        <div style={{ position: 'relative', borderRadius: '14px', overflow: 'hidden', background: '#0f172a', border: '2px solid var(--primary)', maxWidth: '460px' }}>
          <video ref={videoRef} playsInline muted style={{ width: '100%', display: 'block', maxHeight: '280px', objectFit: 'cover' }} />
          <div style={{
            position: 'absolute', inset: '18%', border: '2px dashed rgba(255,255,255,0.75)', borderRadius: '12px', pointerEvents: 'none'
          }} />
          <div style={{
            position: 'absolute', bottom: '8px', left: '12px', right: '12px', textAlign: 'center',
            background: 'rgba(15,23,42,0.75)', color: '#fff', fontSize: '11px', padding: '4px 8px', borderRadius: '999px'
          }}>
            Point camera at visitor's Digital Smart Pass QR (Paperless)
          </div>
        </div>
      )}
    </div>
  );
}
