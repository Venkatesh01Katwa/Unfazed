import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import api from '../../api/axiosInstance';
import {
  Badge,
  Card,
  CardContent,
  EmptyState,
  Input,
  Loader,
  PageContainer,
  Select,
} from '../../components/common';
import { MOCK_THERAPISTS, formatINR } from '../../utils/mockData';
import { usePageMeta } from '../../utils/usePageMeta';

const FOCUS_OPTIONS = [
  'Anxiety & Stress',
  'Depression',
  'Relationship Counseling',
  'Work-Life Burnout',
  'Trauma',
];

export default function TherapistsDirectory() {
  const [searchParams] = useSearchParams();
  const [search, setSearch] = useState('');
  const [focus, setFocus] = useState(searchParams.get('focus') || '');
  const [language, setLanguage] = useState('');
  const [therapists, setTherapists] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isSampleFallback, setIsSampleFallback] = useState(false);

  usePageMeta({
    title: 'Find a Therapist — Unfazed',
    description:
      'Browse therapists by specialization and language, view profiles, and book a session.',
  });

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      api
        .get('/therapists/public', {
          params: {
            search: search.trim() || undefined,
            focus: focus || undefined,
            language: language || undefined,
          },
        })
        .then((res) => {
          if (!active) return;
          const list = res.data?.therapists || [];
          if (list.length > 0) {
            setTherapists(list);
            setIsSampleFallback(false);
          } else if (!search && !focus && !language) {
            setTherapists(Object.values(MOCK_THERAPISTS));
            setIsSampleFallback(true);
          } else {
            setTherapists([]);
            setIsSampleFallback(false);
          }
        })
        .catch(() => {
          if (!active) return;
          setTherapists(Object.values(MOCK_THERAPISTS));
          setIsSampleFallback(true);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 180);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [search, focus, language]);

  return (
    <PageContainer
      title="Find a Therapist"
      subtitle="Explore verified profiles, specializations, and session options."
      actions={
        isSampleFallback ? (
          <Badge variant="neutral">Sample Preview</Badge>
        ) : (
          <Badge variant="sage">{therapists.length} available</Badge>
        )
      }
      maxWidth="max-w-6xl"
      className="px-4 sm:px-6 lg:px-8 py-10 sm:py-12"
    >
      <Card className="mb-6">
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Input
              label="Search"
              placeholder="Name or area of focus..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <Select
              label="Specialization"
              value={focus}
              onChange={(e) => setFocus(e.target.value)}
            >
              <option value="">All areas of focus</option>
              {FOCUS_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </Select>
            <Select
              label="Language"
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
            >
              <option value="">All languages</option>
              <option value="English">English</option>
              <option value="Hindi">Hindi</option>
              <option value="Malayalam">Malayalam</option>
              <option value="Tamil">Tamil</option>
            </Select>
          </div>
        </CardContent>
      </Card>

      {loading ? (
        <Loader message="Finding therapists..." />
      ) : therapists.length === 0 ? (
        <EmptyState
          title="No matching therapists found"
          description="Try clearing your search or selecting a different specialization."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {therapists.map((t) => (
            <Card key={t.slug} hoverable className="flex flex-col justify-between">
              <div className="space-y-3">
                <div className="flex items-center gap-3.5">
                  {t.profilePhoto ? (
                    <img
                      src={t.profilePhoto}
                      alt={t.name}
                      className="h-14 w-14 rounded-xl object-cover border border-warm-100 shrink-0"
                    />
                  ) : (
                    <div className="h-14 w-14 rounded-xl bg-sage-100 text-sage-700 flex items-center justify-center font-semibold text-lg shrink-0">
                      {t.name?.[0] || 'T'}
                    </div>
                  )}
                  <div className="min-w-0">
                    <h3 className="text-base font-semibold text-charcoal truncate">
                      {t.name}
                    </h3>
                    {t.qualifications?.length > 0 && (
                      <p className="text-xs text-ink-muted truncate">
                        {t.qualifications.join(' · ')}
                      </p>
                    )}
                    {t.location && (
                      <p className="text-[11px] text-ink-subtle mt-0.5">
                        {t.location}
                      </p>
                    )}
                  </div>
                </div>

                {t.bio && (
                  <p className="text-sm text-ink-muted line-clamp-3 leading-relaxed">
                    {t.bio}
                  </p>
                )}

                <div className="flex flex-wrap gap-1.5">
                  {(t.specializations || []).slice(0, 3).map((s) => (
                    <Badge key={s} variant="neutral">
                      {s}
                    </Badge>
                  ))}
                </div>
              </div>

              <div className="pt-5 mt-5 border-t border-warm-100 flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-charcoal">
                  {formatINR(t.sessionPricePaise)}
                  <span className="text-xs font-normal text-ink-muted">/session</span>
                </span>
                <div className="flex items-center gap-2">
                  <Link
                    to={`/${t.slug}`}
                    className="px-3 py-1.5 rounded-lg text-xs font-medium text-charcoal border border-warm-200 hover:bg-warm-50 transition-colors"
                  >
                    Profile
                  </Link>
                  <Link
                    to={`/${t.slug}/book`}
                    className="px-3.5 py-1.5 rounded-lg text-xs font-medium bg-sage-500 text-white hover:bg-sage-600 transition-colors"
                  >
                    Book
                  </Link>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </PageContainer>
  );
}
