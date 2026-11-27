'use client';

import React, { useEffect, useState } from 'react';
import {
  ShieldAlert,
  Key,
  Plus,
  RefreshCw,
  Clock,
  CheckCircle2,
  XCircle,
  Users,
  Layers,
  Activity,
  Trash2,
  Lock,
  Unlock,
  Check,
  Loader2,
  Mail,
  ExternalLink,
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
  status: string;
}

export default function AdminDashboardPage() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [passwordInput, setPasswordInput] = useState('');
  const [authError, setAuthError] = useState('');

  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [transactionsCount, setTransactionsCount] = useState(0);
  const [successRate, setSuccessRate] = useState(100);
  const [loading, setLoading] = useState(true);

  // Onboarding Form States
  const [newCompanyName, setNewCompanyName] = useState('');
  const [newContactEmail, setNewContactEmail] = useState('');
  const [newRedirectUri, setNewRedirectUri] = useState('http://localhost:3000');
  const [newPlan, setNewPlan] = useState('DEVELOPER');
  const [newRequirePin, setNewRequirePin] = useState(true);
  const [onboardingLoading, setOnboardingLoading] = useState(false);
  const [onboardedTenant, setOnboardedTenant] = useState<Tenant | null>(null);
  const [onboardError, setOnboardError] = useState('');

  // Action Loading States
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);

  // Success Feedbacks
  const [toastMessage, setToastMessage] = useState('');
  const [showToast, setShowToast] = useState(false);

  // Credentials Modal State
  const [credentialsModalTenant, setCredentialsModalTenant] = useState<Tenant | null>(null);

  useEffect(() => {
    if (showToast) {
      const timer = setTimeout(() => setShowToast(false), 3000);
      return () => clearTimeout(timer);
    }
  }, [showToast]);

  const triggerToast = (msg: string) => {
    setToastMessage(msg);
    setShowToast(true);
  };

  // Check login password
  const handleAuthSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const adminPassword = process.env.NEXT_PUBLIC_ADMIN_PASSWORD || 'hubbleadmin123';
    if (passwordInput === adminPassword) {
      setIsAuthenticated(true);
      setAuthError('');
      fetchAdminData();
    } else {
      setAuthError('Access Denied. Invalid Administrator Password.');
    }
  };

  const fetchAdminData = async () => {
    setLoading(true);
    try {
      // 1. Fetch tenants
      const tenantsRes = await fetch('/api/v1/tenants');
      const tenantsData = await tenantsRes.json();
      if (Array.isArray(tenantsData)) {
        setTenants(tenantsData);
      }

      // 2. Fetch transaction stats
      const txRes = await fetch('/api/v1/transactions');
      const txData = await txRes.json();
      if (Array.isArray(txData)) {
        setTransactionsCount(txData.length);
        const completed = txData.filter((t: Transaction) => t.status === 'COMPLETED').length;
        const total = txData.length;
        setSuccessRate(total > 0 ? Math.round((completed / total) * 100) : 100);
      }
    } catch (err) {
      console.error('Error fetching admin data:', err);
    } finally {
      setLoading(false);
    }
  };

  // Onboard B2B Client
  const handleOnboardClient = async (e: React.FormEvent) => {
    e.preventDefault();
    setOnboardError('');
    setOnboardingLoading(true);
    setOnboardedTenant(null);

    try {
      const res = await fetch('/api/v1/tenants', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          companyName: newCompanyName,
          contactEmail: newContactEmail,
          redirectUri: newRedirectUri,
          plan: newPlan,
          requirePin: newRequirePin,
          isActive: true,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to onboard B2B Client.');
      }

      setOnboardedTenant(data);
      setTenants((prev) => [data, ...prev]);
      triggerToast(`Successfully onboarded ${newCompanyName}!`);
      
      // Reset form
      setNewCompanyName('');
      setNewContactEmail('');
      setNewRedirectUri('http://localhost:3000');
      setNewPlan('DEVELOPER');
    } catch (err: any) {
      setOnboardError(err.message || 'An error occurred.');
    } finally {
      setOnboardingLoading(false);
    }
  };

  // Update Client Plan
  const handleUpdatePlan = async (id: string, plan: string) => {
    setActionLoadingId(id);
    try {
      const res = await fetch('/api/v1/tenants', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, plan }),
      });
      if (res.ok) {
        setTenants((prev) =>
          prev.map((t) => (t.id === id ? { ...t, plan } : t))
        );
        triggerToast('Subscription plan updated successfully.');
      }
    } catch (err) {
      console.error(err);
    } finally {
      setActionLoadingId(null);
    }
  };

  // Toggle Client Status
  const handleToggleStatus = async (id: string, currentStatus: boolean) => {
    setActionLoadingId(id);
    const nextStatus = !currentStatus;
    try {
      const res = await fetch('/api/v1/tenants', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, isActive: nextStatus }),
      });
      if (res.ok) {
        setTenants((prev) =>
          prev.map((t) => (t.id === id ? { ...t, isActive: nextStatus } : t))
        );
        triggerToast(nextStatus ? 'Client account activated.' : 'Client account suspended.');
      }
    } catch (err) {
      console.error(err);
    } finally {
      setActionLoadingId(null);
    }
  };

  // Regenerate Secret Key
  const handleRegenerateSecret = async (id: string) => {
    const confirm = window.confirm(
      'Are you sure you want to regenerate the API Secret? The client\'s active integrations will break until they update their credentials.'
    );
    if (!confirm) return;

    setActionLoadingId(id);
    try {
      const res = await fetch('/api/v1/tenants', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, regenerateSecret: true }),
      });
      const data = await res.json();
      if (res.ok) {
        setTenants((prev) =>
          prev.map((t) => (t.id === id ? { ...t, apiSecret: data.apiSecret } : t))
        );
        triggerToast('API Secret regenerated successfully.');
        // Update modal state if open for this tenant
        if (credentialsModalTenant && credentialsModalTenant.id === id) {
          setCredentialsModalTenant(data);
        }
      }
    } catch (err) {
      console.error(err);
    } finally {
      setActionLoadingId(null);
    }
  };

  // Delete Client
  const handleDeleteClient = async (id: string, name: string) => {
    const confirm = window.confirm(
      `DANGER: Are you sure you want to permanently delete B2B Client "${name}"? This will delete all associated transactions and credentials. This action cannot be undone.`
    );
    if (!confirm) return;

    setActionLoadingId(id);
    try {
      const res = await fetch(`/api/v1/tenants?id=${id}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        setTenants((prev) => prev.filter((t) => t.id !== id));
        triggerToast('B2B Client account permanently deleted.');
      }
    } catch (err) {
      console.error(err);
    } finally {
      setActionLoadingId(null);
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-[#080b10] text-[#c9d1d9] font-sans flex items-center justify-center p-6 relative overflow-hidden">
        {/* Background glow graphics */}
        <div className="absolute top-[-10%] left-[-10%] w-[400px] h-[400px] bg-red-500/5 rounded-full blur-[120px] pointer-events-none" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[400px] h-[400px] bg-indigo-500/5 rounded-full blur-[120px] pointer-events-none" />

        <div className="w-full max-w-md p-8 rounded-3xl bg-slate-900/30 border border-slate-800/80 backdrop-blur-md space-y-6 shadow-2xl">
          <div className="text-center space-y-2">
            <div className="w-12 h-12 mx-auto rounded-2xl bg-red-500/10 border border-red-500/25 flex items-center justify-center text-red-400">
              <Lock className="w-6 h-6" />
            </div>
            <h1 className="text-2xl font-extrabold text-white tracking-tight">hubbleID Admin</h1>
            <p className="text-xs text-slate-500 uppercase tracking-widest font-semibold">Restricted Directory Access</p>
          </div>

          <form onSubmit={handleAuthSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Console Password</label>
              <input
                type="password"
                required
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                placeholder="••••••••••••"
                className="w-full px-4 py-3 rounded-xl bg-slate-950/60 border border-slate-800 text-white placeholder-slate-700 text-sm focus:outline-none focus:border-red-500/40 transition-colors"
              />
            </div>

            {authError && (
              <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-xs text-red-400 flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 flex-shrink-0" />
                <span>{authError}</span>
              </div>
            )}

            <button
              type="submit"
              className="w-full py-3.5 rounded-xl font-bold text-sm text-slate-950 bg-red-500 hover:bg-red-400 shadow-lg shadow-red-500/10 transition-all duration-300 active:scale-[0.99] cursor-pointer flex items-center justify-center gap-2"
            >
              <Unlock className="w-4 h-4" />
              <span>Unlock Admin Console</span>
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#080b10] text-[#c9d1d9] font-sans antialiased relative overflow-hidden pb-16">
      {/* Background glow graphics */}
      <div className="absolute top-[-10%] left-[-10%] w-[600px] h-[600px] bg-red-500/5 rounded-full blur-[160px] pointer-events-none" />
      <div className="absolute bottom-[20%] right-[-10%] w-[500px] h-[500px] bg-indigo-500/5 rounded-full blur-[160px] pointer-events-none" />

      {/* Admin Header */}
      <header className="max-w-7xl mx-auto px-8 py-6 flex items-center justify-between relative z-10 border-b border-slate-900">
        <div className="flex items-center gap-3">
          <img
            src="/logo.png"
            alt="hubbleID Logo"
            className="w-8 h-8 rounded-lg object-cover border border-slate-800"
          />
          <div>
            <h1 className="font-extrabold text-white text-md tracking-tight leading-none">hubbleID Admin</h1>
            <span className="text-[9px] text-red-400 font-semibold tracking-wider uppercase">Stateless Infrastructure Broker</span>
          </div>
        </div>

        <button
          onClick={() => {
            setIsAuthenticated(false);
            setPasswordInput('');
          }}
          className="px-4 py-2 rounded-xl bg-slate-950 border border-slate-900 hover:border-slate-800 text-slate-400 hover:text-white text-xs font-semibold transition-colors flex items-center gap-1.5"
        >
          <Lock className="w-3.5 h-3.5" />
          <span>Lock Console</span>
        </button>
      </header>

      {/* Main Content Dashboard */}
      <main className="max-w-7xl mx-auto px-8 pt-10 space-y-8 relative z-10">
        {/* Metric Cards Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="p-6 rounded-2xl bg-slate-900/30 border border-slate-800/80 backdrop-blur-md space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">B2B Clients</span>
              <Users className="w-4 h-4 text-blue-400" />
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-extrabold text-white">{tenants.length}</span>
              <span className="text-xs text-slate-500">active B2B</span>
            </div>
          </div>

          <div className="p-6 rounded-2xl bg-slate-900/30 border border-slate-800/80 backdrop-blur-md space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Total Transactions</span>
              <Activity className="w-4 h-4 text-indigo-400" />
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-extrabold text-white">{transactionsCount}</span>
              <span className="text-xs text-slate-500">verifications</span>
            </div>
          </div>

          <div className="p-6 rounded-2xl bg-slate-900/30 border border-slate-800/80 backdrop-blur-md space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Success Rate</span>
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-extrabold text-white">{successRate}%</span>
              <span className="text-xs text-slate-500">average</span>
            </div>
          </div>

          <div className="p-6 rounded-2xl bg-slate-900/30 border border-slate-800/80 backdrop-blur-md space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Compliance Layer</span>
              <Layers className="w-4 h-4 text-violet-400" />
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-sm font-extrabold text-white">DPDP Act 2023</span>
              <span className="text-[9px] text-emerald-400 font-bold bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">ENFORCED</span>
            </div>
          </div>
        </div>

        {/* Onboard Form & Tenant Table Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Onboarding Client Form */}
          <div className="lg:col-span-4 p-6 rounded-2xl bg-slate-900/20 border border-slate-800/60 backdrop-blur-md space-y-6">
            <div className="space-y-1">
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <Plus className="w-5 h-5 text-red-400" />
                <span>Onboard New B2B Client</span>
              </h3>
              <p className="text-xs text-slate-500">Register a new client company on the hubbleID Gateway.</p>
            </div>

            <form onSubmit={handleOnboardClient} className="space-y-4">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Company Name</label>
                <input
                  type="text"
                  required
                  value={newCompanyName}
                  onChange={(e) => setNewCompanyName(e.target.value)}
                  placeholder="Apex Retail Group"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/60 border border-slate-800 text-white placeholder-slate-600 text-xs focus:outline-none focus:border-slate-700 transition-colors"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Contact Email (Billing)</label>
                <input
                  type="email"
                  required
                  value={newContactEmail}
                  onChange={(e) => setNewContactEmail(e.target.value)}
                  placeholder="billing@apex.in"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/60 border border-slate-800 text-white placeholder-slate-600 text-xs focus:outline-none focus:border-slate-700 transition-colors"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Authorized Redirect URI</label>
                <input
                  type="url"
                  required
                  value={newRedirectUri}
                  onChange={(e) => setNewRedirectUri(e.target.value)}
                  placeholder="https://app.apex.in/auth/callback"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/60 border border-slate-800 text-white placeholder-slate-600 text-xs focus:outline-none focus:border-slate-700 transition-colors"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Subscription Plan</label>
                <select
                  value={newPlan}
                  onChange={(e) => setNewPlan(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/60 border border-slate-800 text-white text-xs focus:outline-none focus:border-slate-700 transition-colors cursor-pointer"
                >
                  <option value="DEVELOPER">Developer Tier (₹0/mo)</option>
                  <option value="GROWTH">Growth Tier (₹3,499/mo)</option>
                  <option value="ENTERPRISE">Enterprise Tier (Custom)</option>
                </select>
              </div>

              <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-950/40 border border-slate-900">
                <div className="space-y-0.5">
                  <span className="text-[10px] font-bold text-slate-300 block">Require Verification PIN</span>
                  <span className="text-[9px] text-slate-500 block">Enforce 6-digit passcode check</span>
                </div>
                <input
                  type="checkbox"
                  checked={newRequirePin}
                  onChange={(e) => setNewRequirePin(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-800 bg-slate-950 text-red-500 focus:ring-red-500/20 cursor-pointer"
                />
              </div>

              {onboardError && (
                <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/25 text-[10px] text-red-400">
                  {onboardError}
                </div>
              )}

              <button
                type="submit"
                disabled={onboardingLoading}
                className="w-full py-3 rounded-xl font-bold text-xs text-slate-950 bg-white hover:bg-slate-100 shadow-lg shadow-white/5 transition-all duration-300 active:scale-[0.99] disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
              >
                {onboardingLoading ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Onboarding...</span>
                  </>
                ) : (
                  <>
                    <Plus className="w-3.5 h-3.5" />
                    <span>Onboard Client</span>
                  </>
                )}
              </button>
            </form>

            {/* Display newly created credentials */}
            {onboardedTenant && (
              <div className="p-4 rounded-xl bg-emerald-500/5 border border-emerald-500/20 space-y-3.5">
                <div className="flex items-center gap-1.5 text-emerald-400">
                  <Check className="w-4 h-4" />
                  <span className="text-xs font-bold">Client Onboarded Successfully</span>
                </div>
                <p className="text-[10px] text-slate-400 leading-relaxed">
                  Provide these credentials to the client. They can use them to log in to the B2B console.
                </p>
                <div className="space-y-2">
                  <div className="space-y-1">
                    <span className="text-[9px] text-slate-500 block uppercase">API Key (Public ID)</span>
                    <code className="text-[10px] text-slate-200 block p-1.5 rounded bg-slate-950 select-all overflow-x-auto font-mono">
                      {onboardedTenant.apiKey}
                    </code>
                  </div>
                  <div className="space-y-1">
                    <span className="text-[9px] text-slate-500 block uppercase">API Secret (Private Key)</span>
                    <code className="text-[10px] text-slate-200 block p-1.5 rounded bg-slate-950 select-all overflow-x-auto font-mono">
                      {onboardedTenant.apiSecret}
                    </code>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Onboarded Tenants Table */}
          <div className="lg:col-span-8 p-6 rounded-2xl bg-slate-900/20 border border-slate-800/60 backdrop-blur-md space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-white">B2B Clients</h3>
                <p className="text-xs text-slate-500">Manage client accounts, plan limits, and active credentials.</p>
              </div>
              <button
                onClick={fetchAdminData}
                className="p-2 rounded-xl bg-slate-950 border border-slate-900 hover:border-slate-800 text-slate-400 hover:text-white transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            </div>

            {loading ? (
              <div className="py-20 flex justify-center">
                <Loader2 className="w-8 h-8 text-red-500 animate-spin" />
              </div>
            ) : tenants.length === 0 ? (
              <div className="py-20 text-center space-y-2">
                <Users className="w-10 h-10 mx-auto text-slate-700" />
                <span className="text-xs text-slate-600 block">No B2B clients registered yet.</span>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                      <th className="py-3 px-2">Company</th>
                      <th className="py-3 px-2">Contact</th>
                      <th className="py-3 px-2">Redirect URI</th>
                      <th className="py-3 px-2">Plan</th>
                      <th className="py-3 px-2 text-center">Status</th>
                      <th className="py-3 px-2 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-900 text-xs text-slate-300">
                    {tenants.map((t) => (
                      <tr key={t.id} className="hover:bg-slate-950/20 transition-colors">
                        <td className="py-4 px-2 font-bold text-white">
                          {t.companyName}
                        </td>
                        <td className="py-4 px-2">
                          <div className="flex items-center gap-1">
                            <Mail className="w-3.5 h-3.5 text-slate-600" />
                            <span>{t.contactEmail || 'N/A'}</span>
                          </div>
                        </td>
                        <td className="py-4 px-2 max-w-[150px] truncate" title={t.redirectUri}>
                          {t.redirectUri}
                        </td>
                        <td className="py-4 px-2">
                          <select
                            value={t.plan}
                            disabled={actionLoadingId === t.id}
                            onChange={(e) => handleUpdatePlan(t.id, e.target.value)}
                            className="bg-slate-950 border border-slate-800 text-slate-200 text-[11px] py-1 px-2 rounded-lg cursor-pointer focus:outline-none focus:border-slate-700"
                          >
                            <option value="DEVELOPER">Developer</option>
                            <option value="GROWTH">Growth</option>
                            <option value="ENTERPRISE">Enterprise</option>
                          </select>
                        </td>
                        <td className="py-4 px-2 text-center">
                          <button
                            onClick={() => handleToggleStatus(t.id, t.isActive)}
                            disabled={actionLoadingId === t.id}
                            className={`px-2 py-1 rounded-full text-[10px] font-bold border cursor-pointer transition-all ${
                              t.isActive
                                ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
                                : 'bg-red-500/10 border-red-500/20 text-red-400'
                            }`}
                          >
                            {t.isActive ? 'Active' : 'Suspended'}
                          </button>
                        </td>
                        <td className="py-4 px-2 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              onClick={() => setCredentialsModalTenant(t)}
                              title="View API Credentials"
                              className="p-1.5 rounded-lg bg-slate-950 border border-slate-900 hover:border-slate-800 text-slate-400 hover:text-white transition-all cursor-pointer"
                            >
                              <Key className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleDeleteClient(t.id, t.companyName)}
                              disabled={actionLoadingId === t.id}
                              title="Delete Client"
                              className="p-1.5 rounded-lg bg-slate-950 border border-slate-900 hover:border-red-900/40 text-slate-500 hover:text-red-400 transition-all cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Credentials Modal */}
      {credentialsModalTenant && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Key className="w-5 h-5 text-red-400" />
                <span>API Credentials: {credentialsModalTenant.companyName}</span>
              </h3>
              <button
                onClick={() => setCredentialsModalTenant(null)}
                className="text-slate-400 hover:text-white text-sm"
              >
                ✕
              </button>
            </div>

            <div className="space-y-4">
              <div className="space-y-1">
                <div className="flex justify-between items-center">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">API Key (Public)</span>
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(credentialsModalTenant.apiKey);
                      triggerToast('API Key copied to clipboard.');
                    }}
                    className="text-[10px] text-blue-400 hover:underline cursor-pointer"
                  >
                    Copy
                  </button>
                </div>
                <code className="text-xs text-slate-200 block p-2.5 rounded bg-slate-950 select-all font-mono break-all">
                  {credentialsModalTenant.apiKey}
                </code>
              </div>

              <div className="space-y-1">
                <div className="flex justify-between items-center">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">API Secret (Private)</span>
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(credentialsModalTenant.apiSecret);
                      triggerToast('API Secret copied to clipboard.');
                    }}
                    className="text-[10px] text-blue-400 hover:underline cursor-pointer"
                  >
                    Copy
                  </button>
                </div>
                <code className="text-xs text-slate-200 block p-2.5 rounded bg-slate-950 select-all font-mono break-all">
                  {credentialsModalTenant.apiSecret}
                </code>
              </div>
            </div>

            <div className="flex gap-3 justify-between pt-4 border-t border-slate-800">
              <button
                onClick={() => {
                  handleRegenerateSecret(credentialsModalTenant.id);
                }}
                disabled={actionLoadingId === credentialsModalTenant.id}
                className="px-3 py-2 rounded-lg bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 text-red-400 text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Regenerate Secret</span>
              </button>
              <button
                onClick={() => setCredentialsModalTenant(null)}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-[#c9d1d9] rounded-lg text-xs font-semibold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Success Toast Notification */}
      {showToast && (
        <div className="fixed bottom-5 right-5 z-50 bg-slate-900 border border-red-500/30 text-white px-6 py-4 rounded-2xl shadow-2xl flex items-center gap-3 animate-slideIn">
          <CheckCircle2 className="w-5 h-5 text-red-400" />
          <div>
            <span className="font-bold text-sm block">Action Completed</span>
            <span className="text-xs text-slate-400">{toastMessage}</span>
          </div>
        </div>
      )}
    </div>
  );
}
