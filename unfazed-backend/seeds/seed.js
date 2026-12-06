require('dotenv').config();
const bcrypt = require('bcryptjs');
const { addDays, subDays } = require('date-fns');
const mongoose = require('mongoose');
const Availability = require('../src/models/Availability');
const Client = require('../src/models/Client');
const Package = require('../src/models/Package');
const Payment = require('../src/models/Payment');
const Session = require('../src/models/Session');
const SessionNote = require('../src/models/SessionNote');
const Therapist = require('../src/models/Therapist');
const { ensureTierConfigs } = require('../src/services/entitlementService');

async function seed() {
  await mongoose.connect(process.env.MONGO_URI);
  console.log('Connected to MongoDB for seeding...');

  await ensureTierConfigs();

  const email = 'dr-sharma@unfazed.demo';
  let therapist = await Therapist.findOne({ email });

  if (!therapist) {
    const passwordHash = await bcrypt.hash('DemoPass123!', 12);
    therapist = await Therapist.create({
      name: 'Dr. Ananya Sharma',
      email,
      passwordHash,
      slug: 'dr-sharma',
      location: 'Bengaluru, India',
      bio: 'Evidence-informed clinical psychologist helping adults navigate anxiety, burnout, and life transitions.',
      qualifications: ['M.Phil Clinical Psychology', 'RCI Registered'],
      specializations: ['Anxiety & Stress', 'Burnout', 'Relationship Counseling'],
      languages: ['English', 'Hindi'],
      sessionModes: ['video', 'in-person'],
      sessionDurations: [45, 60],
      sessionPrice: 150000,
      bufferTime: 15,
      timezone: 'Asia/Kolkata',
      subscriptionTier: 'pro',
      isProfilePublished: true,
    });
    console.log('Created demo therapist: dr-sharma@unfazed.demo / DemoPass123!');
  }

  const existingClients = await Client.countDocuments({ therapistId: therapist._id });
  if (existingClients === 0) {
    await Availability.findOneAndUpdate(
      { therapistId: therapist._id },
      { $setOnInsert: { therapistId: therapist._id } },
      { upsert: true }
    );

    const [c1, c2] = await Client.create([
      {
        therapistId: therapist._id,
        name: 'Aarav Mehta',
        email: 'aarav@demo.com',
        phone: '+91 98000 11111',
        status: 'active',
        tags: ['anxiety', 'cbt'],
        intake: {
          demographics: { age: 28, gender: 'Male', occupation: 'Engineer', city: 'Bengaluru' },
          presentingConcern: 'Work-related stress and sleep difficulty.',
        },
        consent: { given: true, timestamp: subDays(new Date(), 14) },
      },
      {
        therapistId: therapist._id,
        name: 'Diya Nair',
        email: 'diya@demo.com',
        phone: '+91 98000 22222',
        status: 'active',
        tags: ['mindfulness'],
        intake: {
          demographics: { age: 31, gender: 'Female', occupation: 'Designer', city: 'Mumbai' },
          presentingConcern: 'Navigating career transition.',
        },
        consent: { given: true, timestamp: subDays(new Date(), 7) },
      },
    ]);

    const s1 = await Session.create({
      therapistId: therapist._id,
      clientId: c1._id,
      dateTime: subDays(new Date(), 3),
      duration: 60,
      endTime: new Date(subDays(new Date(), 3).getTime() + 60 * 60000),
      status: 'completed',
      mode: 'video',
    });

    await Session.create({
      therapistId: therapist._id,
      clientId: c2._id,
      dateTime: addDays(new Date(), 2),
      duration: 45,
      endTime: new Date(addDays(new Date(), 2).getTime() + 45 * 60000),
      status: 'booked',
      mode: 'video',
    });

    await Package.create({
      therapistId: therapist._id,
      name: '3-Session Care Pack',
      sessionCount: 3,
      pricePerSession: 140000,
      totalPrice: 420000,
      validityDays: 90,
      isActive: true,
    });

    await Payment.create({
      therapistId: therapist._id,
      clientId: c1._id,
      sessionId: s1._id,
      razorpayOrderId: 'order_seed_demo_1',
      razorpayPaymentId: 'pay_seed_demo_1',
      amount: 150000,
      platformFee: 7500,
      netAmount: 142500,
      status: 'paid',
      invoiceNumber: 'INV-SEED-0001',
      paidAt: subDays(new Date(), 3),
    });

    await SessionNote.create([
      {
        therapistId: therapist._id,
        clientId: c1._id,
        sessionId: s1._id,
        type: 'private',
        templateType: 'soap',
        title: 'Session 1 — Private Clinical Note',
        content: '<p>Client reported improved sleep hygiene over the past week.</p>',
      },
      {
        therapistId: therapist._id,
        clientId: c1._id,
        sessionId: s1._id,
        type: 'shared',
        templateType: 'freeform',
        title: 'Grounding & Breathing Plan',
        content: '<p>Practice 4-4-6 breathing before evening wind-down.</p>',
      },
    ]);

    console.log('Seeded demo clients, sessions, package, payment, and notes.');
  }

  await mongoose.disconnect();
  console.log('Seeding complete.');
}

seed().catch((err) => {
  console.error('Seed error:', err);
  process.exit(1);
});
