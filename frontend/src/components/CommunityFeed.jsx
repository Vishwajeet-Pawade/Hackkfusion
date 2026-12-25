import React, { useState, useEffect } from 'react';
import { ThumbsUp, Check, MapPin, Building2, Clock, Users, RefreshCw, AlertCircle } from 'lucide-react';
import { fetchCommunityFeed, upvoteGrievance } from '../api';

export default function CommunityFeed({ defaultTaluka = 'ALL', readOnly = false }) {
  const [feed, setFeed] = useState([]);
  const [loading, setLoading] = useState(true);
  const [talukaFilter, setTalukaFilter] = useState('ALL');
  const [votedMap, setVotedMap] = useState({});
  const [votingId, setVotingId] = useState(null);
  const [voteError, setVoteError] = useState(null);

  // Load user's previous votes from localStorage
  useEffect(() => {
    try {
      const stored = localStorage.getItem('district_citizen_voted_grievances');
      if (stored) {
        setVotedMap(JSON.parse(stored));
      }
    } catch (e) {
      console.warn('LocalStorage access note:', e);
    }
  }, []);

  const loadFeed = async () => {
    setLoading(true);
    try {
      const data = await fetchCommunityFeed(talukaFilter);
      setFeed(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Failed to load community feed:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadFeed();
  }, [talukaFilter]);

  const handleVote = async (ticketId) => {
    if (votedMap[ticketId] || votingId) return;
    setVotingId(ticketId);
    setVoteError(null);
    try {
      const res = await upvoteGrievance(ticketId);
      // Update local state
      setFeed(prev => prev.map(t => t.grievance_id === ticketId ? { ...t, vote_count: res.vote_count } : t));
      const nextMap = { ...votedMap, [ticketId]: true };
      setVotedMap(nextMap);
      try {
        localStorage.setItem('district_citizen_voted_grievances', JSON.stringify(nextMap));
      } catch (e) {}
    } catch (err) {
      setVoteError(err?.message || 'Unable to submit vote. Please try again.');
    } finally {
      setVotingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* ── Header & Filter Bar ── */}
      <div className="bg-white p-5 rounded-2xl border border-slate-300 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <Users className="text-blue-800" size={20} />
            <span>Community Civic Feed & Citizen Upvotes</span>
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">
            View active issues faced by other citizens in your area. Upvote shared problems to alert district authorities.
          </p>
        </div>

        <div className="flex items-center gap-2 self-stretch sm:self-auto">
          <select
            value={talukaFilter}
            onChange={e => setTalukaFilter(e.target.value)}
            className="px-3 py-1.5 text-xs font-semibold bg-white border border-slate-300 rounded-lg text-slate-800 outline-none focus:ring-2 focus:ring-blue-600 cursor-pointer shadow-xs"
          >
            <option value="ALL">📍 All Talukas (Nanded District)</option>
            <option value="Nanded">Nanded</option>
            <option value="Mukhed">Mukhed</option>
            <option value="Degloor">Degloor</option>
            <option value="Kandhar">Kandhar</option>
            <option value="Biloli">Biloli</option>
            <option value="Bhokar">Bhokar</option>
          </select>

          <button
            onClick={loadFeed}
            disabled={loading}
            className="p-2 text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-lg transition-colors cursor-pointer"
            title="Refresh Feed"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      {voteError && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-300 text-xs text-rose-900 font-semibold flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertCircle size={15} className="text-rose-700 flex-shrink-0" />
            <span>{voteError}</span>
          </div>
          <button
            type="button"
            onClick={() => setVoteError(null)}
            className="text-rose-700 hover:text-rose-950 font-bold cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* ── Feed List ── */}
      {loading ? (
        <div className="py-20 flex items-center justify-center text-slate-500 text-xs font-semibold bg-white rounded-2xl border border-slate-200">
          <RefreshCw size={18} className="animate-spin mr-2 text-blue-700" />
          Loading Community Grievance Feed...
        </div>
      ) : feed.length === 0 ? (
        <div className="py-16 text-center text-slate-500 bg-white rounded-2xl border border-slate-200 p-6">
          <AlertCircle size={28} className="mx-auto text-slate-400 mb-2" />
          <p className="font-semibold text-sm text-slate-800">No active grievances found in this area.</p>
          <p className="text-xs text-slate-500 mt-1">Check back later or file a new grievance above.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {feed.map((ticket, index) => {
            const hasVoted = Boolean(votedMap[ticket.grievance_id]);
            const isSubmittingVote = votingId === ticket.grievance_id;

            return (
              <div
                key={ticket.grievance_id}
                className="bg-white rounded-2xl border border-slate-300 p-5 shadow-xs hover:border-slate-400 hover:shadow-sm transition-all flex flex-col justify-between"
              >
                <div>
                  {/* Top Bar: Category & Status */}
                  <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5 mb-3">
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-blue-50 text-blue-900 border border-blue-200">
                      {ticket.category || 'Civic Infrastructure'}
                    </span>
                    <span className="text-[11px] font-semibold text-slate-500 flex items-center gap-1">
                      <Clock size={12} /> {ticket.submission_date ? ticket.submission_date.split(' ')[0] : 'Recent'}
                    </span>
                  </div>

                  {/* Complaint Quote */}
                  <p className="text-xs text-slate-800 font-medium leading-relaxed line-clamp-3">
                    "{ticket.complaint_text}"
                  </p>

                  {/* Location Info */}
                  <div className="mt-3 flex items-center gap-1.5 text-xs text-slate-600 font-semibold">
                    <MapPin size={13} className="text-rose-600 flex-shrink-0" />
                    <span className="truncate">
                      {ticket.broad_location_locality && ticket.broad_location_locality !== 'District Area'
                        ? `${ticket.broad_location_locality}, `
                        : ''}
                      {ticket.broad_location_taluka || 'District Area'} ({ticket.district || 'Maharashtra'})
                    </span>
                  </div>
                </div>

                {/* Bottom Action Strip: Upvote Button & Vote Counter */}
                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                    <span className="w-6 h-6 rounded-full bg-slate-100 border border-slate-300 flex items-center justify-center text-[11px] text-blue-900">
                      👍
                    </span>
                    <span>{ticket.vote_count || 0} Citizens Affected</span>
                  </div>

                  {readOnly ? (
                    <span className="text-[11px] font-semibold text-slate-500">
                      Read-only guest view
                    </span>
                  ) : hasVoted ? (
                    <button
                      type="button"
                      disabled
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-300 cursor-default"
                    >
                      <Check size={14} className="text-emerald-700" />
                      <span>Voted ✓</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleVote(ticket.grievance_id)}
                      disabled={isSubmittingVote}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold bg-blue-800 hover:bg-blue-900 text-white transition-all shadow-xs cursor-pointer disabled:bg-slate-300"
                    >
                      <ThumbsUp size={13} />
                      <span>{isSubmittingVote ? 'Voting...' : 'I have this problem too'}</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
