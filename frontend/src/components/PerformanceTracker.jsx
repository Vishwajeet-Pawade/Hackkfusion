import React, { useState, useEffect, useMemo } from 'react';
import {
  Trophy, AlertTriangle, CheckCircle2,
  Clock, RefreshCw, Search, Building2, ChevronUp, ChevronDown
} from 'lucide-react';
import { fetchPerformanceLeaderboard, fetchSupervisorBottlenecks } from '../api';
import { SectionPanel, EmptyState, ErrorState, LoadingState } from './officer/OfficerUi';

export default function PerformanceTracker({ showBottlenecks = true }) {
  const [data, setData] = useState([]);
  const [bottlenecks, setBottlenecks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [sortField, setSortField] = useState('rank');
  const [sortAsc, setSortAsc] = useState(true);

  const loadPerformanceData = async () => {
    setLoading(true);
    setLoadError('');
    try {
      const [leaderboard, bnRes] = await Promise.all([
        fetchPerformanceLeaderboard(),
        showBottlenecks
          ? fetchSupervisorBottlenecks().catch(() => ({ rows: [] }))
          : Promise.resolve({ rows: [] }),
      ]);
      setData(Array.isArray(leaderboard) ? leaderboard : []);
      setBottlenecks(Array.isArray(bnRes?.rows) ? bnRes.rows : []);
    } catch (err) {
      console.error('Failed to load performance leaderboard:', err);
      setLoadError(err?.message || 'Unable to load departmental performance metrics.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPerformanceData();
  }, []);

  const filteredData = useMemo(() => {
    const result = data.filter((d) =>
      (d.department_name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (d.department_id || '').toLowerCase().includes(searchTerm.toLowerCase())
    );

    result.sort((a, b) => {
      let valA = a[sortField];
      let valB = b[sortField];
      if (typeof valA === 'string') valA = valA.toLowerCase();
      if (typeof valB === 'string') valB = valB.toLowerCase();
      if (valA < valB) return sortAsc ? -1 : 1;
      if (valA > valB) return sortAsc ? 1 : -1;
      return 0;
    });

    return result;
  }, [data, searchTerm, sortField, sortAsc]);

  const handleSort = (field) => {
    if (sortField === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(field);
      setSortAsc(true);
    }
  };

  const totals = useMemo(() => {
    const totalAssigned = data.reduce((acc, d) => acc + (d.total_assigned || 0), 0);
    const totalResolved = data.reduce((acc, d) => acc + (d.resolved || 0), 0);
    const totalBreached = data.reduce((acc, d) => acc + (d.sla_breached || 0), 0);
    const overallRate = totalAssigned > 0 ? ((totalResolved / totalAssigned) * 100).toFixed(1) : 0;
    const topDept = data.length > 0 ? data[0] : null;
    return { totalAssigned, totalResolved, totalBreached, overallRate, topDept };
  }, [data]);

  const getRateBadge = (rate) => {
    const num = Number(rate);
    if (num >= 80) {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-xs font-bold bg-emerald-50 text-emerald-900 border border-emerald-200 officer-tabular">
          <CheckCircle2 size={12} /> {num}%
        </span>
      );
    }
    if (num >= 50) {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-xs font-bold bg-amber-50 text-amber-900 border border-amber-300 officer-tabular">
          {num}%
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-xs font-bold bg-rose-50 text-rose-900 border border-rose-300 officer-tabular">
        <AlertTriangle size={12} /> {num}%
      </span>
    );
  };

  const getRankBadge = (rank) => {
    if (rank === 1) {
      return <span className="inline-flex items-center justify-center px-2 py-0.5 rounded bg-amber-50 text-amber-900 border border-amber-300 font-bold text-xs officer-tabular">#1</span>;
    }
    if (rank === 2 || rank === 3) {
      return <span className="inline-flex items-center justify-center px-2 py-0.5 rounded bg-slate-100 text-slate-900 border border-slate-300 font-bold text-xs officer-tabular">#{rank}</span>;
    }
    return <span className="text-xs font-bold text-slate-700 pl-1 officer-tabular">#{rank}</span>;
  };

  return (
    <div className="space-y-5">
      {loadError && (
        <ErrorState title="Performance Metrics Unavailable" message={loadError} onRetry={loadPerformanceData} />
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-lg border border-slate-200 shadow-2xs">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center justify-between">
            <span>Total Assigned</span>
            <Building2 size={15} className="text-blue-700" />
          </div>
          <div className="text-2xl font-extrabold text-slate-950 mt-2 officer-tabular">{totals.totalAssigned}</div>
          <div className="text-xs text-slate-600 mt-1">Across all departments</div>
        </div>

        <div className="bg-white p-4 rounded-lg border border-slate-200 shadow-2xs">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center justify-between">
            <span>Total Resolved</span>
            <CheckCircle2 size={15} className="text-emerald-700" />
          </div>
          <div className="text-2xl font-extrabold text-emerald-800 mt-2 officer-tabular">{totals.totalResolved}</div>
          <div className="text-xs text-slate-600 mt-1 officer-tabular">Overall rate: <strong className="text-slate-900">{totals.overallRate}%</strong></div>
        </div>

        <div className="bg-white p-4 rounded-lg border border-slate-200 shadow-2xs">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center justify-between">
            <span>SLA Breaches</span>
            <AlertTriangle size={15} className="text-rose-700" />
          </div>
          <div className="text-2xl font-extrabold text-rose-800 mt-2 officer-tabular">{totals.totalBreached}</div>
          <div className="text-xs text-slate-600 mt-1">Requires supervisory review</div>
        </div>

        <div className="bg-white p-4 rounded-lg border border-slate-200 shadow-2xs">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center justify-between">
            <span>Top Performing</span>
            <Trophy size={15} className="text-amber-600" />
          </div>
          <div className="text-sm font-bold text-slate-950 truncate mt-2">
            {totals.topDept ? totals.topDept.department_name : 'N/A'}
          </div>
          <div className="text-xs text-emerald-800 font-semibold mt-1 officer-tabular">
            {totals.topDept ? `${totals.topDept.resolution_rate}% rate · ${totals.topDept.avg_days}d avg` : 'No data'}
          </div>
        </div>
      </div>

      {/* Leaderboard */}
      <SectionPanel
        title="Department & Officer SLA Leaderboard"
        subtitle="Departmental redressal velocity and SLA compliance rankings (demo seed + live activity)"
        icon={Trophy}
        bodyClassName="p-0"
        headerRight={
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search size={14} className="absolute left-3 top-3.5 text-slate-500" />
              <input
                type="text"
                aria-label="Search department"
                placeholder="Search department..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="min-h-[44px] pl-8 pr-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-md outline-none focus:bg-white focus:ring-2 focus:ring-blue-700"
              />
            </div>

            <button
              type="button"
              onClick={loadPerformanceData}
              disabled={loading}
              aria-label="Refresh Leaderboard"
              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-slate-800 bg-white hover:bg-slate-50 border border-slate-300 rounded-md transition cursor-pointer"
            >
              <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            </button>
          </div>
        }
      >
        <div className="bg-slate-50 px-5 py-2.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-700">
          <div className="flex flex-wrap items-center gap-4">
            <span className="font-bold text-slate-800">Compliance Key:</span>
            <span className="inline-flex items-center gap-1.5 text-emerald-900 font-semibold">
              <span className="w-2 h-2 rounded-full bg-emerald-700" /> &ge; 80% Compliant
            </span>
            <span className="inline-flex items-center gap-1.5 text-amber-900 font-semibold">
              <span className="w-2 h-2 rounded-full bg-amber-600" /> 50–79% Moderate
            </span>
            <span className="inline-flex items-center gap-1.5 text-rose-900 font-semibold">
              <span className="w-2 h-2 rounded-full bg-rose-700" /> &lt; 50% Lagging
            </span>
          </div>
          <span className="hidden md:inline text-slate-600 font-medium">Click column headers to sort</span>
        </div>

        {loading ? (
          <div className="p-6"><LoadingState message="Loading department leaderboard..." /></div>
        ) : filteredData.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="No departments match your search"
              actionLabel={searchTerm ? 'Clear search' : undefined}
              onAction={searchTerm ? () => setSearchTerm('') : undefined}
            />
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-700 text-xs font-bold uppercase tracking-wider">
                    {[
                      { key: 'rank', label: 'Rank', align: 'text-left' },
                      { key: 'department_name', label: 'Department', align: 'text-left' },
                      { key: 'total_assigned', label: 'Assigned', align: 'text-center' },
                      { key: 'resolved', label: 'Resolved', align: 'text-center' },
                      { key: 'avg_days', label: 'Avg Days', align: 'text-center' },
                      { key: 'sla_breached', label: 'SLA Breached', align: 'text-center' },
                      { key: 'resolution_rate', label: 'Rate %', align: 'text-center' },
                    ].map((col) => (
                      <th key={col.key} className={`py-3 px-4 ${col.align}`}>
                        <button
                          type="button"
                          onClick={() => handleSort(col.key)}
                          className="inline-flex items-center gap-1 font-bold uppercase tracking-wider text-slate-700 hover:text-slate-950 cursor-pointer"
                        >
                          <span>{col.label}</span>
                          {sortField === col.key && (sortAsc ? <ChevronUp size={13} /> : <ChevronDown size={13} />)}
                        </button>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {filteredData.map((d) => (
                    <tr key={d.department_id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-3 px-4">{getRankBadge(d.rank)}</td>
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-950">{d.department_name}</div>
                        <div className="text-xs text-slate-600 font-mono">{d.department_id}</div>
                      </td>
                      <td className="py-3 px-4 text-center font-bold text-slate-900 officer-tabular">{d.total_assigned}</td>
                      <td className="py-3 px-4 text-center font-bold text-emerald-800 officer-tabular">{d.resolved}</td>
                      <td className="py-3 px-4 text-center text-slate-800 officer-tabular">
                        <span className="inline-flex items-center gap-1">
                          <Clock size={13} className="text-slate-600" /> {d.avg_days} d
                        </span>
                      </td>
                      <td className="py-3 px-4 text-center officer-tabular">
                        {d.sla_breached > 0 ? (
                          <span className="text-rose-900 bg-rose-50 px-2 py-0.5 rounded border border-rose-300 font-bold text-xs">
                            {d.sla_breached}
                          </span>
                        ) : (
                          <span className="text-slate-600">0</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-center">{getRateBadge(d.resolution_rate)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Stacked Cards */}
            <div className="md:hidden divide-y divide-slate-200">
              {filteredData.map((d) => (
                <div key={d.department_id} className="p-4 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        {getRankBadge(d.rank)}
                        <span className="font-mono text-xs text-slate-600">{d.department_id}</span>
                      </div>
                      <div className="font-bold text-sm text-slate-950 mt-1">{d.department_name}</div>
                    </div>
                    {getRateBadge(d.resolution_rate)}
                  </div>
                  <div className="grid grid-cols-4 gap-2 pt-2 text-xs text-slate-700 officer-tabular">
                    <div><span className="text-slate-600 block text-[11px]">Assigned</span><strong>{d.total_assigned}</strong></div>
                    <div><span className="text-slate-600 block text-[11px]">Resolved</span><strong className="text-emerald-800">{d.resolved}</strong></div>
                    <div><span className="text-slate-600 block text-[11px]">Avg Days</span><strong>{d.avg_days}d</strong></div>
                    <div><span className="text-slate-600 block text-[11px]">Breached</span><strong className="text-rose-800">{d.sla_breached}</strong></div>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </SectionPanel>

      {/* Supervisor Bottleneck Matrix */}
      {bottlenecks.length > 0 && (
        <SectionPanel
          title="Supervisor Bottleneck Matrix (Taluka × Category)"
          subtitle="High-friction taluka and grievance category intersections ranked by SLA breach risk and backlog"
          bodyClassName="p-0"
        >
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-700 uppercase tracking-wider">
                  <th className="py-3 px-4">Taluka</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4 text-center">Total</th>
                  <th className="py-3 px-4 text-center">Open</th>
                  <th className="py-3 px-4 text-center">SLA Breached / Risk</th>
                  <th className="py-3 px-4 text-center">Breach Rate</th>
                  <th className="py-3 px-4 text-center">Avg Days</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {bottlenecks.slice(0, 20).map((b) => (
                  <tr key={`${b.taluka}-${b.category_id}`} className="hover:bg-slate-50 transition-colors">
                    <td className="py-3 px-4 font-bold text-slate-950">{b.taluka}</td>
                    <td className="py-3 px-4">
                      <span className="font-semibold text-slate-900">{b.category}</span>
                      <span className="ml-1.5 text-xs font-mono text-slate-600">({b.category_id})</span>
                    </td>
                    <td className="py-3 px-4 text-center font-bold text-slate-900 officer-tabular">{b.total}</td>
                    <td className="py-3 px-4 text-center font-bold text-amber-800 officer-tabular">{b.open_count}</td>
                    <td className="py-3 px-4 text-center officer-tabular">
                      {b.breach_count > 0 ? (
                        <span className="text-rose-900 bg-rose-50 px-2 py-0.5 rounded border border-rose-300 font-bold text-xs">{b.breach_count}</span>
                      ) : (
                        <span className="text-slate-600">0</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-center font-semibold text-slate-800 officer-tabular">{b.breach_rate}%</td>
                    <td className="py-3 px-4 text-center text-slate-700 officer-tabular">{b.avg_resolution_days} d</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="md:hidden divide-y divide-slate-200">
            {bottlenecks.slice(0, 15).map((b) => (
              <div key={`${b.taluka}-${b.category_id}`} className="p-4 space-y-1.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-950">{b.taluka}</span>
                  <span className="font-mono text-slate-600">{b.category_id}</span>
                </div>
                <div className="font-semibold text-slate-800">{b.category}</div>
                <div className="grid grid-cols-4 gap-2 pt-1 text-slate-700 officer-tabular">
                  <div>Total: <strong>{b.total}</strong></div>
                  <div>Open: <strong className="text-amber-800">{b.open_count}</strong></div>
                  <div>Breach: <strong className="text-rose-800">{b.breach_count}</strong></div>
                  <div>Rate: <strong>{b.breach_rate}%</strong></div>
                </div>
              </div>
            ))}
          </div>
        </SectionPanel>
      )}
    </div>
  );
}
