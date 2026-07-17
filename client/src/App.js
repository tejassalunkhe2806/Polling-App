import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Link } from 'react-router-dom';
import CreatePoll from './CreatePoll';
import PollRoom from './PollRoom';
import MyPolls from './MyPolls';
import { auth, googleProvider, signInWithPopup, signOut, onAuthStateChanged } from './firebase';

function App() {
  const [darkMode, setDarkMode] = useState(() => {
    const stored = localStorage.getItem('darkMode');
    return stored === null ? true : stored === 'true';
  });
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);

  useEffect(() => {
    localStorage.setItem('darkMode', darkMode);
    if (darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [darkMode]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      if (firebaseUser) {
        setUser(firebaseUser);
        localStorage.setItem('voterId', firebaseUser.uid);
      } else {
        setUser(null);
        // Clear voterId on logout so they get a fresh anonymous session
        localStorage.removeItem('voterId');
      }
      setAuthLoading(false);
    });
    return () => unsubscribe();
  }, []);

  const handleLogin = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      alert('Sign in failed: ' + err.message);
    }
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
    } catch (err) {
      alert('Sign out failed: ' + err.message);
    }
  };

  return (
    <Router>
      <div className={`min-h-screen bg-slate-50 dark:bg-slate-950 transition-colors duration-300 ${darkMode ? 'dark' : ''}`}>
        
        {/* Navigation Bar */}
        <nav className="sticky top-0 z-50 backdrop-blur-md bg-white/80 dark:bg-slate-900/80 border-b border-slate-200/50 dark:border-slate-800/50 shadow-sm transition-all duration-300">
          <div className="max-w-6xl mx-auto px-4 py-4 flex justify-between items-center">
            
            {/* Logo */}
            <Link 
              to="/" 
              className="text-2xl font-black tracking-tight bg-gradient-to-r from-indigo-600 to-purple-600 dark:from-indigo-400 dark:to-purple-400 bg-clip-text text-transparent flex items-center gap-2"
            >
              <svg className="w-7 h-7 text-indigo-600 dark:text-indigo-400 inline-block" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
              </svg>
              <span>Opinio</span>
            </Link>

            {/* Navigation links & Theme toggle & Auth */}
            <div className="flex items-center gap-4 flex-wrap">
              <Link 
                to="/my-polls" 
                className="text-sm font-semibold text-slate-600 dark:text-slate-350 hover:text-indigo-600 dark:hover:text-indigo-400 transition mr-2"
              >
                Dashboard
              </Link>
              
              {/* Theme Toggle */}
              <button
                onClick={() => setDarkMode(!darkMode)}
                className="w-9 h-9 rounded-xl flex items-center justify-center bg-slate-100 dark:bg-slate-800 border border-slate-200/50 dark:border-slate-700/50 text-base transition-all duration-200 active:scale-95"
                title={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              >
                {darkMode ? (
                  <svg className="w-5 h-5 text-amber-550" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364-6.364l-.707.707M6.343 17.657l-.707.707m12.728 0l-.707-.707M6.343 6.364l-.707-.707M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                  </svg>
                ) : (
                  <svg className="w-5 h-5 text-slate-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
                  </svg>
                )}
              </button>

              {/* Firebase Login / User Profile */}
              {!authLoading && (
                user ? (
                  <div className="flex items-center gap-3 bg-slate-100 dark:bg-slate-800 border border-slate-200/40 dark:border-slate-700/40 pl-2.5 pr-3 py-1.5 rounded-2xl shadow-sm animate-fade-in">
                    {user.photoURL ? (
                      <img 
                        src={user.photoURL} 
                        alt={user.displayName} 
                        className="w-6 h-6 rounded-full ring-2 ring-indigo-500/20"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <div className="w-6 h-6 rounded-full bg-indigo-650 text-white flex items-center justify-center text-xs font-bold font-sans">
                        {user.displayName?.charAt(0) || 'U'}
                      </div>
                    )}
                    <span className="text-xs font-bold text-slate-705 dark:text-slate-250 max-w-[90px] truncate hidden sm:inline">
                      {user.displayName?.split(' ')[0]}
                    </span>
                    <button
                      onClick={handleLogout}
                      className="text-xs font-extrabold text-red-500 hover:text-red-655 transition cursor-pointer border-l border-slate-350 dark:border-slate-650 pl-2.5"
                    >
                      Sign Out
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={handleLogin}
                    className="bg-indigo-600 hover:bg-indigo-550 text-white text-xs font-bold px-4 py-2 rounded-xl flex items-center gap-1.5 shadow-sm active:scale-95 transition-all cursor-pointer"
                  >
                    <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
                      <path d="M12.24 10.285V14.4h6.887c-.648 2.41-2.519 4.114-6.887 4.114-4.833 0-8.75-3.77-8.75-8.514s3.917-8.514 8.75-8.514c2.449 0 4.108.949 5.382 2.05L21 1.25C18.6 0 15.35 0 12.24 0 5.483 0 0 5.373 0 12s5.483 12 12.24 12c6.24 0 11.24-4.382 11.24-12 0-.825-.09-1.425-.24-1.715H12.24z"/>
                    </svg>
                    <span>Sign In</span>
                  </button>
                )
              )}
            </div>
            
          </div>
        </nav>

        {/* Main Content */}
        <main className="py-6">
          <Routes>
            <Route path="/" element={<CreatePoll user={user} />} />
            <Route path="/poll/:roomCode" element={<PollRoom user={user} />} />
            <Route path="/my-polls" element={<MyPolls user={user} />} />
          </Routes>
        </main>
        
      </div>
    </Router>
  );
}

export default App;
