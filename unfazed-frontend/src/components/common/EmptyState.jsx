/**
 * Clean empty state for lists, tables, and sections without data yet.
 */
export default function EmptyState({
  icon,
  title,
  description,
  action,
  className = '',
}) {
  return (
    <div
      className={`bg-white border border-warm-200 rounded-xl py-12 px-6 text-center shadow-card ${className}`}
    >
      {icon && (
        <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-sage-50 text-sage-600">
          {icon}
        </div>
      )}
      <h3 className="text-sm font-semibold text-charcoal">{title}</h3>
      {description && (
        <p className="mt-1 text-sm text-ink-muted max-w-sm mx-auto">
          {description}
        </p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
