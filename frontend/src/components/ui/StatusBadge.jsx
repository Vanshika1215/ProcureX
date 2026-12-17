import { STATUS_BADGE_MAP } from '../../utils/formatters';

export default function StatusBadge({ status, labelOverride }) {
  const key = String(status || '').toUpperCase();
  const meta = STATUS_BADGE_MAP[key] || { label: status || 'Unknown', tone: 'neutral' };
  return <span className={`badge badge-${meta.tone}`}>{labelOverride || meta.label}</span>;
}
