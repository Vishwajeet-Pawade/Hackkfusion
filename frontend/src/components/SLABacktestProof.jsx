import React, { useState, useEffect } from 'react';
import {
  ShieldCheck, AlertTriangle, Clock, Info, RefreshCw,
  BarChart2, Calendar, Target, Zap, Layers
} from 'lucide-react';
import { fetchSLABacktest } from '../api';

export default function SLABacktestProof() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [useSmoothing, setUseSmoothing] = useState(false);

  const loadData = async (smoothing = useSmoothing) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchSLABacktest({ enable_smoothing: smoothing });
      setData(res);
    } catch (err) {
      console.error(err);
      setError('Failed to fetch backtest results.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData(useSmoothing);
  }, [useSmoothing]);

  if (loading && !data) {
    return (
      <div className="bg-white p-12 rounded-xl border border-slate-200 text-center shadow-2xs">
        <RefreshCw className="w-7 h-7 text-blue-700 animate-spin mx-auto mb-3" />
        <h3 className="text-sm font-bold text-slate-800">Computing Time-Split Backtest Proof...</h3>
        <p className="text-xs text-slate-500 mt-1">Replaying unseen test cases on train-fitted lookup tables (zero leakage).</p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="bg-rose-50 p-6 rounded-xl border border-rose-200 text-rose-800 text-xs space-y-3">
        <p className="font-semibold">{error || 'Unable to load backtest results.'}</p>
        <button
          onClick={() => loadData(useSmoothing)}
          className="px-3 py-1.5 bg-rose-600 text-white text-xs font-semibold rounded-lg hover:bg-rose-700 transition cursor-pointer"
        >
          Retry
        </button>
      </div>
    );
  }

  const summary = data.data_summary || {};
  const perfModel = useSmoothing
    ? data.predictive_model_performance?.with_bayesian_smoothing
    : data.predictive_model_performance?.standard_empirical;
  const cm = perfModel?.confusion_matrix || { TP: 0, FP: 0, TN: 0, FN: 0 };
  const naive = data.baseline_comparisons?.naive_one_day_rule || {};
  const catOnly = data.baseline_comparisons?.category_only_baseline || {};
  const always = data.baseline_comparisons?.always_predict_breach || {};
  const cutoffs = data.train_percentile_cutoffs?.standard || {};
  const tierStats = data.breach_rate_by_tier_test_set?.tiers || {};
  const overallTestBreachRate = data.breach_rate_by_tier_test_set?.overall_test_breach_rate ?? null;
  const testTotal = summary.test_cases_count ?? (cm.TP + cm.FP + cm.TN + cm.FN);
  const fbDist = data.test_fallback_level_distribution || data.fallback_level_distribution_test_set || {};
  const fmtPct = (v, digits = 1) => (v !== null && v !== undefined ? `${(Number(v) * 100).toFixed(digits)}%` : 'N/A');
  const fmtRateDiff = (rate) => {
    if (rate === null || rate === undefined || overallTestBreachRate === null) return 'N/A';
    const diffPct = (Number(rate) - Number(overallTestBreachRate)) * 100;
    return `${diffPct >= 0 ? '+' : ''}${diffPct.toFixed(1)}% vs base rate`;
  };

  const precCI = perfModel?.precision_95_ci ? `[${(perfModel.precision_95_ci[0] * 100).toFixed(1)}% - ${(perfModel.precision_95_ci[1] * 100).toFixed(1)}%]` : 'N/A';
  const recCI = perfModel?.recall_95_ci ? `[${(perfModel.recall_95_ci[0] * 100).toFixed(1)}% - ${(perfModel.recall_95_ci[1] * 100).toFixed(1)}%]` : 'N/A';

  return (
    <div className="space-y-5">
      {/* Synthetic Notice */}
      <div className="bg-amber-50 border border-amber-200 text-amber-900 px-4 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2">
        <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0" />
        <span>Synthetic demo data — validates the time-split methodology, not real-world accuracy.</span>
      </div>

      {/* Header Card */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
              CAPABILITY 05 PROOF
            </span>
            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
              LABEL: ESTIMATE
            </span>
            <span className="text-[11px] text-slate-500 font-mono">
              {data.disclaimer || 'Estimate based on 124 test cases from synthetic data; not a guarantee.'}
            </span>
          </div>
          <h2 className="text-lg font-bold text-slate-900">
            SLA Weather Forecast: Time-Split Backtest & Validation
          </h2>
          <p className="text-xs text-slate-500 max-w-3xl leading-relaxed">
            Strict chronological evaluation on unseen test cases at ticket creation (Day 0, u = 0).
            Lookup tables and percentile thresholds fitted exclusively on the oldest 75% history (zero leakage).
          </p>
        </div>

        <div className="flex items-center gap-2 flex-shrink-0">
          <button
            onClick={() => setUseSmoothing(!useSmoothing)}
            className={`px-3 py-2 rounded-lg text-xs font-semibold transition border cursor-pointer ${
              useSmoothing
                ? 'bg-blue-700 text-white border-blue-700'
                : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
            }`}
          >
            Bayesian Smoothing (k=5): {useSmoothing ? 'ON' : 'OFF'}
          </button>
          <button
            onClick={() => loadData(useSmoothing)}
            className="p-2 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg text-slate-600 transition cursor-pointer"
            title="Recompute Backtest"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Dataset Split Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
            <span>Train Set (Oldest 75%)</span>
            <Calendar className="w-3.5 h-3.5 text-slate-400" />
          </div>
          <div className="text-xl font-extrabold text-slate-900 mt-1.5 officer-tabular">{summary.train_cases_count} cases</div>
          <div className="text-[11px] text-slate-400 mt-0.5 truncate">{summary.train_time_window}</div>
          <div className="text-[11px] text-emerald-700 font-semibold mt-1 officer-tabular">Breach Rate: {(summary.train_breach_rate * 100).toFixed(1)}%</div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
            <span>Test Set (Newest 25%)</span>
            <Target className="w-3.5 h-3.5 text-blue-600" />
          </div>
          <div className="text-xl font-extrabold text-slate-900 mt-1.5 officer-tabular">{summary.test_cases_count} cases</div>
          <div className="text-[11px] text-slate-400 mt-0.5 truncate">{summary.test_time_window}</div>
          <div className="text-[11px] text-blue-700 font-semibold mt-1 officer-tabular">Breach Rate: {(summary.test_breach_rate * 100).toFixed(1)}%</div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
            <span>Warning Lead Time</span>
            <Clock className="w-3.5 h-3.5 text-emerald-600" />
          </div>
          <div className="text-xl font-extrabold text-emerald-700 mt-1.5 officer-tabular">
            {perfModel?.avg_warning_lead_time_days} Days
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">Equals ticket SLA window</div>
          <div className="text-[11px] text-slate-400 font-mono mt-1">Day-0 intake evaluation</div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
            <span>Alert Frequency</span>
            <Zap className="w-3.5 h-3.5 text-amber-500" />
          </div>
          <div className="text-xl font-extrabold text-slate-900 mt-1.5 officer-tabular">
            {perfModel?.alerts_per_week} / wk
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">Over {summary.test_duration_weeks} test weeks</div>
          <div className="text-[11px] text-slate-600 font-semibold mt-1 officer-tabular">Total Alerts: {perfModel?.total_alerts}</div>
        </div>
      </div>

      {/* Main Performance Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Precision</span>
            <span className="px-2 py-0.5 text-[11px] font-mono bg-slate-100 text-slate-600 rounded">95% CI: {precCI}</span>
          </div>
          <div className="text-3xl font-extrabold text-slate-900 mt-2 officer-tabular">
            {fmtPct(perfModel?.precision)}
          </div>
          <p className="text-xs text-slate-500 mt-2 leading-relaxed">
            Share of proactive Day-0 alerts on unseen test cases that resulted in actual SLA breaches.
          </p>
          <div className="mt-4 pt-3 border-t border-slate-100 text-xs text-slate-500 flex justify-between officer-tabular">
            <span>TP: <strong className="text-slate-800">{cm.TP}</strong></span>
            <span>FP: <strong className="text-slate-800">{cm.FP}</strong></span>
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Discrimination (ROC-AUC)</span>
            <span className="px-2 py-0.5 text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200 rounded">Ranking Metric</span>
          </div>
          <div className="text-3xl font-extrabold text-blue-700 mt-2 officer-tabular">
            {perfModel?.roc_auc !== null && perfModel?.roc_auc !== undefined ? Number(perfModel.roc_auc).toFixed(4) : 'N/A'}
          </div>
          <p className="text-xs text-slate-500 mt-2 leading-relaxed">
            Rank discrimination on unseen test data; sparse sub-combinations fall back safely to category priors.
          </p>
          <div className="mt-4 pt-3 border-t border-slate-100 text-xs text-slate-500 flex justify-between officer-tabular">
            <span>Hierarchical: <strong className="text-slate-800">{perfModel?.roc_auc !== null && perfModel?.roc_auc !== undefined ? Number(perfModel.roc_auc).toFixed(4) : 'N/A'}</strong></span>
            <span>Cat-Only: <strong className="text-slate-800">{catOnly?.roc_auc !== null && catOnly?.roc_auc !== undefined ? Number(catOnly.roc_auc).toFixed(4) : 'N/A'}</strong></span>
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Recall & F1</span>
            <span className="px-2 py-0.5 text-[11px] font-mono bg-slate-100 text-slate-600 rounded">95% CI: {recCI}</span>
          </div>
          <div className="flex items-baseline gap-3 mt-2 officer-tabular">
            <div className="text-3xl font-extrabold text-slate-900">{fmtPct(perfModel?.recall)}</div>
            <div className="text-xs font-semibold text-slate-500">F1: {perfModel?.f1_score ?? 'N/A'}</div>
          </div>
          <p className="text-xs text-slate-500 mt-2 leading-relaxed">
            Share of total breaches flagged on Day 0 ({fmtPct(perfModel?.recall)}) from structural bottleneck history.
          </p>
          <div className="mt-4 pt-3 border-t border-slate-100 text-xs text-slate-500 flex justify-between officer-tabular">
            <span>FN: <strong className="text-slate-800">{cm.FN}</strong></span>
            <span>TN: <strong className="text-slate-800">{cm.TN}</strong></span>
          </div>
        </div>
      </div>

      {/* Tier Discrimination Table */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div>
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <BarChart2 className="w-4 h-4 text-blue-700" />
              <span>Actual Breach Rate by Predicted Tier ({testTotal ?? 'N/A'} Unseen Test Cases)</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Actual outcome across predicted risk tiers vs overall test breach rate ({fmtPct(overallTestBreachRate)}).
            </p>
          </div>
          <div className="px-3 py-1 bg-slate-100 text-slate-700 rounded-lg text-xs font-semibold officer-tabular">
            Base Breach Rate: {fmtPct(overallTestBreachRate)} ({cm.TP + cm.FN} / {testTotal ?? 'N/A'})
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2.5 font-semibold">Predicted Tier</th>
                <th className="py-2.5 font-semibold">Cutoff Threshold</th>
                <th className="py-2.5 font-semibold text-center">Tickets</th>
                <th className="py-2.5 font-semibold text-center">Actual Breaches</th>
                <th className="py-2.5 font-semibold">Actual Breach Rate</th>
                <th className="py-2.5 font-semibold">vs Base Rate ({fmtPct(overallTestBreachRate)})</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 officer-tabular">
              <tr className="hover:bg-slate-50">
                <td className="py-2.5 font-semibold text-emerald-700 flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> GREEN (No elevated risk signal)
                </td>
                <td className="py-2.5 font-mono text-slate-600">&lt; {cutoffs.YELLOW ?? 'N/A'}</td>
                <td className="py-2.5 text-center font-semibold text-slate-800">{tierStats.GREEN?.ticket_count ?? 'N/A'}</td>
                <td className="py-2.5 text-center text-slate-600">{tierStats.GREEN?.breaches ?? 'N/A'}</td>
                <td className="py-2.5 font-bold text-slate-800">{fmtPct(tierStats.GREEN?.actual_breach_rate)}</td>
                <td className="py-2.5 text-slate-500 font-mono">{fmtRateDiff(tierStats.GREEN?.actual_breach_rate)}</td>
              </tr>
              <tr className="hover:bg-slate-50">
                <td className="py-2.5 font-semibold text-amber-700 flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-yellow-500" /> YELLOW
                </td>
                <td className="py-2.5 font-mono text-slate-600">{cutoffs.YELLOW ?? 'N/A'} - {cutoffs.ORANGE ?? 'N/A'}</td>
                <td className="py-2.5 text-center font-semibold text-slate-800">{tierStats.YELLOW?.ticket_count ?? 'N/A'}</td>
                <td className="py-2.5 text-center text-slate-600">{tierStats.YELLOW?.breaches ?? 'N/A'}</td>
                <td className="py-2.5 font-bold text-slate-800">{fmtPct(tierStats.YELLOW?.actual_breach_rate)}</td>
                <td className="py-2.5 text-emerald-700 font-mono">{fmtRateDiff(tierStats.YELLOW?.actual_breach_rate)}</td>
              </tr>
              <tr className="hover:bg-slate-50">
                <td className="py-2.5 font-semibold text-orange-700 flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-orange-500" /> ORANGE
                </td>
                <td className="py-2.5 font-mono text-slate-600">{cutoffs.ORANGE ?? 'N/A'} - {cutoffs.RED ?? 'N/A'}</td>
                <td className="py-2.5 text-center font-semibold text-slate-800">{tierStats.ORANGE?.ticket_count ?? 'N/A'}</td>
                <td className="py-2.5 text-center text-slate-600">{tierStats.ORANGE?.breaches ?? 'N/A'}</td>
                <td className="py-2.5 font-bold text-slate-800">{fmtPct(tierStats.ORANGE?.actual_breach_rate)}</td>
                <td className="py-2.5 text-slate-500 font-mono">{fmtRateDiff(tierStats.ORANGE?.actual_breach_rate)}</td>
              </tr>
              <tr className="bg-rose-50/50 hover:bg-rose-50">
                <td className="py-2.5 font-bold text-rose-700 flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-600" /> RED
                </td>
                <td className="py-2.5 font-mono text-rose-800">&ge; {cutoffs.RED ?? 'N/A'}</td>
                <td className="py-2.5 text-center font-bold text-slate-900">{tierStats.RED?.ticket_count ?? 'N/A'}</td>
                <td className="py-2.5 text-center text-rose-700 font-bold">{tierStats.RED?.breaches ?? 'N/A'}</td>
                <td className="py-2.5 font-bold text-rose-700">{fmtPct(tierStats.RED?.actual_breach_rate)}</td>
                <td className="py-2.5 text-rose-700 font-semibold font-mono">{fmtRateDiff(tierStats.RED?.actual_breach_rate)}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <div className="mt-3 p-3 bg-slate-50 rounded-lg border border-slate-200 text-xs text-slate-600 leading-relaxed space-y-1">
          <div>
            <strong>Tier Discrimination:</strong> RED tier actual breach rate is <strong>{fmtPct(tierStats.RED?.actual_breach_rate)}</strong> vs {fmtPct(overallTestBreachRate)} base rate.
          </div>
          <div>
            <strong>Safety Note:</strong> GREEN indicates <em>"No elevated risk signal"</em> ({fmtPct(tierStats.GREEN?.actual_breach_rate)} breach rate in test set), not a guarantee of timeliness.
          </div>
        </div>
      </div>

      {/* Confusion Matrix & Baselines */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <BarChart2 className="w-4 h-4 text-blue-700" />
              <span>Confusion Matrix ({testTotal} Test Cases)</span>
            </h3>
            <span className="text-[11px] text-slate-400 font-mono">Orange + Red Warning</span>
          </div>

          <div className="grid grid-cols-2 gap-3 text-center officer-tabular">
            <div className="bg-emerald-50/70 border border-emerald-200 p-4 rounded-xl">
              <span className="text-[11px] font-bold text-emerald-800 uppercase block">True Positives (TP)</span>
              <span className="text-2xl font-extrabold text-emerald-700 mt-1 block">{cm.TP}</span>
              <span className="text-[11px] text-emerald-700 mt-1 block">Warned Breaches</span>
            </div>
            <div className="bg-amber-50/70 border border-amber-200 p-4 rounded-xl">
              <span className="text-[11px] font-bold text-amber-800 uppercase block">False Positives (FP)</span>
              <span className="text-2xl font-extrabold text-amber-700 mt-1 block">{cm.FP}</span>
              <span className="text-[11px] text-amber-700 mt-1 block">On-Time Alerts</span>
            </div>
            <div className="bg-rose-50/70 border border-rose-200 p-4 rounded-xl">
              <span className="text-[11px] font-bold text-rose-800 uppercase block">False Negatives (FN)</span>
              <span className="text-2xl font-extrabold text-rose-700 mt-1 block">{cm.FN}</span>
              <span className="text-[11px] text-rose-700 mt-1 block">Unpredicted at Day 0</span>
            </div>
            <div className="bg-slate-50 border border-slate-200 p-4 rounded-xl">
              <span className="text-[11px] font-bold text-slate-600 uppercase block">True Negatives (TN)</span>
              <span className="text-2xl font-extrabold text-slate-700 mt-1 block">{cm.TN}</span>
              <span className="text-[11px] text-slate-500 mt-1 block">Cleared Normal</span>
            </div>
          </div>
          <div className="mt-3 p-3 bg-slate-50 rounded-lg border border-slate-200 text-xs text-slate-600 officer-tabular">
            <strong>Total Predictions:</strong> {cm.TP + cm.FP + cm.TN + cm.FN} | <strong>Alert Ratio:</strong> {(((cm.TP + cm.FP) / Math.max(1, testTotal)) * 100).toFixed(1)}% warned.
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900 mb-3 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <span>Benchmarking vs Baselines</span>
            </h3>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 font-semibold">Approach</th>
                    <th className="py-2 font-semibold">Precision</th>
                    <th className="py-2 font-semibold">Recall</th>
                    <th className="py-2 font-semibold">F1</th>
                    <th className="py-2 font-semibold">Timing</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 officer-tabular">
                  <tr className="bg-emerald-50/60 font-semibold text-emerald-950">
                    <td className="py-2.5">Hierarchical Model (Ours)</td>
                    <td className="py-2.5">{(perfModel?.precision * 100).toFixed(1)}%</td>
                    <td className="py-2.5">{(perfModel?.recall * 100).toFixed(1)}%</td>
                    <td className="py-2.5">{perfModel?.f1_score}</td>
                    <td className="py-2.5 font-semibold text-emerald-700">Day 0 (At Intake)</td>
                  </tr>
                  <tr className="text-slate-700">
                    <td className="py-2.5 font-medium">Category-Only Baseline</td>
                    <td className="py-2.5">{(catOnly.precision * 100).toFixed(1)}%</td>
                    <td className="py-2.5">{(catOnly.recall * 100).toFixed(1)}%</td>
                    <td className="py-2.5">{catOnly.f1_score}</td>
                    <td className="py-2.5 text-slate-500">Day 0 (Category)</td>
                  </tr>
                  <tr className="text-slate-700">
                    <td className="py-2.5 font-medium">Naive '1 Day Left' Rule</td>
                    <td className="py-2.5">{(naive.precision * 100).toFixed(1)}%</td>
                    <td className="py-2.5">{(naive.recall * 100).toFixed(1)}%</td>
                    <td className="py-2.5">{naive.f1_score}</td>
                    <td className="py-2.5 text-amber-700 font-semibold">Final Day</td>
                  </tr>
                  <tr className="text-slate-700">
                    <td className="py-2.5 font-medium">Always-Breach Baseline</td>
                    <td className="py-2.5">{(always.precision * 100).toFixed(1)}%</td>
                    <td className="py-2.5">100.0%</td>
                    <td className="py-2.5">{always.f1_score}</td>
                    <td className="py-2.5 text-rose-600 font-semibold">100% alerted</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div className="mt-4 p-3 bg-amber-50/70 rounded-lg border border-amber-200 text-xs text-amber-900 leading-relaxed">
            <strong>Timing Note:</strong> The Naive '1 day left' rule evaluates on the final day with elapsed-time knowledge. Our model decides on Day 0 with zero elapsed time.
          </div>
        </div>
      </div>

      {/* Fallback Hierarchy Distribution */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Layers className="w-4 h-4 text-blue-700" />
            <span>Fallback Hierarchy Distribution ({testTotal} Test Cases)</span>
          </h3>
          <span className="text-xs text-slate-500 font-mono">Min Sample N &ge; 5</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center officer-tabular">
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
            <span className="text-[11px] font-bold text-slate-500 block">L1: Cat + Tal + Dept</span>
            <span className="text-xl font-extrabold text-slate-800 mt-1 block">
              {fbDist.L1_category_taluka_department ?? 0}{' '}
              <span className="text-xs font-normal text-slate-400">
                ({testTotal ? (((fbDist.L1_category_taluka_department ?? 0) / testTotal) * 100).toFixed(1) : '0.0'}%)
              </span>
            </span>
          </div>
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
            <span className="text-[11px] font-bold text-slate-500 block">L2: Cat + Taluka</span>
            <span className="text-xl font-extrabold text-slate-800 mt-1 block">
              {fbDist.L2_category_taluka ?? 0}{' '}
              <span className="text-xs font-normal text-slate-400">
                ({testTotal ? (((fbDist.L2_category_taluka ?? 0) / testTotal) * 100).toFixed(1) : '0.0'}%)
              </span>
            </span>
          </div>
          <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl">
            <span className="text-[11px] font-bold text-blue-800 block">L3: Category Only</span>
            <span className="text-xl font-extrabold text-blue-900 mt-1 block">
              {fbDist.L3_category ?? 0}{' '}
              <span className="text-xs font-normal text-blue-600">
                ({testTotal ? (((fbDist.L3_category ?? 0) / testTotal) * 100).toFixed(1) : '0.0'}%)
              </span>
            </span>
          </div>
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
            <span className="text-[11px] font-bold text-slate-500 block">L4: Dataset Prior</span>
            <span className="text-xl font-extrabold text-slate-800 mt-1 block">
              {fbDist.L4_dataset_prior ?? 0}{' '}
              <span className="text-xs font-normal text-slate-400">
                ({testTotal ? (((fbDist.L4_dataset_prior ?? 0) / testTotal) * 100).toFixed(1) : '0.0'}%)
              </span>
            </span>
          </div>
        </div>
        <div className="mt-3 p-3 bg-slate-50 rounded-lg border border-slate-200 text-xs text-slate-600 leading-relaxed">
          <strong>Explanation:</strong> {fbDist.explanation || `With ${summary.train_cases_count ?? 'N/A'} train cases distributed across categories, talukas, and departments, sparse combinations fall back safely to category or dataset empirical priors.`}
        </div>
      </div>

      {/* Scientific Disclosures */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 text-xs text-slate-600 space-y-2 shadow-2xs">
        <div className="flex items-center gap-1.5 font-bold text-slate-900 text-sm">
          <Info className="w-4 h-4 text-blue-700" />
          <span>Scientific Disclosures & Model Limitations</span>
        </div>
        <p>1. <strong>Lead Time Clarification:</strong> Day-0 warning lead time equals the ticket SLA window because predictions are issued at submission.</p>
        <p>2. <strong>Day-0 Intake Recall ({fmtPct(perfModel?.recall)}):</strong> At submission (u = 0), only structural category bottlenecks in historical data can be detected.</p>
        <p>3. <strong>Category-Only Baseline Comparison:</strong> Category-only achieves Precision: {fmtPct(catOnly?.precision)}, Recall: {fmtPct(catOnly?.recall)}, ROC-AUC: {catOnly?.roc_auc !== null && catOnly?.roc_auc !== undefined ? Number(catOnly.roc_auc).toFixed(4) : 'N/A'} due to sparse sub-combinations falling back to category level.</p>
        <p>4. <strong>Bayesian Smoothing Assessment:</strong> Compare smoothed vs standard empirical metrics directly above across N={testTotal ?? 'N/A'} test cases.</p>
      </div>

      {/* Sample Unseen Test Predictions */}
      {data.sample_test_predictions && data.sample_test_predictions.length > 0 && (
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs">
          <h3 className="text-sm font-bold text-slate-900 mb-3">Sample Unseen Test Predictions (Day 0)</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 font-semibold">Grievance ID</th>
                  <th className="py-2 font-semibold">Submission Date</th>
                  <th className="py-2 font-semibold">Category / Taluka</th>
                  <th className="py-2 font-semibold">SLA Window</th>
                  <th className="py-2 font-semibold">Predicted Risk</th>
                  <th className="py-2 font-semibold">Tier</th>
                  <th className="py-2 font-semibold">Actual Outcome</th>
                  <th className="py-2 font-semibold">Lead Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 officer-tabular">
                {data.sample_test_predictions.map((p, idx) => (
                  <tr key={idx} className="hover:bg-slate-50 transition">
                    <td className="py-2 font-mono font-medium text-slate-800">{p.grievance_id}</td>
                    <td className="py-2 text-slate-600">{p.submission_date}</td>
                    <td className="py-2 text-slate-700">{p.category_id} ({p.taluka})</td>
                    <td className="py-2 text-slate-600">{p.sla_days} days</td>
                    <td className="py-2 font-semibold text-slate-900">{(p.predicted_risk * 100).toFixed(1)}%</td>
                    <td className="py-2">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        p.predicted_tier === 'RED' ? 'bg-rose-50 text-rose-700 border border-rose-200' :
                        p.predicted_tier === 'ORANGE' ? 'bg-amber-50 text-amber-800 border border-amber-200' :
                        p.predicted_tier === 'YELLOW' ? 'bg-yellow-50 text-yellow-800 border border-yellow-200' :
                        'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      }`}>
                        {p.predicted_tier}
                      </span>
                    </td>
                    <td className="py-2">
                      <span className={`font-semibold ${p.actual_breach ? 'text-rose-600' : 'text-emerald-600'}`}>
                        {p.actual_breach ? 'Breached' : 'Within SLA'}
                      </span>
                    </td>
                    <td className="py-2 text-slate-600 font-mono">
                      {p.warning_lead_time_days ? `${p.warning_lead_time_days} days` : '—'}
                    </td>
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
