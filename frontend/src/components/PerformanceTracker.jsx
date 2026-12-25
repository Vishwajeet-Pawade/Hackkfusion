import React, { useState, useEffect, useMemo } from 'react';
import {
  Trophy, AlertTriangle, CheckCircle2,
  Clock, RefreshCw, Search, Building2, ChevronUp, ChevronDown
} from 'lucide-react';
import { fetchPerformanceLeaderboard, fetchSupervisorBottlenecks } from '../api';

export default function PerformanceTracker({ showBottlenecks = true }) {
  const [data, setData] = useState([]);
  const [bottlenecks, setBottlenecks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [sortField, setSortField] = useState('rank');
  const [sortAsc, setSortAsc] = useState(true);

  const loadPerformanceData = async () => {
    setLoading(true);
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
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPerformanceData();
  }, []);

  const filteredData = useMemo(() => {
    let result = data.filter(d =>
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
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 officer-tabular">
          <CheckCircle2 size={12} /> {num}%
        </span>
      );
    }
    if (num >= 50) {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200 officer-tabular">
          {num}%
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200 officer-tabular">
        <AlertTriangle size={12} /> {num}%
      </span>
    );
  };

  const getRankBadge = (rank) => {
    if (rank === 1) {
      return <span className="inline-flex items-center justify-center px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200 font-bold text-xs officer-tabular">#1</span>;
    }
    if (rank === 2) {
      return <span className="inline-flex items-center justify-center px-2 py-0.5 rounded-md bg-slate-100 text-slate-800 border border-slate-300 font-bold text-xs officer-tabular">#2</span>;
    }
    if (rank === 3) {
      return <span className="inline-flex items-center justify-center px-2 py-0.5 rounded-md bg-orange-50 text-orange-800 border border-orange-200 font-bold text-xs officer-tabular">#3</span>;
    }
    return <span className="text-xs font-semibold text-slate-500 pl-1 officer-tabular">#{rank}</span>;
  };

  return (
    <div className="space-y-5">
      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
          <div className="text-xs font-semibold text-slate-500 flex items-center justify-between">
            <span>Total Assigned</span>
            <Building2 size={14} className="text-blue-700" />
          </div>
          <div className="text-2xl font-extrabold text-slate-900 mt-2 officer-tabular">{totals.totalAssigned}</div>
          <div className="text-[11px] text-slate-500 mt-1">Across all departments</div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
          <div className="text-xs font-semibold text-slate-500 flex items-center justify-between">
            <span>Total Resolved</span>
            <CheckCircle2 size={14} className="text-emerald-600" />
          </div>
          <div className="text-2xl font-extrabold text-emerald-700 mt-2 officer-tabular">{totals.totalResolved}</div>
          <div className="text-[11px] text-slate-500 mt-1 officer-tabular">Resolution rate: <strong className="text-slate-700">{totals.overallRate}%</strong></div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
          <div className="text-xs font-semibold text-slate-500 flex items-center justify-between">
            <span>SLA Breaches</span>
            <AlertTriangle size={14} className="text-rose-600" />
          </div>
          <div className="text-2xl font-extrabold text-rose-700 mt-2 officer-tabular">{totals.totalBreached}</div>
          <div className="text-[11px] text-slate-500 mt-1">Requires supervisor review</div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
          <div className="text-xs font-semibold text-slate-500 flex items-center justify-between">
            <span>Top Performing</span>
            <Trophy size={14} className="text-amber-500" />
          </div>
          <div className="text-sm font-bold text-slate-900 truncate mt-2">
            {totals.topDept ? totals.topDept.department_name : 'N/A'}
          </div>
          <div className="text-[11px] text-emerald-700 font-semibold mt-1 officer-tabular">
            {totals.topDept ? `${totals.topDept.resolution_rate}% rate · ${totals.topDept.avg_days}d avg` : ''}
          </div>
        </div>
      </div>

      {/* Leaderboard Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Trophy className="text-amber-500" size={16} />
              <span>Department & Officer SLA Leaderboard</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Demo SLA redressal velocity and resolution compliance rankings across departments.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative">
              <Search size={14} className="absolute left-3 top-2 text-slate-400" />
              <input
                type="text"
                placeholder="Search department..."
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                className="pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg outline-none focus:bg-white focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <button
              onClick={loadPerformanceData}
              disabled={loading}
              className="p-1.5 text-slate-600 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg transition cursor-pointer"
              title="Refresh Leaderboard"
            >
              <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            </button>
          </div>
        </div>

        <div className="bg-slate-50/70 px-4 py-2 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-semibold text-slate-600">Compliance Key:</span>
            <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
              <span className="w-2 h-2 rounded-full bg-emerald-600" /> &ge; 80% Compliant
            </span>
            <span className="inline-flex items-center gap-1 text-amber-800 font-semibold">
              <span className="w-2 h-2 rounded-full bg-amber-500" /> 50–79% Moderate
            </span>
            <span className="inline-flex items-center gap-1 text-rose-700 font-semibold">
              <span className="w-2 h-2 rounded-full bg-rose-600" /> &lt; 50% Lagging
            </span>
          </div>
          <span>Click column headers to sort</span>
        </div>

        {loading ? (
          <div className="py-16 flex items-center justify-center text-slate-500 text-xs">
            <RefreshCw size={16} className="animate-spin mr-2 text-blue-700" /> Loading Department Leaderboard...
          </div>
        ) : filteredData.length === 0 ? (
          <div className="py-14 text-center text-slate-500 text-xs">No department records match your search criteria.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 text-[11px] font-bold uppercase tracking-wider">
                  <th className="py-3 px-4 w-16 cursor-pointer" onClick={() => handleSort('rank')}>
                    <span className="flex items-center gap-1">Rank {sortField === 'rank' && (sortAsc ? <ChevronUp size={12} /> : <ChevronDown size={12} />)}</span>
                  </th>
                  <th className="py-3 px-4 cursor-pointer" onClick={() => handleSort('department_name')}>
                    <span className="flex items-center gap-1">Department {sortField === 'department_name' && (sortAsc ? <ChevronUp size={12} /> : <ChevronDown size={12} />)}</span>
                  </th>
                  <th className="py-3 px-4 text-center cursor-pointer" onClick={() => handleSort('total_assigned')}>
                    <span className="flex items-center justify-center gap-1">Assigned {sortField === 'total_assigned' && (sortAsc ? <ChevronUp size={12} /> : <ChevronDown size={12} />)}</span>
                  </th>
                  <th className="py-3 px-4 text-center cursor-pointer" onClick={() => handleSort('resolved')}>
                    <span className="flex items-center justify-center gap-1">Resolved {sortField === 'resolved' && (sortAsc ? <ChevronUp size={12} /> : <ChevronDown size={12} />)}</span>
                  </th>
                  <th className="py-3 px-4 text-center cursor-pointer" onClick={() => handleSort('avg_days')}>
                    <span className="flex items-center justify-center gap-1">Avg Days {sortField === 'avg_days' && (sortAsc ? <ChevronUp size={12} /> : <ChevronDown size={12} />)}</span>
                  </th>
                  <th className="py-3 px-4 text-center cursor-pointer" onClick={() => handleSort('sla_breached')}>
                    <span className="flex items-center justify-center gap-1">SLA Breached {sortField === 'sla_breached' && (sortAsc ? <ChevronUp size={12} /> : <ChevronDown size={12} />)}</span>
                  </th>
                  <th className="py-3 px-4 text-center cursor-pointer" onClick={() => handleSort('resolution_rate')}>
                    <span className="flex items-center justify-center gap-1">Rate % {sortField === 'resolution_rate' && (sortAsc ? <ChevronUp size={12} /> : <ChevronDown size={12} />)}</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredData.map((d) => (
                  <tr key={d.department_id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-4">{getRankBadge(d.rank)}</td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-900">{d.department_name}</div>
                      <div className="text-[11px] text-slate-400 font-mono">{d.department_id}</div>
                    </td>
                    <td className="py-3 px-4 text-center font-semibold text-slate-800 officer-tabular">{d.total_assigned}</td>
                    <td className="py-3 px-4 text-center font-semibold text-emerald-700 officer-tabular">{d.resolved}</td>
                    <td className="py-3 px-4 text-center text-slate-600 officer-tabular">
                      <span className="inline-flex items-center gap-1">
                        <Clock size={12} className="text-slate-400" /> {d.avg_days} d
                      </span>
                    </td>
                    <td className="py-3 px-4 text-center officer-tabular">
                      {d.sla_breached > 0 ? (
                        <span className="text-rose-700 bg-rose-50 px-2 py-0.5 rounded border border-rose-200 font-semibold">
                          {d.sla_breached}
                        </span>
                      ) : (
                        <span className="text-slate-400">0</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-center">{getRateBadge(d.resolution_rate)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Supervisor Bottleneck Matrix */}
      {bottlenecks.length > 0 && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
          <div className="p-4 border-b border-slate-200">
            <h3 className="text-sm font-bold text-slate-900">Supervisor Bottleneck Matrix (Taluka × Category)</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              High-friction taluka and grievance category cells ranked by SLA breach risk and open backlog.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  <th className="py-3 px-4">Taluka</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4 text-center">Total</th>
                  <th className="py-3 px-4 text-center">Open</th>
                  <th className="py-3 px-4 text-center">SLA Breached / Risk</th>
                  <th className="py-3 px-4 text-center">Breach Rate</th>
                  <th className="py-3 px-4 text-center">Avg Days</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {bottlenecks.slice(0, 20).map((b) => (
                  <tr key={`${b.taluka}-${b.category_id}`} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-4 font-semibold text-slate-900">{b.taluka}</td>
                    <td className="py-3 px-4">
                      <span className="font-medium text-slate-800">{b.category}</span>
                      <span className="ml-1.5 text-[10px] font-mono text-slate-400">({b.category_id})</span>
                    </td>
                    <td className="py-3 px-4 text-center font-semibold text-slate-800 officer-tabular">{b.total}</td>
                    <td className="py-3 px-4 text-center font-semibold text-amber-700 officer-tabular">{b.open_count}</td>
                    <td className="py-3 px-4 text-center officer-tabular">
                      {b.breach_count > 0 ? (
                        <span className="text-rose-700 bg-rose-50 px-2 py-0.5 rounded border border-rose-200 font-semibold">{b.breach_count}</span>
                      ) : (
                        <span className="text-slate-400">0</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-center font-semibold text-slate-700 officer-tabular">{b.breach_rate}%</td>
                    <td className="py-3 px-4 text-center text-slate-600 officer-tabular">{b.avg_resolution_days} d</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
