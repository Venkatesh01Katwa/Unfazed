import { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import DashboardLayout from '../layouts/DashboardLayout';
import PublicLayout from '../layouts/PublicLayout';
import LandingPage from '../pages/public/LandingPage';
import TherapistsDirectory from '../pages/public/TherapistsDirectory';
import TherapistProfile from '../pages/public/TherapistProfile';
import BookingPage from '../pages/client/BookingPage';
import ClientPortal from '../pages/client/ClientPortal';
import IntakePage from '../pages/client/IntakePage';
import Payment from '../pages/client/Payment';
import Login from '../pages/auth/Login';
import Register from '../pages/auth/Register';
import { Loader } from '../components/common';
import { GuestRoute, ProtectedRoute } from '../components/common/ProtectedRoute';

const Dashboard = lazy(() => import('../pages/therapist/Dashboard'));
const Schedule = lazy(() => import('../pages/therapist/Schedule'));
const Clients = lazy(() => import('../pages/therapist/Clients'));
const ClientDetail = lazy(() => import('../pages/therapist/ClientDetail'));
const Notes = lazy(() => import('../pages/therapist/Notes'));
const Messages = lazy(() => import('../pages/therapist/Messages'));
const Payments = lazy(() => import('../pages/therapist/Payments'));
const Analytics = lazy(() => import('../pages/therapist/Analytics'));
const Profile = lazy(() => import('../pages/therapist/Profile'));
const Settings = lazy(() => import('../pages/therapist/Settings'));

function PageFallback() {
  return <Loader message="Loading workspace..." />;
}

export default function AppRoutes() {
  return (
    <BrowserRouter>
      <Suspense fallback={<PageFallback />}>
        <Routes>
          {/* Protected Therapist Dashboard */}
          <Route element={<ProtectedRoute />}>
            <Route path="/dashboard" element={<DashboardLayout />}>
              <Route index element={<Dashboard />} />
              <Route path="schedule" element={<Schedule />} />
              <Route path="clients" element={<Clients />} />
              <Route path="clients/:id" element={<ClientDetail />} />
              <Route path="notes" element={<Notes />} />
              <Route path="messages" element={<Messages />} />
              <Route path="payments" element={<Payments />} />
              <Route path="analytics" element={<Analytics />} />
              <Route path="profile" element={<Profile />} />
              <Route path="settings" element={<Settings />} />
            </Route>
          </Route>

          {/* Public & Client-facing Shell */}
          <Route element={<PublicLayout />}>
            <Route path="/" element={<LandingPage />} />
            <Route path="/therapists" element={<TherapistsDirectory />} />

            {/* Auth Routes (redirect to /dashboard if already logged in) */}
            <Route element={<GuestRoute />}>
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
            </Route>

            <Route path="/portal" element={<ClientPortal />} />
            <Route path="/portal/:slug" element={<ClientPortal />} />
            <Route path="/:slug/intake" element={<IntakePage />} />
            <Route path="/:slug/pay" element={<Payment />} />
            <Route path="/:slug/book" element={<BookingPage />} />
            <Route path="/:slug" element={<TherapistProfile />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
