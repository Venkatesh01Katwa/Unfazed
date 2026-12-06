import { Link } from 'react-router-dom';
import { Badge, Card } from '../common';

const MODE_LABELS = {
  video: 'Video Call',
  'in-person': 'In-Person',
  audio: 'Audio Call',
};

function getInitials(name = '') {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');
}

/**
 * Public therapist profile hero header with avatar/initials, credentials, modes, and booking CTA.
 */
export default function Hero({ therapist }) {
  const {
    slug,
    name,
    profilePhoto,
    qualifications = [],
    languages = [],
    sessionModes = [],
    location,
  } = therapist;

  return (
    <Card className="p-6 sm:p-8">
      <div className="flex flex-col sm:flex-row sm:items-center gap-6">
        {profilePhoto ? (
          <img
            src={profilePhoto}
            alt={name}
            className="h-20 w-20 sm:h-24 sm:w-24 rounded-2xl object-cover border border-warm-200 shrink-0"
          />
        ) : (
          <div
            aria-hidden="true"
            className="h-20 w-20 sm:h-24 sm:w-24 rounded-2xl bg-sage-100 text-sage-700 border border-sage-200 flex items-center justify-center text-2xl font-semibold shrink-0"
          >
            {getInitials(name) || 'T'}
          </div>
        )}

        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-charcoal">
              {name}
            </h1>
            {location && <Badge variant="neutral">{location}</Badge>}
          </div>

          {qualifications.length > 0 && (
            <p className="mt-1.5 text-sm font-medium text-ink-muted">
              {qualifications.join(' · ')}
            </p>
          )}

          <div className="mt-3 flex flex-wrap items-center gap-2">
            {sessionModes.map((mode) => (
              <Badge key={mode} variant="sage">
                {MODE_LABELS[mode] || mode}
              </Badge>
            ))}
            {languages.length > 0 && (
              <span className="text-xs text-ink-muted ml-0.5">
                Languages: <strong className="font-medium text-charcoal">{languages.join(', ')}</strong>
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-col sm:items-end gap-2 shrink-0">
          <Link
            to={`/${slug}/book`}
            className="inline-flex items-center justify-center h-11 px-5 rounded-xl text-sm font-medium bg-sage-500 text-white hover:bg-sage-600 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sage-500/60 focus-visible:ring-offset-2"
          >
            Book a Session
          </Link>
          <Link
            to={`/portal/${slug}`}
            className="text-xs font-medium text-ink-muted hover:text-charcoal text-center sm:text-right py-1"
          >
            Existing client? Open Client Portal →
          </Link>
        </div>
      </div>
    </Card>
  );
}
