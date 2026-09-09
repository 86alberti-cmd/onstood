import { supabase } from './supabase';

const INVITE_STORAGE_KEY = 'onstood_invite_code';

export function captureInviteCodeFromUrl() {
  try {
    const url = new URL(window.location.href);
    const code = (url.searchParams.get('invite') || '').trim().toUpperCase();
    if (code) {
      localStorage.setItem(INVITE_STORAGE_KEY, code);
    }
    return code;
  } catch {
    return '';
  }
}

export function getStoredInviteCode() {
  try {
    return (localStorage.getItem(INVITE_STORAGE_KEY) || '').trim().toUpperCase();
  } catch {
    return '';
  }
}

export function clearStoredInviteCode() {
  try {
    localStorage.removeItem(INVITE_STORAGE_KEY);
  } catch {
    // Storage may be unavailable in some privacy modes.
  }
}

export async function claimStoredReferral(user) {
  if (!user?.id) return;

  const metadataCode = (user.user_metadata?.onstood_invite_code || '').trim();
  const storedCode = getStoredInviteCode();
  const code = metadataCode || storedCode;
  if (!code) return;

  const { error } = await supabase.rpc('onstood_claim_referral', {
    p_code: code
  });

  if (!error) {
    clearStoredInviteCode();
  } else {
    console.warn('Referral claim skipped:', error.message);
  }
}
