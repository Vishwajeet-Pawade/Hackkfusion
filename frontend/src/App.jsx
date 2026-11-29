import React, { useState, useEffect } from 'react';
import Navbar from './components/Navbar';
import CitizenPortal from './components/CitizenPortal';
import OfficerDashboard from './components/OfficerDashboard';
import ActionCenter from './components/ActionCenter';
import Footer from './components/Footer';
import { fetchCategories, fetchDepartments, fetchLiveGrievances } from './api';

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

export default function App() {
  const [activeTab, setActiveTab] = useState('citizen');
  const [categories, setCategories] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [liveTickets, setLiveTickets] = useState([]);
  const [loadingInitial, setLoadingInitial] = useState(true);
  const [currentCitizen, setCurrentCitizen] = useState({
    name: 'Sunil Ramesh Deshmukh',
    rtsId: 'RTS-MH-2024-8841',
    phone: '9823012345',
    aadhaar: 'XXXX-XXXX-7142',
    taluka: 'Mukhed',
    district: 'Nanded',
    address: 'Plot No. 42, Main Bazar Galli, Mukhed, Nanded - 431715'
  });

  const loadInitialData = async () => {
    try {
      const [cats, depts, live] = await Promise.all([
        fetchCategories(),
        fetchDepartments(),
        fetchLiveGrievances()
      ]);
      setCategories(Array.isArray(cats) ? cats : []);
      setDepartments(Array.isArray(depts) ? depts : []);
      setLiveTickets(Array.isArray(live) ? live : []);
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
    if (newTicket) {
      setLiveTickets(prev => [newTicket, ...(Array.isArray(prev) ? prev : [])]);
    }
  };

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-slate-100/60 flex flex-col font-sans">
        <Navbar 
          activeTab={activeTab} 
          setActiveTab={setActiveTab} 
          liveCount={Array.isArray(liveTickets) ? liveTickets.length : 0} 
          currentCitizen={currentCitizen}
          onSelectCitizen={setCurrentCitizen}
        />

        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
          {loadingInitial ? (
            <div className="flex items-center justify-center py-24 text-slate-600 text-sm font-semibold">
              <span>Loading District Public Grievance Database...</span>
            </div>
          ) : (
            <ErrorBoundary>
              {activeTab === 'citizen' && (
                <CitizenPortal 
                  categories={categories} 
                  onTicketSubmitted={handleTicketSubmitted}
                  currentCitizen={currentCitizen}
                  onSelectCitizen={setCurrentCitizen}
                />
              )}
              {activeTab === 'officer' && (
                <OfficerDashboard 
                  departments={departments} 
                />
              )}
              {activeTab === 'actions' && (
                <ActionCenter />
              )}
            </ErrorBoundary>
          )}
        </main>

        <Footer onNavigateTab={setActiveTab} />
      </div>
    </ErrorBoundary>
  );
}
