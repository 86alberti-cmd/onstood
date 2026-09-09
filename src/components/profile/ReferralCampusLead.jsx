import React, { useEffect, useMemo, useState } from 'react';
import { supabase } from '../../lib/supabase';
import Avatar from '../Avatar';

function normalizeDashboard(data) {
  if (!data) return null;
  if (Array.isArray(data)) return data[0] || null;
  return data;
}

export function CampusLeadAvatar({ profile, size = 'xl', onImageClick }) {
  const [status, setStatus] = useState(null);

  useEffect(() => {
    let active = true;
    async function load() {
      if (!profile?.id) return;
      const { data, error } = await supabase.rpc('onstood_campus_lead_status', {
        p_user_id: profile.id
      });
      if (!active || error) return;
      setStatus(normalizeDashboard(data));
    }
    load();
    return () => { active = false; };
  }, [profile?.id, profile?.university]);

  return (
    <div style={{ position: 'relative', display: 'inline-flex', flexShrink: 0 }}>
      <Avatar profile={profile} size={size} onImageClick={onImageClick} />
      {status?.is_lead ? (
        <div
          title={`Campus Lead · ${status.university || profile?.university || ''}`}
          style={{
            position: 'absolute',
            left: '50%',
            bottom: -10,
            transform: 'translateX(-50%)',
            whiteSpace: 'nowrap',
            padding: '4px 8px',
            borderRadius: 999,
            fontSize: 10,
            fontWeight: 900,
            letterSpacing: '.04em',
            background: 'linear-gradient(135deg,#111827,#374151)',
            color: '#fff',
            border: '2px solid #fff',
            boxShadow: '0 3px 12px rgba(15,23,42,.22)',
            zIndex: 3
          }}
        >
          🏆 CAMPUS LEAD
        </div>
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

    // Every account owns one permanent invite code. The dashboard RPC returns
    // both that code and the live university leaderboard. A separate code RPC
    // is kept as a fallback so leaderboard issues can never hide the link.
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

    // Final database fallback: read only the signed-in user's own permanent code.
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
      if (error) console.warn('Campus Lead leaderboard unavailable:', error.message);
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

  return (
    <>
      <button type="button" className="btn primary" onClick={openPanel}>
        🌍 Share OnStood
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
          <div className="card" style={{ width: 'min(720px,100%)', maxHeight: '88vh', overflowY: 'auto', padding: 22 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 14, alignItems: 'flex-start' }}>
              <div>
                <div style={{ fontSize: 12, fontWeight: 900, letterSpacing: '.08em' }}>ONSTOOD CAMPUS LEAD</div>
                <h2 style={{ margin: '5px 0 6px' }}>Share OnStood. Lead your campus. 🏆</h2>
                <div className="muted">The competition is automatic and updates as new verified accounts join.</div>
              </div>
              <button type="button" className="btn subtle" onClick={() => setOpen(false)} aria-label="Close">✕</button>
            </div>

            <div style={{ marginTop: 18, padding: 16, borderRadius: 14, background: 'rgba(15,23,42,.04)' }}>
              <b>How it works & rules</b>
              <ol style={{ margin: '10px 0 0', paddingLeft: 20, lineHeight: 1.55 }}>
                <li>Every OnStood account receives <b>one permanent unique invitation code</b> when its profile is created. Your personal Share OnStood link is built from that code.</li>
                <li>Share it anywhere you want. The people you bring may come from <b>any university or country</b>.</li>
                <li>A referral counts only when a new person joins through your link and creates a real, confirmed OnStood account. The new account is permanently attributed to the invitation code that brought it.</li>
                <li>Self-referrals, duplicate accounts or artificial/fraudulent signups do not count and may remove eligibility.</li>
                <li>If a referred account is permanently deleted from OnStood, it no longer counts. Your referral total, ranking and Campus Lead title update automatically.</li>
                <li>Your Campus Lead competition is based on the <b>university registered in your own OnStood profile</b>.</li>
                <li><b>Use the official full name of your university in your profile.</b> An incorrect, invented, incomplete or misleading university name can place you in the wrong leaderboard and can make you ineligible for the title.</li>
                <li>The eligible student with the highest number of valid referrals at that university holds the <b>Campus Lead</b> title.</li>
                <li>The title is not permanent. If another student at the same university passes your valid-referral total, the title transfers automatically.</li>
                <li>The Top 10 below shows the current competition at your university.</li>
              </ol>
            </div>

            {!eligible ? (
              <div style={{ marginTop: 14, padding: 12, borderRadius: 12, background: '#fff7ed', border: '1px solid #fed7aa' }}>
                <b>University required only for the Campus Lead competition.</b> You can share your personal invitation link now. Add your university's official full name to your profile to enter its leaderboard and become eligible for Campus Lead.
              </div>
            ) : null}

            <div style={{ marginTop: 18 }}>
              <b>Your personal invitation link</b>
              {loading ? <div className="muted" style={{ marginTop: 8 }}>Loading…</div> : (
                <>
                  <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
                    <input readOnly value={inviteUrl} placeholder="Your personal link is loading…" style={{ flex: '1 1 360px', minWidth: 0 }} onFocus={e => e.target.select()} />
                    <button type="button" className="btn primary" onClick={copyLink} disabled={!inviteUrl}>Copy link</button>
                  </div>
                  {dashboard?.referral_code ? (
                    <div className="muted" style={{ marginTop: 7, fontSize: 12 }}>Your permanent invitation code: <b>{dashboard.referral_code}</b></div>
                  ) : null}
                  {linkError ? (
                    <div style={{ marginTop: 8, fontSize: 12, color: '#b42318' }}>The invitation link could not be loaded. Close this window and try again.</div>
                  ) : null}
                  <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
                    <button type="button" className="btn subtle" onClick={() => shareTo(`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(inviteUrl)}`)}>LinkedIn</button>
                    <button type="button" className="btn subtle" onClick={() => shareTo(`https://wa.me/?text=${encodeURIComponent(`Try OnStood — ${inviteUrl}`)}`)}>WhatsApp</button>
                    <button type="button" className="btn subtle" onClick={() => shareTo(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(inviteUrl)}`)}>Facebook</button>
                  </div>
                </>
              )}
            </div>

            <div style={{ marginTop: 22, display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(160px,1fr))', gap: 10 }}>
              <div style={{ padding: 14, borderRadius: 14, border: '1px solid rgba(148,163,184,.28)' }}><div className="muted">Your referrals</div><div style={{ fontSize: 26, fontWeight: 900 }}>{referrals}</div></div>
              <div style={{ padding: 14, borderRadius: 14, border: '1px solid rgba(148,163,184,.28)' }}><div className="muted">Your rank</div><div style={{ fontSize: 26, fontWeight: 900 }}>{myRank ? `#${myRank}` : '—'}</div></div>
              <div style={{ padding: 14, borderRadius: 14, border: '1px solid rgba(148,163,184,.28)' }}><div className="muted">University</div><div style={{ fontSize: 15, fontWeight: 800, marginTop: 6 }}>{university || 'Not set'}</div></div>
            </div>

            <div style={{ marginTop: 22 }}>
              <h3 style={{ marginBottom: 8 }}>🏆 Top 10 · {university || 'Your university'}</h3>
              {!eligible ? <div className="muted">Add your official university name to enter the leaderboard.</div> : top.length === 0 ? (
                <div className="muted">No valid referrals yet. The first race starts with you.</div>
              ) : (
                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                    <thead><tr><th style={{ textAlign: 'left', padding: '8px 6px' }}>Rank</th><th style={{ textAlign: 'left', padding: '8px 6px' }}>Student</th><th style={{ textAlign: 'right', padding: '8px 6px' }}>Referrals</th><th style={{ textAlign: 'right', padding: '8px 6px' }}>Status</th></tr></thead>
                    <tbody>
                      {top.map(row => (
                        <tr key={row.user_id} style={{ borderTop: '1px solid rgba(148,163,184,.22)' }}>
                          <td style={{ padding: '10px 6px', fontWeight: 800 }}>#{row.rank}</td>
                          <td style={{ padding: '10px 6px' }}>{row.name}{row.surname ? ` ${row.surname}` : ''}{row.user_id === profile?.id ? ' (You)' : ''}</td>
                          <td style={{ padding: '10px 6px', textAlign: 'right', fontWeight: 800 }}>{row.referrals}</td>
                          <td style={{ padding: '10px 6px', textAlign: 'right' }}>{row.is_lead ? '🏆 Campus Lead' : ''}</td>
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
