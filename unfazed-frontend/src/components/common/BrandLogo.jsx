import { Link } from 'react-router-dom';

/**
 * Simple, calm wordmark for Unfazed.
 */
export default function BrandLogo({ to = '/', subtitle }) {
  return (
    <Link
      to={to}
      className="inline-flex items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sage-500/60 rounded-lg"
    >
      <span
        className="flex h-8 w-8 items-center justify-center rounded-lg bg-sage-500 text-white font-semibold text-sm shrink-0"
        aria-hidden="true"
      >
        U
      </span>
      <span className="flex flex-col leading-tight">
        <span className="text-base font-semibold tracking-tight text-charcoal">
          Unfazed
        </span>
        {subtitle && (
          <span className="text-[11px] text-ink-muted">{subtitle}</span>
        )}
      </span>
    </Link>
  );
}
