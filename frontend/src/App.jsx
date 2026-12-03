import React, { useState, useEffect } from 'react';
import Navbar from './components/Navbar';
import LoginScreen from './components/LoginScreen';
import CitizenPortal from './components/CitizenPortal';
import OfficerDashboard from './components/OfficerDashboard';
import AdminDashboard from './components/AdminDashboard';
import DeveloperConsole from './components/DeveloperConsole';
import Footer from './components/Footer';
import {
  fetchCategories, fetchDepartments, fetchLiveGrievances,
  fetchCurrentUser, logoutUser
} from './api';

export default function App() {
  const [currentUser, setCurrentUser] = useState(null);
  const [categories, setCategories] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [liveTickets, setLiveTickets] = useState([]);
  const [loadingInitial, setLoadingInitial] = useState(true);

  const loadMasterAndSession = async () => {
    setLoadingInitial(true);
    try {
      const [cats, depts, me] = await Promise.all([
        fetchCategories(),
        fetchDepartments(),
        fetchCurrentUser(),
      ]);
      setCategories(cats || []);
      setDepartments(depts || []);
      setCurrentUser(me || null);
      if (me) {
        const live = await fetchLiveGrievances().catch(() => []);
        setLiveTickets(live || []);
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
  };

  const handleTicketSubmitted = (newTicket) => {
    setLiveTickets(prev => {
      const exists = prev.some(t => t.grievance_id === newTicket.grievance_id);
      if (exists) {
        return prev.map(t => (t.grievance_id === newTicket.grievance_id ? newTicket : t));
      }
      return [newTicket, ...prev];
    });
  };

  const renderRoleView = () => {
    if (!currentUser) {
      return <LoginScreen onAuthenticated={handleAuthenticated} />;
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
    if (currentUser.role === 'officer') {
      return <OfficerDashboard departments={departments} />;
    }
    if (currentUser.role === 'admin') {
      return <AdminDashboard departments={departments} />;
    }
    if (currentUser.role === 'developer') {
      return <DeveloperConsole />;
    }
    return <LoginScreen onAuthenticated={handleAuthenticated} />;
  };

  return (
    <div className="min-h-screen bg-slate-100/60 flex flex-col font-sans">
      <Navbar
        currentUser={currentUser}
        liveCount={liveTickets.length}
        onLogout={handleLogout}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {loadingInitial ? (
          <div className="flex items-center justify-center py-24 text-slate-600 text-sm font-semibold">
            <span>Loading District Public Grievance Database...</span>
          </div>
        ) : (
          renderRoleView()
        )}
      </main>

      <Footer />
    </div>
  );
}
