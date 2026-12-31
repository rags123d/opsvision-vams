import React, { useEffect, useRef, useState } from 'react';
import { KARNATAKA_DISTRICTS, KARNATAKA_DISTRICT_MAP } from './karnatakaDistricts.js';
import { tx } from './exhibitionI18nVoice.js';

const OTHER_OPTION = '__OTHER__';

/**
 * Shared cascading Karnataka District & Taluk dropdown fields with "Other" free-text fallback.
 */
export function DistrictTalukFields({
  lang = 'en',
  district = '',
  taluk = '',
  onChangeDistrict,
  onChangeTaluk,
  labelStyle,
  inputStyle,
  showDistrict = true,
  showTaluk = true,
  hasDistrictField = true,
  requireDistrict = false,
  requireTaluk = false
}) {
  const [customDistrictMode, setCustomDistrictMode] = useState(() => Boolean(district && !KARNATAKA_DISTRICT_MAP[district]));
  const [customTalukMode, setCustomTalukMode] = useState(() => Boolean(taluk && !(KARNATAKA_DISTRICT_MAP[district]?.taluks || []).includes(taluk)));

  const prevDistrictRef = useRef(district);
  const prevTalukRef = useRef(taluk);

  useEffect(() => {
    const prev = prevDistrictRef.current;
    prevDistrictRef.current = district;
    if (district && !KARNATAKA_DISTRICT_MAP[district]) {
      setCustomDistrictMode(true);
    } else if (KARNATAKA_DISTRICT_MAP[district]) {
      setCustomDistrictMode(false);
    } else if (prev && !district) {
      setCustomDistrictMode(false);
    }
  }, [district]);

  useEffect(() => {
    const prev = prevTalukRef.current;
    prevTalukRef.current = taluk;
    const knownTaluks = KARNATAKA_DISTRICT_MAP[district]?.taluks || [];
    if (taluk && !knownTaluks.includes(taluk)) {
      setCustomTalukMode(true);
    } else if (knownTaluks.includes(taluk)) {
      setCustomTalukMode(false);
    } else if (prev && !taluk) {
      setCustomTalukMode(false);
    }
  }, [taluk, district]);

  const districtEntry = KARNATAKA_DISTRICT_MAP[district];
  const talukOptions = districtEntry?.taluks || [];

  const handleDistrictSelect = (val) => {
    if (val === OTHER_OPTION) {
      setCustomDistrictMode(true);
      setCustomTalukMode(true);
      onChangeDistrict('');
      onChangeTaluk('');
      return;
    }
    setCustomDistrictMode(false);
    onChangeDistrict(val);
    const nextTaluks = KARNATAKA_DISTRICT_MAP[val]?.taluks || [];
    if (taluk && !nextTaluks.includes(taluk)) {
      setCustomTalukMode(false);
      onChangeTaluk('');
    }
  };

  const handleTalukSelect = (val) => {
    if (val === OTHER_OPTION) {
      setCustomTalukMode(true);
      onChangeTaluk('');
      return;
    }
    setCustomTalukMode(false);
    onChangeTaluk(val);
  };

  const districtSelectValue = customDistrictMode ? OTHER_OPTION : (districtEntry ? district : '');
  const talukSelectValue = customTalukMode ? OTHER_OPTION : (talukOptions.includes(taluk) ? taluk : '');

  return (
    <>
      {showDistrict && (
        <div className="form-group">
          <label className="form-label" style={labelStyle}>
            {tx(lang, 'districtLabel')} {requireDistrict && <span className="req">*</span>}
          </label>
          <select
            required={requireDistrict}
            className="form-control"
            style={inputStyle}
            value={districtSelectValue}
            onChange={e => handleDistrictSelect(e.target.value)}
          >
            <option value="">{tx(lang, 'districtSelectPh')}</option>
            {KARNATAKA_DISTRICTS.map(d => (
              <option key={d.name} value={d.name}>
                {lang === 'kn' ? `${d.kn} (${d.name})` : d.name}
              </option>
            ))}
            <option value={OTHER_OPTION}>{tx(lang, 'districtOtherOpt')}</option>
          </select>
          {customDistrictMode && (
            <input
              required={requireDistrict}
              className="form-control"
              style={{ ...inputStyle, marginTop: '6px' }}
              placeholder={tx(lang, 'districtCustomPh')}
              value={district}
              onChange={e => onChangeDistrict(e.target.value)}
            />
          )}
        </div>
      )}

      {showTaluk && (
        <div className="form-group">
          <label className="form-label" style={labelStyle}>
            {tx(lang, 'talukLabel')} {requireTaluk && <span className="req">*</span>}
          </label>
          {(customDistrictMode || !hasDistrictField) ? (
            <input
              required={requireTaluk}
              className="form-control"
              style={inputStyle}
              placeholder={tx(lang, 'talukCustomPh')}
              value={taluk}
              onChange={e => onChangeTaluk(e.target.value)}
            />
          ) : (
            <>
              <select
                required={requireTaluk}
                className="form-control"
                style={inputStyle}
                value={talukSelectValue}
                onChange={e => handleTalukSelect(e.target.value)}
              >
                <option value="">
                  {districtEntry ? tx(lang, 'talukSelectPh') : tx(lang, 'talukSelectDistrictFirst')}
                </option>
                {talukOptions.map(t => (
                  <option key={t} value={t}>{t}</option>
                ))}
                <option value={OTHER_OPTION}>{tx(lang, 'talukOtherOpt')}</option>
              </select>
              {customTalukMode && (
                <input
                  required={requireTaluk}
                  className="form-control"
                  style={{ ...inputStyle, marginTop: '6px' }}
                  placeholder={tx(lang, 'talukCustomPh')}
                  value={taluk}
                  onChange={e => onChangeTaluk(e.target.value)}
                />
              )}
            </>
          )}
        </div>
      )}
    </>
  );
}
