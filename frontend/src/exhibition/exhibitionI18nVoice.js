import { useCallback, useEffect, useRef, useState } from 'react';

export const EXPO_OFFICIAL_SCHEDULE = {
  helpline: '+91 63663 59991 • 79969 90500 • 79969 90600',
  mainStage: [
    {
      day: 'Day 1 • Jan 8',
      dayKn: 'ದಿನ 1 • ಜನವರಿ 8',
      sessions: [
        { time: '10:00am - 1:30pm', en: 'Grand Inauguration (CM & Ministers)', kn: 'ಭವ್ಯ ಉದ್ಘಾಟನಾ ಸಮಾರಂಭ & ರೈತರ ಮಾರುಕಟ್ಟೆ ಉದ್ಘಾಟನೆ' },
        { time: '2:00pm - 5:00pm', en: 'Kolar–Chikkaballapura & Mysore–Chamrajanagara Samavesha', kn: 'ಕೋಲಾರ–ಚಿಕ್ಕಬಳ್ಳಾಪುರ & ಮೈಸೂರು–ಚಾಮರಾಜನಗರ ಉದ್ಯಮಿ ಸಮಾವೇಶ' },
        { time: '5:00pm - 8:00pm', en: 'Media & Entertainment • Sandalwood Night', kn: 'ಮಾಧ್ಯಮ–ಮನರಂಜನೆ ಸಮಾವೇಶ • ಸ್ಯಾಂಡಲ್‌ವುಡ್ ಸಂಜೆ' }
      ]
    },
    {
      day: 'Day 2 • Jan 9',
      dayKn: 'ದಿನ 2 • ಜನವರಿ 9',
      sessions: [
        { time: '10:00am - 1:30pm', en: 'Modern Agriculture & Sustainable Practices • Mandya Samavesha', kn: 'ಆಧುನಿಕ ಕೃಷಿ ಸಮಾವೇಶ • ಮಂಡ್ಯ ಉದ್ಯಮಿ ಸಮಾವೇಶ' },
        { time: '2:00pm - 6:00pm', en: 'Food Sector • Shivamogga–Chikmagalur & Tumakuru Samavesha', kn: 'ಆಹಾರ ಉದ್ಯಮ • ಶಿವಮೊಗ್ಗ–ಚಿಕ್ಕಮಗಳೂರು & ತುಮಕೂರು ಸಮಾವೇಶ' },
        { time: '6:00pm - 8:00pm', en: 'Satsang with Sri Sri Sri Dr. Nirmalanandanatha Mahaswamiji', kn: 'ಪರಮಪೂಜ್ಯ ಶ್ರೀ ಡಾ. ನಿರ್ಮಲಾನಂದನಾಥ ಮಹಾಸ್ವಾಮೀಜಿಗಳೊಂದಿಗೆ ಸತ್ಸಂಗ' }
      ]
    },
    {
      day: 'Day 3 • Jan 10',
      dayKn: 'ದಿನ 3 • ಜನವರಿ 10',
      sessions: [
        { time: '9:30am - 2:30pm', en: 'Social Media • Bengaluru FC Circles • Social Entrepreneurship', kn: 'ಸಾಮಾಜಿಕ ಜಾಲತಾಣ • ಬೆಂಗಳೂರು ನಗರ ಎಫ್‌ಸಿ • ಸಮುದಾಯ ಸಂಘಟನೆ' },
        { time: '3:30pm - 6:00pm', en: 'Stall Felicitation & Valedictory Function', kn: 'ಎಫ್‌ಸಿ ಮಳಿಗೆಗಳ ಸನ್ಮಾನ & ಸಮಾರೋಪ ಸಮಾರಂಭ' }
      ]
    }
  ],
  businessStage: [
    {
      day: 'Day 1 • Jan 8',
      dayKn: 'ದಿನ 1 • ಜನವರಿ 8',
      sessions: [
        { time: '2:00pm - 5:00pm', en: 'Realty & Construction • TN, AP & Kerala Samavesha (Entry Free)', kn: 'ರಿಯಲ್ ಎಸ್ಟೇಟ್ & ನಿರ್ಮಾಣ • ದಕ್ಷಿಣ ರಾಜ್ಯಗಳ ಸಮಾವೇಶ (ಪ್ರವೇಶ ಉಚಿತ)' },
        { time: '5:00pm - 7:00pm', en: 'Kodagu–DK • Hassan • HR & Manpower (Reg. Mandatory)', kn: 'ಕೊಡಗು–ದ.ಕ • ಹಾಸನ • ಮಾನವ ಸಂಪನ್ಮೂಲ ಸಮಾವೇಶ (ನೋಂದಣಿ ಕಡ್ಡಾಯ)' }
      ]
    },
    {
      day: 'Day 2 • Jan 9',
      dayKn: 'ದಿನ 2 • ಜನವರಿ 9',
      sessions: [
        { time: '10:00am - 1:00pm', en: 'Hospitality Sector • Women Entrepreneurs (Entry Free)', kn: 'ಆತಿಥ್ಯ–ಹೋಟೆಲ್ • ಮಹಿಳಾ ಉದ್ಯಮಿಗಳ ಸಮಾವೇಶ (ಪ್ರವೇಶ ಉಚಿತ)' },
        { time: '2:00pm - 6:30pm', en: 'Education • MSME • Bureaucracy & Judges Meet (Reg. Mandatory)', kn: 'ಶಿಕ್ಷಣ • ಎಂಎಸ್‌ಎಂಇ • ಅಧಿಕಾರಿಗಳು & ನ್ಯಾಯಾಧೀಶರ ಸಂವಾದ (ನೋಂದಣಿ ಕಡ್ಡಾಯ)' }
      ]
    },
    {
      day: 'Day 3 • Jan 10',
      dayKn: 'ದಿನ 3 • ಜನವರಿ 10',
      sessions: [
        { time: '10:00am - 1:30pm', en: 'Doctors & Medical • Start-Ups & FC Angels (Entry Free)', kn: 'ವೈದ್ಯಕೀಯ ಕ್ಷೇತ್ರ • ಸ್ಟಾರ್ಟ್‌ಅಪ್ & ಎಫ್‌ಸಿ ಏಂಜಲ್ಸ್ (ಪ್ರವೇಶ ಉಚಿತ)' },
        { time: '2:00pm - 3:30pm', en: 'NRI Forum (Reg. Mandatory)', kn: 'ಅನಿವಾಸಿ ಭಾರತೀಯರ (NRI) ವೇದಿಕೆ (ನೋಂದಣಿ ಕಡ್ಡಾಯ)' }
      ]
    }
  ]
};

export const CATEGORY_LABELS_I18N = {
  GENERAL: { en: 'General Visitor', kn: 'ಸಾಮಾನ್ಯ ಸಂದರ್ಶಕ (General)' },
  FARMER: { en: 'Farmer / Agri', kn: 'ರೈತರು / ಕೃಷಿ (Farmer)' },
  TRADE_BUYER: { en: 'Trade Buyer', kn: 'ವ್ಯಾಪಾರ ಖರೀದಿದಾರ (Trade Buyer)' },
  DELEGATE: { en: 'Delegate', kn: 'ಪ್ರತಿನಿಧಿ (Delegate)' },
  SPEAKER: { en: 'Speaker', kn: 'ಭಾಷಣಕಾರ (Speaker)' },
  MEDIA: { en: 'Media / Press', kn: 'ಮಾಧ್ಯಮ / ಪತ್ರಿಕೆ (Media)' },
  VIP: { en: 'VIP Guest', kn: 'ವಿಐಪಿ ಅತಿಥಿ (VIP)' }
};

