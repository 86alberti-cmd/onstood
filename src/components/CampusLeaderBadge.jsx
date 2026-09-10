import React from 'react';
import { useCampusLeaderBadge } from '../lib/campusLeaders';

export default function CampusLeaderBadge({
  profile,
  compact = false,
  iconOnly = false,
  style
}) {
  const status = useCampusLeaderBadge(profile);
  const isFirst = Boolean(status?.is_first_campus_leader);
  const isLead = Boolean(status?.is_lead);

  if (!isFirst && !isLead) return null;

  const label = isFirst ? 'First Campus Leader' : 'Campus Leader';
  const icon = isFirst ? '★' : '🏆';
  const university = isFirst
    ? status?.first_campus_university || status?.university || profile?.university || ''
    : status?.university || profile?.university || '';

  if (iconOnly) {
    return (
      <span
        title={`${label}${university ? ` · ${university}` : ''}`}
        aria-label={label}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: 16,
          height: 16,
          borderRadius: '50%',
          fontSize: isFirst ? 10 : 9,
          lineHeight: 1,
          background: isFirst
            ? 'linear-gradient(135deg,#92400e,#d97706)'
            : 'linear-gradient(135deg,#1e293b,#475569)',
          color: '#fff',
          border: '2px solid #fff',
          boxShadow: '0 2px 7px rgba(15,23,42,.22)',
          ...style
        }}
      >
        {icon}
      </span>
    );
  }

  return (
    <span
      title={`${label}${university ? ` · ${university}` : ''}`}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 4,
        width: 'fit-content',
        maxWidth: '100%',
        padding: compact ? '2px 6px' : '3px 7px',
        borderRadius: 999,
        fontSize: compact ? 9 : 10,
        lineHeight: 1.2,
        fontWeight: 900,
        letterSpacing: '.025em',
        whiteSpace: 'nowrap',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        background: isFirst
          ? 'linear-gradient(135deg,rgba(146,64,14,.12),rgba(217,119,6,.14))'
          : 'rgba(30,41,59,.08)',
        color: isFirst ? '#92400e' : '#334155',
        border: isFirst
          ? '1px solid rgba(217,119,6,.22)'
          : '1px solid rgba(71,85,105,.16)',
        ...style
      }}
    >
      <span aria-hidden="true">{icon}</span>
      <span>{label}</span>
    </span>
  );
}
