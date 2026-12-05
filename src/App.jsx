import { useEffect } from 'react';
import { Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import MeetupUpdateNotices from './components/MeetupUpdateNotices.jsx';
import HomePage from './pages/HomePage.jsx';
import EventsCalendarPage from './pages/EventsCalendarPage.jsx';
import ProfilePage from './pages/ProfilePage.jsx';
import CreateEventPage from './pages/CreateEventPage.jsx';
import PublishOrEditEventPage from './pages/PublishOrEditEventPage.jsx';

const destinations = [
  {
    label: 'Home',
    path: '/',
    icon: <path d="m3 10 9-7 9 7v10h-6v-7H9v7H3z" />,
  },
  {
    label: 'Calendar',
    path: '/events',
    icon: (
      <>
        <rect x="3" y="5" width="18" height="16" rx="2" />
        <path d="M7 3v4m10-4v4M3 10h18" />
      </>
    ),
  },
  {
    label: 'Profile',
    path: '/profile',
    icon: (
      <>
        <circle cx="12" cy="8" r="3.5" />
        <path d="M4 21a8 8 0 0 1 16 0" />
      </>
    ),
  },
];

export default function App() {
  const navigate = useNavigate();
  const { pathname, state } = useLocation();
  const activeDestination = pathname.startsWith('/publish/')
    ? state?.from === '/' ? '/' : '/events'
    : pathname;

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <>
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>

      <header className="app-header">
        <div className="app-header-inner">
          <div className="app-wordmark">
            <span className="app-mark" aria-hidden="true" />
            OpenLoop
          </div>
          <span className="app-campus">Columbia campus</span>
        </div>
      </header>

      <main id="main-content" className="page" tabIndex={-1}>
        <MeetupUpdateNotices />
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/events" element={<EventsCalendarPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/create" element={<CreateEventPage />} />
          <Route path="/publish" element={<PublishOrEditEventPage />} />
          <Route
            path="/publish/:eventId"
            element={<PublishOrEditEventPage />}
          />
          <Route path="*" element={<h1>Page not found</h1>} />
        </Routes>
      </main>

      <nav className="bottom-nav" aria-label="Main navigation">
        <div className="bottom-nav-inner">
          {destinations.map(({ label, path, icon }) => (
            <button
              key={path}
              type="button"
              aria-current={pathname === path ? 'page' : undefined}
              data-active={activeDestination === path}
              onClick={() => {
                if (pathname !== path) {
                  navigate(path);
                } else if (path === '/') {
                  window.dispatchEvent(new Event('openloop:home'));
                }
              }}
            >
              <svg
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                {icon}
              </svg>
              <span>{label}</span>
            </button>
          ))}
        </div>
      </nav>
    </>
  );
}
