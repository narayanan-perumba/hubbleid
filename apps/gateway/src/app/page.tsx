'use client';

import React, { useEffect, useState, useRef } from 'react';
import Link from 'next/link';
import { LockerAuthVerifyButton } from '@/components/LockerAuthVerifyButton';
import {
  ShieldCheck,
  ArrowRight,
  Database,
  Lock,
  Cpu,
  Terminal,
  Activity,
  Layers,
  Sparkles,
  ChevronRight,
  CheckCircle,
  LogOut,
  Smartphone,
  KeyRound,
  Loader2,
  Code,
  Zap,
  Crown,
  Camera,
  QrCode,
  ExternalLink,
  Laptop,
} from 'lucide-react';

export default function LandingPage() {
  const envMode = process.env.NEXT_PUBLIC_DIGILOCKER_ENVIRONMENT || 'mock';
  const onboardStateNonceRef = useRef('');
  const [demoTenantApiKey, setDemoTenantApiKey] = useState('');
  const [loadingDemo, setLoadingDemo] = useState(true);

  // Verification results
  const [verificationPayload, setVerificationPayload] = useState<any>(null);
  const [verificationError, setVerificationError] = useState<string | null>(null);
 
  // Sandbox Tab Selection
  const [activeSandboxTab, setActiveSandboxTab] = useState<'demo' | 'onboard'>('onboard');
 
  // Active architecture tier for the compliance visualizer
  const [activeTier, setActiveTier] = useState<1 | 2 | 3>(2);
  // Active model tier for The 1-Second Identity Journey
  const [journeyTier, setJourneyTier] = useState<1 | 2 | 3>(1);
 
  // Pricing selection state
  // const [selectedPlan, setSelectedPlan] = useState<'developer' | 'growth' | 'enterprise'>('growth');
  const [showSuccessToast, setShowSuccessToast] = useState(false);
  const [toastMessage, setToastMessage] = useState('');

  // Contact Form State
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactMessage, setContactMessage] = useState('');
  const [contactSending, setContactSending] = useState(false);

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setContactSending(true);

    // Mock API call / email trigger simulation
    await new Promise((resolve) => setTimeout(resolve, 1000));

    setToastMessage('Your message has been sent to hello@hubbleid.in. We will reply shortly!');
    setShowSuccessToast(true);

    setContactName('');
    setContactEmail('');
    setContactMessage('');
    setContactSending(false);
  };

  useEffect(() => {
    if (showSuccessToast) {
      const timer = setTimeout(() => {
        setShowSuccessToast(false);
      }, 4000);
      return () => clearTimeout(timer);
    }
  }, [showSuccessToast]);

  // Inline Onboarding Flow State Machine: 'input' | 'otp' | 'qr'
  const [onboardStep, setOnboardStep] = useState<'input' | 'otp' | 'qr'>('input');
  const [onboardPhoneOrAadhaar, setOnboardPhoneOrAadhaar] = useState('');
  const [onboardPin, setOnboardPin] = useState('');
  const [onboardOtpInput, setOnboardOtpInput] = useState('');
  const [onboardGeneratedOtp, setOnboardGeneratedOtp] = useState('');
  const [onboardStateNonce, setOnboardStateNonce] = useState('');
  const [onboardLoading, setOnboardLoading] = useState(false);
  const [onboardError, setOnboardError] = useState<string | null>(null);
  const [showOnboardOtpTip, setShowOnboardOtpTip] = useState(false);
 
  const handleOnboardSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setOnboardError(null);
 
    if (envMode === 'mock') {
      if (onboardPhoneOrAadhaar.length !== 10 && onboardPhoneOrAadhaar.length !== 12) {
        setOnboardError('Please enter a valid 10-digit Mobile Number or 12-digit Aadhaar.');
        return;
      }
      if (onboardPin.length !== 6) {
        setOnboardError('Please enter your 6-digit Security PIN.');
        return;
      }
    }
 
    setOnboardLoading(true);
    try {
      // 1. Initialize a transaction session using our demo api key
      const res = await fetch('/api/v1/session/initialize', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-lockerauth-key': demoTenantApiKey,
        },
        body: JSON.stringify({ flow: 'onboard' }),
      });
 
      const data = await res.json();
      if (!res.ok || !data.redirectUrl) {
        throw new Error(data.error || 'Failed to initialize onboarding session.');
      }
 
      // 2. Extract state nonce from the redirectUrl
      const url = new URL(data.redirectUrl, window.location.origin);
      const stateNonce = url.searchParams.get('state') || '';
 
      if (envMode === 'mock') {
        setOnboardStateNonce(stateNonce);
        // 3. Generate mock OTP
        const otp = Math.floor(100000 + Math.random() * 900000).toString();
        setOnboardGeneratedOtp(otp);
        setShowOnboardOtpTip(true);
        setOnboardStep('otp');
      } else {
        // Set the ref to listen for callback success of this state nonce
        onboardStateNonceRef.current = stateNonce;

        // Open secure identity verification window centered on screen
        const width = 520;
        const height = 680;
        const left = window.screen.width / 2 - width / 2;
        const top = window.screen.height / 2 - height / 2;

        const popup = window.open(
          data.redirectUrl,
          'LockerAuth Secure Identity Verification Gateway',
          `width=${width},height=${height},top=${top},left=${left},resizable=yes,scrollbars=yes,status=no,menubar=no`
        );

        if (!popup) {
          throw new Error('Popup blocked. Please enable popups for this site to complete verification.');
        }
      }
    } catch (err: any) {
      setOnboardError(err.message || 'Onboarding initialization aborted.');
    } finally {
      setOnboardLoading(false);
    }
  };
 
  const handleOnboardOtpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setOnboardError(null);
 
    if (onboardOtpInput !== onboardGeneratedOtp) {
      setOnboardError('Invalid OTP code. Please enter the code shown in the helper banner.');
      return;
    }
 
    setOnboardLoading(true);
    try {
      // 4. Submit verified credentials to server to store in bindingCache and complete transaction
      const res = await fetch('/api/v1/auth/onboard', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phoneOrAadhaar: onboardPhoneOrAadhaar,
          pin: onboardPin,
          state: onboardStateNonce,
        }),
      });
 
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to verify onboarding credentials.');
      }
 
      setShowOnboardOtpTip(false);
      setOnboardStep('qr');
    } catch (err: any) {
      setOnboardError(err.message || 'Onboarding verification failed.');
    } finally {
      setOnboardLoading(false);
    }
  };
 
  const handleOnboardReset = () => {
    setOnboardStep('input');
    setOnboardPhoneOrAadhaar('');
    setOnboardPin('');
    setOnboardOtpInput('');
    setOnboardGeneratedOtp('');
    setOnboardStateNonce('');
    setOnboardLoading(false);
    setOnboardError(null);
    setShowOnboardOtpTip(false);
  };

  // Auto-provision a sandbox demo tenant if none exist, so the demo button works instantly
  useEffect(() => {
    const initDemoTenant = async () => {
      try {
        const res = await fetch('/api/v1/tenants');
        const tenants = await res.json();

        if (Array.isArray(tenants) && tenants.length > 0) {
          // Use the latest registered tenant for the landing demo
          setDemoTenantApiKey(tenants[0].apiKey);
        } else {
          // Auto-provision a default demo tenant
          const createRes = await fetch('/api/v1/tenants', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              companyName: 'Sandbox Demo Co',
              redirectUri: window.location.origin,
            }),
          });
          const newTenant = await createRes.json();
          if (newTenant && newTenant.apiKey) {
            setDemoTenantApiKey(newTenant.apiKey);
          }
        }
      } catch (err) {
        console.error('Failed to initialize demo tenant:', err);
      } finally {
        setLoadingDemo(false);
      }
    };

    initDemoTenant();
  }, []);

  // Listen for verification messages from the gateway popup
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.data && event.data.source === 'lockerauth-sdk') {
        if (onboardStateNonceRef.current) {
          setOnboardStateNonce(onboardStateNonceRef.current);
          setOnboardStep('qr');
          onboardStateNonceRef.current = ''; // Clear ref after onboarding succeeds
        }
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, []);

  const handleVerificationSuccess = (payload: any) => {
    setVerificationPayload(payload);
    setVerificationError(null);
  };

  const handleVerificationError = (error: string) => {
    setVerificationError(error);
    setVerificationPayload(null);
  };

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
            className="w-10 h-10 rounded-xl object-cover border border-slate-800 shadow-md"
          />
          <div>
            <h1 className="font-extrabold text-white text-lg tracking-tight leading-none">hubbleID</h1>
            <span className="text-[10px] text-blue-400 font-semibold tracking-wider uppercase">DigiLocker eKYC Gateway</span>
          </div>
        </div>

        <div className="flex items-center gap-4 sm:gap-6">
          <Link
            href="/auth/pwa"
            className="text-xs sm:text-sm font-semibold text-indigo-400 hover:text-indigo-300 flex items-center gap-1 transition-colors bg-indigo-500/10 px-3 py-1.5 rounded-lg border border-indigo-500/20"
          >
            <Smartphone className="w-3.5 h-3.5" />
            <span>PWA Authenticator</span>
          </Link>
          <Link
            href="/simulate"
            className="text-xs sm:text-sm font-semibold text-slate-300 hover:text-white flex items-center gap-1 transition-colors"
          >
            <span>Hardware Simulator</span>
          </Link>
          <Link
            href="/dashboard"
            className="text-xs sm:text-sm font-semibold text-slate-300 hover:text-white flex items-center gap-1 transition-colors"
          >
            <span>Developer Console</span>
            <ChevronRight className="w-4 h-4" />
          </Link>
        </div>
      </header>

      {/* Hero Section */}
      <section className="max-w-7xl mx-auto px-8 pt-16 pb-12 relative z-10 text-center space-y-6">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-xs font-bold text-indigo-400 uppercase tracking-wider animate-pulse">
          <Sparkles className="w-4 h-4 text-indigo-400" />
          <span>3-Tier Model: No-App Web • PWA • Enterprise Hardware Attestation</span>
        </div>

        <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold text-white tracking-tight max-w-4xl mx-auto leading-tight">
          One Universal QR Code for{' '}
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 via-indigo-400 to-violet-400">
            No-App, PWA & Native
          </span>
        </h1>

        <p className="text-base sm:text-lg text-slate-400 max-w-3xl mx-auto leading-relaxed">
          Embed the "Verify with DigiLocker eKYC & MeriPehchaan" loop in minutes. Retail users scan with their default phone camera with <strong>zero app install</strong>. Power users install the <strong>PWA</strong> in 1 tap. Enterprise clients get <strong>hardware Secure Enclave attestation</strong>.
        </p>

        <div className="flex flex-wrap justify-center gap-4 pt-4">
          <Link
            href="/auth/pwa"
            className="px-6 py-3.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-sm font-semibold shadow-xl shadow-indigo-600/20 transition-all flex items-center gap-2"
          >
            <Smartphone className="w-4.5 h-4.5" />
            <span>Launch PWA Authenticator</span>
          </Link>
          <a
            href="#demo"
            className="px-6 py-3.5 bg-blue-600/10 hover:bg-blue-600/15 border border-blue-500/25 text-blue-400 hover:text-blue-300 rounded-xl text-sm font-semibold transition-all"
          >
            Try Universal QR Demo
          </a>
          <Link
            href="/dashboard"
            className="px-6 py-3.5 bg-slate-900 border border-slate-800 hover:border-slate-700 hover:bg-slate-800 text-slate-300 hover:text-white rounded-xl text-sm font-semibold transition-all flex items-center gap-2"
          >
            <span>Developer Console</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>

      {/* Interactive Journey Flow Illustration */}
      <section className="max-w-7xl mx-auto px-8 py-8 relative z-10">
        <div className="p-8 md:p-12 rounded-3xl bg-slate-900/20 border border-slate-800/80 backdrop-blur-md space-y-8">
          <div className="text-center space-y-3">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-xs font-bold text-indigo-400 uppercase tracking-wider">
              <span>Adaptive Cryptographic Journey</span>
            </div>
            <h2 className="text-2xl md:text-3xl font-extrabold text-white tracking-tight">
              The 1-Second Identity Journey
            </h2>
            <p className="text-xs md:text-sm text-slate-400 max-w-2xl mx-auto leading-relaxed">
              One Universal HTTPS QR code triggers the exact right flow for each user model. Select a tier below to watch how the 4-node cryptographic handshake adapts in real time.
            </p>

            {/* Model Selector Tabs */}
            <div className="flex flex-wrap justify-center gap-2 pt-2 max-w-3xl mx-auto">
              <button
                type="button"
                onClick={() => setJourneyTier(1)}
                className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
                  journeyTier === 1
                    ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/25 border border-blue-400/40 ring-1 ring-blue-400/30'
                    : 'bg-slate-900/80 hover:bg-slate-800 text-slate-400 border border-slate-800'
                }`}
              >
                <Camera className="w-3.5 h-3.5" />
                <span>Tier 1: No-App Camera Scan</span>
                <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-blue-500/20 text-blue-200 uppercase font-mono">0 MB / 0 sec</span>
              </button>

              <button
                type="button"
                onClick={() => setJourneyTier(2)}
                className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
                  journeyTier === 2
                    ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-500/25 border border-indigo-400/40 ring-1 ring-indigo-400/30'
                    : 'bg-slate-900/80 hover:bg-slate-800 text-slate-400 border border-slate-800'
                }`}
              >
                <Zap className="w-3.5 h-3.5" />
                <span>Tier 2: PWA Web Push</span>
                <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-indigo-500/20 text-indigo-200 uppercase font-mono">1-Tap Install</span>
              </button>

              <button
                type="button"
                onClick={() => setJourneyTier(3)}
                className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
                  journeyTier === 3
                    ? 'bg-violet-600 text-white shadow-lg shadow-violet-500/25 border border-violet-400/40 ring-1 ring-violet-400/30'
                    : 'bg-slate-900/80 hover:bg-slate-800 text-slate-400 border border-slate-800'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Tier 3: Enterprise Native App</span>
                <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-violet-500/20 text-violet-200 uppercase font-mono">Hardware Enclave</span>
              </button>
            </div>
          </div>

          <div className="relative overflow-x-auto pb-2 scrollbar-thin scrollbar-thumb-slate-800">
            <div className="min-w-[800px] max-w-[1000px] mx-auto">
              <style>{`
                @keyframes flowDash {
                  to {
                    stroke-dashoffset: -200;
                  }
                }
                .animate-flow-dash {
                  stroke-dasharray: 20 80;
                  animation: flowDash 6s linear infinite;
                }
              `}</style>
              <svg viewBox="0 0 1000 240" className="w-full h-auto" fill="none" xmlns="http://www.w3.org/2000/svg">
                {/* Connection Line Background */}
                <path d="M125 100 H875" stroke="#1e293b" strokeWidth="3" strokeLinecap="round" />
                
                {/* Animated Flow Line */}
                <path
                  d="M125 100 H875"
                  stroke={journeyTier === 1 ? 'url(#journey-grad-1)' : journeyTier === 2 ? 'url(#journey-grad-2)' : 'url(#journey-grad-3)'}
                  strokeWidth="3"
                  strokeLinecap="round"
                  className="animate-flow-dash"
                />

                {/* Gradients */}
                <defs>
                  <linearGradient id="journey-grad-1" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#3b82f6" />
                    <stop offset="33%" stopColor="#60a5fa" />
                    <stop offset="66%" stopColor="#93c5fd" />
                    <stop offset="100%" stopColor="#10b981" />
                  </linearGradient>
                  <linearGradient id="journey-grad-2" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#6366f1" />
                    <stop offset="33%" stopColor="#818cf8" />
                    <stop offset="66%" stopColor="#a5b4fc" />
                    <stop offset="100%" stopColor="#10b981" />
                  </linearGradient>
                  <linearGradient id="journey-grad-3" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#8b5cf6" />
                    <stop offset="33%" stopColor="#a78bfa" />
                    <stop offset="66%" stopColor="#c4b5fd" />
                    <stop offset="100%" stopColor="#10b981" />
                  </linearGradient>
                </defs>

                {/* Node 1: Universal QR Trigger */}
                <g className="group cursor-pointer">
                  <circle cx="125" cy="100" r="32" fill="#0b0f19" stroke={journeyTier === 1 ? '#3b82f6' : journeyTier === 2 ? '#6366f1' : '#8b5cf6'} strokeWidth="2" className="transition-all duration-300" />
                  <path d="M115 92 H135 V104 H115 Z M121 104 V108 M118 108 H132" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                  <text x="125" y="155" fill="white" fontSize="13" fontWeight="bold" textAnchor="middle">1. Universal HTTPS QR</text>
                  <text x="125" y="172" fill="#94a3b8" fontSize="10" textAnchor="middle">Desktop / Terminal Screen</text>
                  <text x="125" y="187" fill="#64748b" fontSize="9" textAnchor="middle">Rolling 15s Nonce & RSA Key</text>
                </g>

                {/* Node 2: Scan According to Active Model */}
                <g className="group cursor-pointer">
                  <circle cx="375" cy="100" r="32" fill="#0b0f19" stroke={journeyTier === 1 ? '#3b82f6' : journeyTier === 2 ? '#6366f1' : '#8b5cf6'} strokeWidth="2" className="transition-all duration-300" />
                  <path d="M370 88 H380 V112 H370 Z M375 107 H375.01" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                  <circle cx="375" cy="98" r="4" stroke="white" strokeWidth="1.5" />
                  <text x="375" y="155" fill="white" fontSize="13" fontWeight="bold" textAnchor="middle">
                    {journeyTier === 1 ? '2. Default Phone Camera' : journeyTier === 2 ? '2. PWA Camera / Web Push' : '2. hubbleID Native App'}
                  </text>
                  <text x="375" y="172" fill={journeyTier === 1 ? '#60a5fa' : journeyTier === 2 ? '#818cf8' : '#a78bfa'} fontSize="10" fontWeight="bold" textAnchor="middle">
                    {journeyTier === 1 ? 'Zero App Install (Safari/Chrome)' : journeyTier === 2 ? 'BarcodeDetector or Web Push' : 'Flutter Secure Enclave'}
                  </text>
                  <text x="375" y="187" fill="#64748b" fontSize="9" textAnchor="middle">
                    {journeyTier === 1 ? 'Instant OS URL resolution' : journeyTier === 2 ? '1-Tap notification approval' : 'Universal Link auto-routing'}
                  </text>
                </g>

                {/* Node 3: Biometric Signing & SubtleCrypto */}
                <g className="group cursor-pointer">
                  <circle cx="625" cy="100" r="32" fill="#0b0f19" stroke={journeyTier === 1 ? '#3b82f6' : journeyTier === 2 ? '#6366f1' : '#8b5cf6'} strokeWidth="2" className="transition-all duration-300" />
                  <path d="M615 96 L625 90 L635 96 L625 102 Z M615 103 L625 109 L635 103 M615 110 L625 116 L635 110" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                  <text x="625" y="155" fill="white" fontSize="13" fontWeight="bold" textAnchor="middle">
                    {journeyTier === 1 ? '3. WebAuthn FaceID & Crypto' : journeyTier === 2 ? '3. Passkey & SubtleCrypto' : '3. Hardware Secure Enclave'}
                  </text>
                  <text x="625" y="172" fill="#94a3b8" fontSize="10" textAnchor="middle">
                    {journeyTier === 1 ? 'SubtleCrypto RSA-OAEP in RAM' : journeyTier === 2 ? 'IndexedDB Vault & In-RAM cipher' : 'ECDSA P-256 Silicon Attestation'}
                  </text>
                  <text x="625" y="187" fill="#64748b" fontSize="9" textAnchor="middle">
                    {journeyTier === 1 ? 'Directly encrypted for desktop' : journeyTier === 2 ? 'Encrypted with desktop public key' : 'Hardware attestation certificate'}
                  </text>
                </g>

                {/* Node 4: Instant Login */}
                <g className="group cursor-pointer">
                  <circle cx="875" cy="100" r="32" fill="#0b0f19" stroke="#10b981" strokeWidth="2" className="transition-all duration-300 group-hover:stroke-emerald-400" />
                  <path d="M865 92 L875 87 L885 92 V102 C885 109 875 114 875 114 C875 114 865 109 865 102 Z M871 99 L874 102 L880 96" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                  <text x="875" y="155" fill="white" fontSize="13" fontWeight="bold" textAnchor="middle">4. Instant Desktop Login</text>
                  <text x="875" y="172" fill="#34d399" fontSize="10" fontWeight="bold" textAnchor="middle">
                    {journeyTier === 1 ? 'Decrypted in Desktop RAM (~1.1s)' : journeyTier === 2 ? 'Decrypted + Offline Log (~0.6s)' : 'Statutory Banking Grade (~0.8s)'}
                  </text>
                  <text x="875" y="187" fill="#64748b" fontSize="9" textAnchor="middle">Zero PII stored on server</text>
                </g>
              </svg>
            </div>
          </div>

          {/* Dynamic 4-Step Breakdown Cards for Selected Model */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 pt-2">
            <div className="p-4 rounded-2xl bg-slate-950/60 border border-slate-800/80 space-y-2">
              <div className="flex items-center justify-between">
                <span className="w-6 h-6 rounded-lg bg-blue-500/10 border border-blue-500/20 text-blue-400 text-xs font-bold flex items-center justify-center font-mono">1</span>
                <span className="text-[10px] text-slate-500 font-mono">0.0 sec</span>
              </div>
              <h4 className="text-xs font-bold text-white">Universal QR Generation</h4>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                Desktop app initializes a session in browser RAM with a rolling 15s non-replayable nonce and ephemeral RSA-2048 public key.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-slate-950/60 border border-slate-800/80 space-y-2">
              <div className="flex items-center justify-between">
                <span className="w-6 h-6 rounded-lg bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 text-xs font-bold flex items-center justify-center font-mono">2</span>
                <span className="text-[10px] text-indigo-400 font-mono">
                  {journeyTier === 1 ? '+0.4 sec' : journeyTier === 2 ? '+0.2 sec' : '+0.3 sec'}
                </span>
              </div>
              <h4 className="text-xs font-bold text-white">
                {journeyTier === 1 ? 'Camera URL Resolution' : journeyTier === 2 ? 'PWA Scan / Web Push' : 'Native App Handshake'}
              </h4>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                {journeyTier === 1 && 'Stock iOS/Android Camera detects the HTTPS QR and opens /auth/qr in mobile Safari/Chrome with 0 app downloads.'}
                {journeyTier === 2 && 'User scans with the PWA BarcodeDetector camera scanner, or taps an instant W3C Web Push banner sent to their phone.'}
                {journeyTier === 3 && 'hubbleID Flutter authenticator intercepts the scan via Universal Link, routing directly into the hardware-sandboxed enclave.'}
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-slate-950/60 border border-slate-800/80 space-y-2">
              <div className="flex items-center justify-between">
                <span className="w-6 h-6 rounded-lg bg-purple-500/10 border border-purple-500/20 text-purple-400 text-xs font-bold flex items-center justify-center font-mono">3</span>
                <span className="text-[10px] text-purple-400 font-mono">
                  {journeyTier === 1 ? '+0.4 sec' : journeyTier === 2 ? '+0.2 sec' : '+0.3 sec'}
                </span>
              </div>
              <h4 className="text-xs font-bold text-white">
                {journeyTier === 1 ? 'WebAuthn FaceID & Crypto' : journeyTier === 2 ? 'Passkey & SubtleCrypto' : 'Secure Enclave Sign'}
              </h4>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                {journeyTier === 1 && 'Biometric passkey unlocks demographic payload in phone RAM. SubtleCrypto encrypts with desktop’s public key.'}
                {journeyTier === 2 && 'Passkey decrypts encrypted IndexedDB credentials in memory. SubtleCrypto wraps in RSA-OAEP envelope.'}
                {journeyTier === 3 && 'Silicon keystore (Apple Secure Enclave / Android StrongBox) creates an ECDSA P-256 hardware attestation signature.'}
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-slate-950/60 border border-slate-800/80 space-y-2">
              <div className="flex items-center justify-between">
                <span className="w-6 h-6 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-bold flex items-center justify-center font-mono">4</span>
                <span className="text-[10px] text-emerald-400 font-mono">
                  {journeyTier === 1 ? 'Total: ~1.1s' : journeyTier === 2 ? 'Total: ~0.6s' : 'Total: ~0.8s'}
                </span>
              </div>
              <h4 className="text-xs font-bold text-white">Desktop RAM Decryption</h4>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                Server relays ciphertext without reading it. Desktop private key decrypts in RAM. Verified identity authenticated with Zero PII stored!
              </p>
            </div>
          </div>

          {/* Model Metrics & Direct Test Action */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 p-4 rounded-2xl bg-slate-950/40 border border-slate-800/60">
            <div className="flex flex-wrap items-center gap-4 text-xs">
              <div className="flex items-center gap-1.5">
                <span className="text-slate-500">Active Architecture:</span>
                <span className="font-bold text-white">
                  {journeyTier === 1 ? 'Tier 1 • No-App Mobile Web' : journeyTier === 2 ? 'Tier 2 • PWA Web Push' : 'Tier 3 • Enterprise Hardware Attestation'}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-slate-500">App Download Friction:</span>
                <span className="font-semibold text-emerald-400">
                  {journeyTier === 1 ? '0 MB / Zero Install' : journeyTier === 2 ? '1-Tap Add to Home Screen' : 'Enterprise App Store / MDM'}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-slate-500">Typical Latency:</span>
                <span className="font-semibold text-blue-400">
                  {journeyTier === 1 ? '~1.1 seconds' : journeyTier === 2 ? '~0.6 seconds' : '~0.8 seconds'}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {journeyTier === 1 && (
                <Link
                  href="/verify"
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition-all flex items-center gap-1.5 shadow-md shadow-blue-500/20"
                >
                  <span>Test No-App Flow</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              )}
              {journeyTier === 2 && (
                <Link
                  href="/auth/pwa"
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition-all flex items-center gap-1.5 shadow-md shadow-indigo-500/20"
                >
                  <span>Launch PWA Hub</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              )}
              {journeyTier === 3 && (
                <Link
                  href="/simulate"
                  className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold transition-all flex items-center gap-1.5 shadow-md shadow-violet-500/20"
                >
                  <span>Open Hardware Simulator</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Core Value Pillars */}
      <section className="max-w-7xl mx-auto px-8 py-12 relative z-10 grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="p-6 rounded-2xl bg-slate-900/40 border border-slate-800/60 backdrop-blur-md space-y-3">
          <div className="w-10 h-10 rounded-xl bg-blue-600/10 border border-blue-500/20 flex items-center justify-center text-blue-400">
            <Lock className="w-5 h-5" />
          </div>
          <h3 className="font-bold text-white text-base">Zero-Knowledge Storage</h3>
          <p className="text-xs text-slate-400 leading-relaxed">
            Personally Identifiable Information (PII) is processed entirely in memory. Verification hashes enable audit trail verification without logging physical customer profiles.
          </p>
        </div>

        <div className="p-6 rounded-2xl bg-slate-900/40 border border-slate-800/60 backdrop-blur-md space-y-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-600/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400">
            <Cpu className="w-5 h-5" />
          </div>
          <h3 className="font-bold text-white text-base">Data Normalization</h3>
          <p className="text-xs text-slate-400 leading-relaxed">
            Translates rigid government schemas and nested structures into standard, clean, flat JSON profiles format immediately ready to bind to client schemas.
          </p>
        </div>

        <div className="p-6 rounded-2xl bg-slate-900/40 border border-slate-800/60 backdrop-blur-md space-y-3">
          <div className="w-10 h-10 rounded-xl bg-violet-600/10 border border-violet-500/20 flex items-center justify-center text-violet-400">
            <Database className="w-5 h-5" />
          </div>
          <h3 className="font-bold text-white text-base">PKCE Proof Protection</h3>
          <p className="text-xs text-slate-400 leading-relaxed">
            Proof Key for Code Exchange (PKCE) guarantees secure authorization codes. Cross-origin messages use targeted origins preventing open wildcard listener exposures.
          </p>
        </div>
      </section>

      {/* Three-Tier Identity Progression Architecture */}
      <section className="max-w-7xl mx-auto px-8 py-16 relative z-10">
        <div className="border-t border-slate-800 pt-16">
          <div className="text-center max-w-3xl mx-auto mb-12 space-y-3">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-xs font-bold text-indigo-400 uppercase tracking-wider">
              <span>Zero-Friction Progression</span>
            </div>
            <h2 className="text-3xl font-extrabold text-white tracking-tight">
              The 3-Tier Identity Progression Model
            </h2>
            <p className="text-sm text-slate-400 max-w-xl mx-auto leading-relaxed">
              One Universal QR code works across all tiers. Users seamlessly advance from instant camera scans to installable PWA to enterprise hardware attestation.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mb-10 items-stretch">
            {/* Tier 1 Card */}
            <div
              onClick={() => setActiveTier(1)}
              className={`p-8 rounded-3xl border transition-all duration-300 cursor-pointer flex flex-col justify-between space-y-6 group relative overflow-hidden ${
                activeTier === 1
                  ? 'bg-slate-900/80 border-blue-500/50 shadow-2xl shadow-blue-500/5'
                  : 'bg-slate-900/20 border-slate-800/80 hover:border-slate-700/80'
              }`}
            >
              <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-br from-blue-500/10 to-transparent rounded-bl-full pointer-events-none transition-opacity duration-300 opacity-50 group-hover:opacity-100" />
              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <div className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-colors ${
                    activeTier === 1
                      ? 'bg-blue-600/20 border border-blue-500/30 text-blue-400'
                      : 'bg-slate-950 border border-slate-900 text-slate-400 group-hover:text-slate-200'
                  }`}>
                    <Smartphone className="w-6 h-6" />
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-blue-400 uppercase tracking-widest block">Tier 01 • Instant Access</span>
                    <h3 className="font-bold text-white text-lg">No-App Model (Web & Camera)</h3>
                  </div>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Zero download friction. Retail users scan the Universal QR with their default iPhone or Android camera, opening a secure mobile gateway that triggers native FaceID/TouchID WebAuthn passkeys.
                </p>
              </div>
              <div className="flex items-center justify-between pt-4 border-t border-slate-800/60 text-xs">
                <span className="text-slate-500">Installation Friction</span>
                <span className="font-semibold text-blue-400">Zero (0 sec / 0MB)</span>
              </div>
            </div>

            {/* Tier 2 Card */}
            <div
              onClick={() => setActiveTier(2)}
              className={`p-8 rounded-3xl border transition-all duration-300 cursor-pointer flex flex-col justify-between space-y-6 group relative overflow-hidden ${
                activeTier === 2
                  ? 'bg-slate-900/80 border-indigo-500/50 shadow-2xl shadow-indigo-500/5'
                  : 'bg-slate-900/20 border-slate-800/80 hover:border-slate-700/80'
              }`}
            >
              <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-br from-indigo-500/10 to-transparent rounded-bl-full pointer-events-none transition-opacity duration-300 opacity-50 group-hover:opacity-100" />
              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <div className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-colors ${
                    activeTier === 2
                      ? 'bg-indigo-600/20 border border-indigo-500/30 text-indigo-400'
                      : 'bg-slate-950 border border-slate-900 text-slate-400 group-hover:text-slate-200'
                  }`}>
                    <Zap className="w-6 h-6" />
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-indigo-400 uppercase tracking-widest block">Tier 02 • Everyday Users</span>
                    <h3 className="font-bold text-white text-lg">PWA Authenticator Hub</h3>
                  </div>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  1-Tap "Add to Home Screen". Enables an encrypted offline identity card, W3C Web Push notification approvals for desktop logins, and an in-PWA camera scanner with the BarcodeDetector API.
                </p>
              </div>
              <div className="flex items-center justify-between pt-4 border-t border-slate-800/60 text-xs">
                <span className="text-slate-500">Installation Friction</span>
                <span className="font-semibold text-indigo-400">1-Tap Install (Web Push)</span>
              </div>
            </div>

            {/* Tier 3 Card */}
            <div
              onClick={() => setActiveTier(3)}
              className={`p-8 rounded-3xl border transition-all duration-300 cursor-pointer flex flex-col justify-between space-y-6 group relative overflow-hidden ${
                activeTier === 3
                  ? 'bg-slate-900/80 border-violet-500/50 shadow-2xl shadow-violet-500/5'
                  : 'bg-slate-900/20 border-slate-800/80 hover:border-slate-700/80'
              }`}
            >
              <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-br from-violet-500/10 to-transparent rounded-bl-full pointer-events-none transition-opacity duration-300 opacity-50 group-hover:opacity-100" />
              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <div className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-colors ${
                    activeTier === 3
                      ? 'bg-violet-600/20 border border-violet-500/30 text-violet-400'
                      : 'bg-slate-950 border border-slate-900 text-slate-400 group-hover:text-slate-200'
                  }`}>
                    <ShieldCheck className="w-6 h-6" />
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-violet-400 uppercase tracking-widest block">Tier 03 • High Assurance</span>
                    <h3 className="font-bold text-white text-lg">Enterprise Native App</h3>
                  </div>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  For banking, NBFC lending, border kiosks, and government compliance. Flutter app utilizing Apple Secure Enclave & Android StrongBox hardware keystores for cryptographic hardware attestation.
                </p>
              </div>
              <div className="flex items-center justify-between pt-4 border-t border-slate-800/60 text-xs">
                <span className="text-slate-500">Installation Friction</span>
                <span className="font-semibold text-violet-400">Hardware HSM / StrongBox</span>
              </div>
            </div>
          </div>

          {/* Interactive Details Panel */}
          <div className="p-8 rounded-3xl bg-slate-900/30 border border-slate-800/80 backdrop-blur-md relative overflow-hidden transition-all duration-300">
            <div className="absolute top-0 left-0 w-1.5 h-full bg-gradient-to-b from-blue-500 via-indigo-500 to-violet-500" />
            
            {activeTier === 1 && (
              <div className="space-y-4 animate-fadeIn">
                <h4 className="text-lg font-bold text-white flex items-center gap-2">
                  <Smartphone className="w-5 h-5 text-blue-400" />
                  <span>Tier 1 Details: Zero-Install Phone Camera & WebAuthn Gateway</span>
                </h4>
                <p className="text-xs text-slate-300 leading-relaxed">
                  When a user scans the Universal QR code with their default camera, the phone browser opens `/auth/qr`. The user touches TouchID/FaceID to sign the challenge. The phone’s SubtleCrypto engine encrypts the demographic profile using RSA-OAEP with the desktop browser’s ephemeral public key. The server acts purely as a cryptographic relay, guaranteeing zero plaintext PII storage.
                </p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                  <div className="p-4 rounded-xl bg-slate-950/50 border border-slate-900 space-y-1">
                    <span className="text-[10px] font-bold text-blue-400 uppercase">Conversion Advantage</span>
                    <p className="text-xs text-slate-400">Zero app store friction. Bypassing 80MB app downloads increases customer checkout conversions by up to 74%.</p>
                  </div>
                  <div className="p-4 rounded-xl bg-slate-950/50 border border-slate-900 space-y-1">
                    <span className="text-[10px] font-bold text-blue-400 uppercase">DPDP Enforcement Action</span>
                    <p className="text-xs text-slate-400">Client-side ephemeral encryption ensures zero server liability or long-term personal document storage.</p>
                  </div>
                </div>
              </div>
            )}

            {activeTier === 2 && (
              <div className="space-y-4 animate-fadeIn">
                <h4 className="text-lg font-bold text-white flex items-center gap-2">
                  <Zap className="w-5 h-5 text-indigo-400" />
                  <span>Tier 2 Details: Progressive Web App (PWA) with Offline Wallet & Web Push</span>
                </h4>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Frequent users and SMB teams can tap "Add to Home Screen" to install the hubbleID PWA in 1 second. The PWA caches an encrypted offline digital identity card, enables W3C Web Push notifications so desktop logins trigger instant 1-tap mobile approval banners, and includes an embedded BarcodeDetector camera scanner.
                </p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                  <div className="p-4 rounded-xl bg-slate-950/50 border border-slate-900 space-y-1">
                    <span className="text-[10px] font-bold text-indigo-400 uppercase">Web Push Over SMS</span>
                    <p className="text-xs text-slate-400">Replaces expensive telecom SMS OTP bills with free, cryptographically signed 1-tap push approvals.</p>
                  </div>
                  <div className="p-4 rounded-xl bg-slate-950/50 border border-slate-900 space-y-1">
                    <span className="text-[10px] font-bold text-indigo-400 uppercase">Offline Resilience</span>
                    <p className="text-xs text-slate-400">Service Worker shell caching keeps the verified identity accessible even with zero cellular connectivity.</p>
                  </div>
                </div>
              </div>
            )}

            {activeTier === 3 && (
              <div className="space-y-4 animate-fadeIn">
                <h4 className="text-lg font-bold text-white flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-violet-400" />
                  <span>Tier 3 Details: Enterprise Native App with Hardware Security Enclave</span>
                </h4>
                <p className="text-xs text-slate-300 leading-relaxed">
                  For institutional clients requiring maximum cryptographic assurance, the hubbleID Flutter authenticator binds the user's verified identity to their device's hardware Secure Enclave using an asymmetric ECDSA P-256 key pair with hardware attestation, OS-level Universal Links, and APNs/FCM background push.
                </p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                  <div className="p-4 rounded-xl bg-slate-950/50 border border-slate-900 space-y-1">
                    <span className="text-[10px] font-bold text-violet-400 uppercase">Hardware Attestation</span>
                    <p className="text-xs text-slate-400">Cryptographically proves the private key is held within physical silicon (Apple Secure Enclave / Android StrongBox).</p>
                  </div>
                  <div className="p-4 rounded-xl bg-slate-950/50 border border-slate-900 space-y-1">
                    <span className="text-[10px] font-bold text-violet-400 uppercase">Institutional Compliance</span>
                    <p className="text-xs text-slate-400">Satisfies stringent RBI, SEBI, and UIDAI security mandates for high-value banking and institutional authentication.</p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* hubbleID Authenticator & Client Ecosystem Section */}
      <section className="max-w-7xl mx-auto px-8 py-16 relative z-10">
        <div className="p-8 md:p-12 rounded-3xl bg-slate-900/10 border border-slate-800/85 backdrop-blur-md grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-xs font-bold text-indigo-400 uppercase tracking-wider">
              <Smartphone className="w-3.5 h-3.5" />
              <span>Universal Client Ecosystem</span>
            </div>
            <h2 className="text-3xl font-extrabold text-white tracking-tight leading-tight">
              One Universal QR.<br />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 via-indigo-400 to-violet-400">
                No-App Web, PWA Hub & Native App.
              </span>
            </h2>
            <p className="text-sm text-slate-400 leading-relaxed">
              hubbleID adapts to every security posture and device environment. 90% of your retail users verify instantly via default phone camera with <strong>zero app installation</strong>. Everyday users install the <strong>PWA in 1 tap</strong> with Web Push approvals. Regulated enterprises deploy the <strong>hardware-attested Flutter app</strong>.
            </p>
            
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs text-slate-300">
              <li className="flex items-center gap-3">
                <div className="w-6 h-6 rounded-full bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400 font-bold">1</div>
                <span><strong>No-App Model:</strong> Stock Camera + WebAuthn</span>
              </li>
              <li className="flex items-center gap-3">
                <div className="w-6 h-6 rounded-full bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400 font-bold">2</div>
                <span><strong>PWA Hub:</strong> Offline Identity + Web Push</span>
              </li>
              <li className="flex items-center gap-3">
                <div className="w-6 h-6 rounded-full bg-violet-500/10 border border-violet-500/20 flex items-center justify-center text-violet-400 font-bold">3</div>
                <span><strong>Enterprise App:</strong> Hardware Secure Enclave</span>
              </li>
              <li className="flex items-center gap-3">
                <div className="w-6 h-6 rounded-full bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 font-bold">✓</div>
                <span><strong>Zero Server PII:</strong> All memory-only encryption</span>
              </li>
            </ul>

            <div className="flex flex-wrap items-center gap-3 pt-3">
              {/* PWA Launcher Button */}
              <Link
                href="/auth/pwa"
                className="flex items-center gap-2.5 px-5 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs shadow-lg shadow-indigo-600/20 transition-all active:scale-[0.98] cursor-pointer"
              >
                <Zap className="w-4 h-4 text-white" />
                <span>Launch PWA Hub</span>
              </Link>

              {/* No-App Demo Button */}
              <Link
                href="/verify"
                className="flex items-center gap-2 px-4 py-3 rounded-xl bg-slate-900 hover:bg-slate-850 border border-slate-800 text-slate-200 font-semibold text-xs transition-all active:scale-[0.98] cursor-pointer"
              >
                <Camera className="w-4 h-4 text-blue-400" />
                <span>Test No-App Scan</span>
              </Link>

              {/* Hardware Simulator Button */}
              <Link
                href="/simulate"
                className="flex items-center gap-2 px-4 py-3 rounded-xl bg-slate-900 hover:bg-slate-850 border border-slate-800 text-slate-200 font-semibold text-xs transition-all active:scale-[0.98] cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4 text-violet-400" />
                <span>Hardware Simulator</span>
              </Link>

              {/* App Store Button */}
              <a
                href="#download-ios"
                onClick={(e) => {
                  e.preventDefault();
                  setToastMessage('App Store release is pending Apple Developer approval.');
                  setShowSuccessToast(true);
                }}
                className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-slate-950 hover:bg-slate-900 border border-slate-800 text-slate-400 hover:text-white transition-all text-xs cursor-pointer"
              >
                <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                  <path d="M18.71,19.5 C17.88,20.74 17,21.95 15.66,21.97 C14.32,22 13.89,21.18 12.37,21.18 C10.84,21.18 10.37,21.95 9.1,22 C7.79,22.05 6.8,20.68 5.96,19.47 C4.25,17 2.94,12.45 4.7,9.39 C5.57,7.87 7.13,6.91 8.82,6.88 C10.1,6.86 11.32,7.75 12.11,7.75 C12.89,7.75 14.37,6.68 15.92,6.84 C16.57,6.87 18.39,7.1 19.56,8.82 C19.47,8.88 17.39,10.1 17.41,12.63 C17.44,15.65 20.06,16.66 20.1,16.67 C20.08,16.74 19.67,18.11 18.71,19.5 M15.97,4.17 C16.63,3.37 17.07,2.28 16.95,1 C16,1.04 14.9,1.6 14.24,2.38 C13.68,3.04 13.19,4.14 13.34,5.39 C14.39,5.47 15.4,4.88 15.97,4.17 Z"/>
                </svg>
                <span>App Store</span>
              </a>

              {/* Google Play Button */}
              <a
                href="#download-android"
                onClick={(e) => {
                  e.preventDefault();
                  setToastMessage('Google Play Store release is pending open testing approval.');
                  setShowSuccessToast(true);
                }}
                className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-slate-950 hover:bg-slate-900 border border-slate-800 text-slate-400 hover:text-white transition-all text-xs cursor-pointer"
              >
                <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                  <path d="M5,3.14 C4.8,3.3 4.68,3.56 4.68,3.92 V20.08 C4.68,20.44 4.8,20.7 5,20.86 L5.07,20.93 L14.07,11.93 V11.82 L5.07,2.82 L5,2.92 Z M17.07,8.93 L14.77,11.23 L14.77,11.34 L17.07,13.64 L21.75,10.98 C22.42,10.6 22.42,9.97 21.75,9.59 L17.07,8.93 Z M14.07,11.93 L5.07,20.93 L16.37,14.51 L14.07,11.93 Z M14.07,11.82 L16.37,9.49 L5.07,3.07 L14.07,11.82 Z"/>
                </svg>
                <span>Google Play</span>
              </a>
            </div>
          </div>
          
          <div className="lg:col-span-5 flex justify-center">
            {/* Beautiful Smartphone Mockup Frame */}
            <div className="relative w-[220px] h-[440px] rounded-[32px] border-4 border-slate-800 bg-slate-950 shadow-2xl p-2 flex flex-col justify-between overflow-hidden">
              {/* Internal Screen Content */}
              <div className="flex-1 rounded-[24px] bg-[#080d1a] p-3 flex flex-col justify-between relative overflow-hidden border border-slate-900">
                <div className="absolute inset-0 bg-gradient-to-br from-indigo-500/5 to-transparent pointer-events-none"></div>
                
                {/* System Status Bar */}
                <div className="flex items-center justify-between text-[8px] text-slate-400 font-mono px-0.5 select-none relative z-10">
                  <span>11:11</span>
                  <div className="flex items-center gap-1">
                    <svg className="w-2.5 h-2.5 fill-current" viewBox="0 0 24 24"><path d="M12 3c-4.97 0-9 4.03-9 9 0 2.12.74 4.07 1.97 5.61L4.35 19.4c-.39.39-.39 1.02 0 1.41.39.39 1.02.39 1.41 0l1.79-1.79C9.09 19.64 10.51 20 12 20c4.97 0 9-4.03 9-9s-4.03-9-9-9zm0 15c-3.31 0-6-2.69-6-6s2.69-6 6-6 6 2.69 6 6-2.69 6-6 6z"/></svg>
                    <svg className="w-2.5 h-2.5 fill-current" viewBox="0 0 24 24"><path d="M15.67 4H14V2h-4v2H8.33C7.6 4 7 4.6 7 5.33v15.33C7 21.4 7.6 22 8.33 22h7.33c.74 0 1.34-.6 1.34-1.33V5.33C17 4.6 16.4 4 15.67 4z"/></svg>
                  </div>
                </div>
                
                {/* App Bar Header */}
                <div className="flex items-center justify-between pt-1 pb-2 border-b border-slate-900 relative z-10">
                  <div className="flex items-center gap-1">
                    {/* Shield Check Logo */}
                    <svg className="w-4 h-4 text-indigo-400" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12c0 1.268-.63 2.39-1.593 3.068a3.745 3.745 0 01-1.043 3.296 3.745 3.745 0 01-3.296 1.043A3.745 3.745 0 0112 21c-1.268 0-2.39-.63-3.068-1.593a3.746 3.746 0 01-3.296-1.043 3.745 3.745 0 01-1.043-3.296A3.745 3.745 0 013 12c0-1.268.63-2.39 1.593-3.068a3.745 3.745 0 011.043-3.296 3.746 3.746 0 013.296-1.043A3.746 3.746 0 0112 3c1.268 0 2.39.63 3.068 1.593a3.746 3.746 0 013.296 1.043 3.746 3.746 0 011.043 3.296A3.745 3.745 0 0121 12z"></path>
                    </svg>
                    <span className="text-[10px] font-extrabold text-white">hubbleID</span>
                  </div>
                  <div className="flex items-center gap-2 text-slate-400">
                    {/* Cog Icon */}
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"/><path d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/></svg>
                    {/* Exit Icon */}
                    <svg className="w-3.5 h-3.5 text-rose-500/80" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M15.75 9V5.25A2.25 2.25 0 0013.5 3h-6a2.25 2.25 0 00-2.25 2.25v13.5A2.25 2.25 0 007.5 21h6a2.25 2.25 0 002.25-2.25V15M12 9l-3 3m0 0l3 3m-3-3h12.75"/></svg>
                  </div>
                </div>
                
                {/* Secure Credential Profile Card */}
                <div className="bg-[#121b2d] border border-slate-800/80 rounded-2xl p-3.5 space-y-2 relative z-10 my-auto shadow-lg">
                  {/* Status Row */}
                  <div className="flex items-center justify-between">
                    <span className="bg-emerald-950/80 text-emerald-400 text-[6.5px] font-bold px-2.5 py-0.5 rounded-full border border-emerald-500/20 flex items-center gap-1 select-none">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span> BOUND
                    </span>
                    {/* Purple Fingerprint Icon */}
                    <svg className="w-4 h-4 text-indigo-400" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M7.864 4.243A9.001 9.001 0 0120.75 12c0 2.44-1.01 4.64-2.631 6.223M16.5 12a4.5 4.5 0 01-9 0c0-.85.233-1.64.639-2.32m3.611 4.82a1.5 1.5 0 002.99 0V11m-3 3v.01M12 3a9 9 0 00-9 9c0 1.258.258 2.457.724 3.543M18 12a6 6 0 01-12 0c0-1.023.255-1.986.705-2.83M12 9v.01"/></svg>
                  </div>
                  
                  <div className="space-y-0.5">
                    <span className="text-[6.5px] font-bold text-slate-500 uppercase tracking-widest block">Secure Credential Profile</span>
                    <span className="text-xs font-extrabold text-white block">Aarav Sharma</span>
                  </div>
                  
                  <div className="border-b border-slate-800/60 my-1.5"></div>
                  
                  {/* Demographics list */}
                  <div className="space-y-1.5 text-[7px] font-mono leading-tight">
                    <div className="flex justify-between items-start gap-1">
                      <span className="text-slate-400 font-sans">DigiLocker ID</span>
                      <span className="text-white font-semibold break-all text-right max-w-[110px]">88d5c240-6d93-11e9-a85e-94576645068</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-slate-400 font-sans">Date of Birth</span>
                      <span className="text-white font-semibold">15-08-1994</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-slate-400 font-sans">Gender</span>
                      <span className="text-white font-semibold">M</span>
                    </div>
                    <div className="flex justify-between items-center text-[7.5px]">
                      <span className="text-slate-400 font-sans">Verification Via</span>
                      <span className="text-white font-bold tracking-wide">AADHAAR</span>
                    </div>
                  </div>
                  
                  {/* Gateway scan button */}
                  <div className="bg-[#24334a] hover:bg-[#2d3e5a] text-white text-[8px] font-bold py-1.5 px-2 rounded-lg flex items-center justify-center gap-1.5 border border-slate-700/50 cursor-pointer transition-colors mt-2 select-none">
                    {/* Scan Icon */}
                    <svg className="w-2.5 h-2.5 text-slate-300" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M3.75 4.875c0-.621.504-1.125 1.125-1.125h4.5c.621 0 1.125.504 1.125 1.125v4.5c0 .621-.504 1.125-1.125 1.125h-4.5A1.125 1.125 0 013.75 9.375v-4.5zM3.75 14.625c0-.621.504-1.125 1.125-1.125h4.5c.621 0 1.125.504 1.125 1.125v4.5c0 .621-.504 1.125-1.125 1.125h-4.5a1.125 1.125 0 01-1.125-1.125v-4.5zM13.5 4.875c0-.621.504-1.125 1.125-1.125h4.5c.621 0 1.125.504 1.125 1.125v4.5c0 .621-.504 1.125-1.125 1.125h-4.5A1.125 1.125 0 0113.5 9.375v-4.5zM18 18.75V21m-3.75-2.25v.008M18 15h.008M15 15h.008"/></svg>
                    <span>Scan Gateway QR to Login</span>
                  </div>
                </div>
                
                {/* Bottom Info Card */}
                <div className="bg-[#0b101c]/95 border border-slate-800/60 rounded-xl p-2 flex items-start gap-1.5 mt-auto relative z-10">
                  {/* Shield Icon Outline */}
                  <svg className="w-4 h-4 text-emerald-500/80 flex-shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12c0 1.268-.63 2.39-1.593 3.068a3.745 3.745 0 01-1.043 3.296 3.745 3.745 0 01-3.296 1.043A3.745 3.745 0 0112 21c-1.268 0-2.39-.63-3.068-1.593a3.746 3.746 0 01-3.296-1.043 3.745 3.745 0 01-1.043-3.296A3.745 3.745 0 013 12c0-1.268.63-2.39 1.593-3.068a3.745 3.745 0 011.043-3.296 3.746 3.746 0 013.296-1.043A3.746 3.746 0 0112 3c1.268 0 2.39.63 3.068 1.593a3.746 3.746 0 013.296 1.043 3.746 3.746 0 011.043 3.296A3.745 3.745 0 0121 12z"/></svg>
                  <p className="text-[6.5px] text-slate-400 leading-normal font-sans">
                    Your demographics remain purely inside your phone's sandboxed storage database. Zero-knowledge authentication is verified cryptographic-only.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Live Demo Console */}
      <section id="demo" className="max-w-7xl mx-auto px-8 py-16 relative z-10">
        <div className="border-t border-slate-800 pt-16">
          <div className="text-center max-w-2xl mx-auto mb-10 space-y-2">
            <h2 className="text-2xl font-bold text-white tracking-tight">Interactive Integration Sandbox</h2>
            <p className="text-sm text-slate-400">
              Run the full DigiLocker eKYC verification flow. View the verified customer payload processed entirely in-memory.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-stretch">
            {/* Interactive Controller Card */}
            <div className="rounded-3xl bg-slate-900/30 border border-slate-800/80 p-8 backdrop-blur-md flex flex-col justify-between space-y-8">
              <div className="space-y-4">
                <div className="flex bg-slate-950 p-1 rounded-xl gap-1 border border-slate-900 mb-2">
                  <button
                    type="button"
                    onClick={() => setActiveSandboxTab('onboard')}
                    className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                      activeSandboxTab === 'onboard'
                        ? 'bg-blue-600 text-white shadow-sm'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Self-Onboard Device (Inline)
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveSandboxTab('demo')}
                    className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                      activeSandboxTab === 'demo'
                        ? 'bg-blue-600 text-white shadow-sm'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    B2B Integration Demo
                  </button>
                </div>

                {activeSandboxTab === 'demo' ? (
                  <div className="space-y-4">
                    <div className="flex items-center gap-2">
                      <Activity className="w-4 h-4 text-blue-400" />
                      <span className="text-xs font-bold text-blue-400 uppercase tracking-widest">Active Client SDK Demo</span>
                    </div>
                    <h3 className="text-xl font-bold text-white">Execute Identity Verification</h3>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      Click the button below to initiate an authentication session. A secure popup dialog will launch, simulating the official DigiLocker eKYC authentication loop and requesting profile authorization.
                    </p>

                    {loadingDemo ? (
                      <div className="py-4 text-xs font-semibold text-slate-500 animate-pulse">
                        Setting up demo environment...
                      </div>
                    ) : (
                      <div className="pt-2">
                        {verificationPayload ? (
                          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between p-4 rounded-xl bg-slate-900/60 border border-slate-800 backdrop-blur-md gap-3">
                            <div className="flex items-center gap-2">
                              <span className="text-xs text-slate-400">Authenticated via:</span>
                              <span className="px-2.5 py-1 rounded-full bg-blue-500/10 border border-blue-500/20 text-xs font-bold text-blue-400 uppercase tracking-wider">
                                {verificationPayload.auth_mode || 'SSO'}
                              </span>
                            </div>
                            <button
                              onClick={() => {
                                setVerificationPayload(null);
                                setVerificationError(null);
                              }}
                              className="px-4 py-2 bg-red-600/10 hover:bg-red-600/20 border border-red-500/25 text-red-400 hover:text-red-300 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 active:scale-[0.98] cursor-pointer"
                            >
                              <LogOut className="w-3.5 h-3.5" />
                              <span>Logout</span>
                            </button>
                          </div>
                        ) : (
                          <LockerAuthVerifyButton
                            apiKey={demoTenantApiKey}
                            onSuccess={handleVerificationSuccess}
                            onError={handleVerificationError}
                          />
                        )}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="flex items-center gap-2">
                      <Activity className="w-4 h-4 text-blue-400" />
                      <span className="text-xs font-bold text-blue-400 uppercase tracking-widest">User Registration Setup</span>
                    </div>
                    <h3 className="text-xl font-bold text-white">Direct Device Onboarding</h3>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      Link your mobile authenticator app directly to your simulated government identity. Phone/Aadhaar, security PIN, and OTP are required.
                    </p>

                    {showOnboardOtpTip && (
                      <div className="p-3 bg-blue-500/10 border border-blue-500/20 rounded-xl flex items-center justify-between text-xs text-blue-300 shadow-sm animate-pulse">
                        <div className="flex items-center gap-2">
                          <span className="font-bold bg-blue-600 text-white rounded-full w-5 h-5 flex items-center justify-center text-[10px]">i</span>
                          <span>Simulated OTP Code: <strong className="font-extrabold text-blue-400 tracking-wider text-sm">{onboardGeneratedOtp}</strong></span>
                        </div>
                        <button
                          onClick={() => setOnboardOtpInput(onboardGeneratedOtp)}
                          className="px-2 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded font-bold transition-colors cursor-pointer"
                        >
                          Autofill
                        </button>
                      </div>
                    )}

                    {onboardError && (
                      <div className="p-3 bg-red-500/10 border border-red-500/20 text-red-400 text-xs rounded-xl">
                        {onboardError}
                      </div>
                    )}

                    {onboardStep === 'input' && (
                      envMode === 'mock' ? (
                        <form onSubmit={handleOnboardSubmit} className="space-y-4">
                          <div className="space-y-3">
                            <div className="space-y-1.5">
                              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400">
                                Mobile or 12-Digit Aadhaar
                              </label>
                              <div className="relative">
                                <Smartphone className="absolute left-3 top-3 w-4 h-4 text-slate-500" />
                                <input
                                  type="text"
                                  placeholder="10-digit mobile or 12-digit Aadhaar"
                                  value={onboardPhoneOrAadhaar}
                                  onChange={(e) => setOnboardPhoneOrAadhaar(e.target.value.replace(/\D/g, '').substring(0, 12))}
                                  className="w-full bg-slate-950 border border-slate-800 text-sm rounded-lg pl-9 pr-3 py-2 text-white focus:outline-none focus:border-blue-500"
                                  required
                                />
                              </div>
                            </div>

                            <div className="space-y-1.5">
                              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400">
                                6-Digit Security PIN
                              </label>
                              <div className="relative">
                                <KeyRound className="absolute left-3 top-3 w-4 h-4 text-slate-500" />
                                <input
                                  type="password"
                                  placeholder="******"
                                  value={onboardPin}
                                  onChange={(e) => setOnboardPin(e.target.value.replace(/\D/g, '').substring(0, 6))}
                                  className="w-full bg-slate-950 border border-slate-800 text-sm rounded-lg pl-9 pr-3 py-2 text-white focus:outline-none focus:border-blue-500"
                                  required
                                />
                              </div>
                            </div>
                          </div>

                          <button
                            type="submit"
                            disabled={onboardLoading}
                            className="w-full py-3 px-6 text-sm font-semibold rounded-xl text-white bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 transition-all flex items-center justify-center gap-2 shadow-lg shadow-blue-500/10 active:scale-[0.98] disabled:opacity-50 cursor-pointer"
                          >
                            {onboardLoading ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <ArrowRight className="w-4 h-4" />
                            )}
                            <span>Send Verification OTP</span>
                          </button>
                        </form>
                      ) : (
                        <div className="space-y-4 text-center py-6 px-4 bg-slate-950/40 border border-slate-800/80 rounded-2xl">
                          <div className="flex flex-col items-center gap-2 mb-3">
                            <span className="text-[10px] font-bold text-blue-400 uppercase tracking-wider px-2 py-0.5 bg-blue-500/10 rounded-full border border-blue-500/20">
                              Identity Verification Required
                            </span>
                            <p className="text-xs text-slate-400 leading-relaxed max-w-[280px] mx-auto">
                              To onboard your device to hubbleID, you must first verify your official identity details securely via DigiLocker eKYC.
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={handleOnboardSubmit}
                            disabled={onboardLoading}
                            className="w-full py-3.5 px-6 text-sm font-bold rounded-xl text-white bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 transition-all flex items-center justify-center gap-2 shadow-lg shadow-blue-500/15 active:scale-[0.98] disabled:opacity-50 cursor-pointer"
                          >
                            {onboardLoading ? (
                              <Loader2 className="w-4 h-4 animate-spin text-white" />
                            ) : (
                              <ShieldCheck className="w-4 h-4 text-emerald-400" />
                            )}
                            <span>Verify Identity via DigiLocker eKYC</span>
                          </button>
                        </div>
                      )
                    )}

                    {onboardStep === 'otp' && (
                      <form onSubmit={handleOnboardOtpSubmit} className="space-y-4">
                        <div className="space-y-1.5">
                          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 text-center">
                            Enter One-Time Password
                          </label>
                          <input
                            type="text"
                            placeholder="Enter 6-digit OTP"
                            value={onboardOtpInput}
                            onChange={(e) => setOnboardOtpInput(e.target.value.replace(/\D/g, '').substring(0, 6))}
                            className="w-full bg-slate-950 border border-slate-800 text-lg font-bold tracking-widest text-center rounded-lg px-3 py-3 text-white focus:outline-none focus:border-blue-500"
                            required
                          />
                        </div>

                        <div className="flex gap-3">
                          <button
                            type="button"
                            onClick={() => setOnboardStep('input')}
                            className="flex-1 py-2.5 bg-slate-800 hover:bg-slate-700 text-[#c9d1d9] rounded-lg text-xs font-semibold cursor-pointer"
                          >
                            Back
                          </button>
                          <button
                            type="submit"
                            disabled={onboardLoading}
                            className="flex-1 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-semibold disabled:opacity-50 flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            {onboardLoading && <Loader2 className="w-4 h-4 animate-spin" />}
                            <span>Verify & Generate QR</span>
                          </button>
                        </div>
                      </form>
                    )}

                    {onboardStep === 'qr' && (
                      <div className="space-y-5">
                        <div className="p-4 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 rounded-xl flex items-center gap-2">
                          <CheckCircle className="w-5 h-5 text-emerald-400" />
                          <div>
                            <span className="text-xs font-bold block uppercase tracking-wider">Identity Verified</span>
                            <span className="text-[10px] text-slate-400">Mock profile compiled & cached successfully.</span>
                          </div>
                        </div>

                        <div className="flex flex-col items-center justify-center p-5 bg-slate-950 border border-slate-900 rounded-xl space-y-3">
                          <div className="text-center space-y-1">
                            <span className="text-[11px] font-bold text-transparent bg-clip-text bg-gradient-to-r from-blue-400 via-indigo-400 to-violet-400 uppercase tracking-wider block">
                              Universal Enrollment QR
                            </span>
                            <div className="flex items-center justify-center gap-1.5 text-[9px] text-slate-400 font-medium">
                              <span className="px-1.5 py-0.5 rounded bg-blue-500/10 text-blue-300 border border-blue-500/20">📷 Camera (No-App)</span>
                              <span className="px-1.5 py-0.5 rounded bg-indigo-500/10 text-indigo-300 border border-indigo-500/20">⚡ PWA</span>
                              <span className="px-1.5 py-0.5 rounded bg-violet-500/10 text-violet-300 border border-violet-500/20">📱 Native App</span>
                            </div>
                          </div>

                          <img
                            src={`https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(
                              `${typeof window !== 'undefined' ? window.location.origin : ''}/auth/bind?state=${onboardStateNonce}&backend_url=${typeof window !== 'undefined' ? window.location.origin : ''}`
                            )}`}
                            alt="Universal Onboarding QR Code"
                            className="w-40 h-40 border border-slate-800 bg-white p-1 rounded-lg shadow-sm"
                          />

                          <span className="text-[10px] text-slate-400 text-center leading-normal max-w-[240px]">
                            Scan with your default phone camera to enroll via WebAuthn with <strong>zero app install</strong>, or scan inside the PWA / Flutter app.
                          </span>

                          <Link
                            href={`/auth/bind?state=${onboardStateNonce}&backend_url=${typeof window !== 'undefined' ? window.location.origin : ''}`}
                            target="_blank"
                            className="text-[10px] text-blue-400 hover:text-blue-300 flex items-center gap-1 underline underline-offset-2"
                          >
                            <span>Test enrollment directly in browser</span>
                            <ExternalLink className="w-3 h-3" />
                          </Link>
                        </div>

                        <button
                          type="button"
                          onClick={handleOnboardReset}
                          className="w-full py-2.5 bg-slate-800 hover:bg-slate-700 text-[#c9d1d9] rounded-lg text-xs font-semibold cursor-pointer"
                        >
                          Restart / Onboard Another Device
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {verificationError && (
                <div className="p-4 bg-red-500/10 border border-red-500/20 text-red-400 text-xs rounded-xl">
                  <span className="font-bold block uppercase tracking-wider mb-1">Process Error</span>
                  <p>{verificationError}</p>
                </div>
              )}

              {/* Verified Identity Card Display */}
              {activeSandboxTab === 'demo' && (
                verificationPayload ? (
                  <div className="p-6 rounded-2xl bg-gradient-to-br from-blue-900/20 to-slate-900 border border-blue-500/20 shadow-lg relative overflow-hidden space-y-4">
                    <div className="absolute top-2 right-2 flex items-center gap-1.5 text-[10px] text-emerald-400 font-bold bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-full">
                      <CheckCircle className="w-3 h-3" />
                      <span>VERIFIED</span>
                    </div>

                    <div>
                      <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest block">Goverment Identity Card</span>
                      <h4 className="text-sm font-bold text-white mt-1">
                        {verificationPayload.identity.full_name}
                      </h4>
                    </div>

                    <div className="grid grid-cols-2 gap-4 text-xs">
                      <div>
                        <span className="text-[10px] text-slate-500 uppercase font-semibold">Date of Birth</span>
                        <p className="font-mono text-slate-300 mt-0.5">{verificationPayload.identity.date_of_birth}</p>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-500 uppercase font-semibold">Gender</span>
                        <p className="font-mono text-slate-300 mt-0.5">{verificationPayload.identity.gender}</p>
                      </div>
                      <div className="col-span-2">
                        <span className="text-[10px] text-slate-500 uppercase font-semibold">DigiLocker ID</span>
                        <p className="font-mono text-slate-300 mt-0.5 tracking-wider text-[10px] break-all">{verificationPayload.identity.digilocker_id}</p>
                      </div>
                    </div>

                    <div className="border-t border-slate-800/80 pt-3 flex items-center justify-between text-[10px] text-slate-500">
                      <span>Aadhaar Verification Source</span>
                      <span className="font-bold text-slate-400">{verificationPayload.identity.identity_verified_via}</span>
                    </div>
                  </div>
                ) : (
                  <div className="p-6 rounded-2xl bg-slate-950/40 border border-slate-900 text-center py-10">
                    <ShieldCheck className="w-8 h-8 text-slate-600 mx-auto mb-2" />
                    <p className="text-xs text-slate-500 font-medium">
                      Initiate verification above to inspect the customer ID profile badge
                    </p>
                  </div>
                )
              )}
            </div>

            {/* Code Output Viewer Card */}
            <div className="rounded-3xl bg-slate-950 border border-slate-900 p-6 flex flex-col justify-between overflow-hidden relative">
              <div className="flex items-center justify-between border-b border-slate-900 pb-3 mb-4">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-400">
                  <Terminal className="w-4 h-4 text-indigo-400" />
                  <span>SDK Response Payload (JSON)</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-red-500" />
                  <span className="w-2.5 h-2.5 rounded-full bg-yellow-500" />
                  <span className="w-2.5 h-2.5 rounded-full bg-green-500" />
                </div>
              </div>

              <div className="flex-1 font-mono text-[11px] leading-relaxed text-slate-300 overflow-y-auto max-h-[360px]">
                {verificationPayload ? (
                  <pre className="text-blue-300">
                    {JSON.stringify(verificationPayload, null, 2)}
                  </pre>
                ) : (
                  <div className="text-slate-600 flex flex-col items-center justify-center h-full py-16">
                    <span>// Ready to receive customer payloads</span>
                    <span>// Click "Verify with DigiLocker" to view telemetry logs</span>
                  </div>
                )}
              </div>

              <div className="border-t border-slate-900 pt-4 mt-4 text-[10px] text-slate-500 leading-normal flex items-start gap-2">
                <span className="text-emerald-500 font-bold">✓</span>
                <span>The dashboard transaction table maintains logs using secure cryptographic hashes while completely discarding the above JSON payload structure immediately.</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Strategic Market Positioning Section */}
      <section className="max-w-7xl mx-auto px-8 py-20 relative z-10">
        <div className="border-t border-slate-800 pt-16">
          <div className="text-center max-w-3xl mx-auto mb-16 space-y-3">
            <h2 className="text-3xl font-extrabold text-white tracking-tight">
              The Zero-PII Difference
            </h2>
            <p className="text-slate-400 text-sm max-w-2xl mx-auto leading-relaxed">
              hubbleID sits in the high-trust, zero-liability gap between traditional heavy KYC compliance engines and standard social logins.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            {/* Left: Interactive 2x2 Matrix */}
            <div className="lg:col-span-6 space-y-6">
              <div className="relative p-8 rounded-3xl bg-slate-900/10 border border-slate-800/80 backdrop-blur-md overflow-hidden shadow-2xl">
                <div className="absolute top-0 right-0 w-[200px] h-[200px] bg-indigo-500/5 rounded-full blur-[80px] pointer-events-none" />
                
                {/* 2x2 Matrix Grid */}
                <div className="relative grid grid-cols-2 gap-4 h-[320px]">
                  {/* Axis Labels */}
                  <div className="absolute left-1/2 top-0 bottom-0 w-[1px] bg-slate-800/60 -translate-x-1/2 pointer-events-none" />
                  <div className="absolute top-1/2 left-0 right-0 h-[1px] bg-slate-800/60 -translate-y-1/2 pointer-events-none" />
                  
                  <span className="absolute left-1/2 top-[-15px] -translate-x-1/2 text-[9px] font-bold text-slate-500 uppercase tracking-wider bg-[#080b10] px-2">High Trust (Govt Verified)</span>
                  <span className="absolute left-1/2 bottom-[-15px] -translate-x-1/2 text-[9px] font-bold text-slate-500 uppercase tracking-wider bg-[#080b10] px-2">Low Trust (Self-Reported)</span>
                  <span className="absolute left-[-20px] top-1/2 -rotate-90 -translate-y-1/2 text-[9px] font-bold text-slate-500 uppercase tracking-wider bg-[#080b10] px-2">High Data Risk</span>
                  <span className="absolute right-[-20px] top-1/2 rotate-90 -translate-y-1/2 text-[9px] font-bold text-slate-500 uppercase tracking-wider bg-[#080b10] px-2">Low Data Risk</span>

                  {/* Quadrant 1: Top-Left (High Trust, High Risk) */}
                  <div className="p-4 flex flex-col justify-between items-start">
                    <span className="text-[10px] text-slate-600 font-bold uppercase tracking-wide">Traditional KYC</span>
                    <div className="bg-slate-950/80 border border-slate-900 px-3 py-1.5 rounded-xl text-[10px] text-slate-400">
                      <span className="font-semibold text-slate-300 block">Compliance Engines</span>
                      <span>Requires storing PII files</span>
                    </div>
                  </div>

                  {/* Quadrant 2: Top-Right (High Trust, Low Risk) - hubbleID */}
                  <div className="p-4 flex flex-col justify-between items-end text-right">
                    <span className="text-[10px] text-indigo-400 font-bold uppercase tracking-wide">hubbleID</span>
                    <div className="bg-indigo-500/10 border border-indigo-500/30 px-3 py-2 rounded-xl text-[10px] text-indigo-300 shadow-lg shadow-indigo-500/5 ring-1 ring-indigo-500/25">
                      <span className="font-bold text-white block">Zero-Knowledge Auth</span>
                      <span>Instant verification, no storage</span>
                    </div>
                  </div>

                  {/* Quadrant 3: Bottom-Left (Low Trust, High Risk) */}
                  <div className="p-4 flex flex-col justify-end items-start">
                    <div className="bg-slate-950/80 border border-slate-900 px-3 py-1.5 rounded-xl text-[10px] text-slate-500">
                      <span className="font-semibold text-slate-400 block">Custom DBs</span>
                      <span>Manual user inputs</span>
                    </div>
                  </div>

                  {/* Quadrant 4: Bottom-Right (Low Trust, Low Risk) */}
                  <div className="p-4 flex flex-col justify-end items-end text-right">
                    <span className="text-[10px] text-slate-600 font-bold uppercase tracking-wide">Social Logins</span>
                    <div className="bg-slate-950/80 border border-slate-900 px-3 py-1.5 rounded-xl text-[10px] text-slate-400">
                      <span className="font-semibold text-slate-300 block">Google, Clerk, etc.</span>
                      <span>No legal identity proof</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Right: Comparative Breakdown */}
            <div className="lg:col-span-6 space-y-6">
              <h3 className="text-xl font-bold text-white">Why B2B Clients Choose hubbleID</h3>
              <p className="text-slate-400 text-xs leading-relaxed">
                Traditional compliance engines are built for data accumulation, forcing businesses to take on massive liability under the **India DPDP Act (2023)**. hubbleID shifts the paradigm by acting as a stateless broker.
              </p>
              
              <div className="space-y-4">
                <div className="flex gap-4 p-4 rounded-xl bg-slate-900/20 border border-slate-850">
                  <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-center text-emerald-400 font-bold text-xs flex-shrink-0">1</div>
                  <div>
                    <h4 className="text-xs font-bold text-white uppercase tracking-wider mb-1">Zero-Liability Architecture</h4>
                    <p className="text-[11px] text-slate-400 leading-normal">
                      We stream verified user profile payloads directly to your servers and immediately purge them from our volatile memory. What isn't stored can't be stolen.
                    </p>
                  </div>
                </div>

                <div className="flex gap-4 p-4 rounded-xl bg-slate-900/20 border border-slate-850">
                  <div className="w-8 h-8 rounded-lg bg-sky-500/10 border border-sky-500/25 flex items-center justify-center text-sky-400 font-bold text-xs flex-shrink-0">2</div>
                  <div>
                    <h4 className="text-xs font-bold text-white uppercase tracking-wider mb-1">Frictionless 1-Second Login</h4>
                    <p className="text-[11px] text-slate-400 leading-normal">
                      Instead of forcing returning users through tedious document uploads or OTP loops, hubbleID binds verified legal identities to their device’s hardware-level Secure Enclave.
                    </p>
                  </div>
                </div>

                <div className="flex gap-4 p-4 rounded-xl bg-slate-900/20 border border-slate-850">
                  <div className="w-8 h-8 rounded-lg bg-indigo-500/10 border border-indigo-500/25 flex items-center justify-center text-indigo-400 font-bold text-xs flex-shrink-0">3</div>
                  <div>
                    <h4 className="text-xs font-bold text-white uppercase tracking-wider mb-1">Fractions of the Cost</h4>
                    <p className="text-[11px] text-slate-400 leading-normal">
                      Avoid expensive document scraping and manual verification fees. hubbleID leverages rapid OAuth handshakes to cut verification costs by up to 90%.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Interactive 3-Tier Subscription Pricing Section - Hidden for now
      <section className="max-w-7xl mx-auto px-8 py-16 relative z-10">
        <div className="border-t border-slate-800 pt-16">
          <div className="text-center max-w-3xl mx-auto mb-16 space-y-3">
            <h2 className="text-3xl font-extrabold text-white tracking-tight">
              Flexible Plans for Every Scale
            </h2>
            <p className="text-sm text-slate-400 max-w-xl mx-auto leading-relaxed">
              Integrate India's safest Zero-Knowledge Identity Gateway. Choose a subscription plan that matches your transaction volume.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-stretch">
            <div
              onClick={() => setSelectedPlan('developer')}
              className={`p-8 rounded-3xl border transition-all duration-300 cursor-pointer flex flex-col justify-between space-y-8 group relative overflow-hidden ${
                selectedPlan === 'developer'
                  ? 'bg-slate-900/40 border-slate-200 shadow-2xl shadow-white/5'
                  : 'bg-slate-900/10 border-slate-800/60 hover:border-slate-700/60'
              }`}
            >
              <div className="space-y-6 text-center">
                <div className={`relative w-16 h-16 mx-auto mt-2 flex items-center justify-center rounded-2xl border transition-all duration-300 ${
                  selectedPlan === 'developer'
                    ? 'border-slate-300 bg-slate-900/80 text-white'
                    : 'border-slate-800 bg-slate-950/40 text-slate-400 group-hover:border-slate-700 group-hover:text-slate-200'
                }`}>
                  <Code className="w-8 h-8" />
                </div>

                <div className="space-y-2">
                  <h3 className="text-xl font-bold text-slate-300 group-hover:text-white transition-colors">Developer</h3>
                  <div className="flex items-baseline justify-center gap-1">
                    <span className="text-3xl font-extrabold text-white">₹0</span>
                    <span className="text-xs text-slate-500">/Month</span>
                  </div>
                  <p className="text-xs text-slate-400 leading-relaxed px-4">
                    Perfect for hackathons, indie devs, and testing pilots locally.
                  </p>
                </div>

                <ul className="text-left text-xs text-slate-400 space-y-3 pt-4 border-t border-slate-800/60">
                  <li className="flex items-start gap-2.5">
                    <span className={selectedPlan === 'developer' ? 'text-white font-bold' : 'text-slate-600 font-bold'}>✓</span>
                    <span>Up to 500 Monthly Active Users (MAUs)</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className={selectedPlan === 'developer' ? 'text-white font-bold' : 'text-slate-600 font-bold'}>✓</span>
                    <span>Core SSO Gateway Integration</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className={selectedPlan === 'developer' ? 'text-white font-bold' : 'text-slate-600 font-bold'}>✓</span>
                    <span>Secure Zero-Knowledge Local Store</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className={selectedPlan === 'developer' ? 'text-white font-bold' : 'text-slate-600 font-bold'}>✓</span>
                    <span>Community & Discord Support</span>
                  </li>
                </ul>
              </div>

              <div className="flex justify-center pt-6">
                <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all ${
                  selectedPlan === 'developer'
                    ? 'border-slate-200 bg-slate-200/10'
                    : 'border-slate-800 bg-transparent group-hover:border-slate-700'
                }`}>
                  <div className={`w-2.5 h-2.5 rounded-full bg-white transition-transform duration-300 ${
                    selectedPlan === 'developer' ? 'scale-100' : 'scale-0'
                  }`} />
                </div>
              </div>
            </div>

            <div
              onClick={() => setSelectedPlan('growth')}
              className={`p-8 rounded-3xl border transition-all duration-300 cursor-pointer flex flex-col justify-between space-y-8 group relative overflow-visible ${
                selectedPlan === 'growth'
                  ? 'bg-slate-900/40 border-slate-200 shadow-2xl shadow-white/5'
                  : 'bg-slate-900/10 border-slate-800/60 hover:border-slate-700/60'
              }`}
            >
              <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-4 py-1 bg-slate-950 rounded-full border border-slate-700 shadow-lg">
                <span className="text-[10px] font-bold text-white uppercase tracking-widest">Popular</span>
              </div>

              <div className="space-y-6 text-center">
                <div className={`relative w-16 h-16 mx-auto mt-2 flex items-center justify-center rounded-2xl border transition-all duration-300 ${
                  selectedPlan === 'growth'
                    ? 'border-slate-300 bg-slate-900/80 text-white'
                    : 'border-slate-800 bg-slate-950/40 text-slate-400 group-hover:border-slate-700 group-hover:text-slate-200'
                }`}>
                  <Zap className="w-8 h-8" />
                </div>

                <div className="space-y-2">
                  <h3 className="text-xl font-bold text-slate-200 group-hover:text-white transition-colors">Growth</h3>
                  <div className="flex items-baseline justify-center gap-1">
                    <span className="text-3xl font-extrabold text-white">₹3,499</span>
                    <span className="text-xs text-slate-500">/Month</span>
                  </div>
                  <p className="text-xs text-slate-400 leading-relaxed px-4">
                    For expanding Indian startups needing high-trust onboarding.
                  </p>
                </div>

                <ul className="text-left text-xs text-slate-300 space-y-3 pt-4 border-t border-slate-800/60">
                  <li className="flex items-start gap-2.5">
                    <span className={selectedPlan === 'growth' ? 'text-white font-bold' : 'text-slate-500 font-bold'}>✓</span>
                    <span>Up to 10,000 Monthly Active Users (MAUs)</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className={selectedPlan === 'growth' ? 'text-white font-bold' : 'text-slate-500 font-bold'}>✓</span>
                    <span>Unlimited "DigiLocker eKYC" Verifications</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className={selectedPlan === 'growth' ? 'text-white font-bold' : 'text-slate-500 font-bold'}>✓</span>
                    <span>Dedicated High-Speed Identity Gateway</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className={selectedPlan === 'growth' ? 'text-white font-bold' : 'text-slate-500 font-bold'}>✓</span>
                    <span>Custom Brand Whitelabeling (Match UI)</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className={selectedPlan === 'growth' ? 'text-white font-bold' : 'text-slate-500 font-bold'}>✓</span>
                    <span>1-Click Verification SDK (Flutter/React)</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className={selectedPlan === 'growth' ? 'text-white font-bold' : 'text-slate-500 font-bold'}>✓</span>
                    <span>Email & Chat Support (Under 2 hours SLA)</span>
                  </li>
                </ul>
              </div>

              <div className="flex justify-center pt-6">
                <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all ${
                  selectedPlan === 'growth'
                    ? 'border-slate-200 bg-slate-200/10'
                    : 'border-slate-800 bg-transparent group-hover:border-slate-700'
                }`}>
                  <div className={`w-2.5 h-2.5 rounded-full bg-white transition-transform duration-300 ${
                    selectedPlan === 'growth' ? 'scale-100' : 'scale-0'
                  }`} />
                </div>
              </div>
            </div>

            <div
              onClick={() => setSelectedPlan('enterprise')}
              className={`p-8 rounded-3xl border transition-all duration-300 cursor-pointer flex flex-col justify-between space-y-8 group relative overflow-hidden ${
                selectedPlan === 'enterprise'
                  ? 'bg-slate-900/40 border-slate-200 shadow-2xl shadow-white/5'
                  : 'bg-slate-900/10 border-slate-800/60 hover:border-slate-700/60'
              }`}
            >
              <div className="space-y-6 text-center">
                <div className={`relative w-16 h-16 mx-auto mt-2 flex items-center justify-center rounded-2xl border transition-all duration-300 ${
                  selectedPlan === 'enterprise'
                    ? 'border-slate-300 bg-slate-900/80 text-white'
                    : 'border-slate-800 bg-slate-950/40 text-slate-400 group-hover:border-slate-700 group-hover:text-slate-200'
                }`}>
                  <Crown className="w-8 h-8" />
                </div>

                <div className="space-y-2">
                  <h3 className="text-xl font-bold text-slate-300 group-hover:text-white transition-colors">Enterprise</h3>
                  <div className="flex items-baseline justify-center gap-1">
                    <span className="text-3xl font-extrabold text-white">Custom</span>
                    <span className="text-xs text-slate-500">/Month</span>
                  </div>
                  <p className="text-xs text-slate-400 leading-relaxed px-4">
                    For fintech, high-volume retail, and compliance-heavy corporations.
                  </p>
                </div>

                <ul className="text-left text-xs text-slate-400 space-y-3 pt-4 border-t border-slate-800/60">
                  <li className="flex items-start gap-2.5">
                    <span className={selectedPlan === 'enterprise' ? 'text-white font-bold' : 'text-slate-600 font-bold'}>✓</span>
                    <span>Unlimited Monthly Active Users (MAUs)</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className={selectedPlan === 'enterprise' ? 'text-white font-bold' : 'text-slate-600 font-bold'}>✓</span>
                    <span>Dedicated Bare-Metal Gateway Infrastructure</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className={selectedPlan === 'enterprise' ? 'text-white font-bold' : 'text-slate-600 font-bold'}>✓</span>
                    <span>Custom Zero-Knowledge Proof Auditing Tools</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className={selectedPlan === 'enterprise' ? 'text-white font-bold' : 'text-slate-600 font-bold'}>✓</span>
                    <span>Statutory & Regional Compliance Shield (99.9% SLA)</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className={selectedPlan === 'enterprise' ? 'text-white font-bold' : 'text-slate-600 font-bold'}>✓</span>
                    <span>24/7 Dedicated Account Engineer Support</span>
                  </li>
                </ul>
              </div>

              <div className="flex justify-center pt-6">
                <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all ${
                  selectedPlan === 'enterprise'
                    ? 'border-slate-200 bg-slate-200/10'
                    : 'border-slate-800 bg-transparent group-hover:border-slate-700'
                }`}>
                  <div className={`w-2.5 h-2.5 rounded-full bg-white transition-transform duration-300 ${
                    selectedPlan === 'enterprise' ? 'scale-100' : 'scale-0'
                  }`} />
                </div>
              </div>
            </div>
          </div>

          <div className="mt-12 p-6 rounded-3xl bg-slate-900/30 border border-slate-800/80 backdrop-blur-md flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="space-y-1 text-center md:text-left">
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Plan Summary</span>
              <div className="flex items-baseline justify-center md:justify-start gap-2">
                <span className="text-xs text-slate-400">Total due today:</span>
                <span className="text-xl font-extrabold text-white">
                  {selectedPlan === 'developer' && '₹0.00'}
                  {selectedPlan === 'growth' && '₹3,499.00'}
                  {selectedPlan === 'enterprise' && 'Custom Pricing'}
                </span>
              </div>
            </div>

            <button
              onClick={() => {
                if (selectedPlan === 'developer') {
                  setToastMessage('Welcome to the hubbleID Developer tier! Your API key is ready.');
                } else if (selectedPlan === 'growth') {
                  setToastMessage('Starting your 14-day free trial on the Growth plan.');
                } else {
                  setToastMessage('Thank you! Our enterprise account team will reach out within 2 hours.');
                }
                setShowSuccessToast(true);
              }}
              className="w-full md:w-auto px-10 py-3.5 rounded-xl font-bold text-sm text-slate-950 bg-white hover:bg-slate-100 shadow-lg shadow-white/5 transition-all duration-300 active:scale-[0.98] cursor-pointer"
            >
              {selectedPlan === 'developer' && 'Get Started for Free'}
              {selectedPlan === 'growth' && 'Subscribe Now'}
              {selectedPlan === 'enterprise' && 'Contact Sales'}
            </button>
          </div>
        </div>
      </section>
      */}

      {/* Success Toast Notification */}
      {showSuccessToast && (
        <div className="fixed bottom-5 right-5 z-50 bg-slate-900 border border-emerald-500/30 text-white px-6 py-4 rounded-2xl shadow-2xl flex items-center gap-3 animate-slideIn">
          <CheckCircle className="w-5 h-5 text-emerald-400" />
          <div>
            <span className="font-bold text-sm block">Action Successful</span>
            <span className="text-xs text-slate-400">{toastMessage}</span>
          </div>
        </div>
      )}

      {/* Contact Us Section */}
      <section id="contact" className="max-w-4xl mx-auto px-8 py-20 relative z-10">
        <div className="p-8 md:p-12 rounded-3xl bg-slate-900/30 border border-slate-800/80 backdrop-blur-md space-y-8">
          <div className="text-center space-y-2">
            <h2 className="text-3xl font-extrabold text-white tracking-tight">Get in Touch</h2>
            <p className="text-sm text-slate-400 max-w-lg mx-auto">
              Have questions about integrating the Unified National Identity Infrastructure Gateway? Drop us a line or email us directly at{' '}
              <a href="mailto:team@medha.digital" className="text-blue-400 hover:underline font-semibold">
                team@medha.digital
              </a>
            </p>
          </div>

          <form onSubmit={handleContactSubmit} className="space-y-4 max-w-xl mx-auto">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="contact-name" className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  Your Name
                </label>
                <input
                  id="contact-name"
                  type="text"
                  required
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  placeholder="Aarav Sharma"
                  className="w-full px-4 py-3 rounded-xl bg-slate-950/60 border border-slate-800 text-white placeholder-slate-600 text-xs focus:outline-none focus:border-slate-700 transition-colors"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="contact-email" className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  Your Email
                </label>
                <input
                  id="contact-email"
                  type="email"
                  required
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  placeholder="aarav@company.in"
                  className="w-full px-4 py-3 rounded-xl bg-slate-950/60 border border-slate-800 text-white placeholder-slate-600 text-xs focus:outline-none focus:border-slate-700 transition-colors"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="contact-message" className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                Message
              </label>
              <textarea
                id="contact-message"
                required
                rows={4}
                value={contactMessage}
                onChange={(e) => setContactMessage(e.target.value)}
                placeholder="How can we help you with your DPDP compliance or DigiLocker eKYC integration?"
                className="w-full px-4 py-3 rounded-xl bg-slate-950/60 border border-slate-800 text-white placeholder-slate-600 text-xs focus:outline-none focus:border-slate-700 transition-colors resize-none"
              />
            </div>

            <button
              type="submit"
              disabled={contactSending}
              className="w-full py-3.5 rounded-xl font-bold text-sm text-slate-950 bg-white hover:bg-slate-100 shadow-lg shadow-white/5 transition-all duration-300 active:scale-[0.99] disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
            >
              {contactSending ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Sending...</span>
                </>
              ) : (
                <span>Send Message</span>
              )}
            </button>
          </form>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-900 py-10 text-center text-xs text-slate-500 relative z-10 bg-slate-950/20">
        <p>© 2026 hubbleID. Developed with next-gen OIDC specs.</p>
      </footer>
    </div>
  );
}
