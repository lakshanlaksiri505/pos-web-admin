export function formatCurrency(cents: number, currency = 'USD'): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
  }).format((cents || 0) / 100);
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function getEffectiveBusinessStatus(
  isActive: boolean,
  subStatus: string | null,
  trialEndsAt: string | null
): 'active' | 'trialing' | 'expired' | 'suspended' {
  if (!isActive || subStatus === 'suspended') return 'suspended';
  if (subStatus === 'active') return 'active';
  if (subStatus === 'trialing') {
    if (trialEndsAt && new Date(trialEndsAt).getTime() <= Date.now()) {
      return 'expired';
    }
    return 'trialing';
  }
  return 'expired';
}
