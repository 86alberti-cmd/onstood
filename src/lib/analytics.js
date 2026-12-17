import { supabase } from './supabase';

const VISITOR_KEY = 'onstood.analytics.visitor';
const SOURCE_KEY = 'onstood.analytics.source';
const SESSION_KEY = 'onstood.analytics.session';

function makeId(prefix = 'evt') {
  try {
    if (globalThis.crypto?.randomUUID) {
      return `${prefix}_${globalThis.crypto.randomUUID()}`;
    }
  } catch {}

  const randomPart = Math.random().toString(36).slice(2);
  const timePart = Date.now().toString(36);
  return `${prefix}_${timePart}_${randomPart}`;
}

function safeStorage(storage, key, fallbackFactory) {
  try {
    const current = storage.getItem(key);
    if (current) return current;
    const next = fallbackFactory();
    storage.setItem(key, next);
    return next;
  } catch {
    return fallbackFactory();
  }
}

function cleanSource(value) {
  const source = String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return source || 'direct';
}

export function getFunnelContext() {
  const visitorId = safeStorage(
    window.localStorage,
    VISITOR_KEY,
    () => makeId('visitor')
  );

  const sessionId = safeStorage(
    window.sessionStorage,
    SESSION_KEY,
    () => makeId('session')
  );

  let source = 'direct';

  try {
    const url = new URL(window.location.href);
    const incoming =
      url.searchParams.get('ref') ||
      url.searchParams.get('utm_source') ||
      '';

    const stored = window.localStorage.getItem(SOURCE_KEY) || '';

    if (incoming) {
      source = cleanSource(incoming);
      window.localStorage.setItem(SOURCE_KEY, source);
     } else {
      const previous = document.referrer ? new URL(document.referrer) : null;
      if (previous && previous.origin !== url.origin) {
        const host = previous.hostname.toLowerCase().replace(/^www\./, '');
        source = cleanSource(/(^|\.)google\.[a-z.]+$/.test(host) ? 'google' : host);
        window.localStorage.setItem(SOURCE_KEY, source);
      } else if (stored) {
        source = cleanSource(stored);
      }
    }
  } catch {
    source = 'direct';
  }

  return {
    visitorId,
    sessionId,
    source,
    path: (window.location.pathname || '/').slice(0, 200)
  };
}

export async function trackFunnelEvent(eventName, options = {}) {
  try {
    const context = getFunnelContext();
    const onceKey = options.oncePerSession
      ? `onstood.analytics.once.${eventName}`
      : '';

    if (onceKey) {
      try {
        if (window.sessionStorage.getItem(onceKey) === '1') return true;
      } catch {}
    }

    const eventKey = options.eventKey || makeId(eventName);

    const { data, error } = await supabase.rpc('onstood_track_funnel_event', {
      p_event_name: eventName,
      p_visitor_id: context.visitorId,
      p_session_id: context.sessionId,
      p_source: context.source,
      p_path: context.path,
      p_event_key: eventKey
    });

    if (!error && data !== false && onceKey) {
      try {
        window.sessionStorage.setItem(onceKey, '1');
      } catch {}
    }

    if (error) {
      console.warn('OnStood funnel tracking:', error.message || error);
      return false;
    }

    return data !== false;
  } catch (error) {
    console.warn('OnStood funnel tracking:', error?.message || error);
    return false;
  }
}
