import { forwardRef, useId } from 'react';

const BASE_FIELD_CLASSES =
  'w-full rounded-lg border bg-white px-3.5 py-2 text-sm text-charcoal placeholder:text-ink-subtle transition-colors duration-150 focus:outline-none focus:ring-2 focus:ring-sage-500/30 focus:border-sage-500 disabled:bg-warm-50 disabled:text-ink-muted disabled:cursor-not-allowed';

function FieldWrapper({ id, label, error, helperText, required, children }) {
  const errorId = error ? `${id}-error` : undefined;
  const helperId = helperText && !error ? `${id}-helper` : undefined;

  return (
    <div className="space-y-1.5">
      {label && (
        <label
          htmlFor={id}
          className="block text-sm font-medium text-charcoal"
        >
          {label}
          {required && (
            <span className="text-status-danger-text ml-0.5" aria-hidden="true">
              *
            </span>
          )}
        </label>
      )}
      {children({
        id,
        'aria-invalid': error ? 'true' : undefined,
        'aria-describedby': errorId || helperId,
      })}
      {error && (
        <p id={errorId} className="text-xs text-status-danger-text" role="alert">
          {error}
        </p>
      )}
      {helperText && !error && (
        <p id={helperId} className="text-xs text-ink-muted">
          {helperText}
        </p>
      )}
    </div>
  );
}

/**
 * Accessible text input with label, helper text, and validation error state.
 */
const Input = forwardRef(
  ({ label, error, helperText, required, id, className = '', ...props }, ref) => {
    const generatedId = useId();
    const fieldId = id || generatedId;

    return (
      <FieldWrapper
        id={fieldId}
        label={label}
        error={error}
        helperText={helperText}
        required={required}
      >
        {(a11yProps) => (
          <input
            ref={ref}
            required={required}
            className={`${BASE_FIELD_CLASSES} h-10 ${
              error
                ? 'border-red-300 focus:border-red-500 focus:ring-red-200'
                : 'border-warm-200 hover:border-warm-300'
            } ${className}`}
            {...a11yProps}
            {...props}
          />
        )}
      </FieldWrapper>
    );
  }
);

Input.displayName = 'Input';

/**
 * Accessible multiline textarea sharing the same field chrome and validation pattern.
 */
export const Textarea = forwardRef(
  (
    { label, error, helperText, required, id, rows = 4, className = '', ...props },
    ref
  ) => {
    const generatedId = useId();
    const fieldId = id || generatedId;

    return (
      <FieldWrapper
        id={fieldId}
        label={label}
        error={error}
        helperText={helperText}
        required={required}
      >
        {(a11yProps) => (
          <textarea
            ref={ref}
            rows={rows}
            required={required}
            className={`${BASE_FIELD_CLASSES} py-2.5 resize-y ${
              error
                ? 'border-red-300 focus:border-red-500 focus:ring-red-200'
                : 'border-warm-200 hover:border-warm-300'
            } ${className}`}
            {...a11yProps}
            {...props}
          />
        )}
      </FieldWrapper>
    );
  }
);

Textarea.displayName = 'Textarea';

/**
 * Accessible select dropdown sharing the same field chrome and validation pattern.
 */
export const Select = forwardRef(
  (
    { label, error, helperText, required, id, children, className = '', ...props },
    ref
  ) => {
    const generatedId = useId();
    const fieldId = id || generatedId;

    return (
      <FieldWrapper
        id={fieldId}
        label={label}
        error={error}
        helperText={helperText}
        required={required}
      >
        {(a11yProps) => (
          <select
            ref={ref}
            required={required}
            className={`${BASE_FIELD_CLASSES} h-10 ${
              error
                ? 'border-red-300 focus:border-red-500 focus:ring-red-200'
                : 'border-warm-200 hover:border-warm-300'
            } ${className}`}
            {...a11yProps}
            {...props}
          >
            {children}
          </select>
        )}
      </FieldWrapper>
    );
  }
);

Select.displayName = 'Select';

export default Input;
