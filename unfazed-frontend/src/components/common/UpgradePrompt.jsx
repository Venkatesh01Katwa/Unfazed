import { Link } from 'react-router-dom';
import { Badge } from './index';

/**
 * Calm upgrade prompt displayed when a therapist attempts a tier-gated action.
 */
export default function UpgradePrompt({
  title = 'Upgrade your plan to unlock this feature',
  message = 'This capability is available on Professional and Practice Premium plans.',
  currentTier = 'free',
}) {
  return (
    <div className="rounded-xl border border-sage-200 bg-sage-50/70 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="space-y-1">
        <div className="flex items-center gap-2">
          <p className="text-sm font-semibold text-charcoal">{title}</p>
          <Badge variant="neutral" className="capitalize">
            Current: {currentTier}
          </Badge>
        </div>
        <p className="text-xs sm:text-sm text-ink-muted">{message}</p>
      </div>
      <Link
        to="/dashboard/settings"
        className="inline-flex items-center justify-center h-9 px-4 rounded-lg text-xs font-medium bg-sage-500 text-white hover:bg-sage-600 transition-colors shrink-0"
      >
        View Plans →
      </Link>
    </div>
  );
}
