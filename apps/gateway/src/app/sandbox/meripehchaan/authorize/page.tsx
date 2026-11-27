'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { Shield, Lock, Smartphone, FileText, CheckCircle2 } from 'lucide-react';

function AuthorizeComponent() {
  const [redirectUri, setRedirectUri] = useState('');
  const [state, setState] = useState('');
  const [username, setUsername] = useState('999912345678'); // Mock Aadhaar
  const [pin, setPin] = useState('123456');
  const [errorMsg, setErrorMsg] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      setRedirectUri(params.get('redirect_uri') || '/api/v1/auth/sso/callback');
      setState(params.get('state') || '');
    }
  }, []);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!username || !pin) {
      setErrorMsg('Please enter both your identifier and security PIN.');
      return;
    }
    
    setIsSubmitting(true);
    
    // Simulate network delay
    setTimeout(() => {
      // Generate a mock auth code containing the encoded username for easy mock processing in callback
      const mockCode = `mock_sso_code_${btoa(username)}`;
      const targetUrl = new URL(redirectUri, window.location.origin);
      targetUrl.searchParams.set('code', mockCode);
      if (state) {
        targetUrl.searchParams.set('state', state);
      }
      
      // Redirect back to callback
      window.location.href = targetUrl.toString();
    }, 1200);
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-between font-sans">
      {/* Government Header */}
      <header className="bg-white border-b border-slate-200 shadow-sm px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-orange-600 rounded-full flex items-center justify-center text-white font-bold text-lg shadow-sm">
            🇮🇳
          </div>
          <div>
            <h1 className="text-md font-bold text-slate-800 tracking-tight">MeriPehchaan</h1>
            <p className="text-xs text-slate-500 font-semibold uppercase tracking-wider">National Single Sign-On Service</p>
          </div>
        </div>
        <div className="flex items-center gap-4 text-xs text-slate-500 font-medium">
          <span>English</span>
          <span className="w-px h-3 bg-slate-300"></span>
          <span className="text-emerald-600 flex items-center gap-1">
            <Shield className="w-3.5 h-3.5" /> Secure Portal
          </span>
        </div>
      </header>

      {/* Main Body */}
      <main className="max-w-md w-full mx-auto px-6 py-12 flex-grow flex flex-col justify-center">
        <div className="bg-white border border-slate-200 shadow-xl rounded-2xl overflow-hidden">
          {/* Top Banner */}
          <div className="bg-gradient-to-r from-orange-500 via-white to-emerald-500 h-1.5 w-full"></div>
          
          <div className="p-8">
            <div className="text-center mb-6">
              <div className="inline-flex p-3 bg-slate-100 rounded-full text-slate-700 mb-3">
                <Lock className="w-6 h-6" />
              </div>
              <h2 className="text-xl font-bold text-slate-800">Sign in to your Account</h2>
              <p className="text-sm text-slate-500 mt-1">Access hubbleID Gateway via National SSO</p>
            </div>

            {errorMsg && (
              <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-3 text-xs mb-4">
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase mb-1.5">
                  Mobile Number / Aadhaar / Username
                </label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-400">
                    <Smartphone className="w-4 h-4" />
                  </span>
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Enter Username or Aadhaar"
                    className="w-full pl-9 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 focus:outline-none text-sm font-medium text-slate-800 transition"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase mb-1.5">
                  Security PIN / Password
                </label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-400">
                    <Lock className="w-4 h-4" />
                  </span>
                  <input
                    type="password"
                    value={pin}
                    onChange={(e) => setPin(e.target.value)}
                    placeholder="Enter 6-digit PIN"
                    className="w-full pl-9 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 focus:outline-none text-sm font-medium text-slate-800 transition"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between text-xs text-indigo-600 font-semibold pt-1">
                <a href="#" className="hover:underline">Forgot security PIN?</a>
                <a href="#" className="hover:underline">Login with OTP</a>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-3 bg-slate-800 hover:bg-slate-900 disabled:bg-slate-400 text-white rounded-xl font-bold text-sm shadow-md transition flex items-center justify-center gap-2 cursor-pointer mt-4"
              >
                {isSubmitting ? (
                  <>
                    <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                    Authenticating...
                  </>
                ) : (
                  <>
                    Sign In
                  </>
                )}
              </button>
            </form>
          </div>

          <div className="bg-slate-50 px-8 py-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500 font-medium">
            <span className="flex items-center gap-1">
              <FileText className="w-3.5 h-3.5" /> Terms of Service
            </span>
            <span>v1.2.0-mock</span>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="bg-slate-800 text-slate-400 text-center py-6 px-4 text-xs font-semibold uppercase tracking-wider border-t border-slate-900">
        Ministry of Electronics and Information Technology (MeitY), Government of India
      </footer>
    </div>
  );
}

export default function AuthorizePage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-slate-50 flex items-center justify-center font-sans">
        <div className="text-center">
          <div className="w-8 h-8 border-2 border-slate-800 border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
          <p className="text-sm font-medium text-slate-600">Loading Secure Portal...</p>
        </div>
      </div>
    }>
      <AuthorizeComponent />
    </Suspense>
  );
}
