import { Badge, Card, CardContent, CardHeader, CardTitle } from '../common';

/**
 * Therapist bio, specializations, and languages section.
 */
export default function About({ bio, specializations = [], languages = [] }) {
  const hasContent = bio || specializations.length > 0 || languages.length > 0;

  if (!hasContent) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>About</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-ink-muted">
            Profile details have not been added yet.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>About</CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        {bio && (
          <p className="text-sm sm:text-base leading-relaxed text-charcoal/90">
            {bio}
          </p>
        )}

        {specializations.length > 0 && (
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-muted mb-2.5">
              Areas of Focus
            </h3>
            <div className="flex flex-wrap gap-2">
              {specializations.map((item) => (
                <Badge key={item} variant="neutral">
                  {item}
                </Badge>
              ))}
            </div>
          </div>
        )}

        {languages.length > 0 && (
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-muted mb-2">
              Languages Spoken
            </h3>
            <p className="text-sm text-charcoal">{languages.join(', ')}</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
