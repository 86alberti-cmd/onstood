import React, { useEffect, useMemo, useState } from 'react';
import { supabase } from '../../lib/supabase';
import Avatar from '../Avatar';

function normalizeDashboard(data) {
  if (!data) return null;
  if (Array.isArray(data)) return data[0] || null;
  return data;
}

function formatShortDate(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

function termLabel(term) {
  const from = formatShortDate(term?.started_at);
  const to = formatShortDate(term?.ended_at);
  if (!from) return term?.season_label || '';
  return `${from} – ${to || 'Present'}`;
}

function useCampusStatus(profile) {
  const [status, setStatus] = useState(null);

  useEffect(() => {
    let active = true;
    async function load() {
      if (!profile?.id || profile?.account_type === 'employer') {
        if (active) setStatus(null);
        return;
      }
      const { data, error } = await supabase.rpc('onstood_campus_lead_status', {
        p_user_id: profile.id
      });
      if (!active || error) return;
      setStatus(normalizeDashboard(data));
    }
    load();
    return () => { active = false; };
  }, [profile?.id, profile?.university, profile?.account_type]);

  return status;
}

export function CampusLeadAvatar({ profile, size = 'xl', onImageClick }) {
  const status = useCampusStatus(profile);
  const isFirst = Boolean(status?.is_first_campus_leader);
  const isLead = Boolean(status?.is_lead);

  return (
    <div style={{ position: 'relative', display: 'inline-flex', flexShrink: 0, paddingBottom: (isFirst || isLead) ? 12 : 0 }}>
      <Avatar profile={profile} size={size} onImageClick={onImageClick} showCampusStatus={false} />
      {(isFirst || isLead) ? (
        <div
          title={isFirst
            ? `First Campus Leader · ${status?.first_campus_university || status?.university || profile?.university || ''}`
            : `Campus Leader · ${status?.university || profile?.university || ''}`}
          style={{
            position: 'absolute',
            left: '50%',
            bottom: -4,
            transform: 'translateX(-50%)',
            whiteSpace: 'nowrap',
            padding: '4px 8px',
            borderRadius: 999,
            fontSize: 9,
            fontWeight: 900,
            letterSpacing: '.045em',
            background: isFirst
              ? 'linear-gradient(135deg,#7c2d12,#b45309)'
              : 'linear-gradient(135deg,#111827,#374151)',
            color: '#fff',
            border: '2px solid #fff',
            boxShadow: '0 3px 12px rgba(15,23,42,.22)',
            zIndex: 3
          }}
        >
          {isFirst ? '★ FIRST CAMPUS LEADER' : '🏆 CAMPUS LEADER'}
        </div>
      ) : null}
    </div>
  );
}

export function CampusLeadRecognition({ profile }) {
  const status = useCampusStatus(profile);
  const history = Array.isArray(status?.history) ? status.history : [];

  if (!status || (!status.is_first_campus_leader && !status.is_lead && history.length === 0)) return null;

  return (
    <div style={{
      marginTop: 16,
      paddingTop: 14,
      borderTop: '1px solid rgba(148,163,184,.22)',
      display: 'grid',
      gap: 9
    }}>
      <div style={{ fontSize: 11, fontWeight: 900, letterSpacing: '.07em', color: '#64748b' }}>CAMPUS LEADER RECOGNITION</div>

      {status.is_first_campus_leader ? (
        <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start', flexWrap: 'wrap' }}>
          <span style={{ fontWeight: 900 }}>★ First Campus Leader</span>
          <span className="muted">
            {status.first_campus_university || status.university}
            {status.first_awarded_at ? ` · earned ${formatShortDate(status.first_awarded_at)}` : ''}
          </span>
        </div>
      ) : null}

      {status.is_lead ? (
        <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start', flexWrap: 'wrap' }}>
          <span style={{ fontWeight: 900 }}>🏆 Campus Leader</span>
          <span className="muted">
            {status.season_label || 'Current season'}
            {status.current_term_since ? ` · since ${formatShortDate(status.current_term_since)}` : ''}
          </span>
        </div>
      ) : null}

      {history.length ? (
        <details>
          <summary style={{ cursor: 'pointer', fontSize: 12, fontWeight: 800 }}>Campus Leader history</summary>
          <div style={{ display: 'grid', gap: 6, marginTop: 8 }}>
            {history.map(term => (
              <div key={term.id || `${term.season_label}-${term.started_at}`} className="muted" style={{ fontSize: 12 }}>
                <b style={{ color: 'inherit' }}>{term.university_name || status.university}</b>
                {term.season_label ? ` · ${term.season_label}` : ''}
                {termLabel(term) ? ` · ${termLabel(term)}` : ''}
              </div>
            ))}
          </div>
        </details>
      ) : null}
    </div>
  );
}

export function ShareOnstoodButton({ profile, notify }) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [dashboard, setDashboard] = useState(null);
  const [linkError, setLinkError] = useState('');

  async function loadDashboard() {
    if (!profile?.id) return;
    setLoading(true);
    setLinkError('');

    const [{ data, error }, { data: codeData, error: codeError }] = await Promise.all([
      supabase.rpc('onstood_referral_dashboard'),
      supabase.rpc('onstood_get_or_create_referral_code')
    ]);

    let normalized = normalizeDashboard(data) || {};
    let referralCode = normalized?.referral_code || profile?.onstood_invite_code || '';

    if (!referralCode) {
      referralCode = typeof codeData === 'string'
        ? codeData
        : (Array.isArray(codeData) ? codeData[0] : codeData);
    }

    if (!referralCode) {
      const { data: ownProfile, error: ownProfileError } = await supabase
        .from('profiles')
        .select('onstood_invite_code')
        .eq('id', profile.id)
        .maybeSingle();
      referralCode = ownProfile?.onstood_invite_code || '';
      if (ownProfileError) console.warn('Invite-code fallback unavailable:', ownProfileError.message);
    }

    setLoading(false);

    if (referralCode) {
      setDashboard({ ...normalized, referral_code: referralCode });
      if (error) console.warn('Campus Leader leaderboard unavailable:', error.message);
      return;
    }

    const message = codeError?.message || error?.message || 'Invitation code could not be loaded.';
    console.warn('Referral link unavailable:', message);
    setLinkError(message);
    setDashboard(normalized);
    notify?.('Could not load your personal OnStood invitation link. Please try again.');
  }

  async function openPanel() {
    setOpen(true);
    await loadDashboard();
  }

  const inviteUrl = useMemo(() => {
    const code = dashboard?.referral_code;
    if (!code) return '';
    const base = (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
      ? window.location.origin
      : 'https://onstood.com';
    return `${base}/?invite=${encodeURIComponent(code)}`;
  }, [dashboard?.referral_code]);

  async function copyLink() {
    if (!inviteUrl) return;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      notify?.('Your OnStood invitation link was copied.');
    } catch {
      notify?.('Could not copy the link automatically.');
    }
  }

  function shareTo(url) {
    if (!inviteUrl) return;
    window.open(url, '_blank', 'noopener,noreferrer');
  }

  const university = dashboard?.university || profile?.university || '';
  const top = dashboard?.top10 || [];
  const myRank = dashboard?.rank || null;
  const referrals = dashboard?.referrals || 0;
  const eligible = Boolean(dashboard?.eligible);
  const firstThreshold = Number(dashboard?.first_campus_threshold || 50);
  const firstCampusLeader = dashboard?.first_campus_leader || null;

  return (
    <>
      <button type="button" className="btn primary" onClick={openPanel}>
        🏆 Campus Leader
      </button>

      {open ? (
        <div
          role="dialog"
          aria-modal="true"
          onMouseDown={event => { if (event.target === event.currentTarget) setOpen(false); }}
          style={{
            position: 'fixed', inset: 0, zIndex: 10050,
            background: 'rgba(15,23,42,.48)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            padding: 16
          }}
        >
          <div className="card" style={{ width: 'min(760px,100%)', maxHeight: '88vh', overflowY: 'auto', padding: 22 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 14, alignItems: 'flex-start' }}>
              <div>
                <div style={{ fontSize: 12, fontWeight: 900, letterSpacing: '.08em' }}>ONSTOOD CAMPUS LEADER</div>
                <h2 style={{ margin: '5px 0 6px' }}>Bring OnStood to your campus. Build your place in its story. 🏆</h2>
                <div className="muted">Your competition is your university — not your Connections list.</div>
              </div>
              <button type="button" className="btn subtle" onClick={() => setOpen(false)} aria-label="Close">✕</button>
            </div>

            <div style={{ marginTop: 18, padding: 16, borderRadius: 14, background: 'rgba(15,23,42,.04)' }}>
              <b>How Campus Leader works</b>
              <ol style={{ margin: '10px 0 0', paddingLeft: 20, lineHeight: 1.55 }}>
                <li>Your Campus Leader competition is linked to the <b>official university name registered in your OnStood profile</b>.</li>
                <li>The <b>Top 10</b> shows students registered at that same university, whether or not you are friends, followers or Connections on OnStood.</li>
                <li>Your score is the number of <b>valid new OnStood accounts</b> created through your permanent personal invitation link during the current academic season. The students you invite may come from any university or country.</li>
                <li>The student ranked #1 at the university holds the active <b>Campus Leader</b> title. If another student passes that score, the active title transfers automatically.</li>
                <li>The first student at each university to reach <b>{firstThreshold} valid referrals in one academic season</b> earns the permanent <b>First Campus Leader</b> title for that university.</li>
                <li><b>First Campus Leader is permanent.</b> It does not disappear when another student later becomes Campus Leader or when a new season begins.</li>
                <li>The active Campus Leader score resets automatically for each new OnStood academic season. Previous Campus Leader periods remain on the student's profile with their <b>from–to dates</b>.</li>
                <li>The OnStood academic season runs from <b>1 September to 31 August</b>. The current season is <b>{dashboard?.season_label || 'loading…'}</b>.</li>
                <li>A referral counts only for a real, confirmed new account. Self-referrals, duplicate/artificial accounts or fraudulent signups do not count and may remove eligibility.</li>
                <li>If a referred account is permanently deleted, it no longer counts toward the active score. Historical titles already earned remain part of the student's profile history.</li>
                <li><b>Use the official full name of your university.</b> Different or misleading university names can place students in different leaderboards and may make an account ineligible for recognition.</li>
              </ol>
            </div>

            {!eligible ? (
              <div style={{ marginTop: 14, padding: 12, borderRadius: 12, background: '#fff7ed', border: '1px solid #fed7aa' }}>
                <b>Add your university to join the campus competition.</b> Your invitation link already works, but your official university name is required for the Top 10, Campus Leader and First Campus Leader recognition.
              </div>
            ) : null}

            {firstCampusLeader ? (
              <div style={{ marginTop: 14, padding: 12, borderRadius: 12, border: '1px solid rgba(180,83,9,.28)', background: 'rgba(245,158,11,.08)' }}>
                <b>★ First Campus Leader · {university}</b>
                <div className="muted" style={{ marginTop: 4 }}>
                  {firstCampusLeader.user_id === profile?.id ? 'You hold this permanent university title.' : `${firstCampusLeader.name || ''} ${firstCampusLeader.surname || ''}`.trim() || 'This title has already been earned.'}
                  {firstCampusLeader.awarded_at ? ` · ${formatShortDate(firstCampusLeader.awarded_at)}` : ''}
                </div>
              </div>
            ) : eligible ? (
              <div style={{ marginTop: 14, padding: 12, borderRadius: 12, border: '1px solid rgba(148,163,184,.28)' }}>
                <b>★ First Campus Leader is still open at {university}.</b>
                <div className="muted" style={{ marginTop: 4 }}>Be the first student at this university to reach {firstThreshold} valid referrals in one season.</div>
              </div>
            ) : null}

            <div style={{ marginTop: 18 }}>
              <b>Your Campus Leader invitation link</b>
              <div className="muted" style={{ marginTop: 4, fontSize: 12 }}>People who register through this link are attributed to you; they do not have to study at your university.</div>
              {loading ? <div className="muted" style={{ marginTop: 8 }}>Loading…</div> : (
                <>
                  <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
                    <input readOnly value={inviteUrl} placeholder="Your personal link is loading…" style={{ flex: '1 1 360px', minWidth: 0 }} onFocus={e => e.target.select()} />
                    <button type="button" className="btn primary" onClick={copyLink} disabled={!inviteUrl}>Copy invitation link</button>
                  </div>
                  {dashboard?.referral_code ? (
                    <div className="muted" style={{ marginTop: 7, fontSize: 12 }}>Permanent invitation code: <b>{dashboard.referral_code}</b></div>
                  ) : null}
                  {linkError ? (
                    <div style={{ marginTop: 8, fontSize: 12, color: '#b42318' }}>The invitation link could not be loaded. Close this window and try again.</div>
                  ) : null}
                  <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
                    <button type="button" className="btn subtle" onClick={() => shareTo(`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(inviteUrl)}`)}>LinkedIn</button>
                    <button type="button" className="btn subtle" onClick={() => shareTo(`https://wa.me/?text=${encodeURIComponent(`Discover OnStood — ${inviteUrl}`)}`)}>WhatsApp</button>
                    <button type="button" className="btn subtle" onClick={() => shareTo(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(inviteUrl)}`)}>Facebook</button>
                  </div>
                </>
              )}
            </div>

            <div style={{ marginTop: 22, display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(160px,1fr))', gap: 10 }}>
              <div style={{ padding: 14, borderRadius: 14, border: '1px solid rgba(148,163,184,.28)' }}><div className="muted">Season referrals</div><div style={{ fontSize: 26, fontWeight: 900 }}>{referrals}</div></div>
              <div style={{ padding: 14, borderRadius: 14, border: '1px solid rgba(148,163,184,.28)' }}><div className="muted">University rank</div><div style={{ fontSize: 26, fontWeight: 900 }}>{myRank ? `#${myRank}` : '—'}</div></div>
              <div style={{ padding: 14, borderRadius: 14, border: '1px solid rgba(148,163,184,.28)' }}><div className="muted">Academic season</div><div style={{ fontSize: 15, fontWeight: 800, marginTop: 6 }}>{dashboard?.season_label || '—'}</div></div>
              <div style={{ padding: 14, borderRadius: 14, border: '1px solid rgba(148,163,184,.28)' }}><div className="muted">University</div><div style={{ fontSize: 15, fontWeight: 800, marginTop: 6 }}>{university || 'Not set'}</div></div>
            </div>

            <div style={{ marginTop: 22 }}>
              <h3 style={{ marginBottom: 8 }}>🏆 Top 10 · {university || 'Your university'}</h3>
              <div className="muted" style={{ marginBottom: 9, fontSize: 12 }}>This leaderboard is built from the university name in student profiles — Connections are not used.</div>
              {!eligible ? <div className="muted">Add your official university name to enter the leaderboard.</div> : top.length === 0 ? (
                <div className="muted">No valid referrals in this academic season yet. The race can start with you.</div>
              ) : (
                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                    <thead><tr><th style={{ textAlign: 'left', padding: '8px 6px' }}>Rank</th><th style={{ textAlign: 'left', padding: '8px 6px' }}>Student</th><th style={{ textAlign: 'right', padding: '8px 6px' }}>Referrals</th><th style={{ textAlign: 'right', padding: '8px 6px' }}>Recognition</th></tr></thead>
                    <tbody>
                      {top.map(row => (
                        <tr key={row.user_id} style={{ borderTop: '1px solid rgba(148,163,184,.22)' }}>
                          <td style={{ padding: '10px 6px', fontWeight: 800 }}>#{row.rank}</td>
                          <td style={{ padding: '10px 6px' }}>{row.name}{row.surname ? ` ${row.surname}` : ''}{row.user_id === profile?.id ? ' (You)' : ''}</td>
                          <td style={{ padding: '10px 6px', textAlign: 'right', fontWeight: 800 }}>{row.referrals}</td>
                          <td style={{ padding: '10px 6px', textAlign: 'right', whiteSpace: 'nowrap' }}>
                            {row.is_first_campus_leader ? '★ First Campus Leader' : row.is_lead ? '🏆 Campus Leader' : ''}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
