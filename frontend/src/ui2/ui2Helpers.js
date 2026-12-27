export function isTicketResolved(ticket) {
  if (!ticket) return false;
  const st = String(ticket.status || '').toLowerCase();
  return (
    st === 'resolved' ||
    st === 'closed' ||
    st === 'auto_resolved' ||
    st.startsWith('rejected')
  );
}

export function isAwaitingConfirmation(ticket) {
  if (!ticket) return false;
  const st = String(ticket.status || '').toLowerCase();
  return st.includes('awaiting') || st === 'proposed resolved';
}

export function getDeadlinePhrase(ticket) {
  if (!ticket) return '—';
  if (isTicketResolved(ticket)) {
    return 'Met';
  }
  if (isAwaitingConfirmation(ticket)) {
    return 'Awaiting confirmation';
  }
  let daysLeft = null;
  if (ticket.sla_due_date) {
    const dueMs = new Date(String(ticket.sla_due_date).replace(' ', 'T')).getTime();
    if (!Number.isNaN(dueMs)) {
      daysLeft = Math.ceil((dueMs - Date.now()) / (1000 * 60 * 60 * 24));
    }
  } else if (ticket.submission_date && ticket.sla_days) {
    const subMs = new Date(String(ticket.submission_date).replace(' ', 'T')).getTime();
    if (!Number.isNaN(subMs)) {
      const targetMs = subMs + Number(ticket.sla_days) * 24 * 60 * 60 * 1000;
      daysLeft = Math.ceil((targetMs - Date.now()) / (1000 * 60 * 60 * 24));
    }
  }

  if (ticket.is_overdue || (daysLeft !== null && daysLeft < 0)) {
    const past = daysLeft !== null && daysLeft < 0 ? Math.abs(daysLeft) : 1;
    return `Overdue by ${past} ${past === 1 ? 'day' : 'days'}`;
  }
  if (daysLeft === 0) return 'Due today';
  if (daysLeft !== null) {
    return `${daysLeft} ${daysLeft === 1 ? 'day' : 'days'} left`;
  }
  return ticket.sla_days ? `${ticket.sla_days} days` : 'On track';
}

export function getDeadlineColorClass(ticket) {
  const phrase = getDeadlinePhrase(ticket);
  if (phrase === 'Met') return 'text-[var(--ux4g-text-success-default, #166534)] font-semibold';
  if (phrase.startsWith('Overdue')) return 'text-[var(--ux4g-text-error-default, #991b1b)] font-semibold';
  if (phrase === 'Due today' || /^[0-2] day/.test(phrase) || phrase === 'Awaiting confirmation') {
    return 'text-[var(--ux4g-text-warning-default, #92400e)] font-semibold';
  }
  return 'text-[var(--ux4g-text-neutral-primary)]';
}

export function getPlainStatusLabel(status = '') {
  const st = String(status || '').toLowerCase();
  if (st === 'resolved' || st === 'closed' || st === 'auto_resolved') return 'Resolved';
  if (st.includes('awaiting') || st === 'proposed resolved') return 'Fixed - please confirm';
  if (st.includes('dispute') || st.includes('reopen')) return 'Reopened';
  if (st.includes('spam')) return 'Under review';
  if (st === 'in progress') return 'In progress';
  if (st === 'assigned') return 'Assigned';
  return status || 'Received';
}

export function getStatusColorClass(status = '') {
  const label = getPlainStatusLabel(status);
  if (label === 'Resolved') return 'text-[var(--ux4g-text-success-default, #166534)] font-semibold';
  if (label === 'Reopened') return 'text-[var(--ux4g-text-error-default, #991b1b)] font-semibold';
  if (label === 'Fixed - please confirm' || label === 'Under review') return 'text-[var(--ux4g-text-warning-default, #92400e)] font-semibold';
  return 'text-[var(--ux4g-color-primary-600)] font-semibold';
}

export function getProgressStepIndex(ticket) {
  if (!ticket) return 0;
  const st = String(ticket.status || '').toLowerCase();
  if (st === 'resolved' || st === 'closed' || st === 'auto_resolved') return 4;
  if (st.includes('awaiting') || st === 'proposed resolved') return 3;
  if (st === 'in progress' || st.includes('dispute') || st.includes('reopen')) return 2;
  if (ticket.department_id || st === 'assigned') return 1;
  return 0;
}

export function getAgeBucket(ticket) {
  if (!ticket?.submission_date) return '0-2 days';
  const subMs = new Date(String(ticket.submission_date).replace(' ', 'T')).getTime();
  if (Number.isNaN(subMs)) return '0-2 days';
  const days = Math.max(0, Math.floor((Date.now() - subMs) / (1000 * 60 * 60 * 24)));
  if (days <= 2) return '0-2 days';
  if (days <= 7) return '3-7 days';
  if (days <= 14) return '8-14 days';
  return '15+ days';
}
