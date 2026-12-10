import React from 'react';
import {
  DigitalSmartPassView,
  ExhibitionRegisterView,
  GroupSmartPassView,
  StallReverseConnectView
} from './ExhibitionPublicViews.jsx';
import { ExhibitionConsole } from './ExhibitionConsole.jsx';

export function getExhibitionRouteMatch() {
  const params = new URLSearchParams(window.location.search);
  const path = window.location.pathname || '';

  const passToken = params.get('exhibitionPass');
  if (passToken) return { type: 'PASS', passToken };

  const groupToken = params.get('groupPass');
  if (groupToken) return { type: 'GROUP_PASS', groupToken };

  const stallToken = params.get('stallConnect');
  if (stallToken) return { type: 'STALL', stallToken };

  const exParam = params.get('exhibition');
  if (exParam || path === '/exhibition' || path.startsWith('/exhibition/')) {
    const pathSlug = path.startsWith('/exhibition/') ? path.replace('/exhibition/', '').split('/')[0] : '';
    const slug = (exParam && exParam !== '1' && exParam !== 'true') ? exParam : (pathSlug || 'first-circle-expo-2027');
    return {
      type: 'REGISTER',
      slug,
      isWalkIn: params.get('walkin') === '1' || params.get('walkin') === 'true',
      counterName: params.get('counter') || 'Gate Express'
    };
  }

  if (params.get('exhibitionPortal') === '1' || path === '/exhibition-portal') {
    return { type: 'PORTAL' };
  }

  return null;
}

export function ExhibitionRouteView({ route }) {
  const goHome = () => { window.location.href = '/'; };
  if (route.type === 'PASS') {
    return <DigitalSmartPassView passToken={route.passToken} onBackHome={() => { window.location.href = '/?exhibitionPortal=1'; }} />;
  }
  if (route.type === 'GROUP_PASS') {
    return <GroupSmartPassView groupToken={route.groupToken} onBackHome={() => { window.location.href = '/?exhibitionPortal=1'; }} />;
  }
  if (route.type === 'STALL') {
    return <StallReverseConnectView stallToken={route.stallToken} onBackHome={goHome} />;
  }
  if (route.type === 'REGISTER') {
    return (
      <ExhibitionRegisterView
        slug={route.slug}
        isWalkIn={route.isWalkIn}
        counterName={route.counterName}
        onBackHome={() => { window.location.href = '/?exhibitionPortal=1'; }}
      />
    );
  }
  if (route.type === 'PORTAL') {
    return <ExhibitionConsole onExitToCore={goHome} />;
  }
  return null;
}
