import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Send,
  ShieldAlert,
  XCircle,
} from 'lucide-react';

const STATUS_BADGE_CONFIG = {
  NEEDS_VERIFICATION: {
    label: 'Needs Verification',
    Icon: Clock,
    className: 'bg-teal-50 text-teal-950 border-teal-300',
  },
  HUMAN_REVIEW: {
    label: 'Human Review',
    Icon: ShieldAlert,
    className: 'bg-amber-50 text-amber-950 border-amber-300',
  },
  AUTO_ROUTED: {
    label: 'Auto-Routed',
    Icon: Send,
    className: 'bg-blue-50 text-civic-800 border-blue-200',
  },
  RESOLVED: {
    label: 'Resolved',
    Icon: CheckCircle2,
    className: 'bg-emerald-50 text-emerald-950 border-emerald-300',
  },
  SLA_BREACH_RISK: {
    label: 'SLA Breach Risk',
    Icon: AlertTriangle,
    className: 'bg-rose-50 text-rose-950 border-rose-300',
  },
  REJECTED: {
    label: 'Rejected',
    Icon: XCircle,
    className: 'bg-slate-100 text-slate-800 border-slate-300',
  },
};

export function resolveStatusBadgeKey({ variant, status, ticket } = {}) {
  if (variant) {
    const v = String(variant).trim().toUpperCase().replace(/[\s-]+/g, '_');
    if (STATUS_BADGE_CONFIG[v]) return v;
  }

  const rawStatus = String(status || ticket?.status || '').trim();
  const st = rawStatus.toLowerCase();
  const gate = String(ticket?.policy_gate_status || '').toUpperCase();

  if (st.startsWith('rejected')) return 'REJECTED';
  if (st === 'resolved' || st === 'closed') return 'RESOLVED';
  if (
    st === 'resolved - awaiting citizen confirmation' ||
    st === 'proposed resolved' ||
    st === 'auto_resolved' ||
    st.includes('awaiting') ||
    st.includes('verification') ||
    st === 'flagged - spam review' ||
    Number(ticket?.open_info_requests_count || 0) > 0
  ) {
    return 'NEEDS_VERIFICATION';
  }
  if (
    st.includes('dispute') ||
    st.includes('reopen') ||
    st === 'pending review' ||
    gate === 'HUMAN_REVIEW_REQUIRED' ||
    ticket?.sensitive ||
    ticket?.identity_hiding
  ) {
    return 'HUMAN_REVIEW';
  }
  if (st === 'sla_breach_risk' || st.includes('breach')) {
    return 'SLA_BREACH_RISK';
  }
  return 'AUTO_ROUTED';
}

export function StatusBadge({
  ticket = null,
  status = '',
  variant = '',
  size = 'sm',
  className = '',
}) {
  const key = resolveStatusBadgeKey({ variant, status, ticket });
  const cfg = STATUS_BADGE_CONFIG[key] || STATUS_BADGE_CONFIG.AUTO_ROUTED;
  const Icon = cfg.Icon;
  const rawTitle = status || ticket?.status || cfg.label;
  const padClass = size === 'md' ? 'px-3 py-1 text-xs' : 'px-2.5 py-0.5 text-xs';

  return (
    <span
      title={rawTitle}
      className={`inline-flex items-center gap-1.5 rounded-full font-semibold border whitespace-nowrap ${padClass} ${cfg.className} ${className}`}
    >
      <Icon size={13} className="flex-shrink-0" aria-hidden="true" />
      <span>{cfg.label}</span>
    </span>
  );
}

export default StatusBadge;
