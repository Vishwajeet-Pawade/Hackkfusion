import React, { useState, useEffect, useMemo } from 'react';
import GovShell from './GovShell';
import PerformanceTracker from '../components/PerformanceTracker';
import ActionCenter from '../components/ActionCenter';
import SLABacktestProof from '../components/SLABacktestProof';
import {
  fetchLiveGrievances, fetchAdminOfficers, fetchAuditLogs,
  fetchPerformanceLeaderboard, createOfficerAccount, toggleOfficerStatus,
  resetOfficerPassword, downloadWeeklyReport
} from '../api';
import { getDeadlinePhrase, getDeadlineColorClass, getPlainStatusLabel, getAgeBucket } from './ui2Helpers';

const ADMIN_NAV = [
  { id: 'home', label: 'Home' },
  { id: 'complaints', label: 'Complaints' },
  { id: 'officers', label: 'Officers' },
  { id: 'departments', label: 'Departments and Performance' },
  {
    id: 'reports-menu',
    label: 'Reports',
    children: [
      { id: 'reports', label: 'Weekly report' },
      { id: 'actions', label: 'Action Center' },
      { id: 'backtest', label: 'Prediction Accuracy Report' },
    ],
  },
  { id: 'audit', label: 'Audit Log' },
];

export default function AdminApp2({ currentUser, departments = [], onLogout }) {
  const [nav, setNav] = useState('home');
  const [tickets, setTickets] = useState([]);
  const [officers, setOfficers] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [leaderboard, setLeaderboard] = useState([]);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  // Create officer form
  const [offName, setOffName] = useState('');
  const [offDept, setOffDept] = useState(departments[0]?.department_id || 'D001');
  const [offUser, setOffUser] = useState('');
  const [offPw, setOffPw] = useState('');

  const loadAll = async () => {
    try {
      const [tRes, oRes, aRes, lbRes] = await Promise.all([
        fetchLiveGrievances(),
        fetchAdminOfficers(),
        fetchAuditLogs({ limit: 100 }),
        fetchPerformanceLeaderboard().catch(() => []),
      ]);
      setTickets(Array.isArray(tRes) ? tRes : []);
      setOfficers(Array.isArray(oRes) ? oRes : []);
      setAuditLogs(Array.isArray(aRes) ? aRes : []);
      setLeaderboard(Array.isArray(lbRes) ? lbRes : []);
    } catch (err) {
      setError(err?.message || 'Unable to load admin data.');
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const deptRows = useMemo(() => {
    const map = {};
    for (const t of tickets) {
      const id = t.department_id || 'Unassigned';
      if (!map[id]) map[id] = { id, total: 0, overdue: 0 };
      map[id].total += 1;
      if (getDeadlinePhrase(t).startsWith('Overdue')) map[id].overdue += 1;
    }
    return Object.values(map);
  }, [tickets]);

  const ageRows = useMemo(() => {
    const buckets = { '0-2 days': 0, '3-7 days': 0, '8-14 days': 0, '15+ days': 0 };
    for (const t of tickets) {
      buckets[getAgeBucket(t)] += 1;
    }
    return Object.entries(buckets);
  }, [tickets]);

  const handleCreateOfficer = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      await createOfficerAccount({
        name: offName.trim(),
        department_id: offDept,
        username: offUser.trim() || undefined,
        temporary_password: offPw,
      });
      setOffName(''); setOffUser(''); setOffPw('');
      setNotice('Officer account created.');
      await loadAll();
    } catch (err) {
      setError(err?.message || 'Unable to create officer.');
    }
  };

  const renderContent = () => {
    if (nav === 'home') {
      return (
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 space-y-8">
          <h1 className="text-2xl font-bold text-[var(--ux4g-color-primary-800)]">Admin Home</h1>
          {error && <p role="alert" className="text-sm text-[var(--ux4g-text-error-default, #991b1b)] font-semibold">{error}</p>}

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-[var(--ux4g-color-primary-800)]">Department-wise complaints</h2>
            <div className="overflow-x-auto border border-[var(--ux4g-border-color-neutral-subtle)] rounded-[4px]">
              <table className="w-full text-sm text-left">
                <thead className="bg-[var(--ux4g-color-primary-50)] border-b border-[var(--ux4g-border-color-neutral-subtle)]">
                  <tr>
                    <th className="py-2.5 px-4 font-bold">Department</th>
                    <th className="py-2.5 px-4 font-bold text-right">Total</th>
                    <th className="py-2.5 px-4 font-bold text-right">Overdue</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--ux4g-border-color-neutral-subtle)]">
                  {deptRows.map((r) => (
                    <tr key={r.id}>
                      <td className="py-2.5 px-4 font-mono">{r.id}</td>
                      <td className="py-2.5 px-4 text-right tabular-nums">{r.total}</td>
                      <td className="py-2.5 px-4 text-right tabular-nums text-[var(--ux4g-text-error-default, #991b1b)] font-semibold">{r.overdue}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-[var(--ux4g-color-primary-800)]">Age-wise complaints</h2>
            <div className="max-w-md overflow-x-auto border border-[var(--ux4g-border-color-neutral-subtle)] rounded-[4px]">
              <table className="w-full text-sm text-left">
                <thead className="bg-[var(--ux4g-color-primary-50)] border-b border-[var(--ux4g-border-color-neutral-subtle)]">
                  <tr>
                    <th className="py-2.5 px-4 font-bold">Age</th>
                    <th className="py-2.5 px-4 font-bold text-right">Count</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--ux4g-border-color-neutral-subtle)]">
                  {ageRows.map(([bucket, count]) => (
                    <tr key={bucket}>
                      <td className="py-2.5 px-4">{bucket}</td>
                      <td className="py-2.5 px-4 text-right tabular-nums font-bold">{count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      );
    }

    if (nav === 'complaints') {
      return (
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 space-y-4">
          <h1 className="text-2xl font-bold text-[var(--ux4g-color-primary-800)]">All Complaints</h1>
          <div className="overflow-x-auto border border-[var(--ux4g-border-color-neutral-subtle)] rounded-[4px]">
            <table className="w-full text-sm text-left">
              <thead className="bg-[var(--ux4g-color-primary-50)] border-b border-[var(--ux4g-border-color-neutral-subtle)]">
                <tr>
                  <th className="py-2.5 px-4 font-bold">Number</th>
                  <th className="py-2.5 px-4 font-bold">Department</th>
                  <th className="py-2.5 px-4 font-bold">Deadline</th>
                  <th className="py-2.5 px-4 font-bold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--ux4g-border-color-neutral-subtle)]">
                {tickets.map((t) => (
                  <tr key={t.grievance_id}>
                    <td className="py-2.5 px-4 font-mono font-bold text-[var(--ux4g-color-primary-600)]">{t.grievance_id}</td>
                    <td className="py-2.5 px-4">{t.department_id}</td>
                    <td className={`py-2.5 px-4 ${getDeadlineColorClass(t)}`}>{getDeadlinePhrase(t)}</td>
                    <td className="py-2.5 px-4">{getPlainStatusLabel(t.status)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      );
    }

    if (nav === 'officers') {
      return (
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 space-y-6">
          <h1 className="text-2xl font-bold text-[var(--ux4g-color-primary-800)]">Officers</h1>
          {notice && <p role="status" className="p-3 bg-[var(--ux4g-color-primary-50)] border border-[var(--ux4g-text-success-default, #166534)] text-sm font-semibold rounded-[4px]">{notice}</p>}
          {error && <p role="alert" className="p-3 bg-[var(--ux4g-bg-warning-soft, #fffbeb)] border border-[var(--ux4g-text-error-default, #991b1b)] text-sm font-semibold text-[var(--ux4g-text-error-default, #991b1b)] rounded-[4px]">{error}</p>}

          <form onSubmit={handleCreateOfficer} className="p-4 bg-[var(--ux4g-color-primary-50)] border border-[var(--ux4g-border-color-neutral-subtle)] rounded-[4px] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
            <div>
              <label htmlFor="adm2-name" className="block text-xs font-bold mb-1">Full name *</label>
              <input id="adm2-name" required value={offName} onChange={(e) => setOffName(e.target.value)} className="w-full min-h-[44px] px-3 py-2 border border-[var(--ux4g-border-color-neutral-subtle)] rounded-[4px] bg-white text-sm" />
            </div>
            <div>
              <label htmlFor="adm2-dept" className="block text-xs font-bold mb-1">Department *</label>
              <select id="adm2-dept" value={offDept} onChange={(e) => setOffDept(e.target.value)} className="w-full min-h-[44px] px-3 py-2 border border-[var(--ux4g-border-color-neutral-subtle)] rounded-[4px] bg-white text-sm">
                {departments.map((d) => <option key={d.department_id} value={d.department_id}>{d.department_name}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="adm2-user" className="block text-xs font-bold mb-1">Username</label>
              <input id="adm2-user" value={offUser} onChange={(e) => setOffUser(e.target.value)} className="w-full min-h-[44px] px-3 py-2 border border-[var(--ux4g-border-color-neutral-subtle)] rounded-[4px] bg-white text-sm" />
            </div>
            <div>
              <label htmlFor="adm2-pw" className="block text-xs font-bold mb-1">Temporary password *</label>
              <input id="adm2-pw" type="password" required minLength={6} value={offPw} onChange={(e) => setOffPw(e.target.value)} className="w-full min-h-[44px] px-3 py-2 border border-[var(--ux4g-border-color-neutral-subtle)] rounded-[4px] bg-white text-sm" />
            </div>
            <button type="submit" className="min-h-[44px] px-5 py-2 bg-[var(--ux4g-color-primary-600)] text-white text-sm font-semibold rounded-[4px] cursor-pointer">
              Add officer
            </button>
          </form>

          <div className="overflow-x-auto border border-[var(--ux4g-border-color-neutral-subtle)] rounded-[4px]">
            <table className="w-full text-sm text-left">
              <thead className="bg-[var(--ux4g-color-primary-50)] border-b border-[var(--ux4g-border-color-neutral-subtle)]">
                <tr>
                  <th className="py-2.5 px-4 font-bold">Name</th>
                  <th className="py-2.5 px-4 font-bold">Username</th>
                  <th className="py-2.5 px-4 font-bold">Department</th>
                  <th className="py-2.5 px-4 font-bold">Status</th>
                  <th className="py-2.5 px-4 font-bold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--ux4g-border-color-neutral-subtle)]">
                {officers.map((o) => (
                  <tr key={o.user_id}>
                    <td className="py-2.5 px-4 font-semibold">{o.name}</td>
                    <td className="py-2.5 px-4 font-mono">{o.username}</td>
                    <td className="py-2.5 px-4 font-mono">{o.department_id}</td>
                    <td className="py-2.5 px-4">{o.is_active ? 'Active' : 'Disabled'}</td>
                    <td className="py-2.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={async () => { await toggleOfficerStatus(o.user_id, !o.is_active); loadAll(); }}
                        className="text-[var(--ux4g-color-primary-600)] font-semibold underline cursor-pointer"
                      >
                        {o.is_active ? 'Disable' : 'Enable'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      );
    }

    if (nav === 'departments') {
      return (
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 space-y-4">
          <h1 className="text-2xl font-bold text-[var(--ux4g-color-primary-800)]">Departments and Performance</h1>
          <PerformanceTracker />
        </div>
      );
    }

    if (nav === 'actions') {
      return (
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 space-y-4">
          <h1 className="text-2xl font-bold text-[var(--ux4g-color-primary-800)]">Action Center</h1>
          <ActionCenter />
        </div>
      );
    }

    if (nav === 'backtest') {
      return (
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 space-y-4">
          <h1 className="text-2xl font-bold text-[var(--ux4g-color-primary-800)]">Prediction Accuracy Report</h1>
          <SLABacktestProof />
        </div>
      );
    }

    if (nav === 'reports') {
      return (
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 space-y-4">
          <h1 className="text-2xl font-bold text-[var(--ux4g-color-primary-800)]">Reports</h1>
          <button
            type="button"
            onClick={() => downloadWeeklyReport('Nanded District')}
            className="min-h-[44px] px-5 py-2.5 bg-[var(--ux4g-color-primary-600)] text-white text-sm font-semibold rounded-[4px] cursor-pointer"
          >
            Download weekly PDF report
          </button>
        </div>
      );
    }

    return (
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 space-y-4">
        <h1 className="text-2xl font-bold text-[var(--ux4g-color-primary-800)]">Audit Log</h1>
        <div className="overflow-x-auto border border-[var(--ux4g-border-color-neutral-subtle)] rounded-[4px]">
          <table className="w-full text-sm text-left">
            <thead className="bg-[var(--ux4g-color-primary-50)] border-b border-[var(--ux4g-border-color-neutral-subtle)]">
              <tr>
                <th className="py-2.5 px-4 font-bold">Date</th>
                <th className="py-2.5 px-4 font-bold">Actor</th>
                <th className="py-2.5 px-4 font-bold">Action</th>
                <th className="py-2.5 px-4 font-bold">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--ux4g-border-color-neutral-subtle)]">
              {auditLogs.slice(0, 60).map((log) => (
                <tr key={log.log_id}>
                  <td className="py-2.5 px-4 font-mono text-xs whitespace-nowrap">{log.timestamp}</td>
                  <td className="py-2.5 px-4">{log.actor}</td>
                  <td className="py-2.5 px-4 font-semibold">{log.tool_action}</td>
                  <td className="py-2.5 px-4 max-w-md truncate">{log.reasoning}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  return (
    <GovShell
      currentUser={currentUser}
      navItems={ADMIN_NAV}
      activeNav={nav}
      onSelectNav={(id) => { setNotice(''); setError(''); setNav(id); }}
      onLogout={onLogout}
    >
      {renderContent()}
    </GovShell>
  );
}
