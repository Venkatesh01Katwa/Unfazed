import { Link } from 'react-router-dom';
import { Badge, Card } from '../common';
import { formatINR } from '../../utils/mockData';

const MODE_LABELS = {
  video: 'Video',
  'in-person': 'In-person',
  audio: 'Audio',
};

/**
 * Session offering card linking directly into the client booking flow.
 */
export default function ServiceCard({ service, slug }) {
  const { id, title, durationMinutes, modes = [], pricePaise, description } = service;

  return (
    <Card hoverable className="flex flex-col justify-between gap-4">
      <div>
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-charcoal">{title}</h3>
            <p className="text-xs text-ink-muted mt-0.5">
              {durationMinutes} minutes
              {modes.length > 0 &&
                ` · ${modes.map((m) => MODE_LABELS[m] || m).join(' / ')}`}
            </p>
          </div>
          <Badge variant="sage" className="shrink-0">
            {formatINR(pricePaise)}
          </Badge>
        </div>
        {description && (
          <p className="mt-3 text-sm text-ink-muted leading-relaxed">
            {description}
          </p>
        )}
      </div>

      <div className="pt-2">
        <Link
          to={`/${slug}/book?duration=${durationMinutes}&service=${encodeURIComponent(id)}`}
          className="inline-flex items-center justify-center w-full h-9 px-4 rounded-lg text-sm font-medium bg-white text-charcoal border border-warm-200 hover:bg-warm-50 hover:border-warm-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sage-500/60"
        >
          Select {durationMinutes} min session
        </Link>
      </div>
    </Card>
  );
}
