/**
 * Surface container with warm border and soft shadow.
 */
export function Card({
  children,
  className = '',
  padding = true,
  hoverable = false,
  ...props
}) {
  return (
    <div
      className={`bg-white rounded-xl border border-warm-200 shadow-card ${
        padding ? 'p-5 sm:p-6' : ''
      } ${
        hoverable
          ? 'transition-all duration-200 hover:border-sage-200 hover:shadow-soft hover:-translate-y-0.5'
          : ''
      } ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardHeader({ children, className = '' }) {
  return (
    <div className={`mb-4 flex items-start justify-between gap-4 ${className}`}>
      {children}
    </div>
  );
}

export function CardTitle({ children, className = '' }) {
  return (
    <h2 className={`text-base font-semibold text-charcoal ${className}`}>
      {children}
    </h2>
  );
}

export function CardDescription({ children, className = '' }) {
  return (
    <p className={`text-sm text-ink-muted mt-0.5 ${className}`}>{children}</p>
  );
}

export function CardContent({ children, className = '' }) {
  return <div className={className}>{children}</div>;
}

export function CardFooter({ children, className = '' }) {
  return (
    <div
      className={`mt-5 pt-4 border-t border-warm-100 flex items-center justify-end gap-3 ${className}`}
    >
      {children}
    </div>
  );
}

export default Card;
