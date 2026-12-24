import React, { useState, useEffect, useMemo } from 'react';
import {
  Trophy, Award, TrendingUp, AlertTriangle, CheckCircle2,
  Clock, RefreshCw, Search, Building2, ShieldCheck, ChevronUp, ChevronDown
} from 'lucide-react';
import { fetchPerformanceLeaderboard, fetchSupervisorBottlenecks } from '../api';

export default function PerformanceTracker() {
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
        fetchSupervisorBottlenecks().catch(() => ({ rows: [] })),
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

  // Filtered and sorted data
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

  // High-level summary stats
  const totals = useMemo(() => {
    const totalAssigned = data.reduce((acc, d) => acc + (d.total_assigned || 0), 0);
    const totalResolved = data.reduce((acc, d) => acc + (d.resolved || 0), 0);
    const totalBreached = data.reduce((acc, d) => acc + (d.sla_breached || 0), 0);
    const overallRate = totalAssigned > 0 ? ((totalResolved / totalAssigned) * 100).toFixed(1) : 0;
    const topDept = data.length > 0 ? data[0] : null;

    return { totalAssigned, totalResolved, totalBreached, overallRate, topDept };
  }, [data]);

  // Color helper according to rule:
  // Green if rate > 80%, yellow 50-80%, red below 50%
  const getRateBadge = (rate) => {
    const num = Number(rate);
    if (num >= 80) {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-300">
          <CheckCircle2 size={12} className="text-emerald-700" />
          <span>{num}%</span>
        </span>
      );
    }
    if (num >= 50) {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-bold bg-amber-50 text-amber-900 border border-amber-300">
          <span>{num}%</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-bold bg-rose-50 text-rose-800 border border-rose-300">
        <AlertTriangle size={12} className="text-rose-600" />
        <span>{num}%</span>
      </span>
    );
  };

  const getRankBadge = (rank) => {
    if (rank === 1) {
      return (
        <div className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-amber-400 text-slate-900 font-extrabold text-xs shadow-xs border border-amber-500">
          🥇 1
        </div>
      );
    }
    if (rank === 2) {
      return (
        <div className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-slate-200 text-slate-800 font-extrabold text-xs shadow-xs border border-slate-300">
          🥈 2
        </div>
      );
    }
    if (rank === 3) {
      return (
        <div className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-amber-100 text-amber-900 font-extrabold text-xs shadow-xs border border-amber-300">
          🥉 3
        </div>
      );
    }
    return (
      <span className="text-xs font-bold text-slate-600 pl-2">
        #{rank}
      </span>
    );
  };

  return (
    <div className="space-y-5">
      {/* ── Summary Stats Cards ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white p-4 rounded-xl border border-slate-300 shadow-xs">
          <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
            <Building2 size={14} className="text-blue-700" />
            <span>Total Assigned</span>
          </div>
          <div className="text-2xl font-black text-slate-900 mt-1">{totals.totalAssigned}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">Across all district departments</div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-300 shadow-xs">
          <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
            <CheckCircle2 size={14} className="text-emerald-700" />
            <span>Total Resolved</span>
          </div>
          <div className="text-2xl font-black text-emerald-800 mt-1">{totals.totalResolved}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">Overall Resolution: <strong>{totals.overallRate}%</strong></div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-300 shadow-xs">
          <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
            <AlertTriangle size={14} className="text-rose-600" />
            <span>SLA Breaches</span>
          </div>
          <div className="text-2xl font-black text-rose-700 mt-1">{totals.totalBreached}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">Requires supervisor escalation</div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-300 shadow-xs">
          <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
            <Trophy size={14} className="text-amber-500" />
            <span>Top Performing</span>
          </div>
          <div className="text-base font-bold text-slate-900 truncate mt-1">
            {totals.topDept ? totals.topDept.department_name : 'N/A'}
          </div>
          <div className="text-[11px] text-emerald-700 font-semibold mt-0.5">
            {totals.topDept ? `${totals.topDept.resolution_rate}% rate · ${totals.topDept.avg_days} days avg` : ''}
          </div>
        </div>
      </div>

      {/* ── Table Container ── */}
      <div className="bg-white rounded-2xl border border-slate-300 shadow-sm overflow-hidden">
        {/* Table Header & Controls */}
        <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Trophy className="text-amber-500" size={18} />
              <span>Department & Officer Performance Leaderboard</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Demo SLA redressal speed and resolution compliance rankings across departments.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative">
              <Search size={14} className="absolute left-3 top-2.5 text-slate-400" />
              <input
                type="text"
                placeholder="Search department..."
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                className="pl-8 pr-3 py-1.5 text-xs font-semibold border border-slate-300 rounded-lg outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <button
              onClick={loadPerformanceData}
              disabled={loading}
              className="p-2 text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-lg transition-colors cursor-pointer"
              title="Refresh Leaderboard"
            >
              <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            </button>
          </div>
        </div>

        {/* Legend */}
        <div className="bg-slate-50 px-4 py-2 border-b border-slate-200 flex items-center justify-between text-xs">
          <div className="flex items-center gap-3">
            <span className="font-semibold text-slate-600">Resolution Rate Key:</span>
            <span className="inline-flex items-center gap-1 text-emerald-800 font-bold text-[11px]">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-600"></span> &gt; 80% (Compliant)
            </span>
            <span className="inline-flex items-center gap-1 text-amber-800 font-bold text-[11px]">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500"></span> 50% - 80% (Moderate)
            </span>
            <span className="inline-flex items-center gap-1 text-rose-800 font-bold text-[11px]">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-600"></span> &lt; 50% (Lagging)
            </span>
          </div>
          <div className="text-slate-500 text-[11px]">
            Ranked fastest to slowest resolution velocity
          </div>
        </div>

        {/* Table Content */}
        {loading ? (
          <div className="py-20 flex items-center justify-center text-slate-500 text-xs font-semibold">
            <RefreshCw size={18} className="animate-spin mr-2 text-blue-700" />
            Loading Department Leaderboard...
          </div>
        ) : filteredData.length === 0 ? (
          <div className="py-16 text-center text-slate-500 text-xs">
            No department records match your search criteria.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-100/75 border-b border-slate-200 text-slate-700 text-xs font-bold uppercase tracking-wider">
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
              <tbody className="divide-y divide-slate-200 text-xs">
                {filteredData.map((d) => (
                  <tr key={d.department_id} className="hover:bg-slate-50 transition-colors">
                    <td className="py-3.5 px-4 font-bold">
                      {getRankBadge(d.rank)}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-bold text-slate-900">{d.department_name}</div>
                      <div className="text-[11px] text-slate-500 font-mono mt-0.5">{d.department_id}</div>
                    </td>
                    <td className="py-3.5 px-4 text-center font-bold text-slate-800">
                      {d.total_assigned}
                    </td>
                    <td className="py-3.5 px-4 text-center font-bold text-emerald-800">
                      {d.resolved}
                    </td>
                    <td className="py-3.5 px-4 text-center font-semibold text-slate-700">
                      <span className="inline-flex items-center gap-1">
                        <Clock size={12} className="text-slate-400" />
                        <span>{d.avg_days} d</span>
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-center font-bold">
                      {d.sla_breached > 0 ? (
                        <span className="text-rose-700 bg-rose-50 px-2 py-0.5 rounded border border-rose-200">
                          {d.sla_breached}
                        </span>
                      ) : (
                        <span className="text-slate-400">0</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      {getRateBadge(d.resolution_rate)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ── Taluka x Category Supervisor Bottleneck Table ── */}
      {bottlenecks.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-300 shadow-sm overflow-hidden">
          <div className="p-4 border-b border-slate-200 bg-slate-50/70">
            <h3 className="text-sm font-bold text-slate-900">Supervisor Bottleneck Matrix (Taluka x Category)</h3>
            <p className="text-xs text-slate-600 mt-0.5">
              High-friction taluka and grievance category combinations ranked by SLA breach risk and open backlog.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-100/80 border-b border-slate-300 text-[11px] font-extrabold text-slate-700 uppercase tracking-wider">
                  <th className="py-3 px-4">Taluka</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4 text-center">Total</th>
                  <th className="py-3 px-4 text-center">Open</th>
                  <th className="py-3 px-4 text-center">SLA Breached / Risk</th>
                  <th className="py-3 px-4 text-center">Breach Rate</th>
                  <th className="py-3 px-4 text-center">Avg Days</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-xs">
                {bottlenecks.slice(0, 20).map((b) => (
                  <tr key={`${b.taluka}-${b.category_id}`} className="hover:bg-slate-50 transition-colors">
                    <td className="py-3 px-4 font-bold text-slate-900">{b.taluka}</td>
                    <td className="py-3 px-4">
                      <span className="font-semibold text-slate-800">{b.category}</span>
                      <span className="ml-1.5 text-[10px] font-mono text-slate-500">({b.category_id})</span>
                    </td>
                    <td className="py-3 px-4 text-center font-bold text-slate-800">{b.total}</td>
                    <td className="py-3 px-4 text-center font-bold text-amber-800">{b.open_count}</td>
                    <td className="py-3 px-4 text-center font-bold">
                      {b.breach_count > 0 ? (
                        <span className="text-rose-700 bg-rose-50 px-2 py-0.5 rounded border border-rose-200">{b.breach_count}</span>
                      ) : (
                        <span className="text-slate-400">0</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-center font-semibold text-slate-700">{b.breach_rate}%</td>
                    <td className="py-3 px-4 text-center text-slate-600">{b.avg_resolution_days} d</td>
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
