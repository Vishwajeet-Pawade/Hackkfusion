import React, { useState, useEffect } from 'react';
import Navbar from './components/Navbar';
import LoginScreen from './components/LoginScreen';
import CitizenPortal from './components/CitizenPortal';
import OfficerDashboard from './components/OfficerDashboard';
import AdminDashboard from './components/AdminDashboard';
import DeveloperConsole from './components/DeveloperConsole';
import FieldWorkerView from './components/FieldWorkerView';
import Footer from './components/Footer';
import {
  fetchCategories, fetchDepartments, fetchLiveGrievances,
  fetchCurrentUser, logoutUser
} from './api';

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }
  componentDidCatch(error, errorInfo) {
    console.error('App ErrorBoundary caught an error:', error, errorInfo);
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="p-8 bg-white rounded-2xl border border-slate-300 shadow-md text-center max-w-xl mx-auto my-12">
          <div className="w-12 h-12 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center mx-auto mb-4 text-xl font-bold">
            ⚠️
          </div>
          <h2 className="text-lg font-bold text-slate-900 mb-2">Portal Session Notice</h2>
          <p className="text-xs text-slate-600 mb-4 leading-relaxed">
            The view encountered a temporary display issue ({this.state.error?.message || 'Unexpected state'}).
          </p>
          <button
            onClick={() => {
              this.setState({ hasError: false, error: null });
              window.location.reload();
            }}
            className="px-4 py-2 bg-slate-900 text-white rounded-xl text-xs font-bold hover:bg-slate-800 transition cursor-pointer"
          >
            Reload Interface
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

function normalizePath(rawPath = '/') {
  const cleaned = String(rawPath || '/').replace(/\/+$/, '');
  return cleaned || '/';
}

function getInitialPortalForPath(pathname) {
  const p = normalizePath(pathname);
  if (p === '/officer/login') return 'officer';
  if (p === '/admin/login') return 'other';
  return 'citizen';
}

function getPathForPortal(portal) {
  if (portal === 'officer') return '/officer/login';
  if (portal === 'other') return '/admin/login';
  return '/';
}

export default function App() {
  const [currentUser, setCurrentUser] = useState(null);
  const [categories, setCategories] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [liveTickets, setLiveTickets] = useState([]);
  const [loadingInitial, setLoadingInitial] = useState(true);
  const [pathname, setPathname] = useState(() => normalizePath(window.location.pathname));

  const navigate = (nextPath, { replace = false } = {}) => {
    const target = normalizePath(nextPath);
    if (normalizePath(window.location.pathname) !== target) {
      if (replace) window.history.replaceState({}, '', target);
      else window.history.pushState({}, '', target);
    }
    setPathname(target);
  };

  useEffect(() => {
    const onPopState = () => {
      setPathname(normalizePath(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const loadMasterAndSession = async () => {
    setLoadingInitial(true);
    try {
      const [cats, depts, me] = await Promise.all([
        fetchCategories(),
        fetchDepartments(),
        fetchCurrentUser(),
      ]);
      setCategories(Array.isArray(cats) ? cats : []);
      setDepartments(Array.isArray(depts) ? depts : []);
      setCurrentUser(me || null);
      if (me) {
        const live = await fetchLiveGrievances().catch(() => []);
        setLiveTickets(Array.isArray(live) ? live : []);
      }
    } catch (err) {
      console.error('Initial load failed:', err);
    } finally {
      setLoadingInitial(false);
    }
  };

  useEffect(() => {
    loadMasterAndSession();
  }, []);

  const handleAuthenticated = async (user) => {
    setCurrentUser(user);
    if (pathname === '/officer/login' || pathname === '/admin/login') {
      navigate('/', { replace: true });
    }
    try {
      const live = await fetchLiveGrievances();
      setLiveTickets(live || []);
    } catch {
      setLiveTickets([]);
    }
  };

  const handleLogout = async () => {
    await logoutUser();
    setCurrentUser(null);
    setLiveTickets([]);
    navigate('/', { replace: true });
  };

  const handleTicketSubmitted = (newTicket) => {
    if (!newTicket) return;
    setLiveTickets(prev => {
      const list = Array.isArray(prev) ? prev : [];
      const exists = list.some(t => t.grievance_id === newTicket.grievance_id);
      if (exists) {
        return list.map(t => (t.grievance_id === newTicket.grievance_id ? newTicket : t));
      }
      return [newTicket, ...list];
    });
  };

  const renderLoginScreen = () => (
    <LoginScreen
      onAuthenticated={handleAuthenticated}
      initialPortal={getInitialPortalForPath(pathname)}
      onPortalChange={(portal) => navigate(getPathForPortal(portal))}
    />
  );

  const renderRoleView = () => {
    if (!currentUser) {
      return renderLoginScreen();
    }
    if (currentUser.role === 'citizen') {
      return (
        <CitizenPortal
          categories={categories}
          currentUser={currentUser}
          onTicketSubmitted={handleTicketSubmitted}
        />
      );
    }
    if (currentUser.role === 'officer' || currentUser.role === 'supervisor') {
      return (
        <OfficerDashboard
          departments={departments}
          currentUser={currentUser}
          liveCount={Array.isArray(liveTickets) ? liveTickets.length : 0}
          onLogout={handleLogout}
        />
      );
    }
    if (currentUser.role === 'admin') {
      return <AdminDashboard departments={departments} />;
    }
    if (currentUser.role === 'developer') {
      return <DeveloperConsole />;
    }
    if (currentUser.role === 'field_worker') {
      return (
        <FieldWorkerView
          currentUser={currentUser}
          departments={departments}
        />
      );
    }
    return renderLoginScreen();
  };

  const isOfficerSession = !loadingInitial && (currentUser?.role === 'officer' || currentUser?.role === 'supervisor');

  if (isOfficerSession) {
    return (
      <ErrorBoundary>
        <ErrorBoundary>
          {renderRoleView()}
        </ErrorBoundary>
      </ErrorBoundary>
    );
  }

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-slate-100/60 flex flex-col font-sans">
        <Navbar
          currentUser={currentUser}
          liveCount={Array.isArray(liveTickets) ? liveTickets.length : 0}
          onLogout={handleLogout}
        />

        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
          {loadingInitial ? (
            <div className="flex items-center justify-center py-24 text-slate-600 text-sm font-semibold">
              <span>Loading District Public Grievance Database...</span>
            </div>
          ) : (
            <ErrorBoundary>
              {renderRoleView()}
            </ErrorBoundary>
          )}
        </main>

        <Footer />
      </div>
    </ErrorBoundary>
  );
}
