import React, { useState, useEffect, useRef } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import io from 'socket.io-client';
import axios from 'axios';

const getVoterId = (user) => {
  if (user) return user.uid;
  let id = localStorage.getItem('voterId');
  if (!id) {
    id = 'user_' + Math.random().toString(36).substr(2, 9);
    localStorage.setItem('voterId', id);
  }
  return id;
};

// SVG Doughnut Chart Component
const DoughnutChart = ({ options, total }) => {
  if (total === 0) {
    return (
      <div className="flex items-center justify-center h-48 text-slate-400 dark:text-slate-600 text-sm font-semibold border-2 border-dashed border-slate-200 dark:border-slate-800/80 rounded-2xl">
        Waiting for votes...
      </div>
    );
  }

  let accumulatedPercentage = 0;
  return (
    <div className="relative flex items-center justify-center h-48">
      <svg className="w-40 h-40 transform -rotate-90" viewBox="0 0 42 42">
        <circle cx="21" cy="21" r="15.915" fill="transparent" stroke="rgb(241, 245, 249)" strokeWidth="4.2" className="dark:stroke-slate-800/80" />
        {options.map((opt, idx) => {
          const pct = (opt.votes / total) * 100;
          if (pct === 0) return null;
          const strokeDash = `${pct} ${100 - pct}`;
          const strokeOffset = 100 - accumulatedPercentage + 25; // 25 is the starting angle offset
          accumulatedPercentage += pct;
          
          const colors = [
            'stroke-indigo-600 dark:stroke-indigo-400',
            'stroke-purple-600 dark:stroke-purple-400',
            'stroke-pink-600 dark:stroke-pink-400',
            'stroke-blue-600 dark:stroke-blue-400',
            'stroke-emerald-600 dark:stroke-emerald-400',
            'stroke-amber-600 dark:stroke-amber-400',
          ];
          const colorClass = colors[idx % colors.length];

          return (
            <circle
              key={opt.id}
              cx="21"
              cy="21"
              r="15.915"
              fill="transparent"
              strokeDasharray={strokeDash}
              strokeDashoffset={strokeOffset}
              strokeWidth="4.2"
              className={`transition-all duration-700 ease-out ${colorClass}`}
            />
          );
        })}
      </svg>
      {/* Center Labels */}
      <div className="absolute text-center">
        <span className="block text-3xl font-black text-slate-800 dark:text-white leading-none">{total}</span>
        <span className="block text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mt-1">Votes</span>
      </div>
    </div>
  );
};

