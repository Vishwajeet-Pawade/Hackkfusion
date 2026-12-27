import React, { useState } from 'react';
import { ArrowLeft, Shield, Users, UserCheck } from 'lucide-react';
import { MOCK_TICKETS } from './mockData';
import Variant1_GovSearchCitizen from './Variant1_GovSearchCitizen';
import Variant2_GeorgiaCivicAssistant from './Variant2_GeorgiaCivicAssistant';
import Variant3_ColoradoCleanPortal from './Variant3_ColoradoCleanPortal';
import Variant4_AlertActionDesk from './Variant4_AlertActionDesk';
import Variant5_LinearSplitTriage from './Variant5_LinearSplitTriage';
import Variant6_AuditLedgerDrawer from './Variant6_AuditLedgerDrawer';
import Variant7_USWDSPortal from './Variant7_USWDSPortal';
import Variant8_VercelMonoWorkbench from './Variant8_VercelMonoWorkbench';
import Variant9_StripeQuietConsole from './Variant9_StripeQuietConsole';

const VARIANTS = [
  { id: 1, label: '1. GOV.UK Search', component: Variant1_GovSearchCitizen },
  { id: 2, label: '2. Georgia Civic', component: Variant2_GeorgiaCivicAssistant },
  { id: 3, label: '3. Colorado Clean', component: Variant3_ColoradoCleanPortal },
  { id: 4, label: '4. Boston Alert', component: Variant4_AlertActionDesk },
  { id: 5, label: '5. Linear Triage', component: Variant5_LinearSplitTriage },
  { id: 6, label: '6. Audit Ledger', component: Variant6_AuditLedgerDrawer },
  { id: 7, label: '7. USWDS Role-Split', component: Variant7_USWDSPortal },
  { id: 8, label: '8. Vercel Mono', component: Variant8_VercelMonoWorkbench },
  { id: 9, label: '9. Stripe Quiet', component: Variant9_StripeQuietConsole },
];

const ROLES = [
  { id: 'citizen', label: 'Citizen', icon: Users },
  { id: 'officer', label: 'Officer', icon: UserCheck },
  { id: 'admin', label: 'Admin', icon: Shield },
];

export default function DesignPlayground() {
  const [activeVariant, setActiveVariant] = useState(1);
  const [role, setRole] = useState('citizen');
  const [tickets, setTickets] = useState(MOCK_TICKETS);

  const ActiveComponent =
    VARIANTS.find((v) => v.id === activeVariant)?.component || Variant1_GovSearchCitizen;

  const handleUpdateTicket = (grievanceId, patch) => {
    setTickets((prev) =>
      prev.map((t) => (t.grievance_id === grievanceId ? { ...t, ...patch } : t))
    );
  };

  const handleAddTicket = (newTicket) => {
    setTickets((prev) => [newTicket, ...prev]);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 pb-24">
      {/* Playground Top Control Strip */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <a
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 px-2.5 py-1.5 rounded-md border border-slate-200 hover:bg-slate-50 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Exit Playground</span>
            </a>
            <div className="h-4 w-px bg-slate-200 hidden sm:block" />
            <span className="text-sm font-semibold text-slate-900 tracking-tight">
              SamadhanAI UI Playground
            </span>
            <span className="text-xs font-medium px-2 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-200">
              DEMO · Static Mock
            </span>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-slate-500 hidden sm:inline">Role:</span>
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5">
              {ROLES.map((r) => {
                const Icon = r.icon;
                const active = role === r.id;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setRole(r.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                      active
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{r.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </header>

      {/* Active Variant Canvas */}
      <main>
        <ActiveComponent
          role={role}
          tickets={tickets}
          onUpdateTicket={handleUpdateTicket}
          onAddTicket={handleAddTicket}
        />
      </main>

      {/* Floating Bottom Variant Switcher */}
      <nav
        aria-label="UI Variant Switcher"
        className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 max-w-[95vw] overflow-x-auto bg-slate-900/95 backdrop-blur text-white px-2 py-1.5 rounded-full shadow-lg border border-slate-700"
      >
        <div className="flex items-center gap-1 whitespace-nowrap">
          {VARIANTS.map((v) => {
            const isActive = v.id === activeVariant;
            return (
              <button
                key={v.id}
                type="button"
                onClick={() => setActiveVariant(v.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-white text-slate-900'
                    : 'text-slate-300 hover:text-white hover:bg-slate-800'
                }`}
              >
                {v.label}
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
