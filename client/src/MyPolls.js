import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';

const getVoterId = (user) => {
  if (user) return user.uid;
  return localStorage.getItem('voterId');
};

function MyPolls({ user }) {
  const [polls, setPolls] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all'); // all, active, closed
  const voterId = getVoterId(user);

  useEffect(() => {
    const fetchPolls = async () => {
      if (!voterId) {
        setPolls([]);
        setLoading(false);
        return;
      }
      setLoading(true);
      try {
        const res = await axios.get(`http://localhost:5001/api/polls/user/${voterId}`);
        setPolls(res.data);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchPolls();
  }, [voterId]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center dark:bg-slate-950">
        <div className="text-center">
          <svg className="animate-spin h-10 w-10 text-indigo-600 mx-auto mb-4" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
          </svg>
          <div className="text-slate-600 dark:text-slate-400 font-medium font-sans">Loading dashboard...</div>
        </div>
      </div>
    );
  }

  // Calculate statistics
  const totalPolls = polls.length;
  const totalVotes = polls.reduce((sum, p) => sum + (p.total_votes || 0), 0);
  const activeCount = polls.filter(p => p.is_active).length;
  const closedCount = totalPolls - activeCount;

  // Filtered polls
  const filteredPolls = polls.filter(poll => {
    const matchesSearch = poll.title.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === 'all' 
      || (statusFilter === 'active' && poll.is_active) 
      || (statusFilter === 'closed' && !poll.is_active);
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 py-8 px-4">
      <div className="max-w-5xl mx-auto">
        
        {/* Header */}
        <div className="flex justify-between items-center mb-8 flex-wrap gap-4">
          <div className="flex items-center gap-2.5">
            <svg className="w-8 h-8 text-indigo-600 dark:text-indigo-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M16 8v8m-4-5v5m-4-2v2m-2 4h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
            <div>
              <h1 className="text-3xl md:text-4xl font-extrabold text-slate-800 dark:text-white">
                Creator Dashboard
              </h1>
              <p className="text-slate-500 dark:text-slate-400 text-sm mt-0.5">
                Manage your created polls and view their live response stats.
              </p>
            </div>
          </div>
          <Link 
            to="/" 
            className="btn-gradient px-6 py-3 rounded-xl font-bold flex items-center gap-2 text-sm shadow-md hover:shadow-lg transition-all"
          >
            <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 4v16m8-8H4" />
            </svg>
            <span>Create Poll</span>
          </Link>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <div className="glass-card rounded-2xl p-5 flex flex-col justify-between">
            <span className="text-sm font-semibold text-slate-400 dark:text-slate-500 block mb-2">
              Total Polls
            </span>
            <span className="text-3xl font-extrabold text-indigo-600 dark:text-indigo-400">
              {totalPolls}
            </span>
          </div>
          <div className="glass-card rounded-2xl p-5 flex flex-col justify-between">
            <span className="text-sm font-semibold text-slate-400 dark:text-slate-500 block mb-2">
              Total Votes Cast
            </span>
            <span className="text-3xl font-extrabold text-purple-600 dark:text-purple-400">
              {totalVotes}
            </span>
          </div>
          <div className="glass-card rounded-2xl p-5 flex flex-col justify-between border-l-4 border-l-green-500">
            <span className="text-sm font-semibold text-slate-400 dark:text-slate-500 block mb-2">
              Active Polls
            </span>
            <span className="text-3xl font-extrabold text-green-600 dark:text-green-400">
              {activeCount}
            </span>
          </div>
          <div className="glass-card rounded-2xl p-5 flex flex-col justify-between border-l-4 border-l-red-500">
            <span className="text-sm font-semibold text-slate-400 dark:text-slate-500 block mb-2">
              Closed Polls
            </span>
            <span className="text-3xl font-extrabold text-red-600 dark:text-red-400">
              {closedCount}
            </span>
          </div>
        </div>

        {/* Search & Filter Bar */}
        <div className="glass-card rounded-2xl p-4 mb-6 flex flex-col md:flex-row gap-4 items-center justify-between">
          {/* Search Input */}
          <div className="relative w-full md:w-80">
            <input
              type="text"
              placeholder="Search polls by title..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white/50 dark:bg-slate-900/50 backdrop-blur-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent text-sm dark:text-white"
            />
            <span className="absolute left-3.5 top-3 text-slate-400 dark:text-slate-600">
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </span>
          </div>

          {/* Status Tabs */}
          <div className="flex bg-slate-100 dark:bg-slate-900 p-1 rounded-xl w-full md:w-auto">
            {['all', 'active', 'closed'].map((filter) => (
              <button
                key={filter}
                onClick={() => setStatusFilter(filter)}
                className={`
                  flex-1 md:flex-none px-5 py-2 rounded-lg text-sm font-semibold transition capitalize
                  ${statusFilter === filter 
                    ? 'bg-white dark:bg-slate-800 shadow-md text-indigo-600 dark:text-indigo-400' 
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'}
                `}
              >
                {filter}
              </button>
            ))}
          </div>
        </div>

        {/* Poll List */}
        {filteredPolls.length === 0 ? (
          <div className="glass-card rounded-3xl p-12 text-center">
            <svg className="w-12 h-12 text-slate-305 dark:text-slate-700 mx-auto mb-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0a2 2 0 01-2 2H6a2 2 0 01-2-2m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4" />
            </svg>
            <h3 className="text-xl font-bold mb-2 text-slate-700 dark:text-slate-300">No polls found</h3>
            <p className="text-slate-500 dark:text-slate-400 max-w-md mx-auto mb-6">
              {polls.length === 0 
                ? "You haven't created any polls yet. Get started by creating your first poll!" 
                : "No polls match your search query or filter criteria."}
            </p>
            {polls.length === 0 && (
              <Link 
                to="/" 
                className="btn-gradient inline-flex px-6 py-3 rounded-xl font-bold text-sm"
              >
                Create a Poll
              </Link>
            )}
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2">
            {filteredPolls.map((poll) => {
              const isClosed = !poll.is_active;
              const hasExpired = poll.expires_at && new Date() > new Date(poll.expires_at);
              const displayStatus = (isClosed || hasExpired) ? 'closed' : 'active';
              
              return (
                <div 
                  key={poll.id} 
                  className="glass-card glass-card-hover rounded-3xl p-6 flex flex-col justify-between relative overflow-hidden"
                >
                  {/* Status Indicator Bar */}
                  <div 
                    className={`absolute left-0 top-0 bottom-0 w-2 
                      ${displayStatus === 'active' ? 'bg-green-500' : 'bg-slate-400'}`} 
                  />

                  <div>
                    <div className="flex justify-between items-start gap-4 mb-3">
                      <span className="text-xs font-mono text-slate-400 dark:text-slate-500 uppercase tracking-widest">
                        Room Code: #{poll.room_code}
                      </span>
                      <span className={`
                        px-2.5 py-1 rounded-full text-xs font-bold uppercase tracking-wider flex items-center gap-1.5
                        ${displayStatus === 'active' 
                          ? 'bg-green-50 text-green-700 dark:bg-green-950/30 dark:text-green-400' 
                          : 'bg-slate-100 text-slate-600 dark:bg-slate-900 dark:text-slate-400'}
                      `}>
                        <span className={`w-1.5 h-1.5 rounded-full ${displayStatus === 'active' ? 'bg-green-500' : 'bg-slate-400'}`} />
                        {displayStatus === 'active' ? 'Active' : 'Closed'}
                      </span>
                    </div>

                    <h3 className="font-extrabold text-lg text-slate-800 dark:text-white line-clamp-2 mb-2">
                      {poll.title}
                    </h3>
                  </div>

                  <div className="mt-6 pt-4 border-t border-slate-200/50 dark:border-slate-800/50 flex items-center justify-between">
                    <div className="flex flex-col">
                      <span className="text-xs text-slate-400 dark:text-slate-500 font-semibold uppercase">
                        Responses
                      </span>
                      <span className="text-sm font-bold text-slate-700 dark:text-slate-200 mt-1 flex items-center gap-1.5">
                        <svg className="w-4 h-4 text-slate-400 dark:text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2" />
                        </svg>
                        <span>{poll.total_votes} vote{poll.total_votes !== 1 ? 's' : ''}</span>
                      </span>
                    </div>

                    <Link 
                      to={`/poll/${poll.room_code}`} 
                      className="px-4 py-2 rounded-xl text-sm font-bold bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-100 dark:hover:bg-indigo-900/40 transition-colors"
                    >
                      View Live Room →
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}

      </div>
    </div>
  );
}

export default MyPolls;
