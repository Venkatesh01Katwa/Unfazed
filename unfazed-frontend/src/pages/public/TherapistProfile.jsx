import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api from '../../api/axiosInstance';
import {
  Badge,
  EmptyState,
  ErrorState,
  Loader,
  PageContainer,
} from '../../components/common';
import { About, Hero, ServiceCard } from '../../components/profile';
import { MOCK_THERAPISTS } from '../../utils/mockData';
import { usePageMeta } from '../../utils/usePageMeta';

/**
 * Public branded therapist profile page (/:slug).
 * Fetches real published profile data from GET /api/therapists/public/:slug.
 * Falls back to MOCK_THERAPISTS['dr-sharma'] only for the demo slug when not in DB.
 */
export default function TherapistProfile() {
  const { slug } = useParams();
  const [state, setState] = useState({
    loadedSlug: null,
    therapist: null,
    isSample: false,
    error: '',
  });

  useEffect(() => {
    let active = true;
    const normalized = String(slug || '').toLowerCase().trim();

    api
      .get(`/therapists/public/${encodeURIComponent(normalized)}`)
      .then((res) => {
        if (!active) return;
        setState({
          loadedSlug: slug,
          therapist: res.data?.therapist || null,
          isSample: false,
          error: '',
        });
      })
      .catch((err) => {
        if (!active) return;
        const sampleFallback =
          normalized === 'dr-sharma' ? MOCK_THERAPISTS['dr-sharma'] : null;
        if (sampleFallback) {
          setState({
            loadedSlug: slug,
            therapist: sampleFallback,
            isSample: true,
            error: '',
          });
        } else {
          setState({
            loadedSlug: slug,
            therapist: null,
            isSample: false,
            error: err.message || 'Therapist profile not found.',
          });
        }
      });

    return () => {
      active = false;
    };
  }, [slug]);

  const isLoading = state.loadedSlug !== slug;
  const therapist = isLoading ? null : state.therapist;

  usePageMeta({
    title: therapist
      ? `${therapist.name} — Unfazed`
      : 'Therapist Profile — Unfazed',
    description: therapist?.bio
      ? therapist.bio.slice(0, 155)
      : 'View therapist profile, session modes, and booking options on Unfazed.',
  });

  if (isLoading) {
    return (
      <PageContainer maxWidth="max-w-4xl" className="px-4 sm:px-6 py-12">
        <Loader message="Loading therapist profile..." />
      </PageContainer>
    );
  }

  if (!therapist) {
    return (
      <PageContainer maxWidth="max-w-4xl" className="px-4 sm:px-6 py-16">
        <ErrorState
          title="Therapist profile not found"
          message={
            state.error ||
            `No published profile was found for "/${slug}".`
          }
        />
        <div className="mt-5 text-center">
          <Link
            to="/dr-sharma"
            className="text-sm font-medium text-sage-700 hover:underline"
          >
            View sample profile (/dr-sharma) →
          </Link>
        </div>
      </PageContainer>
    );
  }

  const services = therapist.services || [];

  return (
    <PageContainer
      maxWidth="max-w-4xl"
      className="px-4 sm:px-6 py-8 sm:py-12 space-y-6"
    >
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <Badge variant={state.isSample ? 'neutral' : 'sage'}>
          {state.isSample ? 'Sample Profile Preview' : 'Published Profile'}
        </Badge>
        <span className="text-xs text-ink-muted">
          Branded link: <code className="text-charcoal">/{therapist.slug}</code>
        </span>
      </div>

      <Hero therapist={therapist} />

      <About
        bio={therapist.bio}
        specializations={therapist.specializations}
        languages={therapist.languages}
      />

      <section aria-labelledby="services-heading" className="space-y-4">
        <div>
          <h2
            id="services-heading"
            className="text-lg font-semibold text-charcoal"
          >
            Session Options
          </h2>
          <p className="text-sm text-ink-muted">
            Choose a session duration to view availability and book.
          </p>
        </div>

        {services.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {services.map((service) => (
              <ServiceCard
                key={service.id}
                service={service}
                slug={therapist.slug}
              />
            ))}
          </div>
        ) : (
          <EmptyState
            title="No session types configured yet"
            description="This therapist has not published session options yet."
          />
        )}
      </section>
    </PageContainer>
  );
}
