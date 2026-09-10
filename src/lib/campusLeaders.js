import { useEffect, useState } from 'react';
import { supabase } from './supabase';

const badgeCache = new Map();
const listeners = new Map();
const pendingIds = new Set();
let flushTimer = null;
const CACHE_TTL_MS = 60 * 1000;

function emptyBadge(userId) {
  return {
    user_id: userId,
    is_lead: false,
    is_first_campus_leader: false,
    university: '',
    first_campus_university: null
  };
}

function emit(userId, value) {
  const bucket = listeners.get(userId);
  if (!bucket) return;
  bucket.forEach(listener => listener(value));
}

async function flushBadgeQueue() {
  flushTimer = null;
  const ids = Array.from(pendingIds);
  pendingIds.clear();
  if (!ids.length) return;

  const chunks = [];
  for (let index = 0; index < ids.length; index += 100) {
    chunks.push(ids.slice(index, index + 100));
  }

  for (const chunk of chunks) {
    const { data, error } = await supabase.rpc('onstood_campus_badges', {
      p_user_ids: chunk
    });

    const now = Date.now();
    if (error) {
      console.warn('Campus Leader badges unavailable:', error.message);
      chunk.forEach(userId => {
        const fallback = badgeCache.get(userId)?.value || emptyBadge(userId);
        badgeCache.set(userId, { value: fallback, loadedAt: now });
        emit(userId, fallback);
      });
      continue;
    }

    const rows = Array.isArray(data) ? data : [];
    const byId = new Map(rows.map(row => [row?.user_id, row]));

    chunk.forEach(userId => {
      const value = {
        ...emptyBadge(userId),
        ...(byId.get(userId) || {})
      };
      badgeCache.set(userId, { value, loadedAt: now });
      emit(userId, value);
    });
  }
}

function queueBadge(userId, force = false) {
  if (!userId) return;
  const cached = badgeCache.get(userId);
  if (!force && cached && Date.now() - cached.loadedAt < CACHE_TTL_MS) return;

  pendingIds.add(userId);
  if (!flushTimer) {
    flushTimer = setTimeout(flushBadgeQueue, 20);
  }
}

export function invalidateCampusLeaderBadge(userId) {
  if (userId) {
    badgeCache.delete(userId);
    queueBadge(userId, true);
    return;
  }
  badgeCache.clear();
}

export function useCampusLeaderBadge(profileOrId) {
  const userId = typeof profileOrId === 'string' ? profileOrId : profileOrId?.id;
  const accountType = typeof profileOrId === 'string' ? 'student' : profileOrId?.account_type;
  const [badge, setBadge] = useState(() => {
    if (!userId || accountType === 'employer') return null;
    return badgeCache.get(userId)?.value || null;
  });

  useEffect(() => {
    if (!userId || accountType === 'employer') {
      setBadge(null);
      return undefined;
    }

    const cached = badgeCache.get(userId)?.value || null;
    setBadge(cached);

    let bucket = listeners.get(userId);
    if (!bucket) {
      bucket = new Set();
      listeners.set(userId, bucket);
    }
    bucket.add(setBadge);
    queueBadge(userId);

    return () => {
      bucket.delete(setBadge);
      if (!bucket.size) listeners.delete(userId);
    };
  }, [userId, accountType]);

  return badge;
}