export const EXHIBITION_TEXT = {
  en: {
    langName: 'English',
    slogan: "Come Let's Grow, Let's Help Grow",
    welcomeTag: 'Entry Registration',
    venueDefault: 'Gate No. 4, Gayatri Grand & Gayatri Vriksha, Palace Grounds, Bengaluru',
    voiceBarHint: 'Tap & speak naturally: e.g. "Ramesh Gowda 9845012345 from Kaveri Agro"',
    datesDefault: '8–10 Jan 2027',
    portalHome: '← Home',
    walkInSubtitle: '⚡ Express Walk-In',
    preRegSubtitle: '5th Edition • Paperless Smart Pass',
    loadingEvent: 'Loading exhibition...',
    voiceBarTitle: 'Voice-Fill (Indian EN / ಕನ್ನಡ)',
    voiceListenBtn: '🎤 Speak All',
    voiceStopBtn: '⏹ Stop',
    voiceListening: 'Listening... Speak Name & 10-digit Mobile',
    voiceNotSupported: 'Voice input requires Chrome / Edge microphone permission.',
    voiceParsedOk: 'Filled from voice! Verify Name & Mobile.',
    cardOcrTitle: 'Visiting Card OCR',
    cardOcrHint: 'Snap or upload a business card to auto-fill details',
    cardOcrCameraBtn: '📷 Scan Card',
    cardOcrUploadBtn: '🖼️ Upload Image',
    cardOcrCaptureBtn: '📸 Capture & Read',
    cardOcrCancelBtn: '✕ Close',
    cardOcrScanning: 'Reading visiting card...',
    cardOcrOk: 'Card scanned! Verify filled details.',
    cardOcrEmpty: 'Could not detect clear text on the card. Try closer lighting or sharper photo.',
    cardOcrShowRaw: 'Raw OCR / Fix lines',
    cardOcrClearBtn: '🗑️ Clear',
    clearFormBtn: '↺ Clear Form',
    fullName: 'Full Name',
    fullNamePh: 'Full name (or tap 🎤)',
    mobileLabel: 'Mobile Number (10 digits)',
    mobilePh: 'XXXXXXXX',
    emailLabel: 'Email (Optional)',
    emailPh: 'name@company.com',
    categoryLabel: 'Category',
    companyLabel: 'Company / Organization',
    companyPh: 'Company / Agro / Business',
    designationLabel: 'Designation',
    designationPh: 'Role / Title',
    districtLabel: 'District',
    districtSelectPh: '-- Select District --',
    districtOtherOpt: 'Other (Outside Karnataka / NRI)',
    districtCustomPh: 'Enter District / State / Country',
    talukLabel: 'Taluk',
    talukSelectPh: '-- Select Taluk --',
    talukSelectDistrictFirst: '-- Select District first (or Other) --',
    talukOtherOpt: 'Other (Type manually)',
    talukCustomPh: 'Enter Taluk / City / Town',
    addOptionalBtn: '+ Optional: Category / Company / Designation / District',
    consentHeader: 'Terms, DPDP Notice & Consent Preferences',
    consentCompactPrefix: 'I agree to the',
    consentTermsLink: 'Terms & DPDP Privacy Policy',
    consentCompactSuffix: 'for paperless entry pass.',
    consentPrefsLink: 'Manage Optional Sharing',
    consentEntryPre: '[Required] Entry Registration:',
    consentEntryBody: 'I consent to {org} using my name, mobile & category to issue a digital pass and log gate entry.',
    consentExhibitorPre: '[Optional] Exhibitor Stall Sharing:',
    consentExhibitorBody: 'Allow sharing my contact details with stalls via my 4-digit PIN or Stall QR scan.',
    consentUpdatesPre: '[Optional] Future Expo Updates:',
    consentUpdatesBody: 'Receive upcoming event invitations from {org}.',
    submitGenerating: 'Generating Pass...',
    submitWalkIn: '⚡ Register & Get Entry Pass',
    submitPreReg: '🎟️ Generate Smart Pass',
    consentError: 'Please check the Terms & DPDP Privacy consent box to continue.',
    dpdpTitle: 'DPDP Privacy Policy',
    dpdpShow: 'Terms & Preferences',
    dpdpHide: 'Close',
    dpdpFiduciary: 'Fiduciary:',
    dpdpProcessor: 'Processor:',
    dpdpRetention: 'Retention:',
    dpdpDays: 'days',
    scheduleBtn: '📅 Expo 2027 Stage Schedule & Helpline',
    tabPass: '🎟️ Smart Pass',
    tabPrivacy: '🛡️ My DPDP Rights',
    tabGrievance: '📩 Privacy Help',
    welcomePassTitle: 'Welcome, {name}',
    vipEntryActive: '👑 VIP PRIORITY ENTRY ACTIVE',
    entryVerified: '✅ PAPERLESS ENTRY VERIFIED',
    entriesLabel: 'Entries',
    offlineBanner: 'Offline Cached Pass Active — QR & Express Code work even without venue internet.',
    expressEntryCode: 'EXPRESS ENTRY CODE',
    stallSharePin: 'STALL SHARE PIN (DPDP)',
    passValidNote: 'Valid across all 3 event days ({start} to {end}). No printing needed — show QR or Express Code {code} at gate.',
    savePngBtn: '⬇️ Save Colored Pass PNG',
    whatsappShareBtn: '💬 WhatsApp Pass',
    copyLinkBtn: '🔗 Copy Link',
    copiedBtn: '✅ Copied!',
    manageConsentTitle: '1. Manage Consent (DPDP Section 6)',
    exhibitorLeadShare: 'Exhibitor Stall Lead Sharing',
    postEventUpdates: 'Post-Event Updates',
    enabledWithdraw: '✅ Enabled (Withdraw)',
    disabledEnable: '⭕ Disabled (Enable)',
    sharedWithTitle: '2. Exhibitors Who Received Your Details',
    noSharedYet: 'No exhibitor has received your contact details yet.',
    revokeAccess: 'Revoke Access',
    correctionTitle: '3. Right to Correction (DPDP Section 12)',
    saveCorrections: 'Save Corrections',
    erasureTitle: '4. Right to Erasure (DPDP Section 12)',
    erasureDesc: 'Permanently erases your name, mobile, email, and company from the exhibition database and redacts all exhibitor leads immediately.',
    erasureBtn: '🗑️ Permanently Erase My Data',
    erasureConfirm: 'Are you sure? This will permanently erase your personal data and deactivate your Digital Pass.',
    erasedBannerTitle: 'Personal Data Erased under DPDP Act',
    grievanceIntro: 'Under Section 13 of the DPDP Act, you may submit any data privacy concern or complaint directly to our Data Protection Officer ({email}).',
    concernCategory: 'Concern Category',
    describeConcern: 'Describe Your Concern',
    submitGrievanceBtn: 'Submit DPDP Grievance',
    assistedTitle: '🙋 Assisted Counter / Instant Walk-In',
    assistedDesc: 'For visitors without smartphones or needing volunteer assistance. Generates Express Code & checks them in immediately with DPDP notice acknowledgment.',
    assistedBtn: 'Register & Instant Check-In',
    assistedPreRegTitle: '🎟️ Pre-Register Delegate / Guest',
    assistedPreRegDesc: 'Issue a true PRE_REGISTERED pass (status: REGISTERED, 0 entries). The guest will be checked in later by scanning their QR or Express Code at the gate.',
    assistedPreRegBtn: '🎟️ Pre-Register & Generate Pass',
    assistedModeWalkIn: '⚡ Instant Check-In',
    assistedModePreReg: '🎟️ Pre-Register',
    assistedWhatsappBtn: '💬 1-Tap WhatsApp Pass to Visitor'
  },
  kn: {
    langName: 'ಕನ್ನಡ',
    slogan: 'ಬೆಳೆಯೋಣ ಬನ್ನಿ ಬೆಳೆಸೋಣ',
    welcomeTag: 'ಪ್ರವೇಶ ನೋಂದಣಿ',
    venueDefault: 'ಗೇಟ್ 4, ಗಾಯತ್ರಿ ಗ್ರ್ಯಾಂಡ್ & ವೃಕ್ಷ, ಅರಮನೆ ಮೈದಾನ, ಬೆಂಗಳೂರು',
    datesDefault: '8–10 ಜನವರಿ 2027',
    portalHome: '← ಮುಖಪುಟ',
    walkInSubtitle: '⚡ ವೇಗದ ವಾಕ್-ಇನ್',
    preRegSubtitle: '5ನೇ ಆವೃತ್ತಿ • ಸ್ಮಾರ್ಟ್ ಪಾಸ್',
    loadingEvent: 'ಲೋಡ್ ಆಗುತ್ತಿದೆ...',
    voiceBarTitle: 'ಧ್ವನಿ ನೋಂದಣಿ (EN-IN / ಕನ್ನಡ)',
    voiceBarHint: 'ಹೇಳಿ: "ಅರ್ಪಿತಾ 9994501234" (ಡಬಲ್ / ಟ್ರಿಪಲ್ ಅಂಕೆ ಬೆಂಬಲ)',
    voiceListenBtn: '🎤 ಮಾತನಾಡಿ',
    voiceStopBtn: '⏹ ನಿಲ್ಲಿಸಿ',
    voiceListening: 'ಕೇಳಿಸಿಕೊಳ್ಳುತ್ತಿದೆ... ಹೆಸರು & 10 ಅಂಕಿಯ ಮೊಬೈಲ್ ಹೇಳಿ',
    voiceNotSupported: 'ಧ್ವನಿ ಸೌಲಭ್ಯಕ್ಕೆ Chrome / Edge ಮೈಕ್ ಅನುಮತಿ ಬೇಕು.',
    voiceParsedOk: 'ಧ್ವನಿಯಿಂದ ತುಂಬಲಾಗಿದೆ! ಹೆಸರು ಮತ್ತು ಮೊಬೈಲ್ ಪರಿಶೀಲಿಸಿ.',
    cardOcrTitle: 'ವಿಸಿಟಿಂಗ್ ಕಾರ್ಡ್ ಸ್ಕ್ಯಾನ್ (OCR)',
    cardOcrHint: 'ಕಾರ್ಡ್ ಫೋಟೋ ತೆಗೆದು ಅಥವಾ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ ವಿವರ ತುಂಬಿ',
    cardOcrCameraBtn: '📷 ಕಾರ್ಡ್ ಸ್ಕ್ಯಾನ್',
    cardOcrUploadBtn: '🖼️ ಫೋಟೋ ಅಪ್‌ಲೋಡ್',
    cardOcrCaptureBtn: '📸 ಫೋಟೋ ತೆಗೆದು ಓದಿ',
    cardOcrCancelBtn: '✕ ಮುಚ್ಚಿ',
    cardOcrScanning: 'ವಿಸಿಟಿಂಗ್ ಕಾರ್ಡ್ ಓದುತ್ತಿದೆ...',
    cardOcrOk: 'ಕಾರ್ಡ್ ಓದಲಾಗಿದೆ! ವಿವರಗಳನ್ನು ಪರಿಶೀಲಿಸಿ.',
    cardOcrEmpty: 'ಕಾರ್ಡ್‌ನಲ್ಲಿ ಸ್ಪಷ್ಟ ಪಠ್ಯ ಕಾಣಿಸಲಿಲ್ಲ. ಬೆಳಕಿನಲ್ಲಿ ಹತ್ತಿರದಿಂದ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.',
    cardOcrShowRaw: 'ಸ್ಕ್ಯಾನ್ ಪಠ್ಯ / ತಿದ್ದುಪಡಿ',
    cardOcrClearBtn: '🗑️ ಅಳಿಸಿ',
    clearFormBtn: '↺ ಫಾರ್ಮ್ ಅಳಿಸಿ',
    fullName: 'ಪೂರ್ಣ ಹೆಸರು',
    fullNamePh: 'ನಿಮ್ಮ ಹೆಸರು (ಅಥವಾ 🎤 ಒತ್ತಿ)',
    mobileLabel: 'ಮೊಬೈಲ್ ಸಂಖ್ಯೆ (10 ಅಂಕೆಗಳು)',
    mobilePh: 'XXXXXXXX',
    emailLabel: 'ಇಮೇಲ್ (ಐಚ್ಛಿಕ)',
    emailPh: 'name@company.com',
    categoryLabel: 'ವರ್ಗ',
    companyLabel: 'ಸಂಸ್ಥೆ / ಕಂಪನಿ',
    companyPh: 'ಕಂಪನಿ / ಕೃಷಿ / ಉದ್ಯಮ',
    designationLabel: 'ಹುದ್ದೆ',
    designationPh: 'ಹುದ್ದೆ',
    districtLabel: 'ಜಿಲ್ಲೆ',
    districtSelectPh: '-- ಜಿಲ್ಲೆ ಆಯ್ಕೆ ಮಾಡಿ --',
    districtOtherOpt: 'ಇತರೆ (ಕರ್ನಾಟಕದ ಹೊರಗೆ / NRI)',
    districtCustomPh: 'ಜಿಲ್ಲೆ / ರಾಜ್ಯ / ದೇಶ ನಮೂದಿಸಿ',
    talukLabel: 'ತಾಲೂಕು',
    talukSelectPh: '-- ತಾಲೂಕು ಆಯ್ಕೆ ಮಾಡಿ --',
    talukSelectDistrictFirst: '-- ಮೊದಲು ಜಿಲ್ಲೆ ಆಯ್ಕೆ ಮಾಡಿ (ಅಥವಾ ಇತರೆ) --',
    talukOtherOpt: 'ಇತರೆ (ಸ್ವತಃ ನಮೂದಿಸಿ)',
    talukCustomPh: 'ತಾಲೂಕು / ನಗರ / ಪಟ್ಟಣ ನಮೂದಿಸಿ',
    addOptionalBtn: '+ ಐಚ್ಛಿಕ ವಿವರ: ವರ್ಗ / ಸಂಸ್ಥೆ / ಹುದ್ದೆ / ಜಿಲ್ಲೆ',
    consentHeader: 'ನಿಯಮಗಳು, DPDP ಸೂಚನೆ ಮತ್ತು ಸಮ್ಮತಿ ಆಯ್ಕೆಗಳು',
    consentCompactPrefix: 'ನಾನು ಒಪ್ಪುತ್ತೇನೆ:',
    consentTermsLink: 'ನಿಯಮಗಳು & DPDP ಗೌಪ್ಯತೆ ನೀತಿ',
    consentCompactSuffix: '(ಡಿಜಿಟಲ್ ಪ್ರವೇಶ ಪಾಸ್‌ಗಾಗಿ)',
    consentPrefsLink: 'ಐಚ್ಛಿಕ ಹಂಚಿಕೆ ಆಯ್ಕೆಗಳು',
    consentEntryPre: '[ಕಡ್ಡಾಯ] ಪ್ರವೇಶ ನೋಂದಣಿ:',
    consentEntryBody: 'ಪಾಸ್ ನೀಡಲು ಮತ್ತು ಪ್ರವೇಶ ದಾಖಲಿಸಲು {org} ನನ್ನ ಹೆಸರು, ಮೊಬೈಲ್ & ವರ್ಗ ಬಳಸಲು ಸಮ್ಮತಿಸುತ್ತೇನೆ.',
    consentExhibitorPre: '[ಐಚ್ಛಿಕ] ಸ್ಟಾಲ್ ಸಂಪರ್ಕ ಹಂಚಿಕೆ:',
    consentExhibitorBody: 'ನನ್ನ 4-ಅಂಕಿಯ ಪಿನ್ ಅಥವಾ ಸ್ಟಾಲ್ QR ಮೂಲಕ ಅನುಮತಿಸಿದಾಗ ಪ್ರದರ್ಶಕರೊಂದಿಗೆ ಸಂಪರ್ಕ ಹಂಚಿಕೊಳ್ಳಿ.',
    consentUpdatesPre: '[ಐಚ್ಛಿಕ] ಮುಂದಿನ ಆಹ್ವಾನಗಳು:',
    consentUpdatesBody: '{org} ಮುಂದಿನ ಪ್ರದರ್ಶನಗಳ ಮಾಹಿತಿಯನ್ನು ಪಡೆಯಿರಿ.',
    submitGenerating: 'ಪಾಸ್ ತಯಾರಾಗುತ್ತಿದೆ...',
    submitWalkIn: '⚡ ನೋಂದಾಯಿಸಿ & ಪಾಸ್ ಪಡೆಯಿರಿ',
    submitPreReg: '🎟️ ಸ್ಮಾರ್ಟ್ ಪಾಸ್ ಪಡೆಯಿರಿ',
    consentError: 'ಮುಂದುವರಿಯಲು ನಿಯಮಗಳು & DPDP ಸಮ್ಮತಿ ಬಾಕ್ಸ್ ಆಯ್ಕೆ ಮಾಡಿ.',
    dpdpTitle: 'DPDP ಗೌಪ್ಯತಾ ನೀತಿ',
    dpdpShow: 'ನಿಯಮಗಳು & ಆಯ್ಕೆಗಳು',
    dpdpHide: 'ಮುಚ್ಚಿ',
    dpdpFiduciary: 'ನಿಯಂತ್ರಕರು:',
    dpdpProcessor: 'ತಂತ್ರಜ್ಞಾನ:',
    dpdpRetention: 'ಉಳಿಕೆ:',
    dpdpDays: 'ದಿನ',
    scheduleBtn: '📅 ಎಕ್ಸ್‌ಪೋ 2027 ಕಾರ್ಯಕ್ರಮ ಪಟ್ಟಿ & ಸಹಾಯವಾಣಿ',
    tabPass: '🎟️ ಸ್ಮಾರ್ಟ್ ಪಾಸ್',
    tabPrivacy: '🛡️ ನನ್ನ DPDP ಹಕ್ಕುಗಳು',
    tabGrievance: '📩 ಗೌಪ್ಯತೆ ಸಹಾಯ',
    welcomePassTitle: 'ಸುಸ್ವಾಗತ, {name}',
    vipEntryActive: '👑 ವಿಐಪಿ ಆದ್ಯತಾ ಪ್ರವೇಶ ಸಕ್ರಿಯವಾಗಿದೆ',
    entryVerified: '✅ ಕಾಗದರಹಿತ ಪ್ರವೇಶ ದೃಢೀಕರಿಸಲಾಗಿದೆ',
    entriesLabel: 'ಪ್ರವೇಶಗಳು',
    offlineBanner: 'ಆಫ್‌ಲೈನ್ ಪಾಸ್ ಸಕ್ರಿಯ — ಇಂಟರ್‌ನೆಟ್ ಇಲ್ಲದಿದ್ದರೂ QR ಮತ್ತು ಎಕ್ಸ್‌ಪ್ರೆಸ್ ಕೋಡ್ ಕೆಲಸ ಮಾಡುತ್ತದೆ.',
    expressEntryCode: 'ಎಕ್ಸ್‌ಪ್ರೆಸ್ ಪ್ರವೇಶ ಕೋಡ್',
    stallSharePin: 'ಸ್ಟಾಲ್ ಹಂಚಿಕೆ ಪಿನ್ (DPDP)',
    passValidNote: 'ಎಲ್ಲಾ 3 ದಿನಗಳಿಗೂ ({start} ರಿಂದ {end}) ಮಾನ್ಯ. ಮುದ್ರಣ ಅಗತ್ಯವಿಲ್ಲ — ಗೇಟ್‌ನಲ್ಲಿ QR ಅಥವಾ {code} ತೋರಿಸಿ.',
    savePngBtn: '⬇️ ಬಣ್ಣದ ಪಾಸ್ PNG ಉಳಿಸಿ',
    whatsappShareBtn: '💬 WhatsApp ಹಂಚಿಕೆ',
    copyLinkBtn: '🔗 ಲಿಂಕ್ ನಕಲಿಸಿ',
    copiedBtn: '✅ ನಕಲಾಗಿದೆ!',
    manageConsentTitle: '1. ಸಮ್ಮತಿ ನಿರ್ವಹಣೆ (DPDP ವಿಭಾಗ 6)',
    exhibitorLeadShare: 'ಸ್ಟಾಲ್ ಪ್ರದರ್ಶಕರ ಸಂಪರ್ಕ ಹಂಚಿಕೆ',
    postEventUpdates: 'ಕಾರ್ಯಕ್ರಮದ ನಂತರದ ಮಾಹಿತಿ',
    enabledWithdraw: '✅ ಸಕ್ರಿಯ (ಹಿಂಪಡೆಯಿರಿ)',
    disabledEnable: '⭕ ನಿಷ್ಕ್ರಿಯ (ಸಕ್ರಿಯಗೊಳಿಸಿ)',
    sharedWithTitle: '2. ನಿಮ್ಮ ವಿವರ ಪಡೆದ ಪ್ರದರ್ಶಕರು',
    noSharedYet: 'ಇನ್ನೂ ಯಾವುದೇ ಪ್ರದರ್ಶಕರೊಂದಿಗೆ ನಿಮ್ಮ ವಿವರ ಹಂಚಿಕೊಂಡಿಲ್ಲ.',
    revokeAccess: 'ಅನುಮತಿ ಹಿಂಪಡೆಯಿರಿ',
    correctionTitle: '3. ಮಾಹಿತಿ ತಿದ್ದುಪಡಿ ಹಕ್ಕು (DPDP ವಿಭಾಗ 12)',
    saveCorrections: 'ತಿದ್ದುಪಡಿ ಉಳಿಸಿ',
    erasureTitle: '4. ಡೇಟಾ ಅಳಿಸುವ ಹಕ್ಕು (DPDP ವಿಭಾಗ 12)',
    erasureDesc: 'ಪ್ರದರ್ಶನದ ಡೇಟಾಬೇಸ್‌ನಿಂದ ನಿಮ್ಮ ಹೆಸರು, ಮೊಬೈಲ್, ಇಮೇಲ್ ಮತ್ತು ಸಂಸ್ಥೆಯ ವಿವರಗಳನ್ನು ಶಾಶ್ವತವಾಗಿ ಅಳಿಸುತ್ತದೆ.',
    erasureBtn: '🗑️ ನನ್ನ ಡೇಟಾವನ್ನು ಶಾಶ್ವತವಾಗಿ ಅಳಿಸಿ',
    erasureConfirm: 'ನೀವು ಖಚಿತವಾಗಿ ನಿಮ್ಮ ವೈಯಕ್ತಿಕ ಡೇಟಾವನ್ನು ಅಳಿಸಲು ಬಯಸುವಿರಾ? ನಿಮ್ಮ ಡಿಜಿಟಲ್ ಪಾಸ್ ನಿಷ್ಕ್ರಿಯಗೊಳ್ಳುತ್ತದೆ.',
    erasedBannerTitle: 'DPDP ಕಾಯ್ದೆಯಡಿ ವೈಯಕ್ತಿಕ ಡೇಟಾ ಅಳಿಸಲಾಗಿದೆ',
    grievanceIntro: 'DPDP ಕಾಯ್ದೆಯ ವಿಭಾಗ 13ರ ಅಡಿಯಲ್ಲಿ ಯಾವುದೇ ಗೌಪ್ಯತೆ ದೂರನ್ನು ನಮ್ಮ DPO ({email}) ಅವರಿಗೆ ಸಲ್ಲಿಸಬಹುದು.',
    concernCategory: 'ದೂರಿನ ವರ್ಗ',
    describeConcern: 'ನಿಮ್ಮ ದೂರನ್ನು ವಿವರಿಸಿ',
    submitGrievanceBtn: 'DPDP ದೂರು ಸಲ್ಲಿಸಿ',
    assistedTitle: '🙋 ಸಹಾಯ ಕೇಂದ್ರ / ತ್ವರಿತ ವಾಕ್-ಇನ್ ನೋಂದಣಿ',
    assistedDesc: 'ಸ್ಮಾರ್ಟ್‌ಫೋನ್ ಇಲ್ಲದ ಅಥವಾ ಸ್ವಯಂಸೇವಕರ ಸಹಾಯ ಬೇಕಾದ ಸಂದರ್ಶಕರಿಗೆ. ತಕ್ಷಣ ಎಕ್ಸ್‌ಪ್ರೆಸ್ ಕೋಡ್ ಮತ್ತು ಪ್ರವೇಶ ನೀಡುತ್ತದೆ.',
    assistedBtn: 'ನೋಂದಾಯಿಸಿ & ತಕ್ಷಣ ಚೆಕ್-ಇನ್ ಮಾಡಿ',
    assistedPreRegTitle: '🎟️ ಪ್ರತಿನಿಧಿ / ಅತಿಥಿ ಮುಂಗಡ ನೋಂದಣಿ',
    assistedPreRegDesc: 'PRE_REGISTERED ಪಾಸ್ ನೀಡಿ (ಸ್ಥಿತಿ: REGISTERED, 0 ಪ್ರವೇಶಗಳು). ಗೇಟ್‌ನಲ್ಲಿ QR ಅಥವಾ ಎಕ್ಸ್‌ಪ್ರೆಸ್ ಕೋಡ್ ಸ್ಕ್ಯಾನ್ ಮಾಡಿದಾಗ ಚೆಕ್-ಇನ್ ಆಗುತ್ತದೆ.',
    assistedPreRegBtn: '🎟️ ಮುಂಗಡ ನೋಂದಾಯಿಸಿ & ಪಾಸ್ ನೀಡಿ',
    assistedModeWalkIn: '⚡ ತಕ್ಷಣ ಚೆಕ್-ಇನ್',
    assistedModePreReg: '🎟️ ಮುಂಗಡ ನೋಂದಣಿ',
    assistedWhatsappBtn: '💬 1-ಟ್ಯಾಪ್ WhatsApp ಪಾಸ್ ಕಳುಹಿಸಿ'
  }
};

