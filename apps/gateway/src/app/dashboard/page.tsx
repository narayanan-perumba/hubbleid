'use client';

import React, { useEffect, useState } from 'react';
import {
  ShieldAlert,
  Key,
  Eye,
  EyeOff,
  Copy,
  Plus,
  RefreshCw,
  Clock,
  CheckCircle2,
  XCircle,
  FileCode,
  FileCheck,
  Terminal,
  Activity,
  Layers,
  Settings,
  HelpCircle,
  LogOut,
  Unlock,
  Loader2,
} from 'lucide-react';

interface Tenant {
  id: string;
  companyName: string;
  contactEmail: string | null;
  plan: string;
  isActive: boolean;
  apiKey: string;
  apiSecret: string;
  redirectUri: string;
  requirePin: boolean;
  createdAt: string;
}

interface Transaction {
  id: string;
  tenantId: string;
  status: 'PENDING' | 'COMPLETED' | 'FAILED' | 'EXPIRED';
  codeVerifier: string;
  stateNonce: string;
  receiptHash: string | null;
  createdAt: string;
  updatedAt: string;
  tenant: {
    companyName: string;
    apiKey: string;
  };
}

export default function DashboardPage() {
  const [selectedTenant, setSelectedTenant] = useState<Tenant | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);

  // B2B Login States
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [apiSecretInput, setApiSecretInput] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState('');

  // Visibility toggles for keys
  const [showSecret, setShowSecret] = useState(false);

  // Copy feedbacks
  const [copiedField, setCopiedField] = useState<string | null>(null);

  // Active Tab: 'credentials' | 'docs' | 'transactions'
  const [activeTab, setActiveTab] = useState<'credentials' | 'docs' | 'transactions'>('credentials');

  // Audit receipt states
  const [showAuditModal, setShowAuditModal] = useState(false);
  const [auditTx, setAuditTx] = useState<Transaction | null>(null);
  const [auditTimestamp, setAuditTimestamp] = useState('');
  const [auditLoading, setAuditLoading] = useState(false);
  const [auditResult, setAuditResult] = useState<{
    verified: boolean;
    message: string;
    data?: any;
  } | null>(null);

  // Fetch recent transactions
  const fetchTransactions = async (tId?: string) => {
    if (!tId) return;
    try {
      const url = `/api/v1/transactions?tenantId=${tId}`;
      const res = await fetch(url);
      const data = await res.json();
      if (Array.isArray(data)) {
        setTransactions(data);
      }
    } catch (err) {
      console.error('Error fetching transactions:', err);
    }
  };

  useEffect(() => {
    // Check if session exists in sessionStorage
    const sessionStr = sessionStorage.getItem('hubbleid_client_session');
    if (sessionStr) {
      try {
        const session = JSON.parse(sessionStr);
        setSelectedTenant(session);
      } catch (_) {}
    }
  }, []);

  useEffect(() => {
    if (selectedTenant) {
      fetchTransactions(selectedTenant.id);
    }
  }, [selectedTenant]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    setLoginLoading(true);
    try {
      const res = await fetch('/api/v1/tenants/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ apiKey: apiKeyInput, apiSecret: apiSecretInput }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Invalid credentials.');
      }
      setSelectedTenant(data);
      sessionStorage.setItem('hubbleid_client_session', JSON.stringify(data));
    } catch (err: any) {
      setLoginError(err.message || 'Failed to login.');
    } finally {
      setLoginLoading(false);
    }
  };

  const handleLogout = () => {
    setSelectedTenant(null);
    sessionStorage.removeItem('hubbleid_client_session');
    setApiKeyInput('');
    setApiSecretInput('');
  };



  const handleCopy = (text: string, field: string) => {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text);
    } else {
      // Fallback copy logic for non-secure HTTP origins
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      document.body.appendChild(textarea);
      textarea.focus();
      textarea.select();
      try {
        document.execCommand('copy');
      } catch (err) {
        console.error('Fallback copy failed:', err);
      }
      document.body.removeChild(textarea);
    }
    setCopiedField(field);
    setTimeout(() => setCopiedField(null), 2000);
  };

  const openAuditDialog = (tx: Transaction) => {
    setAuditTx(tx);
    // Use the exact updatedAt timestamp as default for verification
    setAuditTimestamp(tx.createdAt);
    setAuditResult(null);
    setShowAuditModal(true);
  };

  const triggerAuditVerification = async () => {
    if (!auditTx || !selectedTenant) return;

    setAuditLoading(true);
    setAuditResult(null);
    try {
      const res = await fetch(`/api/v1/transactions/${auditTx.id}/verify-receipt?timestamp=${auditTimestamp}`, {
        method: 'GET',
        headers: {
          'x-lockerauth-secret': selectedTenant.apiSecret,
        },
      });
      const data = await res.json();

      if (res.ok && data.verified) {
        setAuditResult({
          verified: true,
          message: data.message,
          data: data,
        });
      } else {
        setAuditResult({
          verified: false,
          message: data.error || data.message || 'Audit mismatch. Integrity verification failed.',
        });
      }
    } catch (err: any) {
      setAuditResult({
        verified: false,
        message: err.message || 'Verification request aborted.',
      });
    } finally {
      setAuditLoading(false);
    }
  };

  if (!selectedTenant) {
    return (
      <div className="min-h-screen bg-[#080b10] text-[#c9d1d9] font-sans flex items-center justify-center p-6 relative overflow-hidden">
        {/* Background glow graphics */}
        <div className="absolute top-[-10%] left-[-10%] w-[400px] h-[400px] bg-blue-500/5 rounded-full blur-[120px] pointer-events-none" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[400px] h-[400px] bg-indigo-500/5 rounded-full blur-[120px] pointer-events-none" />

        <div className="w-full max-w-md p-8 rounded-3xl bg-slate-900/30 border border-slate-800/80 backdrop-blur-md space-y-6 shadow-2xl">
          <div className="text-center space-y-2">
            <div className="w-12 h-12 mx-auto rounded-2xl bg-blue-500/10 border border-blue-500/25 flex items-center justify-center text-blue-400">
              <Key className="w-6 h-6" />
            </div>
            <h1 className="text-2xl font-extrabold text-white tracking-tight">hubbleID Console</h1>
            <p className="text-xs text-slate-500 uppercase tracking-widest font-semibold">Developer & B2B Sign-In</p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">API Key (Public)</label>
              <input
                type="text"
                required
                value={apiKeyInput}
                onChange={(e) => setApiKeyInput(e.target.value)}
                placeholder="hk_live_..."
                className="w-full px-4 py-3 rounded-xl bg-slate-950/60 border border-slate-800 text-white placeholder-slate-700 text-sm focus:outline-none focus:border-blue-500/40 transition-colors"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">API Secret (Private)</label>
              <input
                type="password"
                required
                value={apiSecretInput}
                onChange={(e) => setApiSecretInput(e.target.value)}
                placeholder="••••••••••••"
                className="w-full px-4 py-3 rounded-xl bg-slate-950/60 border border-slate-800 text-white placeholder-slate-700 text-sm focus:outline-none focus:border-blue-500/40 transition-colors"
              />
            </div>

            {loginError && (
              <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-xs text-red-400 flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 flex-shrink-0" />
                <span>{loginError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={loginLoading}
              className="w-full py-3.5 rounded-xl font-bold text-sm text-slate-950 bg-white hover:bg-slate-100 shadow-lg shadow-white/5 transition-all duration-300 active:scale-[0.99] disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
            >
              {loginLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <>
                  <Unlock className="w-4 h-4" />
                  <span>Log In to Console</span>
                </>
              )}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#080b10] text-[#c9d1d9] font-sans antialiased relative overflow-hidden">
      {/* Background glow graphics */}
      <div className="absolute top-[-10%] left-[-10%] w-[600px] h-[600px] bg-blue-500/10 rounded-full blur-[160px] pointer-events-none" />
      <div className="absolute top-[40%] right-[-10%] w-[500px] h-[500px] bg-indigo-500/10 rounded-full blur-[160px] pointer-events-none" />

      {/* Header */}
      <header className="max-w-7xl mx-auto px-8 py-6 flex items-center justify-between relative z-10">
        <div className="flex items-center gap-3">
          <img
            src="/logo.png"
            alt="hubbleID Logo"
            className="w-8 h-8 rounded-lg object-cover border border-slate-800"
          />
          <div>
            <h1 className="font-extrabold text-white text-lg tracking-tight leading-none">hubbleID</h1>
            <span className="text-[10px] text-blue-400 font-semibold tracking-wider uppercase">Developer Portal</span>
          </div>
        </div>

        {/* Tenant Profile and Logout */}
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 bg-slate-900/80 px-3.5 py-1.5 rounded-full border border-slate-800">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-xs font-bold text-white">{selectedTenant.companyName}</span>
            <span className="text-[9px] font-bold text-blue-400 bg-blue-500/10 px-2 py-0.5 rounded-full border border-blue-500/20">
              {selectedTenant.plan}
            </span>
          </div>
          <button
            onClick={handleLogout}
            className="px-4 py-2 rounded-xl bg-slate-950 border border-slate-900 hover:border-slate-800 text-slate-400 hover:text-white text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </header>

      {/* Main Console Body */}
      <main className="max-w-7xl mx-auto px-8 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
          {/* Sidebar Navigation */}
          <div className="lg:col-span-1 space-y-2">
            <div className="p-4 rounded-2xl bg-slate-900/40 border border-slate-800/60 backdrop-blur-md mb-6">
              <h2 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-1">Current Workspace</h2>
              <p className="text-sm font-semibold text-white truncate">
                {selectedTenant ? selectedTenant.companyName : 'Loading...'}
              </p>
              <div className="text-[10px] text-slate-500 mt-2 font-mono truncate">
                ID: {selectedTenant?.id}
              </div>
            </div>

            <button
              onClick={() => setActiveTab('credentials')}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-colors ${
                activeTab === 'credentials'
                  ? 'bg-blue-600/10 text-blue-400 border border-blue-500/20'
                  : 'hover:bg-slate-900/60 text-slate-400'
              }`}
            >
              <Key className="w-4.5 h-4.5" />
              <span>API Credentials</span>
            </button>

            <button
              onClick={() => setActiveTab('docs')}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-colors ${
                activeTab === 'docs'
                  ? 'bg-blue-600/10 text-blue-400 border border-blue-500/20'
                  : 'hover:bg-slate-900/60 text-slate-400'
              }`}
            >
              <FileCode className="w-4.5 h-4.5" />
              <span>Integration Guide</span>
            </button>

            <button
              onClick={() => setActiveTab('transactions')}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-colors ${
                activeTab === 'transactions'
                  ? 'bg-blue-600/10 text-blue-400 border border-blue-500/20'
                  : 'hover:bg-slate-900/60 text-slate-400'
              }`}
            >
              <Activity className="w-4.5 h-4.5" />
              <span>Transaction Logs</span>
            </button>
          </div>

          {/* Core Content Area */}
          <div className="lg:col-span-3 space-y-6">
            {/* CREDENTIALS TAB */}
            {activeTab === 'credentials' && selectedTenant && (
              <div className="space-y-6">
                <div className="rounded-2xl bg-slate-900/40 border border-slate-800/60 p-6 backdrop-blur-md space-y-6">
                  <div>
                    <h2 className="text-lg font-bold text-white mb-1">Developer Credentials</h2>
                    <p className="text-xs text-slate-400">
                      Configure these keys in your server env and frontend SDK integration. Keep secrets private.
                    </p>
                  </div>

                  {/* Public API Key */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                        Public API Key (x-lockerauth-key)
                      </label>
                      {copiedField === 'apiKey' && (
                        <span className="text-[10px] text-emerald-400 font-semibold">Copied!</span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        readOnly
                        value={selectedTenant.apiKey}
                        className="flex-1 bg-slate-950 border border-slate-800 text-sm font-mono rounded-lg px-3 py-2 text-[#c9d1d9]"
                      />
                      <button
                        onClick={() => handleCopy(selectedTenant.apiKey, 'apiKey')}
                        className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-lg transition-colors border border-slate-700"
                        title="Copy Key"
                      >
                        <Copy className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* API Secret */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                        API Secret Key (x-lockerauth-secret)
                      </label>
                      {copiedField === 'apiSecret' && (
                        <span className="text-[10px] text-emerald-400 font-semibold">Copied!</span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type={showSecret ? 'text' : 'password'}
                        readOnly
                        value={selectedTenant.apiSecret}
                        className="flex-1 bg-slate-950 border border-slate-800 text-sm font-mono rounded-lg px-3 py-2 text-[#c9d1d9]"
                      />
                      <button
                        onClick={() => setShowSecret(!showSecret)}
                        className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-lg transition-colors border border-slate-700"
                        title={showSecret ? 'Hide Secret' : 'Show Secret'}
                      >
                        {showSecret ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                      <button
                        onClick={() => handleCopy(selectedTenant.apiSecret, 'apiSecret')}
                        className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-lg transition-colors border border-slate-700"
                        title="Copy Secret"
                      >
                        <Copy className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Redirect Whitelist */}
                  <div className="space-y-2">
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400">
                      Whitelisted Client Redirect URI
                    </label>
                    <input
                      type="text"
                      readOnly
                      value={selectedTenant.redirectUri}
                      className="w-full bg-slate-950 border border-slate-800 text-sm rounded-lg px-3 py-2 text-slate-400 cursor-not-allowed"
                    />
                    <p className="text-[10px] text-slate-500">
                      Cross-origin postMessage requests will be restricted strictly to this origin for data protection.
                    </p>
                  </div>
 
                  {/* Security PIN Settings */}
                  <div className="space-y-2 pt-4 border-t border-slate-800/60">
                    <label className="flex items-start gap-3 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={selectedTenant.requirePin ?? true}
                        onChange={async (e) => {
                          const updatedVal = e.target.checked;
                          const updatedTenant = { ...selectedTenant, requirePin: updatedVal };
                          setSelectedTenant(updatedTenant);
                          
                          try {
                            const patchRes = await fetch('/api/v1/tenants', {
                              method: 'PATCH',
                              headers: { 'Content-Type': 'application/json' },
                              body: JSON.stringify({ id: selectedTenant.id, requirePin: updatedVal }),
                            });
                            if (!patchRes.ok) {
                              const errData = await patchRes.json();
                              console.error('Failed to update tenant configuration:', errData.error);
                            }
                          } catch (err) {
                            console.error('Failed to update tenant config:', err);
                          }
                        }}
                        className="w-4 h-4 mt-0.5 rounded border-slate-800 bg-slate-950 text-blue-600 focus:ring-blue-500 focus:ring-offset-slate-900"
                      />
                      <div>
                        <span className="text-xs font-bold text-white block">Enforce DigiLocker Security PIN</span>
                        <span className="text-[10px] text-slate-400 leading-normal">
                          When enabled, guests must enter their 6-digit DigiLocker security PIN before getting an OTP (Recommended for high security).
                        </span>
                      </div>
                    </label>
                  </div>
                </div>

                <div className="rounded-2xl border border-blue-500/10 bg-blue-600/5 p-5 flex items-start gap-3">
                  <ShieldAlert className="w-5 h-5 text-blue-400 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <h4 className="text-xs font-bold text-white uppercase tracking-wider">
                      Zero-Knowledge Compliance Guarantee
                    </h4>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      hubbleID does not persist customer profile metrics (Aadhaar number, names, DOB, addresses) inside the database. Once authentication completes, records are immediately purged from the server memory. The Transaction Log strictly records state context and a secure SHA-256 integrity hash.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* INTEGRATION GUIDE TAB */}
            {activeTab === 'docs' && selectedTenant && (
              <div className="rounded-2xl bg-slate-900/40 border border-slate-800/60 p-6 backdrop-blur-md space-y-6">
                <div>
                  <h2 className="text-lg font-bold text-white mb-1">Developer Setup Guide</h2>
                  <p className="text-xs text-slate-400">
                    Step-by-step instructions on incorporating the button into your React project.
                  </p>
                </div>

                <div className="space-y-4">
                  {/* Step 1 */}
                  <div className="space-y-2">
                    <h3 className="text-sm font-bold text-white flex items-center gap-2">
                      <span className="w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center text-xs font-bold">1</span>
                      <span>Import the SDK Button Component</span>
                    </h3>
                    <p className="text-xs text-slate-400 pl-7">
                      Drop this file inside your `components/` directory:
                    </p>
                    <div className="pl-7">
                      <div className="relative">
                        <pre className="bg-slate-950 p-4 rounded-xl border border-slate-800 text-xs font-mono overflow-x-auto text-slate-300">
{`// components/LockerAuthVerifyButton.tsx
'use client';

import React, { useEffect, useState } from 'react';
import { ShieldCheck, Loader2 } from 'lucide-react';

export const LockerAuthVerifyButton = ({ apiKey, onSuccess, onError }) => {
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const handleMessage = (event) => {
      if (event.data && event.data.source === 'lockerauth-sdk') {
        onSuccess(event.data.payload);
        setLoading(false);
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [onSuccess]);

  const triggerVerification = async () => {
    setLoading(true);
    try {
      const res = await fetch('http://localhost:3000/api/v1/session/initialize', {
        method: 'POST',
        headers: { 'x-lockerauth-key': apiKey }
      });
      const data = await res.json();
      window.open(data.redirectUrl, 'Verification', 'width=520,height=680');
    } catch (err) {
      onError(err.message);
      setLoading(false);
    }
  };

  return (
    <button onClick={triggerVerification} disabled={loading}>
      {loading ? 'Processing...' : 'Verify with DigiLocker'}
    </button>
  );
};`}
                        </pre>
                      </div>
                    </div>
                  </div>

                  {/* Step 2 */}
                  <div className="space-y-2">
                    <h3 className="text-sm font-bold text-white flex items-center gap-2">
                      <span className="w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center text-xs font-bold">2</span>
                      <span>Embed Component in Web Application</span>
                    </h3>
                    <p className="text-xs text-slate-400 pl-7">
                      Mount the button directly on your page. The snippet is customized with your active API key:
                    </p>
                    <div className="pl-7">
                      <div className="relative">
                        <pre className="bg-slate-950 p-4 rounded-xl border border-slate-800 text-xs font-mono overflow-x-auto text-slate-300">
{`import { LockerAuthVerifyButton } from '@/components/LockerAuthVerifyButton';

export default function VerificationPage() {
  const handleSuccess = (profileData) => {
    console.log('Secure Normalized Profile Recieved:', profileData);
    // Process profileData.identity (full_name, dob, gender, digilocker_id) in client app
  };

  const handleError = (errorMsg) => {
    console.error('Verification failed:', errorMsg);
  };

  return (
    <LockerAuthVerifyButton
      apiKey="${selectedTenant.apiKey}"
      onSuccess={handleSuccess}
      onError={handleError}
    />
  );
}`}
                        </pre>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TRANSACTIONS TAB */}
            {activeTab === 'transactions' && (
              <div className="rounded-2xl bg-slate-900/40 border border-slate-800/60 p-6 backdrop-blur-md space-y-6">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-lg font-bold text-white mb-1">Transaction History Logs</h2>
                    <p className="text-xs text-slate-400">
                      Audit records of completed, pending, or failed customer verification events.
                    </p>
                  </div>
                  <button
                    onClick={() => selectedTenant && fetchTransactions(selectedTenant.id)}
                    className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-lg transition-colors border border-slate-700"
                    title="Refresh Logs"
                  >
                    <RefreshCw className="w-4 h-4" />
                  </button>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-800 text-slate-400 font-semibold uppercase tracking-wider">
                        <th className="py-3 px-4">Transaction ID</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4">PKCE Nonce</th>
                        <th className="py-3 px-4">Completed At</th>
                        <th className="py-3 px-4 text-right">Audit</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60">
                      {transactions.map((tx) => (
                        <tr key={tx.id} className="hover:bg-slate-900/30 text-slate-300 transition-colors">
                          <td className="py-3.5 px-4 font-mono font-bold text-slate-400">
                            {tx.id.substring(0, 18)}...
                          </td>
                          <td className="py-3.5 px-4">
                            {tx.status === 'COMPLETED' && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/10 font-medium">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>COMPLETED</span>
                              </span>
                            )}
                            {tx.status === 'PENDING' && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/10 font-medium">
                                <Clock className="w-3.5 h-3.5" />
                                <span>PENDING</span>
                              </span>
                            )}
                            {tx.status === 'FAILED' && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-red-500/10 text-red-400 border border-red-500/10 font-medium">
                                <XCircle className="w-3.5 h-3.5" />
                                <span>FAILED</span>
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 font-mono text-slate-500">
                            {tx.stateNonce.substring(0, 12)}...
                          </td>
                          <td className="py-3.5 px-4 text-slate-400">
                            {new Date(tx.updatedAt).toLocaleString()}
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            {tx.status === 'COMPLETED' ? (
                              <button
                                onClick={() => openAuditDialog(tx)}
                                className="px-3 py-1 bg-slate-800 hover:bg-slate-700 text-[#c9d1d9] hover:text-white rounded border border-slate-700 text-[11px] font-semibold transition-colors"
                              >
                                View Receipt
                              </button>
                            ) : (
                              <span className="text-slate-600 font-medium">—</span>
                            )}
                          </td>
                        </tr>
                      ))}
                      {transactions.length === 0 && (
                        <tr>
                          <td colSpan={5} className="py-8 text-center text-slate-500 font-medium">
                            No verification sessions recorded yet.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>



      {/* MODAL 2: Audit Receipt Verification */}
      {showAuditModal && auditTx && selectedTenant && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <FileCheck className="w-5 h-5 text-emerald-500" />
                <span>Verify Cryptographic Receipt</span>
              </h3>
              <button
                onClick={() => setShowAuditModal(false)}
                className="text-slate-400 hover:text-white text-sm"
              >
                ✕
              </button>
            </div>

            <div className="space-y-4">
              <p className="text-xs text-slate-400 leading-relaxed">
                Confirm validation logs dynamically by recalculating the verification hash. Because PII details are never stored on the server, this secure receipt acts as the mathematical proof of validation integrity.
              </p>

              <div className="bg-slate-950 p-4 rounded-xl border border-slate-800/80 space-y-3 font-mono text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500">Transaction ID:</span>
                  <span className="text-slate-300 font-bold">{auditTx.id}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Registered Receipt Hash:</span>
                  <span className="text-slate-400 truncate max-w-[280px]" title={auditTx.receiptHash || ''}>
                    {auditTx.receiptHash}
                  </span>
                </div>
                <div className="flex flex-col gap-1.5 mt-2 pt-2 border-t border-slate-800/80">
                  <span className="text-slate-500">Auditable IsoTimestamp:</span>
                  <input
                    type="text"
                    value={auditTimestamp}
                    onChange={(e) => setAuditTimestamp(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-800 text-[11px] font-mono text-slate-300 rounded px-2.5 py-1.5 focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              {auditResult && (
                <div
                  className={`p-4 rounded-xl border text-xs leading-normal ${
                    auditResult.verified
                      ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
                      : 'bg-red-500/10 border-red-500/20 text-red-400'
                  }`}
                >
                  <div className="font-bold flex items-center gap-1.5 uppercase tracking-wider mb-1">
                    {auditResult.verified ? (
                      <>
                        <CheckCircle2 className="w-4.5 h-4.5 shrink-0" />
                        <span>Receipt Verified Successfully</span>
                      </>
                    ) : (
                      <>
                        <XCircle className="w-4.5 h-4.5 shrink-0" />
                        <span>Audit Verification Failed</span>
                      </>
                    )}
                  </div>
                  <p>{auditResult.message}</p>
                </div>
              )}

              <div className="flex gap-3 justify-end pt-3 border-t border-slate-800">
                <button
                  onClick={() => setShowAuditModal(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-[#c9d1d9] rounded-lg text-xs font-semibold"
                >
                  Close
                </button>
                <button
                  onClick={triggerAuditVerification}
                  disabled={auditLoading}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50"
                >
                  {auditLoading ? (
                    'Verifying...'
                  ) : (
                    <>
                      <Terminal className="w-4 h-4" />
                      <span>Execute Cryptographic Audit</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
