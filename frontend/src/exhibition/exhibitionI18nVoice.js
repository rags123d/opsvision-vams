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
    welcomeTag: 'Hearty Welcome to All • Entry Registration',
    venueDefault: 'Gate No. 4, Gayatri Grand & Gayatri Vriksha, Palace Grounds, Bengaluru',
    datesDefault: '8, 9 & 10 January 2027',
    portalHome: '← Portal Home',
    walkInSubtitle: '⚡ Express Paperless Walk-In',
    preRegSubtitle: '5th Edition • Udyami Vokkaliga • Paperless Smart Pass',
    loadingEvent: 'Loading exhibition details...',
    voiceBarTitle: 'Voice-Fill Walk-In (Hands-Free)',
    voiceBarHint: 'Tap & speak naturally: e.g. "Ramesh Gowda 9845012345 from Kaveri Agro"',
    voiceListenBtn: '🎤 Speak All Details',
    voiceStopBtn: '⏹ Stop Listening',
    voiceListening: 'Listening... Speak Name, 10-digit Mobile & Company',
    voiceNotSupported: 'Voice dictation needs Chrome / Edge / Android Chrome microphone permission.',
    voiceParsedOk: 'Filled from voice! Please check Name & Mobile before submitting.',
    fullName: 'Full Name',
    fullNamePh: 'Your full name (or tap 🎤)',
    mobileLabel: 'Mobile Number (10 digits)',
    mobilePh: '9876543210',
    emailLabel: 'Email Address (Optional)',
    emailPh: 'name@company.com',
    categoryLabel: 'Visitor Category',
    companyLabel: 'Company / Organization',
    companyPh: 'Optional (e.g. Agro / Tech / Business)',
    designationLabel: 'Designation / Role',
    designationPh: 'Optional',
    addOptionalBtn: '+ Add Optional Details (Category / Company / Email)',
    consentHeader: 'Explicit Consent Preferences (DPDP Act Section 6 — Unbundled & Optional Beyond Entry)',
    consentEntryPre: '[Required] Event Registration & Paperless Entry:',
    consentEntryBody: 'I consent to {org} processing my name, mobile, and category to issue a digital entry pass and record venue entry.',
    consentExhibitorPre: '[Optional] Exhibitor Networking & Stall Lead Sharing:',
    consentExhibitorBody: 'Allow me to share my contact details with exhibitors when I confirm via my 4-digit Pass Share PIN or scan a Stall QR.',
    consentUpdatesPre: '[Optional] Post-Event Updates:',
    consentUpdatesBody: 'Receive future exhibition invitations from {org}.',
    submitGenerating: 'Generating Paperless Smart Pass...',
    submitWalkIn: '⚡ Register & Flash Entry Pass Now',
    submitPreReg: '🎟️ Generate My Paperless Smart Pass',
    consentError: 'Please check the mandatory DPDP consent box for Event Registration & Paperless Entry.',
    dpdpTitle: 'DPDP Act (2023) Privacy Notice',
    dpdpShow: 'Read Full Notice',
    dpdpHide: 'Hide Details',
    dpdpFiduciary: 'Data Fiduciary:',
    dpdpProcessor: 'Processor:',
    dpdpRetention: 'Retention:',
    dpdpDays: 'days',
    scheduleBtn: '📅 Official Expo 2027 Stage Schedule & Helpline',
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
    assistedWhatsappBtn: '💬 1-Tap WhatsApp Pass to Visitor'
  },
  kn: {
    langName: 'ಕನ್ನಡ',
    slogan: 'ಬೆಳೆಯೋಣ ಬನ್ನಿ ಬೆಳೆಸೋಣ',
    welcomeTag: 'ತಮ್ಮೆಲ್ಲರಿಗೂ ಹೃತ್ಪೂರ್ವಕ ಸ್ವಾಗತ • ಪ್ರವೇಶ ನೋಂದಣಿ',
    venueDefault: 'ಗೇಟ್ ಸಂಖ್ಯೆ 4, ಗಾಯತ್ರಿ ಗ್ರ್ಯಾಂಡ್ ಮತ್ತು ಗಾಯತ್ರಿ ವೃಕ್ಷ, ಅರಮನೆ ಮೈದಾನ, ಬೆಂಗಳೂರು',
    datesDefault: '8, 9 ಮತ್ತು 10 ಜನವರಿ 2027',
    portalHome: '← ಮುಖಪುಟ',
    walkInSubtitle: '⚡ ವೇಗದ ಕಾಗದರಹಿತ ವಾಕ್-ಇನ್ ನೋಂದಣಿ',
    preRegSubtitle: '5ನೇ ಆವೃತ್ತಿ • ಉದ್ಯಮಿ ಒಕ್ಕಲಿಗ • ಡಿಜಿಟಲ್ ಸ್ಮಾರ್ಟ್ ಪಾಸ್',
    loadingEvent: 'ಪ್ರದರ್ಶನದ ವಿವರಗಳನ್ನು ಲೋಡ್ ಮಾಡಲಾಗುತ್ತಿದೆ...',
    voiceBarTitle: 'ಧ್ವನಿ-ಆಧಾರಿತ ನೋಂದಣಿ (Voice-Fill)',
    voiceBarHint: 'ಮೈಕ್ ಒತ್ತಿ ಮಾತನಾಡಿ: ಉದಾ. "ರಮೇಶ್ ಗೌಡ 9845012345 ಕಾವೇರಿ ಅಗ್ರೋ"',
    voiceListenBtn: '🎤 ಮಾತನಾಡಿ ವಿವರ ತುಂಬಿ',
    voiceStopBtn: '⏹ ನಿಲ್ಲಿಸಿ',
    voiceListening: 'ಕೇಳಿಸಿಕೊಳ್ಳಲಾಗುತ್ತಿದೆ... ಹೆಸರು, 10 ಅಂಕಿಯ ಮೊಬೈಲ್ ಮತ್ತು ಸಂಸ್ಥೆ ಹೇಳಿ',
    voiceNotSupported: 'ಧ್ವನಿ ಸೌಲಭ್ಯಕ್ಕೆ Chrome / Edge ಬ್ರೌಸರ್ ಮತ್ತು ಮೈಕ್ ಅನುಮತಿ ಅಗತ್ಯವಿದೆ.',
    voiceParsedOk: 'ಧ್ವನಿಯಿಂದ ವಿವರಗಳನ್ನು ತುಂಬಲಾಗಿದೆ! ದಯವಿಟ್ಟು ಹೆಸರು ಮತ್ತು ಮೊಬೈಲ್ ಪರಿಶೀಲಿಸಿ.',
    fullName: 'ಪೂರ್ಣ ಹೆಸರು',
    fullNamePh: 'ನಿಮ್ಮ ಪೂರ್ಣ ಹೆಸರು (ಅಥವಾ 🎤 ಒತ್ತಿ)',
    mobileLabel: 'ಮೊಬೈಲ್ ಸಂಖ್ಯೆ (10 ಅಂಕೆಗಳು)',
    mobilePh: '9876543210',
    emailLabel: 'ಇಮೇಲ್ ವಿಳಾಸ (ಐಚ್ಛಿಕ)',
    emailPh: 'name@company.com',
    categoryLabel: 'ಸಂದರ್ಶಕರ ವರ್ಗ',
    companyLabel: 'ಸಂಸ್ಥೆ / ಕಂಪನಿ ಹೆಸರು',
    companyPh: 'ಐಚ್ಛಿಕ (ಉದಾ. ಕೃಷಿ / ಉದ್ಯಮ)',
    designationLabel: 'ಹುದ್ದೆ / ಪಾತ್ರ',
    designationPh: 'ಐಚ್ಛಿಕ',
    addOptionalBtn: '+ ಹೆಚ್ಚುವರಿ ವಿವರ ಸೇರಿಸಿ (ವರ್ಗ / ಸಂಸ್ಥೆ / ಇಮೇಲ್)',
    consentHeader: 'ಸ್ಪಷ್ಟ ಸಮ್ಮತಿ ಆದ್ಯತೆಗಳು (DPDP ಕಾಯ್ದೆ 2023 — ವಿಭಾಗ 6)',
    consentEntryPre: '[ಕಡ್ಡಾಯ] ನೋಂದಣಿ ಮತ್ತು ಕಾಗದರಹಿತ ಪ್ರವೇಶ:',
    consentEntryBody: 'ಡಿಜಿಟಲ್ ಪ್ರವೇಶ ಪಾಸ್ ನೀಡಲು ಮತ್ತು ಪ್ರವೇಶ ದಾಖಲಿಸಲು {org} ನನ್ನ ಹೆಸರು, ಮೊಬೈಲ್ ಮತ್ತು ವರ್ಗವನ್ನು ಬಳಸಲು ನಾನು ಸಮ್ಮತಿಸುತ್ತೇನೆ.',
    consentExhibitorPre: '[ಐಚ್ಛಿಕ] ಪ್ರದರ್ಶಕರ ಸ್ಟಾಲ್ ಸಂಪರ್ಕ ಹಂಚಿಕೆ:',
    consentExhibitorBody: 'ನನ್ನ 4-ಅಂಕಿಯ ಪಿನ್ ಅಥವಾ ಸ್ಟಾಲ್ QR ಸ್ಕ್ಯಾನ್ ಮೂಲಕ ನಾನು ಅನುಮತಿಸಿದಾಗ ಮಾತ್ರ ಪ್ರದರ್ಶಕರೊಂದಿಗೆ ಸಂಪರ್ಕ ಹಂಚಿಕೊಳ್ಳಿ.',
    consentUpdatesPre: '[ಐಚ್ಛಿಕ] ಮುಂದಿನ ಕಾರ್ಯಕ್ರಮಗಳ ಮಾಹಿತಿ:',
    consentUpdatesBody: '{org} ಆಯೋಜಿಸುವ ಮುಂದಿನ ಪ್ರದರ್ಶನಗಳ ಆಹ್ವಾನಗಳನ್ನು ಪಡೆಯಿರಿ.',
    submitGenerating: 'ಡಿಜಿಟಲ್ ಸ್ಮಾರ್ಟ್ ಪಾಸ್ ತಯಾರಾಗುತ್ತಿದೆ...',
    submitWalkIn: '⚡ ಈಗಲೇ ನೋಂದಾಯಿಸಿ & ಪ್ರವೇಶ ಪಾಸ್ ಪಡೆಯಿರಿ',
    submitPreReg: '🎟️ ನನ್ನ ಡಿಜಿಟಲ್ ಸ್ಮಾರ್ಟ್ ಪಾಸ್ ಪಡೆಯಿರಿ',
    consentError: 'ದಯವಿಟ್ಟು ಕಡ್ಡಾಯ DPDP ಪ್ರವೇಶ ಸಮ್ಮತಿ ಬಾಕ್ಸ್ ಅನ್ನು ಆಯ್ಕೆ ಮಾಡಿ.',
    dpdpTitle: 'DPDP ಕಾಯ್ದೆ (2023) ಗೌಪ್ಯತಾ ಸೂಚನೆ',
    dpdpShow: 'ಪೂರ್ಣ ವಿವರ ಓದಿ',
    dpdpHide: 'ವಿಷಯ ಮುಚ್ಚಿ',
    dpdpFiduciary: 'ಡೇಟಾ ನಿಯಂತ್ರಕರು:',
    dpdpProcessor: 'ತಂತ್ರಜ್ಞಾನ ಸಂಸ್ಥೆ:',
    dpdpRetention: 'ಡೇಟಾ ಉಳಿಕೆ:',
    dpdpDays: 'ದಿನಗಳು',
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

const DIGIT_WORDS = {
  zero: '0', oh: '0', o: '0',
  one: '1', two: '2', to: '2', too: '2',
  three: '3', four: '4', for: '4', five: '5',
  six: '6', seven: '7', eight: '8', nine: '9',
  'ಸೊನ್ನೆ': '0', 'ಶೂನ್ಯ': '0', 'ಒಂದು': '1', 'ಎರಡು': '2', 'ಮೂರು': '3',
  'ನಾಲ್ಕು': '4', 'ಐದು': '5', 'ಆರು': '6', 'ಏಳು': '7', 'ಎಂಟು': '8', 'ಒಂಬತ್ತು': '9'
};

function toAsciiDigits(str) {
  return String(str || '').replace(/[೦-೯]/g, ch => String('೦೧೨೩೪೫೬೭೮೯'.indexOf(ch)));
}

function titleCaseName(str) {
  return String(str || '')
    .trim()
    .split(/\s+/)
    .map(w => (/^[a-zA-Z]/.test(w) ? w.charAt(0).toUpperCase() + w.slice(1) : w))
    .join(' ');
}

/**
 * Parse natural spoken voice input (English or Kannada) into walk-in fields:
 * e.g. "Ramesh Gowda 98450 12345 from Kaveri Agro farmer"
 */
export function parseWalkInSpeech(rawTranscript) {
  const original = toAsciiDigits(rawTranscript || '').trim();
  if (!original) return {};

  // Normalize spoken digit words inside a parallel copy for phone extraction
  const tokens = original.split(/\s+/);
  const convertedTokens = tokens.map(tok => {
    const clean = tok.toLowerCase().replace(/[^a-z\u0C80-\u0CFF0-9]/g, '');
    return DIGIT_WORDS[clean] ?? tok;
  });
  const collapsed = convertedTokens.join(' ');
  const justDigits = collapsed.replace(/\D/g, '');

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
  if (/\b(farmer|agri|agriculture)\b|ರೈತ|ಕೃಷಿ/.test(lower)) category = 'FARMER';
  else if (/\b(trade|buyer|dealer|distributor)\b|ವ್ಯಾಪಾರ|ಖರೀದಿದಾರ/.test(lower)) category = 'TRADE_BUYER';
  else if (/\b(speaker|panelist|keynote)\b|ಭಾಷಣಕಾರ/.test(lower)) category = 'SPEAKER';
  else if (/\b(media|press|journalist|reporter)\b|ಮಾಧ್ಯಮ|ಪತ್ರಿಕೆ/.test(lower)) category = 'MEDIA';
  else if (/\b(delegate)\b|ಪ್ರತಿನಿಧಿ/.test(lower)) category = 'DELEGATE';
  else if (/\b(vip|minister|mla|mp|dignitary)\b|ವಿಐಪಿ|ಸಚಿವ/.test(lower)) category = 'VIP';

  // Strip phone digits, category keywords & filler phrases to isolate Name & Company
  let residual = original
    .replace(/(?:\+?91[\s-]?)?[6-9](?:[\s-]?\d){9}/g, ' ')
    .replace(/\d{5,}/g, ' ')
    .replace(/\b(mobile|phone|number|name is|my name|is|category)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  // Remove trailing/standalone category words if matched
  if (category) {
    residual = residual
      .replace(/\b(farmer|agriculture|agri|trade buyer|trade|buyer|speaker|media|press|delegate|vip)\b/gi, ' ')
      .replace(/(ರೈತರು|ರೈತ|ಕೃಷಿ|ವ್ಯಾಪಾರ ಖರೀದಿದಾರ|ಭಾಷಣಕಾರ|ಮಾಧ್ಯಮ|ಪ್ರತಿನಿಧಿ|ವಿಐಪಿ)/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  let name = '';
  let company = '';
  const compMatch = residual.match(/^(.*?)\s+(?:from|company|of|at|ಸಂಸ್ಥೆ|ಕಂಪನಿ)\s+(.+)$/i);
  if (compMatch) {
    name = titleCaseName(compMatch[1]);
    company = titleCaseName(compMatch[2]);
  } else {
    name = titleCaseName(residual);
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
  const [listeningField, setListeningField] = useState(''); // '' | 'ALL' | 'name' | 'mobile' | 'company'
  const [transcript, setTranscript] = useState('');
  const [voiceError, setVoiceError] = useState('');

  const SpeechRecognition = typeof window !== 'undefined'
    ? (window.SpeechRecognition || window.webkitSpeechRecognition)
    : null;
  const isSupported = Boolean(SpeechRecognition);

  const stopListening = useCallback(() => {
    try { recRef.current?.stop(); } catch {}
    recRef.current = null;
    setListeningField('');
  }, []);

  useEffect(() => () => stopListening(), [stopListening]);

  const startListening = useCallback((fieldMode = 'ALL', speechLangOverride = null) => {
    setVoiceError('');
    setTranscript('');
    if (!SpeechRecognition) {
      setVoiceError(tx(lang, 'voiceNotSupported'));
      return;
    }
    try { recRef.current?.stop(); } catch {}

    const rec = new SpeechRecognition();
    rec.lang = speechLangOverride || (lang === 'kn' ? 'kn-IN' : 'en-IN');
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    rec.continuous = false;

    rec.onresult = (evt) => {
      let text = '';
      let isFinal = false;
      for (let i = evt.resultIndex; i < evt.results.length; i++) {
        text += evt.results[i][0].transcript + ' ';
        if (evt.results[i].isFinal) isFinal = true;
      }
      const cleaned = text.trim();
      setTranscript(cleaned);
      if (isFinal && cleaned) {
        if (fieldMode === 'ALL') {
          onFill(parseWalkInSpeech(cleaned), cleaned);
        } else if (fieldMode === 'mobile') {
          const parsed = parseWalkInSpeech(cleaned);
          const fallbackDigits = toAsciiDigits(cleaned).replace(/\D/g, '').slice(-10);
          const mobile = parsed.mobile || fallbackDigits;
          if (mobile) onFill({ mobile }, cleaned);
        } else if (fieldMode === 'name') {
          onFill({ name: titleCaseName(cleaned) }, cleaned);
        } else if (fieldMode === 'company') {
          onFill({ company: titleCaseName(cleaned) }, cleaned);
        }
      }
    };

    rec.onerror = (evt) => {
      if (evt.error !== 'aborted') {
        setVoiceError(`Voice error (${evt.error}). Check mic permission or type directly.`);
      }
      setListeningField('');
    };
    rec.onend = () => setListeningField('');

    recRef.current = rec;
    setListeningField(fieldMode);
    try {
      rec.start();
    } catch (e) {
      setVoiceError(e.message || 'Could not start microphone.');
      setListeningField('');
    }
  }, [SpeechRecognition, lang, onFill]);

  return {
    isSupported,
    listeningField,
    transcript,
    voiceError,
    startListening,
    stopListening
  };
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
  lang = 'en'
}) {
  const header = lang === 'kn'
    ? `🎟️ *${eventName}*\nನಮಸ್ಕಾರ ${visitorName || 'ಅತಿಥಿಗಳೇ'}, ನಿಮ್ಮ ಕಾಗದರಹಿತ ಡಿಜಿಟಲ್ ಸ್ಮಾರ್ಟ್ ಪಾಸ್ ಸಿದ್ಧವಾಗಿದೆ!`
    : `🎟️ *${eventName}*\nNamaskara ${visitorName || 'Guest'}, your Paperless Digital Smart Pass is ready!`;

  const lines = [
    header,
    '',
    `👤 *Pass Holder:* ${visitorName || '-'} (${String(category).replace(/_/g, ' ')})`,
    `⚡ *Express Entry Code:* *${expressCode}*`,
    sharePin ? `🔐 *Stall Share PIN (DPDP):* ${sharePin}` : null,
    `📅 *Dates:* ${startDate} to ${endDate}`,
    `📍 *Venue:* ${venue}`,
    '',
    `📲 *Open QR Smart Pass:* ${passUrl}`,
    '',
    'Powered by Swagatham • Spandana Innovative Technologies'
  ].filter(v => v !== null && v !== undefined && v !== false);

  const message = lines.join('\n');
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
