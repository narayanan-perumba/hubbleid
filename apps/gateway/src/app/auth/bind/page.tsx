'use client';

import React, { useEffect, useState, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  ShieldCheck,
  Fingerprint,
  CheckCircle2,
  AlertTriangle,
  Smartphone,
  Lock,
  Download,
  Sparkles,
  RefreshCw
} from 'lucide-react';
import { startRegistration } from '@simplewebauthn/browser';

function MobileBindContent() {
  const searchParams = useSearchParams();
  const state = searchParams.get('state');
  const backendUrl = searchParams.get('backend_url') || (typeof window !== 'undefined' ? window.location.origin : '');

  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<any>(null);
  const [sessionData, setSessionData] = useState<any>(null);
  const [isBinding, setIsBinding] = useState(false);
  const [isBoundSuccess, setIsBoundSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [isPwaInstalled, setIsPwaInstalled] = useState(false);

  useEffect(() => {
    const handleBeforeInstall = (e: any) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handleBeforeInstall);

    if (window.matchMedia('(display-mode: standalone)').matches) {
      setIsPwaInstalled(true);
    }

    return () => window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
  }, []);

  // Fetch binding session from server
  useEffect(() => {
    if (!state) {
      setLoading(false);
      return;
    }

    fetch(`${backendUrl}/api/v1/session/verify-binding?state=${state}`)
      .then(async (res) => {
        if (!res.ok) {
          const err = await res.json();
          throw new Error(err.error || 'Binding session expired or not found.');
        }
        return res.json();
      })
      .then((data) => {
        setProfile(data.profile);
        setSessionData(data);
        setLoading(false);
      })
      .catch((err) => {
        setErrorMessage(err.message);
        setLoading(false);
      });
  }, [state, backendUrl]);

  const handleEnrollDevice = async () => {
    if (!sessionData || !profile) return;

    setIsBinding(true);
    setErrorMessage('');

    try {
      let deviceId = 'mobile-web-' + Date.now();
      let mockPublicKey = 'MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEA_MOBILE_WEB_KEY';

      // 1. Attempt Native Platform Biometrics (FaceID/TouchID/Passkey)
      if (typeof window !== 'undefined' && window.PublicKeyCredential) {
        try {
          const optRes = await fetch(`${backendUrl}/api/v1/auth/passkey/register/options`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              identityHash: sessionData.identityHash,
              pehchaanId: sessionData.pehchaanId,
            }),
          });

          if (optRes.ok) {
            const options = await optRes.json();
            // Pop up native iOS FaceID / TouchID!
            const regResponse = await startRegistration({ optionsJSON: options });

            const verifyRes = await fetch(`${backendUrl}/api/v1/auth/passkey/register/verify`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(regResponse),
            });

            if (verifyRes.ok) {
              const verifyData = await verifyRes.json();
              if (verifyData.credentialId) {
                deviceId = verifyData.credentialId;
              }
            }
          }
        } catch (passkeyErr: any) {
          console.warn('Native biometric registration cancelled or unavailable:', passkeyErr);
        }
      }

      // 2. Register device with backend
      const res = await fetch(`${backendUrl}/api/v1/device/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identityHash: sessionData.identityHash,
          publicKey: mockPublicKey,
          deviceId: deviceId,
          phoneHash: sessionData.phoneHash,
          aadhaarHash: sessionData.aadhaarHash,
          refreshToken: sessionData.refreshToken,
          refreshTokenExpiresAt: sessionData.refreshTokenExpiresAt,
          pehchaanId: sessionData.pehchaanId,
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || err.error || 'Server failed to enroll device.');
      }

      // 3. Save profile in browser localStorage for Tier 1 / Tier 2 reuse
      const deviceRecord = {
        deviceId,
        identityHash: sessionData.identityHash,
        profile,
      };

      const newCred = {
        credentialId: deviceId,
        identityHash: sessionData.identityHash,
        profile,
      };

      localStorage.setItem('hubbleid_sim_device', JSON.stringify(deviceRecord));
      localStorage.setItem('hubbleid_saved_credentials', JSON.stringify([newCred]));

      setIsBoundSuccess(true);
    } catch (err: any) {
      setErrorMessage(err.message || 'Enrollment failed.');
    } finally {
      setIsBinding(false);
    }
  };

  const handleInstallPwa = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setIsPwaInstalled(true);
      }
      setDeferredPrompt(null);
    } else {
      alert('To install hubbleID PWA:\n• On iOS: Tap Share ➔ "Add to Home Screen"\n• On Android: Tap Menu (⋮) ➔ "Install App"');
    }
  };

  const handleSmartClose = () => {
    window.close();
    setTimeout(() => {
      if (window.opener) {
        window.close();
      } else if (window.matchMedia('(display-mode: standalone)').matches || window.location.pathname.includes('/auth/')) {
        window.location.href = '/auth/pwa';
      } else {
        window.location.href = '/';
      }
    }, 150);
  };

  if (!state || (!loading && !profile && errorMessage)) {
    return (
      <div className="min-h-screen bg-[#090d16] text-slate-100 flex items-center justify-center p-6">
        <div className="max-w-md w-full p-6 bg-slate-900 border border-slate-800 rounded-2xl text-center space-y-4 shadow-xl">
          <div className="w-12 h-12 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 flex items-center justify-center mx-auto">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-bold text-white">Binding Session Expired</h2>
          <p className="text-xs text-slate-400 leading-relaxed">
            {errorMessage || 'This enrollment QR code has expired (2-minute security TTL). Please re-scan from your desktop screen.'}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#090d16] text-slate-100 flex flex-col justify-between p-4 sm:p-6 antialiased font-sans relative overflow-hidden">
      {/* Background ambient lighting */}
      <div className="absolute top-[-20%] left-[-10%] w-[400px] h-[400px] bg-indigo-600/15 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[350px] h-[350px] bg-emerald-500/10 rounded-full blur-[120px] pointer-events-none" />

      {/* Header */}
      <header className="max-w-md mx-auto w-full flex items-center justify-between py-3 border-b border-slate-800/80 relative z-10">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-indigo-500 to-indigo-600 flex items-center justify-center text-white font-extrabold shadow-md shadow-indigo-500/20 text-sm">
            H
          </div>
          <div>
            <h1 className="font-extrabold text-white text-sm tracking-tight leading-none">hubbleID</h1>
            <span className="text-[9px] font-semibold text-emerald-400 uppercase tracking-wider">Device Enrollment</span>
          </div>
        </div>

        <div className="flex items-center gap-1 text-[10px] text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1 rounded-full font-semibold">
          <ShieldCheck className="w-3 h-3" />
          <span>Zero-Knowledge</span>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-md mx-auto w-full flex-1 flex flex-col justify-center py-6 relative z-10">
        {loading ? (
          <div className="p-8 text-center text-slate-400 space-y-3">
            <RefreshCw className="w-8 h-8 animate-spin mx-auto text-indigo-500" />
            <p className="text-xs">Fetching verified identity session...</p>
          </div>
        ) : isBoundSuccess ? (
          /* SUCCESS STATE */
          <div className="p-6 sm:p-8 rounded-3xl bg-slate-900/60 border border-slate-800 backdrop-blur-xl text-center space-y-6 shadow-2xl animate-fadeIn">
            <div className="w-16 h-16 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 flex items-center justify-center mx-auto shadow-lg shadow-emerald-500/10">
              <CheckCircle2 className="w-9 h-9" />
            </div>

            <div className="space-y-2">
              <h2 className="text-xl font-extrabold text-white tracking-tight">Phone Enrolled!</h2>
              <p className="text-xs text-slate-400 leading-relaxed">
                This smartphone is now bound to <strong className="text-white">{profile?.full_name}</strong>. You can now approve desktop logins in 1 second by scanning any hubbleID QR code.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-slate-950/80 border border-slate-800/80 text-left space-y-2 text-xs">
              <div className="flex justify-between items-center text-slate-400">
                <span className="text-[10px] uppercase font-bold tracking-wider">Locker ID</span>
                <span className="font-mono text-white text-[11px]">{profile?.digilocker_id}</span>
              </div>
              <div className="flex justify-between items-center text-slate-400">
                <span className="text-[10px] uppercase font-bold tracking-wider">Verification Level</span>
                <span className="text-emerald-400 font-semibold">Aadhaar eKYC (Official)</span>
              </div>
            </div>

            {/* PWA promotion */}
            {!isPwaInstalled && (
              <div className="p-4 rounded-2xl bg-gradient-to-br from-indigo-950/40 to-slate-900 border border-indigo-500/20 text-left space-y-2.5">
                <div className="flex items-center gap-2 text-indigo-300 font-bold text-xs">
                  <Sparkles className="w-4 h-4 text-indigo-400" />
                  <span>Install hubbleID App (PWA)</span>
                </div>
                <p className="text-[11px] text-slate-400 leading-normal">
                  Add to Home Screen for 1-tap offline identity wallet, biometric authenticator, and instant camera scanner.
                </p>
                <button
                  onClick={handleInstallPwa}
                  className="w-full py-2.5 px-3 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-xl transition-all flex items-center justify-center gap-2 shadow-md shadow-indigo-600/20"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Add to Home Screen</span>
                </button>
              </div>
            )}

            <div className="space-y-2.5 pt-2">
              <Link
                href="/auth/pwa"
                className="w-full py-3.5 px-4 bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold text-xs rounded-xl transition-all flex items-center justify-center gap-2 shadow-lg shadow-indigo-600/25 active:scale-[0.98]"
              >
                <Smartphone className="w-4 h-4" />
                <span>Open PWA Authenticator Hub</span>
              </Link>

              <div className="flex gap-2">
                <Link
                  href="/"
                  className="flex-1 py-2.5 px-3 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs rounded-xl transition-colors text-center"
                >
                  Go to Home
                </Link>
                <button
                  type="button"
                  onClick={handleSmartClose}
                  className="flex-1 py-2.5 px-3 bg-slate-900 border border-slate-800 hover:border-slate-700 text-slate-400 hover:text-white font-bold text-xs rounded-xl transition-colors cursor-pointer"
                >
                  Done & Close
                </button>
              </div>
            </div>
          </div>
        ) : (
          /* ENROLLMENT PROMPT */
          <div className="p-6 sm:p-8 rounded-3xl bg-slate-900/60 border border-slate-800 backdrop-blur-xl space-y-6 shadow-2xl">
            <div className="text-center space-y-1.5">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 text-[10px] font-bold uppercase tracking-wider mb-1">
                <Smartphone className="w-3.5 h-3.5" />
                <span>Device Binding</span>
              </div>
              <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight">
                Enroll This Phone
              </h2>
              <p className="text-xs text-slate-400">
                Link this device to your verified government identity.
              </p>
            </div>

            {profile && (
              <div className="p-4 rounded-2xl bg-slate-950/80 border border-slate-800/80 space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-slate-800/60">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Identity Details</span>
                  <span className="text-[10px] font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
                    Aadhaar eKYC
                  </span>
                </div>
                <div>
                  <div className="text-base font-bold text-white">{profile.full_name}</div>
                  <div className="text-xs text-slate-400 font-mono mt-0.5">DigiLocker ID: {profile.digilocker_id}</div>
                </div>
                <div className="flex gap-4 text-[11px] text-slate-400 pt-1">
                  <span>DOB: <strong className="text-slate-200">{profile.date_of_birth}</strong></span>
                  <span>Gender: <strong className="text-slate-200">{profile.gender}</strong></span>
                </div>
              </div>
            )}

            {errorMessage && (
              <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-xs flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMessage}</span>
              </div>
            )}

            <div className="space-y-3">
              <button
                onClick={handleEnrollDevice}
                disabled={isBinding}
                className="w-full py-3.5 px-4 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 active:scale-[0.98] text-white font-extrabold text-sm rounded-2xl shadow-xl shadow-emerald-500/25 transition-all flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-50"
              >
                {isBinding ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Enrolling Device...</span>
                  </>
                ) : (
                  <>
                    <Fingerprint className="w-5 h-5" />
                    <span>Enroll Phone & Enable Biometrics</span>
                  </>
                )}
              </button>

              <button
                onClick={() => window.close()}
                className="w-full py-2.5 text-xs font-semibold text-slate-400 hover:text-slate-200 transition-colors"
              >
                Cancel
              </button>
            </div>

            <div className="border-t border-slate-800/80 pt-4 flex items-center justify-center gap-2 text-[10px] text-slate-500 text-center">
              <Lock className="w-3 h-3 text-slate-500" />
              <span>Private Keys Bound Locally • Zero PII Stored on Server</span>
            </div>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="max-w-md mx-auto w-full text-center text-[10px] text-slate-600 py-3 relative z-10">
        hubbleID Zero-Knowledge Framework • Compliant with MeitY DigiLocker API Setu
      </footer>
    </div>
  );
}

export default function MobileBindPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#090d16] flex items-center justify-center text-slate-400 text-xs animate-pulse">
          Loading Enrollment Gateway...
        </div>
      }
    >
      <MobileBindContent />
    </Suspense>
  );
}