export function tx(lang, key, vars = {}) {
  const dict = EXHIBITION_TEXT[lang] || EXHIBITION_TEXT.en;
  let str = dict[key] || EXHIBITION_TEXT.en[key] || key;
  for (const [k, v] of Object.entries(vars)) {
    str = str.replace(new RegExp(`\\{${k}\\}`, 'g'), String(v ?? ''));
  }
  return str;
}

const SINGLE_DIGIT_WORDS = {
  zero: '0', oh: '0', o: '0', naught: '0', nought: '0', nil: '0', ziro: '0',
  one: '1', won: '1', wan: '1',
  two: '2', to: '2', too: '2', tu: '2',
  three: '3', tree: '3', free: '3', sri: '3',
  four: '4', for: '4', fore: '4', phor: '4',
  five: '5', fife: '5', phive: '5',
  six: '6', sicks: '6', sex: '6', siks: '6',
  seven: '7', savan: '7',
  eight: '8', ate: '8', ait: '8',
  nine: '9', nain: '9', niner: '9', nayn: '9',
  // Transliterated / Spoken English digits in Kannada
  'ಜೀರೋ': '0', 'ಜಿರೋ': '0', 'ಸೊನ್ನೆ': '0', 'ಶೂನ್ಯ': '0',
  'ಒನ್': '1', 'ಒಂದು': '1',
  'ಟು': '2', 'ಟೂ': '2', 'ಎರಡು': '2',
  'ತ್ರೀ': '3', 'ಮೂರು': '3',
  'ಫೋರ್': '4', 'ನಾಲ್ಕು': '4',
  'ಫೈವ್': '5', 'ಐದು': '5',
  'ಸಿಕ್ಸ್': '6', 'ಆರು': '6',
  'ಸೆವೆನ್': '7', 'ಏಳು': '7',
  'ಎಯ್ಟ್': '8', 'ಏಟ್': '8', 'ಎಂಟು': '8',
  'ನೈನ್': '9', 'ಒಂಬತ್ತು': '9'
};

