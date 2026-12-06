import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  PageContainer,
} from '../../components/common';
import { usePageMeta } from '../../utils/usePageMeta';

const SUPPORT_AREAS = [
  {
    title: 'Anxiety & Stress',
    description: 'Practical tools for overwhelm, panic, and daily worry.',
  },
  {
    title: 'Depression',
    description: 'Compassionate support for low mood and emotional fatigue.',
  },
  {
    title: 'Relationship Counseling',
    description: 'Communication, boundaries, and healthier connections.',
  },
  {
    title: 'Work-Life Burnout',
    description: 'Sustainable habits for career pressure and life transitions.',
  },
];

const HOW_IT_WORKS = [
  {
    step: '01',
    title: 'Browse & Select a Therapist',
    description:
      'Explore qualifications, languages, and areas of focus on each therapist’s branded link.',
  },
  {
    step: '02',
    title: 'Pick a Slot in Your Timezone',
    description:
      'View real-time availability (30, 45, 60, or 90 min) converted to your local time.',
  },
  {
    step: '03',
    title: 'Complete Intake & Digital Consent',
    description:
      'Fill out your pre-session intake form and record consent before meeting.',
  },
  {
    step: '04',
    title: 'Meet, Message & Review Shared Notes',
    description:
      'Join via video or in-person, message your therapist, and access shared summaries.',
  },
];

const THERAPIST_CAPABILITIES = [
  {
    title: 'Branded Therapist Link',
    description:
      'A shareable page (e.g., /dr-sharma) with your bio, credentials, and live booking.',
  },
  {
    title: 'Timezone-Safe Scheduling',
    description:
      'Weekly hours, buffer times, date blocks, and database-level double-booking prevention.',
  },
  {
    title: 'Payments, Packages & Invoices',
    description:
      'Razorpay test-mode checkout, 3/6/12-session packages, and GST-style PDF invoices.',
  },
  {
    title: 'Private vs Shared Notes & Analytics',
    description:
      'API-enforced private clinical notes, TipTap editor, and server-side revenue analytics.',
  },
];

const FAQS = [
  {
    q: 'Are my intake details and clinical notes kept private?',
    a: 'Yes. Private clinical notes written by therapists are strictly restricted at the API layer and are never returned on client-facing routes. Clients only see notes explicitly marked as shared.',
  },
  {
    q: 'What session modes and durations are supported?',
    a: 'Therapists can offer Video Call, Audio Call, or In-Person sessions in 30, 45, 60, or 90-minute durations with configurable buffer times.',
  },
  {
    q: 'How do session packages and payments work?',
    a: 'Clients can pay for individual sessions or 3-, 6-, and 12-session packages using Razorpay (test mode in this demo). Packages track remaining sessions and validity automatically.',
  },
  {
    q: 'Can I sign up as either a Client or a Therapist?',
    a: 'Yes. The Login and Sign Up pages provide dedicated options for both Clients (to manage their portal and bookings) and Therapists (to run their practice dashboard).',
  },
];

