import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import BrandLogo from '../components/common/BrandLogo';
import { useAuth } from '../hooks/useAuth';

const PUBLIC_LINKS = [
  { label: 'Home', to: '/', end: true },
  { label: 'Find a Therapist', to: '/therapists' },
  { label: 'How It Works', to: '/#how-it-works' },
  { label: 'Client Portal', to: '/portal/dr-sharma' },
];

/**
 * Clean, responsive shell for public pages and client-facing booking/portal views.
 * Adapts the auth area dynamically when a Client or Therapist is signed in.
 */
export default function PublicLayout({ children }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { isAuthenticated, role, user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    setMobileMenuOpen(false);
    navigate('/');
  };

  return (
    <div className="min-h-screen bg-cream flex flex-col">
      <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-warm-100 shadow-xs">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <BrandLogo to="/" />

          {/* Center Nav */}
          <nav
            className="hidden md:flex items-center gap-1 bg-warm-50 p-1 rounded-full border border-warm-100"
            aria-label="Public navigation"
          >
            {PUBLIC_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-medium transition-all duration-150 ${
                    isActive && !item.to.includes('#')
                      ? 'bg-white text-charcoal shadow-card'
                      : 'text-ink-muted hover:text-charcoal hover:bg-white/70'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          {/* Right Auth Actions — Adapts to Logged-in State */}
          <div className="hidden md:flex items-center gap-2.5">
            {isAuthenticated ? (
              <>
                <span className="text-xs font-medium text-ink-muted px-2">
                  Hi, {user?.name?.split(' ')[0]}
                </span>
                <Link
                  to={role === 'therapist' ? '/dashboard' : '/portal'}
                  className="inline-flex items-center justify-center h-9 px-4 rounded-full text-sm font-medium bg-sage-500 text-white hover:bg-sage-600 shadow-card transition-all duration-150"
                >
                  {role === 'therapist' ? 'Dashboard' : 'My Portal'}
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium text-ink-muted hover:text-status-danger-text hover:bg-status-danger-bg transition-colors cursor-pointer"
                >
                  Log out
                </button>
              </>
            ) : (
              <>
                <NavLink
                  to="/login"
                  className={({ isActive }) =>
                    `px-3.5 py-2 rounded-lg text-sm font-medium transition-colors duration-150 ${
                      isActive
                        ? 'bg-warm-50 text-charcoal'
                        : 'text-ink-muted hover:text-charcoal hover:bg-warm-50'
                    }`
                  }
                >
                  Login
                </NavLink>
                <Link
                  to="/register"
                  className="inline-flex items-center justify-center h-9 px-4 rounded-full text-sm font-medium bg-sage-500 text-white hover:bg-sage-600 hover:-translate-y-0.5 shadow-card hover:shadow-soft transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sage-500/60 focus-visible:ring-offset-2"
                >
                  Get Started
                </Link>
              </>
            )}
          </div>

          {/* Mobile Toggle */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileMenuOpen}
            className="md:hidden p-2 -mr-2 rounded-lg text-ink-muted hover:text-charcoal hover:bg-warm-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sage-500/60"
          >
            <svg
              className="h-5 w-5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              {mobileMenuOpen ? (
                <>
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </>
              ) : (
                <>
                  <line x1="3" y1="6" x2="21" y2="6" />
                  <line x1="3" y1="12" x2="21" y2="12" />
                  <line x1="3" y1="18" x2="21" y2="18" />
                </>
              )}
            </svg>
          </button>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <nav
            className="md:hidden border-t border-warm-100 bg-white px-4 py-3 space-y-1 shadow-soft"
            aria-label="Mobile public navigation"
          >
            {PUBLIC_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setMobileMenuOpen(false)}
                className="block px-3 py-2 rounded-lg text-sm font-medium text-charcoal hover:bg-warm-50 transition-colors"
              >
                {item.label}
              </NavLink>
            ))}

            <div className="pt-2 mt-2 border-t border-warm-100 space-y-1.5">
              {isAuthenticated ? (
                <>
                  <Link
                    to={role === 'therapist' ? '/dashboard' : '/portal'}
                    onClick={() => setMobileMenuOpen(false)}
                    className="block px-3 py-2.5 rounded-xl text-sm font-medium bg-sage-500 text-white text-center hover:bg-sage-600"
                  >
                    {role === 'therapist' ? 'Open Dashboard' : 'Open My Portal'}
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="w-full text-left px-3 py-2 rounded-lg text-sm font-medium text-status-danger-text hover:bg-status-danger-bg"
                  >
                    Log out
                  </button>
                </>
              ) : (
                <>
                  <NavLink
                    to="/login"
                    onClick={() => setMobileMenuOpen(false)}
                    className="block px-3 py-2 rounded-lg text-sm font-medium text-charcoal hover:bg-warm-50"
                  >
                    Login
                  </NavLink>
                  <Link
                    to="/register"
                    onClick={() => setMobileMenuOpen(false)}
                    className="block px-3 py-2.5 rounded-xl text-sm font-medium bg-sage-500 text-white text-center hover:bg-sage-600 transition-colors"
                  >
                    Get Started
                  </Link>
                </>
              )}
            </div>
          </nav>
        )}
      </header>

      <main className="flex-1">{children || <Outlet />}</main>

      <footer className="border-t border-warm-100 bg-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-ink-muted">
          <div className="flex items-center gap-3">
            <span className="font-semibold text-charcoal">Unfazed</span>
            <span>·</span>
            <span>Therapy &amp; Practice Management Platform in India</span>
          </div>
          <div className="flex items-center gap-5">
            <Link to="/therapists" className="hover:text-charcoal transition-colors">
              Find a Therapist
            </Link>
            <Link to="/portal/dr-sharma" className="hover:text-charcoal transition-colors">
              Client Portal
            </Link>
            <Link to="/login" className="hover:text-charcoal transition-colors">
              Login
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