const MULTI_DIGIT_WORDS = {
  ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15,
  sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19,
  twenty: 20, thirty: 30, forty: 40, fourty: 40, fifty: 50,
  sixty: 60, seventy: 70, eighty: 80, ninety: 90,
  'ಹತ್ತು': 10, 'ಇಪ್ಪತ್ತು': 20, 'ಮೂವತ್ತು': 30, 'ನಲವತ್ತು': 40,
  'ಐವತ್ತು': 50, 'ಅರವತ್ತು': 60, 'ಎಪ್ಪತ್ತು': 70, 'ಎಂಬತ್ತು': 80, 'ತೊಂಬತ್ತು': 90
};

const REPEAT_WORDS = {
  double: 2, dubal: 2, dabal: 2, duble: 2, 'ಡಬಲ್': 2, 'ದಬಲ್': 2,
  triple: 3, treble: 3, tripl: 3, tripple: 3, 'ಟ್ರಿಪಲ್': 3, 'ತ್ರಿಪಲ್': 3,
  quad: 4, quadruple: 4
};

// South Indian / Karnataka phonetic canonicalizations for frequent Web Speech EN-IN under-aspiration
export const INDIAN_NAME_NORMALIZATION = {
  arpita: 'Arpitha', kavita: 'Kavitha', anita: 'Anitha', sunita: 'Sunitha',
  savita: 'Savitha', lalita: 'Lalitha', mamata: 'Mamatha', sujata: 'Sujatha',
  sangeeta: 'Sangeetha', geeta: 'Geetha', neeta: 'Neetha', vanita: 'Vanitha',
  harshita: 'Harshitha', likita: 'Likitha', nikhita: 'Nikhitha', rakshita: 'Rakshitha',
  swati: 'Swathi', shruti: 'Shruthi', preeti: 'Preethi', kriti: 'Krithi',
  deepti: 'Deepthi', kirti: 'Keerthi', keerti: 'Keerthi', jyoti: 'Jyothi',
  kartik: 'Karthik', bharat: 'Bharath', sharat: 'Sharath', prashant: 'Prashanth',
  sushant: 'Sushanth', santosh: 'Santhosh', hemant: 'Hemanth', revant: 'Revanth',
  yashwant: 'Yeshwanth', yeshwant: 'Yeshwanth', vasant: 'Vasanth',
  siddarth: 'Siddhartha', siddhart: 'Siddhartha', manjunat: 'Manjunath',
  basavaraj: 'Basavaraj', gauda: 'Gowda', gowder: 'Gowda', shetti: 'Shetty',
  murti: 'Murthy', shastri: 'Shastry', kaveri: 'Kaveri', mysore: 'Mysuru'
};

