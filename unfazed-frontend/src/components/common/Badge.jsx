const BADGE_VARIANTS = {
  neutral: 'bg-warm-100 text-ink-muted border-warm-200',
  sage: 'bg-sage-50 text-sage-700 border-sage-200',
  success: 'bg-status-success-bg text-status-success-text border-emerald-200',
  warning: 'bg-status-warning-bg text-status-warning-text border-amber-200',
  danger: 'bg-status-danger-bg text-status-danger-text border-red-200',
};

/**
 * Compact status or category pill.
 */
export default function Badge({
  children,
  variant = 'neutral',
  className = '',
}) {
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${
        BADGE_VARIANTS[variant] || BADGE_VARIANTS.neutral
      } ${className}`}
    >
      {children}
    </span>
  );
}