function PollRoom({ user }) {
  const { roomCode } = useParams();
  const navigate = useNavigate();
  const [poll, setPoll] = useState(null);
  const [selectedOptions, setSelectedOptions] = useState([]);
  const [hasVoted, setHasVoted] = useState(false);
  const [error, setError] = useState(null);
  const [activeUsers, setActiveUsers] = useState(0);
  const [activity, setActivity] = useState([]);
  
  // loaders
  const [adminActionLoading, setAdminActionLoading] = useState(false);
  const [copyQrLoading, setCopyQrLoading] = useState(false);
  const [toast, setToast] = useState({ show: false, message: '', type: 'success' });

  // Presence and Passwords
  const [presenceList, setPresenceList] = useState([]);
  const [roomPassword, setRoomPassword] = useState('');
  const [isProtected, setIsProtected] = useState(false);
  const [passwordInput, setPasswordInput] = useState('');
  const [passwordError, setPasswordError] = useState('');
  
  const socketRef = useRef(null);
  const voterId = getVoterId(user);

  useEffect(() => {
    if (toast.show) {
      const timer = setTimeout(() => {
        setToast({ show: false, message: '', type: 'success' });
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [toast.show]);

  const showToast = (message, type = 'success') => {
    setToast({ show: true, message, type });
  };

  // Compute live QR url based on current room URL
  const qrCodeUrl = `https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(window.location.href)}`;

  const copyQRCode = async () => {
    setCopyQrLoading(true);
    try {
      const largeQrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(window.location.href)}`;
      const response = await fetch(largeQrUrl);
      const blob = await response.blob();
      
      // ClipboardItem expects a blob, write directly as image/png
      await navigator.clipboard.write([
        new ClipboardItem({
          [blob.type]: blob
        })
      ]);
      showToast('QR Code image copied to clipboard!');
    } catch (err) {
      showToast('Failed to copy QR Code: ' + err.message, 'error');
    } finally {
      setCopyQrLoading(false);
    }
  };

  useEffect(() => {
    const fetchPoll = async () => {
      try {
        const res = await axios.get(`http://localhost:5001/api/polls/${roomCode}`);
        setPoll(res.data);
      } catch (err) {
        if (err.response?.status === 403 && err.response?.data?.error === 'ROOM_PROTECTED') {
          setIsProtected(true);
        } else {
          setError(err.response?.data?.error || 'Poll not found or closed.');
        }
      }
    };
    fetchPoll();
  }, [roomCode]);

  const pollId = poll?.id;
  const isProtectedPoll = poll?.isProtected;

  useEffect(() => {
    if (!pollId || (isProtectedPoll && !roomPassword)) return;

    const socket = io('http://localhost:5001');
    socketRef.current = socket;

    socket.emit('join_room', { 
      roomCode, 
      voterId,
      userName: user ? user.displayName : null,
      userAvatar: user ? user.photoURL : null,
      password: roomPassword
    });

    socket.on('poll_state', (data) => {
      setPoll(prev => prev ? { 
        ...prev, 
        options: data.options,
        isActive: data.isActive,
        allowMultiple: data.allowMultiple,
        createdBy: data.createdBy,
        expiresAt: data.expiresAt
      } : null);
    });

    socket.on('vote_update', (data) => {
      setPoll(prev => prev ? { ...prev, options: data.options } : null);
    });

    socket.on('active_users', (data) => {
      setActiveUsers(data.count);
    });

    socket.on('presence_update', (data) => {
      setPresenceList(data.users);
    });

    socket.on('new_vote_event', (data) => {
      setActivity(prev => [data, ...prev].slice(0, 15));
    });

    socket.on('poll_status_update', (data) => {
      setPoll(prev => prev ? { ...prev, isActive: data.isActive } : null);
    });

    socket.on('poll_deleted', () => {
      showToast('This poll has been deleted by its creator.', 'error');
      setTimeout(() => navigate('/'), 2000);
    });

    socket.on('error', (data) => {
      showToast(data.message, 'error');
      if (data.message.includes('already voted')) {
        setHasVoted(true);
      }
    });

    return () => {
      socket.disconnect();
    };
  }, [roomCode, voterId, navigate, roomPassword, pollId, isProtectedPoll, user]);

  const handleOptionClick = (optionId) => {
    if (hasVoted || !poll?.isActive) return;

    if (poll.allowMultiple) {
      if (selectedOptions.includes(optionId)) {
        setSelectedOptions(selectedOptions.filter(id => id !== optionId));
      } else {
        setSelectedOptions([...selectedOptions, optionId]);
      }
    } else {
      // For single choice, submit immediately on click
      setHasVoted(true);
      socketRef.current.emit('submit_vote', { roomCode, optionIds: [optionId], voterId });
    }
  };

  const handleMultipleChoiceSubmit = () => {
    if (selectedOptions.length === 0) {
      showToast('Please select at least one option to vote.', 'error');
      return;
    }
    setHasVoted(true);
    socketRef.current.emit('submit_vote', { roomCode, optionIds: selectedOptions, voterId });
  };

  // Creator Controls
  const handleToggleActive = async () => {
    setAdminActionLoading(true);
    try {
      const res = await axios.post(`http://localhost:5001/api/polls/${roomCode}/toggle-active`, {
        voterId,
        isActive: !poll.isActive
      });
      setPoll(prev => ({ ...prev, isActive: res.data.isActive }));
    } catch (err) {
      showToast('Error toggling active state: ' + (err.response?.data?.error || err.message), 'error');
    } finally {
      setAdminActionLoading(false);
    }
  };

  const handleClosePoll = async () => {
    if (!window.confirm('Are you sure you want to close this poll permanently?')) return;
    setAdminActionLoading(true);
    try {
      await axios.delete(`http://localhost:5001/api/polls/${roomCode}?voterId=${voterId}`);
      setPoll(prev => ({ ...prev, isActive: false }));
    } catch (err) {
      showToast('Error closing poll: ' + (err.response?.data?.error || err.message), 'error');
    } finally {
      setAdminActionLoading(false);
    }
  };

  const handleDeletePoll = async () => {
    if (!window.confirm('WARNING: Are you sure you want to delete this poll completely? This will delete all options and votes.')) return;
    setAdminActionLoading(true);
    try {
      await axios.delete(`http://localhost:5001/api/polls/${roomCode}/delete?voterId=${voterId}`);
      navigate('/');
    } catch (err) {
      showToast('Error deleting poll: ' + (err.response?.data?.error || err.message), 'error');
    } finally {
      setAdminActionLoading(false);
    }
  };

  const copyLink = () => {
    const url = window.location.href;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url)
        .then(() => {
          showToast('Room link copied to clipboard!');
        })
        .catch(() => {
          fallbackCopyText(url);
        });
    } else {
      fallbackCopyText(url);
    }
  };

  const fallbackCopyText = (text) => {
    const textArea = document.createElement('textarea');
    textArea.value = text;
    textArea.style.position = 'fixed';
    textArea.style.top = '0';
    textArea.style.left = '0';
    textArea.style.opacity = '0';
    document.body.appendChild(textArea);
    textArea.focus();
    textArea.select();
    try {
      document.execCommand('copy');
      showToast('Room link copied to clipboard!');
    } catch (err) {
      showToast('Failed to copy link', 'error');
    }
    document.body.removeChild(textArea);
  };

  const exportCSV = () => {
    if (!poll) return;
    let csv = 'Option,Votes,Percentage\n';
    const total = poll.options.reduce((sum, o) => sum + (o.votes || 0), 0);
    poll.options.forEach(o => {
      const pct = total === 0 ? 0 : Math.round((o.votes / total) * 100);
      csv += `"${o.text}",${o.votes || 0},${pct}%\n`;
    });
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${poll.title.replace(/\s+/g, '_')}_results.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    setPasswordError('');
    try {
      const res = await axios.get(`http://localhost:5001/api/polls/${roomCode}?password=${passwordInput}`);
      setPoll(res.data);
      setRoomPassword(passwordInput);
      setIsProtected(false);
    } catch (err) {
      setPasswordError(err.response?.data?.error || 'Incorrect password.');
    }
  };

  if (isProtected) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 px-4">
        <div className="glass-card p-8 rounded-3xl text-center max-w-md w-full shadow-2xl relative overflow-hidden">
          <div className="absolute top-0 right-0 w-24 h-24 bg-indigo-500/10 rounded-full blur-2xl -mr-4 -mt-4" />
          
          <div className="w-16 h-16 bg-indigo-50 dark:bg-indigo-950/30 rounded-2xl flex items-center justify-center mx-auto mb-6 border border-indigo-150/40">
            <svg className="w-8 h-8 text-indigo-600 dark:text-indigo-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
            </svg>
          </div>
          
          <h2 className="text-2xl font-black text-slate-805 dark:text-white mb-2">Password Protected</h2>
          <p className="text-slate-500 dark:text-slate-400 text-sm mb-6">
            This voting session is private. Please enter the room password to join.
          </p>

          <form onSubmit={handlePasswordSubmit} className="space-y-4">
            <input
              type="password"
              placeholder="Enter password"
              value={passwordInput}
              onChange={(e) => {
                setPasswordInput(e.target.value);
                setPasswordError('');
              }}
              className="glass-input text-center py-3 font-semibold text-lg"
            />
            {passwordError && (
              <p className="text-xs text-red-500 font-bold">{passwordError}</p>
            )}
            <button
              type="submit"
              className="w-full btn-gradient py-3 rounded-xl font-bold shadow-md transition-all active:scale-95"
            >
              Verify Password
            </button>
          </form>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 px-4">
        <div className="glass-card p-8 rounded-3xl text-center max-w-md w-full">
          <div className="text-4xl mb-4">❌</div>
          <h2 className="text-2xl font-black text-slate-805 dark:text-white mb-2">Error Accessing Room</h2>
          <p className="text-slate-500 dark:text-slate-400 text-sm mb-6">{error}</p>
          <Link to="/" className="btn-gradient px-6 py-2.5 rounded-xl font-bold inline-block">
            ← Back Home
          </Link>
        </div>
      </div>
    );
  }

  if (!poll) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="text-center">
          <svg className="animate-spin h-10 w-10 text-indigo-600 mx-auto mb-4" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
          </svg>
          <div className="text-slate-600 dark:text-slate-400 font-medium">Entering Poll Room...</div>
        </div>
      </div>
    );
  }

  const isOwner = voterId === poll.createdBy;
  const totalVotes = poll.options.reduce((sum, opt) => sum + (opt.votes || 0), 0);

  return (
    <>
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 py-8 px-4">
      <div className="max-w-6xl mx-auto">
        
        {/* Navigation / Actions Bar */}
        <div className="flex justify-between items-center mb-6 flex-wrap gap-4">
          <Link 
            to="/my-polls" 
            className="text-slate-600 dark:text-slate-350 hover:text-indigo-600 dark:hover:text-indigo-400 font-semibold flex items-center gap-1.5 text-sm transition"
          >
            ← My Dashboard
          </Link>
          <div className="flex gap-2">
            <button
              onClick={copyLink}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-800 transition"
            >
              <svg className="w-4 h-4 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 5H6a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2v-1M8 5a2 2 0 002 2h2a2 2 0 002-2M8 5a2 2 0 012-2h2a2 2 0 012 2m0 0h2a2 2 0 012 2v3m2 4H10m0 0l3-3m-3 3l3 3" />
              </svg>
              <span>Copy Link</span>
            </button>
            <button
              onClick={exportCSV}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-800 transition"
            >
              <svg className="w-4 h-4 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
              </svg>
              <span>Export CSV</span>
            </button>
          </div>
        </div>

        {/* Dashboard Grid Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          
          {/* LEFT PANEL: Poll Voting & Settings (Spans 2 columns on lg) */}
          <div className="lg:col-span-2 space-y-6">
            
            {/* Poll Card */}
            <div className="glass-card rounded-3xl p-6 md:p-8 shadow-xl relative overflow-hidden">
              <div className="absolute top-0 right-0 w-24 h-24 bg-purple-500/10 rounded-full blur-2xl -mr-4 -mt-4" />
              
              <div className="flex justify-between items-start gap-4 mb-2">
                <span className="text-xs font-bold font-mono tracking-widest text-indigo-600 dark:text-indigo-400 uppercase">
                  Room Code: {poll.roomCode}
                </span>
                
                <div className="flex gap-2 items-center">
                  <span className="bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-350 text-xs font-bold px-3 py-1.5 rounded-full flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-indigo-600 dark:bg-indigo-400 animate-ping" />
                    {activeUsers} active
                  </span>
                  
                  <span className={`
                    px-3 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider flex items-center gap-1.5
                    ${poll.isActive 
                      ? 'bg-green-50 text-green-700 dark:bg-green-950/30 dark:text-green-400' 
                      : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-450'}
                  `}>
                    <span className={`w-1.5 h-1.5 rounded-full ${poll.isActive ? 'bg-green-500' : 'bg-slate-400'}`} />
                    {poll.isActive ? 'Active' : 'Closed'}
                  </span>
                </div>
              </div>

              <h1 className="text-2xl md:text-3xl font-black text-slate-850 dark:text-white mb-3 mt-1 leading-snug">
                {poll.title}
              </h1>

              {poll.allowMultiple && (
                <div className="mb-4 bg-indigo-50/50 dark:bg-indigo-950/20 text-indigo-700 dark:text-indigo-400 text-xs font-bold py-1.5 px-3 rounded-lg inline-flex items-center gap-1">
                  <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <span>Multiple Choice (Choose all that apply)</span>
                </div>
              )}

              {/* Expiry Alert */}
              {poll.expiresAt && poll.isActive && (
                <p className="text-xs text-slate-400 dark:text-slate-500 mb-6 flex items-center gap-1">
                  <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <span>Scheduled to auto-expire at: <span className="font-semibold">{new Date(poll.expiresAt).toLocaleString()}</span></span>
                </p>
              )}

              {/* Options List */}
              <div className="space-y-3.5 mt-6">
                {poll.options.map((option, idx) => {
                  const pct = totalVotes === 0 ? 0 : Math.round((option.votes / totalVotes) * 100);
                  const isSelected = selectedOptions.includes(option.id);
                  
                  const colors = [
                    'from-indigo-100 to-indigo-200/50 dark:from-indigo-900/20 dark:to-indigo-800/10 border-indigo-200 dark:border-indigo-800/60',
                    'from-purple-100 to-purple-200/50 dark:from-purple-900/20 dark:to-purple-800/10 border-purple-200 dark:border-purple-800/60',
                    'from-pink-100 to-pink-200/50 dark:from-pink-900/20 dark:to-pink-800/10 border-pink-200 dark:border-pink-800/60',
                    'from-blue-100 to-blue-200/50 dark:from-blue-900/20 dark:to-blue-800/10 border-blue-200 dark:border-blue-800/60',
                    'from-emerald-100 to-emerald-200/50 dark:from-emerald-900/20 dark:to-emerald-800/10 border-emerald-200 dark:border-emerald-800/60',
                    'from-amber-100 to-amber-200/50 dark:from-amber-900/20 dark:to-amber-800/10 border-amber-200 dark:border-amber-800/60',
                  ];
                  const activeColor = colors[idx % colors.length];

                  return (
                    <div
                      key={option.id}
                      onClick={() => handleOptionClick(option.id)}
                      className={`
                        relative overflow-hidden rounded-2xl border-2 p-4.5 transition-all duration-300
                        ${hasVoted || !poll.isActive ? 'cursor-default' : 'cursor-pointer hover:border-slate-350 dark:hover:border-slate-700 hover:scale-[1.005] hover:shadow-md'}
                        ${isSelected && !hasVoted ? 'border-indigo-650 bg-indigo-50/20 dark:border-indigo-500' : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40'}
                      `}
                    >
                      {/* Animated Vote Score Fill Bar */}
                      {hasVoted && (
                        <div
                          className={`absolute inset-0 bg-gradient-to-r ${activeColor} opacity-70 transition-all duration-1000 ease-out`}
                          style={{ width: `${pct}%` }}
                        />
                      )}

                      <div className="relative flex justify-between items-center z-10">
                        <div className="flex items-center gap-3">
                          {/* Checkbox / Radio visual selector */}
                          {!hasVoted && poll.isActive && (
                            <div className={`w-5 h-5 flex items-center justify-center border transition-all duration-200 
                              ${poll.allowMultiple ? 'rounded-md' : 'rounded-full'}
                              ${isSelected ? 'bg-indigo-600 border-transparent text-white' : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-955'}`}
                            >
                              {isSelected && (
                                <span className="text-[10px] font-bold">✓</span>
                              )}
                            </div>
                          )}

                          <span className={`font-semibold text-slate-800 dark:text-slate-100`}>
                            {option.text}
                          </span>
                        </div>

                        {/* Votes & Percentage indicator */}
                        {hasVoted && (
                          <div className="text-right">
                            <span className="text-base font-black text-slate-850 dark:text-white">
                              {option.votes || 0}
                            </span>
                            <span className="text-xs text-slate-400 dark:text-slate-500 font-semibold ml-1.5">
                              ({pct}%)
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Cast multiple-choice vote button */}
              {poll.allowMultiple && !hasVoted && poll.isActive && (
                <button
                  onClick={handleMultipleChoiceSubmit}
                  className="w-full btn-gradient mt-6 py-3.5 rounded-2xl font-bold transition shadow-md flex items-center justify-center gap-2"
                >
                  <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                  </svg>
                  <span>Submit Selected Votes</span>
                </button>
              )}

              {/* Status Helper Banners */}
              {hasVoted && (
                <div className="mt-6 p-4.5 bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-250 dark:border-emerald-900/60 rounded-2xl text-emerald-700 dark:text-emerald-450 text-sm font-semibold flex items-center gap-2">
                  <svg className="w-5 h-5 text-emerald-650" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                  </svg>
                  <span>You voted successfully! Watch results update live.</span>
                </div>
              )}
              
              {!poll.isActive && (
                <div className="mt-6 p-4.5 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl text-slate-600 dark:text-slate-400 text-sm font-semibold flex items-center gap-2">
                  <svg className="w-5 h-5 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                  </svg>
                  <span>Voting closed for this room. Final results displayed.</span>
                </div>
              )}

              {!hasVoted && poll.isActive && !poll.allowMultiple && (
                <div className="mt-6 text-center text-xs text-slate-400 dark:text-slate-500 font-semibold">
                  Click on your choice to submit your vote instantly.
                </div>
              )}
            </div>

            {/* OWNER CONTROL PANEL (Creator Dashboard) */}
            {isOwner && (
              <div className="glass-card rounded-3xl p-6 shadow-xl border-l-4 border-l-indigo-600">
                <h3 className="text-lg font-black mb-4 text-slate-855 dark:text-white flex items-center gap-2">
                  <svg className="w-5 h-5 text-indigo-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                  </svg>
                  <span>Creator Controls</span>
                </h3>
                
                <div className="flex gap-3 flex-wrap">
                  {/* Pause / Resume */}
                  <button
                    onClick={handleToggleActive}
                    disabled={adminActionLoading}
                    className={`flex-1 min-w-[140px] px-4 py-3 rounded-xl font-bold text-sm transition-all duration-200 border flex items-center justify-center gap-2
                      ${poll.isActive 
                        ? 'bg-amber-50 dark:bg-amber-950/20 border-amber-200 dark:border-amber-900/50 text-amber-700 dark:text-amber-400 hover:bg-amber-100' 
                        : 'bg-green-50 dark:bg-green-950/20 border-green-200 dark:border-green-900/50 text-green-700 dark:text-green-400 hover:bg-green-100'}`}
                  >
                    {poll.isActive ? (
                      <>
                        <svg className="w-4 h-4 text-amber-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M10 9v6m4-6v6m7-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                        <span>Pause</span>
                      </>
                    ) : (
                      <>
                        <svg className="w-4 h-4 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
                        </svg>
                        <span>Resume</span>
                      </>
                    )}
                  </button>

                  {/* Close Poll */}
                  <button
                    onClick={handleClosePoll}
                    disabled={!poll.isActive || adminActionLoading}
                    className="flex-1 min-w-[140px] btn-secondary border border-slate-350 dark:border-slate-800 hover:bg-red-500 dark:hover:bg-red-650 hover:text-white dark:hover:text-white px-4 py-3 rounded-xl font-bold text-sm flex items-center justify-center gap-2"
                  >
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                    </svg>
                    <span>Close Poll</span>
                  </button>

                  {/* Delete Poll */}
                  <button
                    onClick={handleDeletePoll}
                    disabled={adminActionLoading}
                    className="flex-1 min-w-[140px] bg-red-600 hover:bg-red-500 text-white px-4 py-3 rounded-xl font-bold text-sm transition shadow hover:shadow-red-500/20 flex items-center justify-center gap-2"
                  >
                    <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                    </svg>
                    <span>Delete Room</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* RIGHT PANEL: Live Feed, Visual Chart, Share Card */}
          <div className="space-y-6">
            
            {/* Chart Card */}
            <div className="glass-card rounded-3xl p-6 shadow-xl text-center">
              <h3 className="text-lg font-black text-slate-805 dark:text-white mb-4 flex items-center justify-center gap-2">
                <svg className="w-5 h-5 text-indigo-650" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 3.055A9.003 9.003 0 1020.945 13H11V3.055z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20.488 9H15V3.512A9.025 9.025 0 0120.488 9z" />
                </svg>
                <span>Distribution</span>
              </h3>
              <DoughnutChart options={poll.options} total={totalVotes} />
              
              {/* Custom Legend */}
              {totalVotes > 0 && (
                <div className="mt-4 grid grid-cols-2 gap-2 text-left text-xs font-semibold">
                  {poll.options.map((opt, idx) => {
                    const colors = [
                      'bg-indigo-600 dark:bg-indigo-400',
                      'bg-purple-600 dark:bg-purple-400',
                      'bg-pink-600 dark:bg-pink-400',
                      'bg-blue-600 dark:bg-blue-400',
                      'bg-emerald-600 dark:bg-emerald-400',
                      'bg-amber-600 dark:bg-amber-400',
                    ];
                    const colorClass = colors[idx % colors.length];
                    const pct = totalVotes === 0 ? 0 : Math.round((opt.votes / totalVotes) * 100);

                    return (
                      <div key={opt.id} className="flex items-center gap-1.5 truncate">
                        <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${colorClass}`} />
                        <span className="truncate text-slate-650 dark:text-slate-400 max-w-[70px]">{opt.text}</span>
                        <span className="text-slate-400 ml-auto font-bold">{pct}%</span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Share Card with QR Code */}
            <div className="glass-card rounded-3xl p-6 shadow-xl text-center flex flex-col items-center">
              <h3 className="text-lg font-black text-slate-800 dark:text-white mb-1.5 flex items-center justify-center gap-2">
                <svg className="w-5 h-5 text-slate-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z" />
                </svg>
                <span>Invite Voters</span>
              </h3>
              <p className="text-xs text-slate-400 dark:text-slate-500 mb-4 font-medium">
                Scan with your phone to join this room instantly.
              </p>
              
              <div className="p-3 bg-white border border-slate-100 dark:border-slate-800 dark:bg-slate-900 rounded-2xl shadow-inner mb-4 flex items-center justify-center w-36 h-36">
                <img src={qrCodeUrl} alt="Room QR Code" className="w-32 h-32 select-none" />
              </div>
              
              <div className="flex gap-2 w-full">
                <button
                  onClick={copyLink}
                  className="btn-secondary flex-1 py-2.5 rounded-xl font-bold text-sm flex items-center justify-center gap-1.5"
                >
                  <svg className="w-4 h-4 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 5H6a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2v-1M8 5a2 2 0 002 2h2a2 2 0 002-2M8 5a2 2 0 012-2h2a2 2 0 012 2" />
                  </svg>
                  <span>Link</span>
                </button>
                
                <button
                  onClick={copyQRCode}
                  disabled={copyQrLoading}
                  className="btn-secondary flex-1 py-2.5 rounded-xl font-bold text-sm flex items-center justify-center gap-1.5 active:scale-95 transition-all"
                >
                  {copyQrLoading ? (
                    <span>Copying...</span>
                  ) : (
                    <>
                      <svg className="w-4 h-4 text-slate-550" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                      </svg>
                      <span>Copy QR</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Active Presence Row */}
            <div className="glass-card rounded-3xl p-6 shadow-xl">
              <h3 className="text-lg font-black text-slate-800 dark:text-white mb-3.5 flex items-center gap-2">
                <svg className="w-5 h-5 text-indigo-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 025.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                </svg>
                <span>Active Presence</span>
              </h3>
              
              <div className="flex flex-wrap gap-2.5 items-center">
                {presenceList.length === 0 ? (
                  <span className="text-xs text-slate-400 dark:text-slate-655 font-semibold py-2">No other active voters</span>
                ) : (
                  presenceList.map((userPresence, index) => {
                    const initials = userPresence.userName.charAt(0).toUpperCase();
                    const bgs = [
                      'bg-indigo-600',
                      'bg-purple-600',
                      'bg-pink-600',
                      'bg-blue-600',
                      'bg-emerald-600',
                      'bg-amber-600'
                    ];
                    const bgClass = bgs[index % bgs.length];

                    return (
                      <div 
                        key={userPresence.voterId} 
                        className="relative group cursor-pointer"
                        title={userPresence.userName}
                      >
                        {userPresence.userAvatar ? (
                          <img 
                            src={userPresence.userAvatar} 
                            alt={userPresence.userName} 
                            className="w-9 h-9 rounded-full ring-2 ring-indigo-500/20 hover:scale-110 hover:ring-indigo-500 transition-all"
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <div className={`w-9 h-9 rounded-full ${bgClass} text-white flex items-center justify-center text-xs font-black ring-2 ring-indigo-500/20 hover:scale-110 hover:ring-indigo-500 transition-all`}>
                            {initials}
                          </div>
                        )}
                        
                        <span className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 bg-slate-900/90 text-white text-[10px] font-bold px-2 py-1 rounded-md opacity-0 group-hover:opacity-100 pointer-events-none transition duration-250 select-none whitespace-nowrap z-50">
                          {userPresence.userName}
                        </span>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Live Vote Activity Feed */}
            <div className="glass-card rounded-3xl p-6 shadow-xl">
              <h3 className="text-lg font-black text-slate-800 dark:text-white mb-4 flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <svg className="w-5 h-5 text-indigo-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M13 10V3L4 14h7v7l9-11h-7z" />
                  </svg>
                  <span>Live Feed</span>
                </span>
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-indigo-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-indigo-500"></span>
                </span>
              </h3>
              
              <div className="space-y-3 max-h-56 overflow-y-auto pr-1">
                {activity.length === 0 ? (
                  <div className="text-center py-8 text-xs font-semibold text-slate-400 dark:text-slate-650">
                    Waiting for actions...
                  </div>
                ) : (
                  activity.map((act, index) => (
                    <div 
                      key={index} 
                      className="text-xs bg-slate-50 dark:bg-slate-900/30 p-2.5 rounded-xl border border-slate-100 dark:border-slate-850 transition duration-300"
                    >
                      <div className="flex justify-between items-center mb-1">
                        <span className="font-bold text-slate-705 dark:text-slate-300 flex items-center gap-1">
                          <svg className="w-3.5 h-3.5 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                          </svg>
                          <span>{act.voterId.substring(0, 10)}</span>
                        </span>
                        <span className="text-[10px] text-slate-400 dark:text-slate-500 font-medium">
                          {new Date(act.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                        </span>
                      </div>
                      <p className="text-slate-500 dark:text-slate-400 line-clamp-2 mt-0.5">
                        Voted: <span className="font-semibold text-indigo-600 dark:text-indigo-400">{act.optionsText}</span>
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>

          </div>
          
        </div>

        {/* Toast Notification */}
        {toast.show && (
          <div 
            className={`
              flex items-center gap-2.5 px-5 py-3.5 rounded-2xl border shadow-2xl backdrop-blur-md transition-all duration-300
              ${toast.type === 'error' 
                ? 'bg-red-50/95 dark:bg-red-950/90 border-red-200 dark:border-red-900 text-red-700 dark:text-red-405 shadow-red-550/10' 
                : 'bg-emerald-50/95 dark:bg-emerald-950/90 border-emerald-200 dark:border-emerald-900 text-emerald-700 dark:text-emerald-450 shadow-emerald-550/10'}
            `}
            style={{
              position: 'fixed',
              top: '24px',
              left: '50%',
              transform: 'translateX(-50%)',
              zIndex: 99999,
            }}
          >
            {toast.type === 'error' ? (
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            ) : (
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
              </svg>
            )}
            <span className="text-sm font-bold">{toast.message}</span>
          </div>
        )}

      </div>
    </div>
    </>
  );
}

export default PollRoom;
