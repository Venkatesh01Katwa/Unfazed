/**
 * Consistent page wrapper providing max-width, spacing, and an optional header.
 */
export default function PageContainer({
  title,
  subtitle,
  actions,
  children,
  maxWidth = 'max-w-6xl',
  className = '',
}) {
  return (
    <div className={`w-full ${maxWidth} mx-auto ${className}`}>
      {(title || subtitle || actions) && (
        <header className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            {title && (
              <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-charcoal">
                {title}
              </h1>
            )}
            {subtitle && (
              <p className="text-sm text-ink-muted mt-1">{subtitle}</p>
            )}
          </div>
          {actions && (
            <div className="flex items-center gap-2.5 shrink-0">{actions}</div>
          )}
        </header>
      )}
      {children}
    </div>
  );
}
