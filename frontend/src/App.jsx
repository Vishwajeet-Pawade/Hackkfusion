import React, { useState, useEffect } from 'react';
import Navbar from './components/Navbar';
import CitizenPortal from './components/CitizenPortal';
import OfficerDashboard from './components/OfficerDashboard';
import Footer from './components/Footer';
import { fetchCategories, fetchDepartments, fetchLiveGrievances } from './api';

export default function App() {
  const [activeTab, setActiveTab] = useState('citizen');
  const [categories, setCategories] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [liveTickets, setLiveTickets] = useState([]);
  const [loadingInitial, setLoadingInitial] = useState(true);

  const loadInitialData = async () => {
    try {
      const [cats, depts, live] = await Promise.all([
        fetchCategories(),
        fetchDepartments(),
        fetchLiveGrievances()
      ]);
      setCategories(cats || []);
      setDepartments(depts || []);
      setLiveTickets(live || []);
    } catch (err) {
      console.error('Initial load failed:', err);
    } finally {
      setLoadingInitial(false);
    }
  };

  useEffect(() => {
    loadInitialData();
  }, []);

  const handleTicketSubmitted = (newTicket) => {
    setLiveTickets(prev => [newTicket, ...prev]);
  };

  return (
    <div className="min-h-screen bg-slate-100/60 flex flex-col font-sans">
      <Navbar 
        activeTab={activeTab} 
        setActiveTab={setActiveTab} 
        liveCount={liveTickets.length} 
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {loadingInitial ? (
          <div className="flex items-center justify-center py-24 text-slate-600 text-sm font-semibold">
            <span>Loading District Public Grievance Database...</span>
          </div>
        ) : (
          <>
            {activeTab === 'citizen' ? (
              <CitizenPortal 
                categories={categories} 
                onTicketSubmitted={handleTicketSubmitted} 
              />
            ) : (
              <OfficerDashboard 
                departments={departments} 
              />
            )}
          </>
        )}
      </main>

      <Footer onNavigateTab={setActiveTab} />
    </div>
  );
}