function toAsciiDigits(str) {
  return String(str || '').replace(/[೦-೯]/g, ch => String('೦೧೨೩೪೫೬೭೮೯'.indexOf(ch)));
}

export function indianizeName(str) {
  return String(str || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map(w => {
      if (!/^[a-zA-Z]/.test(w)) return w;
      const lower = w.toLowerCase();
      if (INDIAN_NAME_NORMALIZATION[lower]) return INDIAN_NAME_NORMALIZATION[lower];
      return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
    })
    .join(' ');
}

/**
 * Expand Indian English / Kannada spoken digits & multipliers ("double 9", "triple 0", "ninety eight")
 * into a clean digit stream while preserving multi-digit chunks.
 */
export function expandSpokenNumbersToDigits(rawTranscript) {
  const prepped = toAsciiDigits(rawTranscript || '')
    // Separate boundaries like "double9", "triple0", "9double8", "forty-five"
    .replace(/(double|dubal|dabal|triple|treble|tripple|quadruple|quad|ಡಬಲ್|ದಬಲ್|ಟ್ರಿಪಲ್)(\d)/gi, '$1 $2')
    .replace(/(\d)(double|dubal|dabal|triple|treble|tripple|quadruple|quad|ಡಬಲ್|ದಬಲ್|ಟ್ರಿಪಲ್)/gi, '$1 $2')
    .replace(/[-,/]/g, ' ');

  const rawTokens = prepped.split(/\s+/).filter(Boolean);
  let digitStream = '';
  let pendingRepeat = 1;

  for (let i = 0; i < rawTokens.length; i++) {
    const clean = rawTokens[i].toLowerCase().replace(/[^a-z\u0C80-\u0CFF0-9]/g, '');
    if (!clean) continue;

    if (REPEAT_WORDS[clean]) {
      pendingRepeat = REPEAT_WORDS[clean];
      continue;
    }

    if (SINGLE_DIGIT_WORDS[clean] !== undefined) {
      const d = SINGLE_DIGIT_WORDS[clean];
      digitStream += d.repeat(pendingRepeat);
      pendingRepeat = 1;
      continue;
    }

    if (/^\d+$/.test(clean)) {
      if (pendingRepeat > 1) {
        // e.g. "double 9" -> "99", "double 98" -> repeat first digit then append rest ("998")
        digitStream += clean.charAt(0).repeat(pendingRepeat) + clean.slice(1);
        pendingRepeat = 1;
      } else {
        digitStream += clean;
      }
      continue;
    }

    if (MULTI_DIGIT_WORDS[clean] !== undefined) {
      const val = MULTI_DIGIT_WORDS[clean];
      // Handle compound tens like "ninety eight" -> 98
      const nextClean = rawTokens[i + 1]?.toLowerCase().replace(/[^a-z\u0C80-\u0CFF0-9]/g, '') || '';
      if (val >= 20 && val % 10 === 0 && SINGLE_DIGIT_WORDS[nextClean] !== undefined && Number(SINGLE_DIGIT_WORDS[nextClean]) > 0) {
        digitStream += String(val + Number(SINGLE_DIGIT_WORDS[nextClean]));
        i++;
      } else {
        digitStream += String(val);
      }
      pendingRepeat = 1;
      continue;
    }

    pendingRepeat = 1;
  }

  return digitStream;
}

/**
 * Parse natural spoken voice input (Indian English or Kannada) into walk-in fields:
 * Supports "Arpitha double 9 4 5 zero triple 1 two", "Myself Ramesh Gowda 9845012345 from Kaveri Agro"
 */
export function parseWalkInSpeech(rawTranscript) {
  const original = toAsciiDigits(rawTranscript || '').trim();
  if (!original) return {};

  const justDigits = expandSpokenNumbersToDigits(original);

  let mobile = '';
  // Look for 10-digit Indian mobile (preferring 6-9 start, optionally preceded by 91 or 0)
  const m10 = justDigits.match(/(?:91|0)?([6-9]\d{9})/);
  if (m10) {
    mobile = m10[1];
  } else if (justDigits.length >= 10) {
    mobile = justDigits.slice(-10);
  }

  // Detect category keywords
  const lower = original.toLowerCase();
  let category = null;
  if (/\b(farmer|agri|agriculture|kisan)\b|ರೈತ|ಕೃಷಿ/.test(lower)) category = 'FARMER';
  else if (/\b(trade|buyer|dealer|distributor|trader)\b|ವ್ಯಾಪಾರ|ಖರೀದಿದಾರ/.test(lower)) category = 'TRADE_BUYER';
  else if (/\b(speaker|panelist|keynote)\b|ಭಾಷಣಕಾರ/.test(lower)) category = 'SPEAKER';
  else if (/\b(media|press|journalist|reporter)\b|ಮಾಧ್ಯಮ|ಪತ್ರಿಕೆ/.test(lower)) category = 'MEDIA';
  else if (/\b(delegate)\b|ಪ್ರತಿನಿಧಿ/.test(lower)) category = 'DELEGATE';
  else if (/\b(vip|minister|mla|mp|dignitary)\b|ವಿಐಪಿ|ಸಚಿವ/.test(lower)) category = 'VIP';

  // Strip phone digits, spoken number words, multipliers & Indian English/Kannada fillers to isolate Name & Company
  const numberWordRegex = new RegExp(
    `\\b(${[...Object.keys(REPEAT_WORDS), ...Object.keys(SINGLE_DIGIT_WORDS), ...Object.keys(MULTI_DIGIT_WORDS)].filter(k => /^[a-z]+$/.test(k)).join('|')})\\b`,
    'gi'
  );
  let residual = original
    .replace(/(?:\+?91[\s-]?)?[6-9](?:[\s-]?\d){9}/g, ' ')
    .replace(/\d+/g, ' ')
    .replace(numberWordRegex, ' ')
    .replace(/(ಡಬಲ್|ದಬಲ್|ಟ್ರಿಪಲ್|ತ್ರಿಪಲ್|ಜೀರೋ|ಜಿರೋ|ಸೊನ್ನೆ|ಶೂನ್ಯ|ಒಂದು|ಎರಡು|ಮೂರು|ನಾಲ್ಕು|ಐದು|ಆರು|ಏಳು|ಎಂಟು|ಒಂಬತ್ತು)/g, ' ')
    .replace(/\b(myself|my self|i am|this is|calling from|hello|namaste|namaskara|my name is|name is|my name|mobile number|phone number|contact number|ph no|mobile|phone|number|no|is|plus|and|category)\b/gi, ' ')
    .replace(/(ನನ್ನ ಹೆಸರು|ಮೊಬೈಲ್|ನಂಬರ್|ಸಂಖ್ಯೆ|ಹೆಸರು)/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (category) {
    residual = residual
      .replace(/\b(farmer|agriculture|agri|kisan|trade buyer|trade|buyer|trader|dealer|speaker|media|press|delegate|vip)\b/gi, ' ')
      .replace(/(ರೈತರು|ರೈತ|ಕೃಷಿ|ವ್ಯಾಪಾರ ಖರೀದಿದಾರ|ಭಾಷಣಕಾರ|ಮಾಧ್ಯಮ|ಪ್ರತಿನಿಧಿ|ವಿಐಪಿ)/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  let name = '';
  let company = '';
  const compMatch = residual.match(/^(.*?)\s+(?:from|company|of|at|working in|ಸಂಸ್ಥೆ|ಕಂಪನಿ)\s+(.+)$/i);
  if (compMatch) {
    name = indianizeName(compMatch[1]);
    company = indianizeName(compMatch[2]);
  } else {
    name = indianizeName(residual);
  }

  const patch = {};
  if (name) patch.name = name;
  if (mobile) patch.mobile = mobile;
  if (company) patch.company = company;
  if (category) patch.category = category;
  return patch;
}

export function useVoiceFill({ lang = 'en', onFill }) {
  const recRef = useRef(null);
  const silenceTimerRef = useRef(null);
  const onFillRef = useRef(onFill);
  onFillRef.current = onFill;

  const [listeningField, setListeningField] = useState(''); // '' | 'ALL' | 'name' | 'mobile' | 'company'
  const [transcript, setTranscript] = useState('');
  const [voiceError, setVoiceError] = useState('');
  const [altNames, setAltNames] = useState([]);

  const SpeechRecognition = typeof window !== 'undefined'
    ? (window.SpeechRecognition || window.webkitSpeechRecognition)
    : null;
  const isSupported = Boolean(SpeechRecognition);

  const clearSilenceTimer = useCallback(() => {
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
  }, []);

  const stopListening = useCallback(() => {
    clearSilenceTimer();
    try { recRef.current?.stop(); } catch {}
    recRef.current = null;
    setListeningField('');
  }, [clearSilenceTimer]);

  useEffect(() => () => stopListening(), [stopListening]);

  const startListening = useCallback((fieldMode = 'ALL', speechLangOverride = null) => {
    setVoiceError('');
    setTranscript('');
    setAltNames([]);
    clearSilenceTimer();

    if (!SpeechRecognition) {
      setVoiceError(tx(lang, 'voiceNotSupported'));
      return;
    }
    try { recRef.current?.stop(); } catch {}

    const rec = new SpeechRecognition();
    rec.lang = speechLangOverride || (lang === 'kn' ? 'kn-IN' : 'en-IN');
    rec.interimResults = true;
    rec.maxAlternatives = 5;
    rec.continuous = true;

    let finalSegments = [];

    const applyParsed = (fullText, alternativesList = []) => {
      if (!fullText) return {};
      if (fieldMode === 'ALL') {
        // Pick the best alternative if one yields a clean 10-digit Indian mobile or better Indian name
        let chosen = parseWalkInSpeech(fullText);
        const candidateAlts = new Set();
        for (const altText of alternativesList) {
          const p = parseWalkInSpeech(altText);
          if (p.name) candidateAlts.add(p.name);
          if (!chosen.mobile && p.mobile) chosen = { ...chosen, mobile: p.mobile };
        }
        if (chosen.name) candidateAlts.delete(chosen.name);
        // Also keep raw un-normalized spelling as a 1-tap toggle (e.g. Arpitha <-> Arpita)
        const rawFirst = fullText.replace(/\d+/g, '').trim().split(/\s+/)[0];
        if (rawFirst && chosen.name && rawFirst.toLowerCase() !== chosen.name.toLowerCase() && /^[a-zA-Z]{3,}$/.test(rawFirst)) {
          candidateAlts.add(rawFirst.charAt(0).toUpperCase() + rawFirst.slice(1).toLowerCase());
        }
        if (candidateAlts.size > 0) setAltNames(Array.from(candidateAlts).slice(0, 3));
        onFillRef.current?.(chosen, fullText);
        return chosen;
      } else if (fieldMode === 'mobile') {
        const allCands = [fullText, ...alternativesList];
        let mobile = '';
        for (const cand of allCands) {
          const p = parseWalkInSpeech(cand);
          if (p.mobile && p.mobile.length === 10) { mobile = p.mobile; break; }
          const fallbackDigits = expandSpokenNumbersToDigits(cand);
          if (fallbackDigits.length >= 10) { mobile = fallbackDigits.slice(-10); break; }
        }
        if (mobile) onFillRef.current?.({ mobile }, fullText);
        return { mobile };
      } else if (fieldMode === 'name') {
        const cleanedName = parseWalkInSpeech(fullText).name || indianizeName(fullText);
        const candidateAlts = new Set();
        for (const altText of alternativesList) {
          const candName = parseWalkInSpeech(altText).name || indianizeName(altText);
          if (candName && candName !== cleanedName) candidateAlts.add(candName);
        }
        const rawClean = fullText.trim();
        if (rawClean && cleanedName && rawClean.toLowerCase() !== cleanedName.toLowerCase() && /^[a-zA-Z\s]{3,}$/.test(rawClean)) {
          candidateAlts.add(rawClean.replace(/\b\w/g, c => c.toUpperCase()));
        }
        if (candidateAlts.size > 0) setAltNames(Array.from(candidateAlts).slice(0, 3));
        if (cleanedName) onFillRef.current?.({ name: cleanedName }, fullText);
        return { name: cleanedName };
      } else if (fieldMode === 'company') {
        const company = indianizeName(fullText);
        if (company) onFillRef.current?.({ company }, fullText);
        return { company };
      }
      return {};
    };

    rec.onresult = (evt) => {
      let interim = '';
      let latestAlts = [];
      for (let i = evt.resultIndex; i < evt.results.length; i++) {
        const resItem = evt.results[i];
        const top = resItem[0]?.transcript || '';
        if (resItem.isFinal) {
          finalSegments.push(top.trim());
          for (let a = 1; a < resItem.length; a++) {
            if (resItem[a]?.transcript) latestAlts.push(resItem[a].transcript.trim());
          }
        } else {
          interim += top + ' ';
        }
      }

      const combined = [...finalSegments, interim.trim()].filter(Boolean).join(' ').trim();
      setTranscript(combined);

      // Apply live immediately so user gets instant zero-lag visual feedback
      const applied = applyParsed(combined, latestAlts);

      // Smart debounce auto-stop so user doesn't wait 3-4s for Chrome VAD timeout
      clearSilenceTimer();
      const autoStopMs = (fieldMode === 'mobile' && applied?.mobile?.length === 10) ? 750 : 1250;
      silenceTimerRef.current = setTimeout(() => {
        try { rec.stop(); } catch {}
      }, autoStopMs);
    };

    rec.onerror = (evt) => {
      if (evt.error !== 'aborted' && evt.error !== 'no-speech') {
        setVoiceError(`Voice error (${evt.error}). Check mic permission or type directly.`);
      }
      clearSilenceTimer();
      setListeningField('');
    };

    rec.onend = () => {
      clearSilenceTimer();
      setListeningField('');
    };

    recRef.current = rec;
    setListeningField(fieldMode);
    try {
      rec.start();
    } catch (e) {
      setVoiceError(e.message || 'Could not start microphone.');
      clearSilenceTimer();
      setListeningField('');
    }
  }, [SpeechRecognition, lang, clearSilenceTimer]);

  return {
    isSupported,
    listeningField,
    transcript,
    voiceError,
    altNames,
    startListening,
    stopListening
  };
}

export function formatDateDMYClient(iso) {
  const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : String(iso || '');
}

export function validateIndianMobileClient(raw, { required = true } = {}) {
  const original = String(raw || '').trim();
  if (!original) {
    return required ? { error: 'Please enter a valid 10-digit Indian mobile number.' } : { mobile: '', strippedPrefix: false };
  }
  const hasPlus91 = /^\s*\+\s*91/.test(original);
  const digits = original.replace(/\D/g, '');
  if (digits && /^0+$/.test(digits)) {
    return { error: 'Invalid mobile number: zeros (like 0000000000) are not allowed.' };
  }
  let clean10 = digits;
  let strippedPrefix = false;
  if ((hasPlus91 && digits.length === 12 && digits.startsWith('91')) || (digits.length === 12 && digits.startsWith('91'))) {
    clean10 = digits.slice(2);
    strippedPrefix = true;
  } else if (digits.length === 14 && digits.startsWith('0091')) {
    clean10 = digits.slice(4);
    strippedPrefix = true;
  }
  if (clean10.length !== 10) {
    return { error: 'Mobile number must be exactly 10 digits.' };
  }
  if (!/^[6-9]\d{9}$/.test(clean10)) {
    return { error: 'Invalid mobile number: must start with 6, 7, 8, or 9 (do not start with 0).' };
  }
  if (/^(\d)\1{9}$/.test(clean10)) {
    return { error: 'Invalid mobile number: repeated dummy digits (like 0000000000) are not allowed.' };
  }
  return { mobile: clean10, strippedPrefix };
}

export function validateEmailClient(raw) {
  const clean = String(raw || '').trim();
  if (!clean) return { email: '' };
  if (/\s/.test(clean) || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(clean)) {
    return { error: 'Please enter a valid email address (e.g. name@company.com).' };
  }
  return { email: clean.toLowerCase() };
}

export function buildWhatsAppPassShareUrl({
  mobile = '',
  eventName = 'First Circle Udyami Vokkaliga Expo 2027',
  venue = 'Gate No. 4, Gayatri Grand & Gayatri Vriksha, Palace Grounds, Bengaluru',
  startDate = '2027-01-08',
  endDate = '2027-01-10',
  visitorName = '',
  category = 'VISITOR',
  expressCode = '',
  sharePin = '',
  passUrl = '',
  signOff = 'First Circle',
  lang = 'en'
}) {
  const sD = formatDateDMYClient(startDate);
  const eD = formatDateDMYClient(endDate);
  const dateRange = sD && eD && sD !== eD ? `${sD} to ${eD}` : (sD || '08-01-2027 to 10-01-2027');

  const lines = lang === 'kn'
    ? [
        `ಆತ್ಮೀಯ ${visitorName || 'ಅತಿಥಿಗಳೇ'},`,
        '',
        `*${dateRange}* ರಂದು ನಡೆಯಲಿರುವ *${eventName}* ಗಾಗಿ ನಿಮ್ಮ ID ಕಾರ್ಡ್ ಸಿದ್ಧವಾಗಿದೆ.`,
        '',
        'ದಯವಿಟ್ಟು ಈ ID ಕಾರ್ಡ್ ಅನ್ನು ಪ್ರವೇಶ ಮತ್ತು ಸಂಬಂಧಿತ ಉದ್ದೇಶಗಳಿಗಾಗಿ ಬಳಸಿ.',
        `⚡ *Express Entry Code:* *${expressCode}*`,
        sharePin ? `🔐 *Stall Share PIN (DPDP):* ${sharePin}` : null,
        `📍 *ಸ್ಥಳ:* ${venue}`,
        passUrl ? `📲 *Digital Smart Pass:* ${passUrl}` : null,
        '',
        'ಈ ಸಂದೇಶವನ್ನು ನಿಮ್ಮ ಉಲ್ಲೇಖಕ್ಕಾಗಿ ಹಂಚಿಕೊಳ್ಳಲಾಗಿದೆ.',
        '',
        'ಧನ್ಯವಾದಗಳು,',
        signOff
      ]
    : [
        `Dear ${visitorName || 'Visitor'},`,
        '',
        `Your ID card for *${eventName}* scheduled on *${dateRange}* has been generated and is attached with this message.`,
        '',
        'Please use this ID card for event entry and related purposes.',
        `⚡ *Express Entry Code:* *${expressCode}*`,
        sharePin ? `🔐 *Stall Share PIN (DPDP):* ${sharePin}` : null,
        `📍 *Venue:* ${venue}`,
        passUrl ? `📲 *Open Digital Smart Pass:* ${passUrl}` : null,
        '',
        'This message is shared for your reference.',
        '',
        'Regards,',
        signOff
      ];

  const message = lines.filter(v => v !== null && v !== undefined && v !== false).join('\n');
  const digits = String(mobile || '').replace(/\D/g, '');
  const clean10 = digits.length >= 10 ? digits.slice(-10) : '';
  const target = clean10 ? `https://wa.me/91${clean10}` : 'https://wa.me/';
  return `${target}?text=${encodeURIComponent(message)}`;
}

export function buildGroupWhatsAppShareUrl({
  mobile = '',
  eventName = 'First Circle Udyami Vokkaliga Expo 2027',
  groupName = '',
  groupCode = '',
  category = '',
  maxSlots = 40,
  groupUrl = ''
}) {
  const lines = [
    `👑 *${eventName} — Group / Delegation Smart Pass*`,
    '',
    `🏛️ *Delegation:* ${groupName}`,
    `🎫 *Group Code:* *${groupCode}* (${String(category).replace(/_/g, ' ')})`,
    `👥 *Allocated Slots:* ${maxSlots} Guests`,
    '',
    `📲 *Open PA Live Group QR & Slot Counter:* ${groupUrl}`,
    '',
    'Show this single QR at VIP / Delegation Gate — each scan admits 1 or batch slots.'
  ];
  const digits = String(mobile || '').replace(/\D/g, '');
  const clean10 = digits.length >= 10 ? digits.slice(-10) : '';
  const target = clean10 ? `https://wa.me/91${clean10}` : 'https://wa.me/';
  return `${target}?text=${encodeURIComponent(lines.join('\n'))}`;
}
