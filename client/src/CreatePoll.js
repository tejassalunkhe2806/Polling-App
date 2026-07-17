import React, { useState } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';

const getVoterId = (user) => {
  if (user) return user.uid;
  let id = localStorage.getItem('voterId');
  if (!id) {
    id = 'user_' + Math.random().toString(36).substr(2, 9);
    localStorage.setItem('voterId', id);
  }
  return id;
};

function CreatePoll({ user }) {
  const [title, setTitle] = useState('');
  const [options, setOptions] = useState(['', '']);
  const [expiresAt, setExpiresAt] = useState('24'); // Default 24 hours
  const [allowMultiple, setAllowMultiple] = useState(false);
  const [password, setPassword] = useState('');
  
  // AI Generator states
  const [aiTopic, setAiTopic] = useState('');
  const [showAiInput, setShowAiInput] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiNotice, setAiNotice] = useState('');
  
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleGenerateAI = async () => {
    if (!aiTopic.trim()) {
      alert('Please enter a topic for the AI.');
      return;
    }
    setAiLoading(true);
    setAiNotice('');
    try {
      const response = await axios.post('http://localhost:5001/api/polls/generate-ai', {
        topic: aiTopic.trim()
      });
      const { title: generatedTitle, options: generatedOptions, notice } = response.data;
      
      setTitle(generatedTitle);
      setOptions(generatedOptions);
      if (notice) {
        setAiNotice(notice);
      }
      setShowAiInput(false);
    } catch (err) {
      alert('Failed to generate AI poll: ' + (err.response?.data?.error || err.message));
    } finally {
      setAiLoading(false);
    }
  };

  const handleCreatePoll = async () => {
    const filteredOptions = options.filter(opt => opt.trim() !== '');
    if (!title.trim() || filteredOptions.length < 2) {
      alert('Please enter a poll title and at least 2 options.');
      return;
    }

    setLoading(true);
    try {
      const voterId = getVoterId(user);
      const response = await axios.post('http://localhost:5001/api/polls/create', {
        title: title.trim(),
        options: filteredOptions,
        voterId,
        expiresAt: expiresAt === 'never' ? null : parseFloat(expiresAt),
        allowMultiple,
        password: password.trim() !== '' ? password : null
      });
      // Redirect to the poll room
      navigate(`/poll/${response.data.roomCode}`);
    } catch (error) {
      alert('❌ Error creating poll: ' + (error.response?.data?.error || error.message));
      setLoading(false);
    }
  };

  const addOption = () => {
    if (options.length < 6) {
      setOptions([...options, '']);
    }
  };

  const updateOption = (index, value) => {
    const newOptions = [...options];
    newOptions[index] = value;
    setOptions(newOptions);
  };

  const removeOption = (index) => {
    if (options.length > 2) {
      const newOptions = [...options];
      newOptions.splice(index, 1);
      setOptions(newOptions);
    }
  };

  return (
    <div className="max-w-2xl mx-auto py-12 px-4">
      <div className="glass-card rounded-3xl p-6 md:p-8 shadow-2xl relative overflow-hidden">
        {/* Decorative background element */}
        <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-500/10 rounded-full blur-2xl -mr-8 -mt-8" />
        
        <h2 className="text-2xl font-bold mb-6 text-slate-800 dark:text-white flex items-center gap-2.5">
          <svg className="w-6 h-6 text-indigo-600 dark:text-indigo-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" />
          </svg>
          <span>Create a New Poll</span>
        </h2>

        <div className="space-y-6">
          {/* Title Input */}
          <div>
            <div className="flex justify-between items-center mb-2">
              <label className="block text-sm font-semibold text-slate-600 dark:text-slate-350">
                Poll Question / Title
              </label>
              <button
                type="button"
                onClick={() => setShowAiInput(!showAiInput)}
                className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1 cursor-pointer"
              >
                <span>✨ Ask AI to write this</span>
              </button>
            </div>

            {/* AI Generator Input Panel */}
            {showAiInput && (
              <div className="mb-4 bg-indigo-50/30 dark:bg-slate-900/60 border border-indigo-100/50 dark:border-slate-800 p-4 rounded-2xl shadow-inner transition-all duration-300">
                <p className="text-xs font-semibold text-slate-550 dark:text-slate-400 mb-2">
                  What is your poll's main topic?
                </p>
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="e.g. ice cream, backend languages, tech meetups"
                    value={aiTopic}
                    onChange={(e) => setAiTopic(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleGenerateAI();
                    }}
                    className="glass-input py-2 text-sm flex-1"
                    disabled={aiLoading}
                  />
                  <button
                    type="button"
                    onClick={handleGenerateAI}
                    disabled={aiLoading}
                    className="bg-indigo-600 hover:bg-indigo-550 text-white text-xs font-bold px-4 rounded-xl shadow transition disabled:opacity-50"
                  >
                    {aiLoading ? 'Writing...' : 'Generate'}
                  </button>
                </div>
              </div>
            )}

            {aiNotice && (
              <div className="mb-3 text-[11px] font-semibold text-amber-600 dark:text-amber-400 bg-amber-50/50 dark:bg-amber-950/20 px-3 py-1.5 rounded-lg">
                ⚠️ {aiNotice}
              </div>
            )}

            <input
              type="text"
              placeholder="What would you like to ask? (e.g. Favorite JavaScript Framework?)"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="glass-input text-lg font-medium"
            />
          </div>

          {/* Options Inputs */}
          <div>
            <div className="flex justify-between items-center mb-3">
              <label className="block text-sm font-semibold text-slate-600 dark:text-slate-350">
                Poll Options
              </label>
              <span className="text-xs text-slate-400 dark:text-slate-500 font-medium">
                {options.length}/6 Options
              </span>
            </div>
            
            <div className="space-y-3">
              {options.map((opt, index) => (
                <div key={index} className="flex gap-2 items-center group">
                  <span className="text-xs font-bold text-slate-400 dark:text-slate-600 w-5">
                    {index + 1}.
                  </span>
                  <input
                    type="text"
                    placeholder={`Option ${index + 1}`}
                    value={opt}
                    onChange={(e) => updateOption(index, e.target.value)}
                    className="glass-input py-2.5"
                  />
                  {options.length > 2 && (
                    <button
                      onClick={() => removeOption(index)}
                      className="p-2.5 text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-xl transition duration-200"
                      title="Remove option"
                    >
                      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  )}
                </div>
              ))}
            </div>

            {options.length < 6 && (
              <button
                onClick={addOption}
                className="mt-3 text-sm font-semibold text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 flex items-center gap-1.5 transition"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 4v16m8-8H4" />
                </svg>
                <span>Add Option</span>
              </button>
            )}
          </div>

          {/* Divider */}
          <div className="border-t border-slate-200/50 dark:border-slate-800/50 my-6" />

          {/* Advanced Settings */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Expiry Selector */}
            <div>
              <label className="block text-sm font-semibold mb-2 text-slate-600 dark:text-slate-350 flex items-center gap-1.5">
                <svg className="w-4 h-4 text-slate-450 dark:text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <span>Poll Duration / Expiry</span>
              </label>
              <select
                value={expiresAt}
                onChange={(e) => setExpiresAt(e.target.value)}
                className="glass-input py-3 cursor-pointer"
              >
                <option value="1">1 Hour</option>
                <option value="4">4 Hours</option>
                <option value="24">24 Hours (Default)</option>
                <option value="never">Manual Close Only</option>
              </select>
            </div>

            {/* Multiple Choice Toggle */}
            <div className="flex flex-col justify-end pb-1">
              <label className="flex items-center gap-3 cursor-pointer p-3 rounded-xl hover:bg-slate-100/50 dark:hover:bg-slate-800/40 transition">
                <input
                  type="checkbox"
                  checked={allowMultiple}
                  onChange={(e) => setAllowMultiple(e.target.checked)}
                  className="w-5 h-5 rounded text-indigo-600 focus:ring-indigo-500 border-slate-300 dark:border-slate-700 cursor-pointer"
                />
                <div>
                  <span className="block text-sm font-semibold text-slate-700 dark:text-slate-200">
                    Multiple Choice
                  </span>
                  <span className="block text-xs text-slate-400 dark:text-slate-500">
                    Allow voters to select multiple options
                  </span>
                </div>
              </label>
            </div>

            {/* Password Protection Field */}
            <div className="md:col-span-2 border-t border-slate-200/30 dark:border-slate-800/30 pt-4 mt-2">
              <label className="block text-sm font-semibold mb-2 text-slate-600 dark:text-slate-350 flex items-center gap-1.5">
                <svg className="w-5 h-5 text-slate-450 dark:text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                </svg>
                <span>Password Protection (Optional)</span>
              </label>
              <input
                type="password"
                placeholder="Enter a room password to restrict voting and results visibility"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="new-password"
                className="glass-input py-2.5 text-sm"
              />
            </div>
          </div>

          {/* Submit Button */}
          <div className="pt-4">
            <button
              onClick={handleCreatePoll}
              disabled={loading}
              className="w-full btn-gradient py-4 rounded-2xl font-bold text-lg flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                  </svg>
                  Launching Poll...
                </>
              ) : (
                <>
                  <svg className="w-5 h-5 transform rotate-45 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                  </svg>
                  <span>Launch Real-Time Poll</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default CreatePoll;