export default function LandingPage() {
  const [openFaq, setOpenFaq] = useState(0);

  usePageMeta({
    title: 'Unfazed — Online Therapy & Practice Management Platform in India',
    description:
      'Connect with therapists, book sessions in your timezone, and manage private practice end-to-end on Unfazed.',
  });

  return (
    <div>
      {/* Hero Section */}
      <section className="border-b border-warm-100 bg-white">
        <PageContainer
          maxWidth="max-w-6xl"
          className="px-4 sm:px-6 lg:px-8 py-12 sm:py-16 lg:py-20"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            <div className="lg:col-span-7">
              <Badge variant="sage" className="mb-4">
                Mental Health &amp; Practice Platform · India
              </Badge>
              <h1 className="text-3xl sm:text-4xl lg:text-[2.85rem] font-semibold tracking-tight text-charcoal leading-[1.14]">
                Thoughtful therapy for clients. Effortless practice management for therapists.
              </h1>
              <p className="mt-4 text-base sm:text-lg text-ink-muted leading-relaxed max-w-xl">
                Browse therapist profiles, book sessions in your local timezone, complete intake securely, and manage clinical notes, payments, and analytics in one calm workspace.
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-3">
                <Link
                  to="/therapists"
                  className="inline-flex items-center justify-center h-11 px-6 rounded-full text-sm font-medium bg-sage-500 text-white hover:bg-sage-600 hover:-translate-y-0.5 shadow-card hover:shadow-soft transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sage-500/60 focus-visible:ring-offset-2"
                >
                  Find a Therapist
                </Link>
                <Link
                  to="/register"
                  className="inline-flex items-center justify-center h-11 px-6 rounded-full text-sm font-medium bg-white text-charcoal border border-warm-200 hover:bg-warm-50 hover:border-sage-500/50 hover:-translate-y-0.5 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sage-500/60 focus-visible:ring-offset-2"
                >
                  Start Your Practice
                </Link>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="relative rounded-2xl overflow-hidden border border-warm-100 shadow-soft bg-warm-50 group">
                <img
                  src="/images/hero-therapy-space.jpg"
                  alt="Bright sunlit therapy studio with armchair and indoor greenery"
                  className="w-full h-72 sm:h-80 lg:h-[22rem] object-cover transition-transform duration-500 group-hover:scale-[1.02]"
                />
                <div className="absolute inset-x-3 bottom-3 rounded-xl bg-white/95 backdrop-blur-sm border border-warm-100 px-4 py-3 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-charcoal">
                      Dr. Ananya Sharma · /dr-sharma
                    </p>
                    <p className="text-[11px] text-ink-muted">
                      Profile, live slots, intake &amp; client portal
                    </p>
                  </div>
                  <Link
                    to="/dr-sharma"
                    className="text-xs font-semibold text-sage-600 hover:text-sage-700 shrink-0"
                  >
                    Visit →
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </PageContainer>
      </section>

      {/* Areas of Support */}
      <section className="py-12 sm:py-16">
        <PageContainer maxWidth="max-w-6xl" className="px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <h2 className="text-2xl sm:text-3xl font-semibold text-charcoal">
                Support tailored to what you are navigating
              </h2>
              <p className="mt-1.5 text-sm sm:text-base text-ink-muted">
                Select a focus area to browse matching therapists.
              </p>
            </div>
            <Link
              to="/therapists"
              className="text-sm font-medium text-sage-600 hover:text-sage-700 shrink-0"
            >
              Browse all therapists →
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {SUPPORT_AREAS.map((area) => (
              <Link
                key={area.title}
                to={`/therapists?focus=${encodeURIComponent(area.title)}`}
                className="block group"
              >
                <Card hoverable className="h-full">
                  <CardHeader className="mb-2">
                    <CardTitle className="group-hover:text-sage-600 transition-colors">
                      {area.title}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <CardDescription className="leading-relaxed">
                      {area.description}
                    </CardDescription>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        </PageContainer>
      </section>

      {/* How It Works (Clients) — matched with online session photo */}
      <section
        id="how-it-works"
        className="py-14 sm:py-16 border-t border-warm-100 bg-white"
      >
        <PageContainer maxWidth="max-w-6xl" className="px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            <div className="lg:col-span-5">
              <div className="rounded-2xl overflow-hidden border border-warm-100 shadow-card bg-warm-50 group">
                <img
                  src="/images/therapy-session-online.jpg"
                  alt="Client participating in a calm online video therapy session from home"
                  className="w-full h-72 sm:h-80 object-cover transition-transform duration-500 group-hover:scale-[1.02]"
                />
              </div>
            </div>

            <div className="lg:col-span-7 space-y-6">
              <div>
                <Badge variant="sage" className="mb-2">
                  For Clients
                </Badge>
                <h2 className="text-2xl sm:text-3xl font-semibold text-charcoal">
                  How booking and care work on Unfazed
                </h2>
                <p className="mt-1.5 text-sm sm:text-base text-ink-muted">
                  From finding the right specialist to ongoing sessions and shared notes.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {HOW_IT_WORKS.map((item) => (
                  <Card key={item.step} hoverable className="p-4 sm:p-5">
                    <span className="text-xs font-semibold text-sage-600">
                      STEP {item.step}
                    </span>
                    <h3 className="mt-1 text-sm font-semibold text-charcoal">
                      {item.title}
                    </h3>
                    <p className="mt-1.5 text-xs sm:text-sm text-ink-muted leading-relaxed">
                      {item.description}
                    </p>
                  </Card>
                ))}
              </div>
            </div>
          </div>
        </PageContainer>
      </section>

      {/* For Therapists — matched with therapist workspace desk photo */}
      <section className="py-14 sm:py-16 border-t border-warm-100 bg-sage-50/40">
        <PageContainer maxWidth="max-w-6xl" className="px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            <div className="lg:col-span-7 space-y-6 order-2 lg:order-1">
              <div>
                <Badge variant="sage" className="mb-2">
                  For Therapists
                </Badge>
                <h2 className="text-2xl sm:text-3xl font-semibold text-charcoal">
                  Everything you need to run your private practice
                </h2>
                <p className="mt-1.5 text-sm sm:text-base text-ink-muted">
                  Replace scattered spreadsheets, links, and payment reminders with one unified dashboard.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {THERAPIST_CAPABILITIES.map((cap) => (
                  <Card key={cap.title} hoverable className="p-4 sm:p-5">
                    <h3 className="text-sm font-semibold text-charcoal">
                      {cap.title}
                    </h3>
                    <p className="mt-1.5 text-xs sm:text-sm text-ink-muted leading-relaxed">
                      {cap.description}
                    </p>
                  </Card>
                ))}
              </div>
            </div>

            <div className="lg:col-span-5 order-1 lg:order-2">
              <div className="rounded-2xl overflow-hidden border border-warm-100 shadow-card bg-white group">
                <img
                  src="/images/practice-workflow.jpg"
                  alt="Minimalist therapist desk with notebook and herbal tea"
                  className="w-full h-72 sm:h-80 object-cover transition-transform duration-500 group-hover:scale-[1.02]"
                />
              </div>
            </div>
          </div>
        </PageContainer>
      </section>

      {/* FAQ Section */}
      <section id="faq" className="py-14 sm:py-16 border-t border-warm-100 bg-white">
        <PageContainer maxWidth="max-w-3xl" className="px-4 sm:px-6">
          <div className="text-center mb-8">
            <h2 className="text-2xl sm:text-3xl font-semibold text-charcoal">
              Frequently Asked Questions
            </h2>
            <p className="mt-1.5 text-sm text-ink-muted">
              Common questions from clients and therapists using Unfazed.
            </p>
          </div>

          <div className="space-y-3">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={item.q}
                  className="rounded-xl border border-warm-200 bg-cream/50 overflow-hidden"
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                    className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 font-medium text-sm sm:text-base text-charcoal hover:bg-warm-50 transition-colors cursor-pointer"
                  >
                    <span>{item.q}</span>
                    <span className="text-sage-600 text-lg leading-none shrink-0">
                      {isOpen ? '−' : '+'}
                    </span>
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-4 text-sm text-ink-muted leading-relaxed border-t border-warm-100 pt-3 bg-white">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </PageContainer>
      </section>
    </div>
  );
}
