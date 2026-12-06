import { forwardRef } from 'react';

const VARIANT_CLASSES = {
  primary:
    'bg-sage-500 text-white hover:bg-sage-600 active:bg-sage-700 border border-transparent shadow-xs',
  secondary:
    'bg-white text-charcoal border border-warm-200 hover:bg-warm-50 hover:border-warm-300 shadow-xs',
  ghost:
    'bg-transparent text-ink-muted hover:text-charcoal hover:bg-warm-100 border border-transparent',
  danger:
    'bg-status-danger-bg text-status-danger-text border border-red-200 hover:bg-red-100',
};

const SIZE_CLASSES = {
  sm: 'h-8 px-3 text-xs rounded-lg gap-1.5',
  md: 'h-10 px-4 text-sm rounded-lg gap-2',
  lg: 'h-11 px-5 text-sm rounded-xl gap-2',
};

/**
 * Reusable button component with consistent variants, sizes, and loading state.
 */
const Button = forwardRef(
  (
    {
      children,
      variant = 'primary',
      size = 'md',
      type = 'button',
      loading = false,
      disabled = false,
      className = '',
      ...props
    },
    ref
  ) => {
    const isDisabled = disabled || loading;

    return (
      <button
        ref={ref}
        type={type}
        disabled={isDisabled}
        aria-busy={loading || undefined}
        className={`inline-flex items-center justify-center font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sage-500/60 focus-visible:ring-offset-2 focus-visible:ring-offset-cream disabled:opacity-55 disabled:pointer-events-none cursor-pointer ${
          VARIANT_CLASSES[variant] || VARIANT_CLASSES.primary
        } ${SIZE_CLASSES[size] || SIZE_CLASSES.md} ${className}`}
        {...props}
      >
        {loading && (
          <svg
            className="h-4 w-4 animate-spin shrink-0"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
          >
            <circle
              className="opacity-25"
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth="4"
            />
            <path
              className="opacity-75"
              fill="currentColor"
              d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"
            />
          </svg>
        )}
        {children}
      </button>
    );
  }
);

Button.displayName = 'Button';

export default Button;
