/**
 * SAMPLE / MOCK DATA ONLY
 * Used strictly for UI development until backend APIs (Modules 1–6) are connected.
 * Do not treat these records as real patient or clinical data.
 */

export const MOCK_THERAPISTS = {
  'dr-sharma': {
    slug: 'dr-sharma',
    name: 'Dr. Ananya Sharma',
    qualifications: ['M.Phil Clinical Psychology', 'RCI Registered'],
    specializations: [
      'Anxiety & Stress',
      'Depression',
      'Relationship Counseling',
      'Work-Life Burnout',
    ],
    languages: ['English', 'Hindi'],
    sessionModes: ['video', 'in-person'],
    sessionDurations: [45, 60],
    sessionPricePaise: 150000, // ₹1,500
    timezone: 'Asia/Kolkata',
    location: 'Bengaluru, India',
    profilePhoto: '/images/therapist-sharma.jpg',
    bio: 'I work with adults navigating anxiety, life transitions, and burnout using an evidence-informed, collaborative approach. Sessions focus on building practical emotional tools at a pace that feels safe and sustainable.',
    services: [
      {
        id: 'srv-45',
        title: 'Individual Therapy Session',
        durationMinutes: 45,
        modes: ['video', 'in-person'],
        pricePaise: 150000,
        description: 'Focused one-on-one session for ongoing support or check-ins.',
      },
      {
        id: 'srv-60',
        title: 'Extended Consultation',
        durationMinutes: 60,
        modes: ['video', 'in-person'],
        pricePaise: 190000,
        description: 'Initial intake or deeper exploration session with structured reflection.',
      },
    ],
  },
};

export const MOCK_CLIENT_PORTAL_PREVIEW = {
  upcomingSessions: [],
  intakeCompleted: false,
  sharedNotes: [
    {
      id: 'note-preview-1',
      title: 'Grounding Exercises (Sample Shared Note)',
      sessionDate: 'Sample Preview',
      excerpt:
        'Practice 4-4-6 breathing before high-stress meetings and note triggers in a brief evening check-in.',
    },
  ],
};

/**
 * Formats paise into INR currency string (e.g., 150000 -> "₹1,500").
 */
export function formatINR(paise) {
  if (typeof paise !== 'number' || Number.isNaN(paise)) return '—';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(paise / 100);
}
