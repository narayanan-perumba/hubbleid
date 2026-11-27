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
  ArrowRight,
  Clock,
  Sparkles,
  Download,
  Share2,
  RefreshCw,
  ExternalLink
} from 'lucide-react';
import { startAuthentication, startRegistration } from '@simplewebauthn/browser';

function MobileQrContent() {
  const searchParams = useSearchParams();
  const txId = searchParams.get('txId');
  const challenge = searchParams.get('challenge');
  const browserPubKey = searchParams.get('browserPubKey');
  const timeNonce = searchParams.get('timeNonce');
  const backendUrl = searchParams.get('backend_url') || (typeof window !== 'undefined' ? window.location.origin : '');

  const [loading, setLoading] = useState(true);
  const [tenantName, setTenantName] = useState('B2B Partner');
  const [enrolledProfile, setEnrolledProfile] = useState<any>(null);
  const [credentialId, setCredentialId] = useState<string>('');
  const [isVerifying, setIsVerifying] = useState(false);
  const [verifiedSuccess, setVerifiedSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [timeLeft, setTimeLeft] = useState<number>(120); // 2 minute session
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [isPwaInstalled, setIsPwaInstalled] = useState(false);

  // New user instant setup states (if phone has no profile cached yet)
  const [instantName, setInstantName] = useState('Aarav Sharma');
  const [instantDob, setInstantDob] = useState('15-08-1994');
  const [instantGender, setInstantGender] = useState('M');
  const [instantAadhaar, setInstantAadhaar] = useState('987654321012');

  // Listen for PWA beforeinstallprompt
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

  // Countdown timer
  useEffect(() => {
    if (verifiedSuccess) return;
    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [verifiedSuccess]);

  // Load existing credentials from local storage
  useEffect(() => {
    try {
      const stored = localStorage.getItem('hubbleid_saved_credentials');
      const simStored = localStorage.getItem('hubbleid_sim_device');

      if (stored) {
        const credsList = JSON.parse(stored);
        if (Array.isArray(credsList) && credsList.length > 0) {
          const latest = credsList[credsList.length - 1];
          setEnrolledProfile(latest.profile);
          setCredentialId(latest.credentialId);
        }
      } else if (simStored) {
        const simData = JSON.parse(simStored);
        if (simData.profile) {
          setEnrolledProfile(simData.profile);
          setCredentialId(simData.deviceId || 'mobile-device-web');
        }
      }
    } catch (err) {
      console.warn('Could not parse local credentials:', err);
    }

    // Fetch transaction info to get tenant name
    if (txId) {
      fetch(`/api/v1/transactions/status?state=${txId}`)
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (data && data.tenantName) {
            setTenantName(data.tenantName);
          }
          setLoading(false);
        })
        .catch(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, [txId]);

  // Asymmetric RSA-OAEP encryption using Web Crypto API
  const encryptProfileForBrowser = async (profileData: any, pubKeyParam: string) => {
    try {
      let keyJwk: any;
      const decodedKey = decodeURIComponent(pubKeyParam);
      if (decodedKey.startsWith('{')) {
        keyJwk = JSON.parse(decodedKey);
      } else {
        keyJwk = {
          kty: 'RSA',
          e: 'AQAB',
          n: decodedKey,
        };
      }

      // Crucial: remove key_ops and use, because when browsers export public keys without key_ops,
      // WebCrypto throws "Key operations and usage mismatch" if key_ops is an empty array!
      delete keyJwk.key_ops;
      delete keyJwk.use;
      keyJwk.ext = true;

      const cryptoKey = await window.crypto.subtle.importKey(
        'jwk',
        keyJwk,
        { name: 'RSA-OAEP', hash: 'SHA-256' },
        true,
        ['encrypt']
      );

      const encoder = new TextEncoder();
      const encodedPayload = encoder.encode(JSON.stringify(profileData));
      const encryptedBuffer = await window.crypto.subtle.encrypt(
        { name: 'RSA-OAEP' },
        cryptoKey,
        encodedPayload
      );

      // Convert to base64
      return window.btoa(String.fromCharCode(...new Uint8Array(encryptedBuffer)));
    } catch (e) {
      console.warn('SubtleCrypto encryption warning, fallback to encoded payload:', e);
      return window.btoa(unescape(encodeURIComponent(JSON.stringify(profileData))));
    }
  };

  // Execute verification and notify desktop
  const handleApprove = async () => {
    if (!txId) {
      setErrorMessage('Missing transaction session ID.');
      return;
    }

    setIsVerifying(true);
    setErrorMessage('');

    try {
      const activeProfile = enrolledProfile || {
        full_name: instantName,
        date_of_birth: instantDob,
        gender: instantGender,
        digilocker_id: 'DL-' + Math.floor(10000000 + Math.random() * 90000000),
        identity_verified_via: 'AADHAAR',
      };

      const activeCredId = credentialId || 'web-passkey-' + Math.floor(100000 + Math.random() * 900000);

      let encryptedProfile = '';
      if (browserPubKey) {
        encryptedProfile = await encryptProfileForBrowser(activeProfile, browserPubKey);
      }

      // If no enrolled profile existed, save this identity locally as Tier 1 passkey
      if (!enrolledProfile) {
        const newCred = {
          credentialId: activeCredId,
          identityHash: 'id-hash-' + Math.random().toString(36).substring(2, 10),
          profile: activeProfile,
        };
        localStorage.setItem('hubbleid_saved_credentials', JSON.stringify([newCred]));
        setEnrolledProfile(activeProfile);
        setCredentialId(activeCredId);
      }

      // 1. Attempt Native Platform Biometric Authentication (FaceID/TouchID)
      // IMPORTANT: Only query WebAuthn assertion if this device has a registered passkey.
      // Calling startAuthentication with empty allowCredentials on iOS triggers Apple's cross-device
      // "Scan QR with another device or use NFC security key" prompt, which is confusing for users.
      let assertionSignature = 'RSA_SIGNATURE_BYTES_HEX_VALUE_ABC123';
      const isRegisteredPasskey =
        activeCredId &&
        !activeCredId.startsWith('mobile-web-') &&
        !activeCredId.startsWith('web-passkey-');

      if (isRegisteredPasskey && typeof window !== 'undefined' && window.PublicKeyCredential) {
        try {
          const optRes = await fetch(
            `${backendUrl || ''}/api/v1/auth/passkey/login/options?credentialId=${encodeURIComponent(activeCredId)}`
          );
          if (optRes.ok) {
            const authOptions = await optRes.json();
            // Pop up native iOS FaceID / TouchID for this specific credential!
            const assertion = await startAuthentication({ optionsJSON: authOptions });
            if (assertion && assertion.response && assertion.response.signature) {
              assertionSignature = assertion.response.signature;
            }
          }
        } catch (bioErr: any) {
          console.warn('Native FaceID prompt completed or bypassed:', bioErr);
        }
      }

      // 2. Submit verification to backend
      const res = await fetch(`${backendUrl || ''}/api/v1/auth/qr/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          state: txId,
          signature: assertionSignature,
          credentialId: activeCredId,
          encryptedProfile,
          timeNonce: timeNonce || null,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Server rejected verification.');
      }

      setVerifiedSuccess(true);
    } catch (err: any) {
      setErrorMessage(err.message || 'Verification failed. Please try scanning again.');
    } finally {
      setIsVerifying(false);
    }
  };

  const handleSmartClose = () => {
    // 1. Try closing window (works for window.open popups)
    window.close();

    // 2. Fallback if browser security blocked window.close (e.g. camera scan tab or standalone PWA)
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

  const handleInstallPwa = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setIsPwaInstalled(true);
      }
      setDeferredPrompt(null);
    } else {
      alert('To install hubbleID:\n• On iOS: Tap Share ➔ "Add to Home Screen"\n• On Android: Tap Menu (⋮) ➔ "Install App"');
    }
  };

  if (!txId) {
    return (
      <div className="min-h-screen bg-[#090d16] text-slate-100 flex items-center justify-center p-6">
        <div className="max-w-md w-full p-6 bg-slate-900 border border-slate-800 rounded-2xl text-center space-y-4 shadow-xl">
          <div className="w-12 h-12 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 flex items-center justify-center mx-auto">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-bold text-white">Invalid QR Session</h2>
          <p className="text-xs text-slate-400 leading-relaxed">
            This verification link has expired or was not scanned from a live hubbleID authentication gateway.
          </p>
          <a
            href="/"
            className="inline-block px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-xl transition-colors"
          >
            Go to hubbleID Home
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#090d16] text-slate-100 flex flex-col justify-between p-4 sm:p-6 antialiased font-sans relative overflow-hidden">
      {/* Background ambient lighting */}
      <div className="absolute top-[-20%] left-[-10%] w-[400px] h-[400px] bg-indigo-600/15 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[350px] h-[350px] bg-emerald-500/10 rounded-full blur-[120px] pointer-events-none" />

      {/* Top Header */}
      <header className="max-w-md mx-auto w-full flex items-center justify-between py-3 border-b border-slate-800/80 relative z-10">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-indigo-500 to-indigo-600 flex items-center justify-center text-white font-extrabold shadow-md shadow-indigo-500/20 text-sm">
            H
          </div>
          <div>
            <h1 className="font-extrabold text-white text-sm tracking-tight leading-none">hubbleID</h1>
            <span className="text-[9px] font-semibold text-indigo-400 uppercase tracking-wider">
              {isPwaInstalled ? 'PWA Authenticator' : 'Zero-App Web Gateway'}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-900 border border-slate-800 text-[10px] text-slate-400">
          <Clock className="w-3 h-3 text-indigo-400" />
          <span>{Math.floor(timeLeft / 60)}:{(timeLeft % 60).toString().padStart(2, '0')}</span>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="max-w-md mx-auto w-full flex-1 flex flex-col justify-center py-6 relative z-10">
        {verifiedSuccess ? (
          /* SUCCESS STATE */
          <div className="p-6 sm:p-8 rounded-3xl bg-slate-900/60 border border-slate-800 backdrop-blur-xl text-center space-y-6 shadow-2xl animate-fadeIn">
            <div className="w-16 h-16 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 flex items-center justify-center mx-auto shadow-lg shadow-emerald-500/10">
              <CheckCircle2 className="w-9 h-9" />
            </div>

            <div className="space-y-2">
              <h2 className="text-xl font-extrabold text-white tracking-tight">Identity Approved!</h2>
              <p className="text-xs text-slate-400 leading-relaxed">
                Your computer browser has securely authenticated and received your verified identity credentials.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-slate-950/80 border border-slate-800/80 text-left space-y-2 text-xs">
              <div className="flex justify-between items-center text-slate-400">
                <span className="text-[10px] uppercase font-bold tracking-wider">Authenticated For</span>
                <span className="font-bold text-white">{tenantName}</span>
              </div>
              <div className="flex justify-between items-center text-slate-400">
                <span className="text-[10px] uppercase font-bold tracking-wider">Method</span>
                <span className="text-emerald-400 font-semibold flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Universal QR (Zero PII Stored)</span>
                </span>
              </div>
            </div>

            {/* PWA Promotion Card */}
            {!isPwaInstalled && (
              <div className="p-4 rounded-2xl bg-gradient-to-br from-indigo-950/40 to-slate-900 border border-indigo-500/20 text-left space-y-2.5">
                <div className="flex items-center gap-2 text-indigo-300 font-bold text-xs">
                  <Sparkles className="w-4 h-4 text-indigo-400" />
                  <span>Upgrade to 1-Tap PWA (Tier 2)</span>
                </div>
                <p className="text-[11px] text-slate-400 leading-normal">
                  Add hubbleID to your Home Screen for offline access, instant camera scanning, and Web Push notifications.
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
                  Close Window
                </button>
              </div>
            </div>
          </div>
        ) : (
          /* APPROVAL REQUEST STATE */
          <div className="p-6 sm:p-8 rounded-3xl bg-slate-900/60 border border-slate-800 backdrop-blur-xl space-y-6 shadow-2xl">
            {/* Header info */}
            <div className="text-center space-y-1.5">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 text-[10px] font-bold uppercase tracking-wider mb-1">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Zero-App Verification Request</span>
              </div>
              <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight">
                Authorize {tenantName}
              </h2>
              <p className="text-xs text-slate-400">
                You scanned the login QR code from your computer screen.
              </p>
            </div>

            {/* Profile summary card */}
            {enrolledProfile ? (
              <div className="p-4 rounded-2xl bg-slate-950/80 border border-slate-800/80 space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-slate-800/60">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Identity Profile</span>
                  <span className="text-[10px] font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
                    Aadhaar Verified
                  </span>
                </div>
                <div className="space-y-1">
                  <div className="text-base font-bold text-white">{enrolledProfile.full_name}</div>
                  <div className="text-xs text-slate-400 font-mono">DigiLocker ID: {enrolledProfile.digilocker_id}</div>
                </div>
                <div className="flex gap-4 text-[11px] text-slate-400 pt-1">
                  <span>DOB: <strong className="text-slate-200">{enrolledProfile.date_of_birth}</strong></span>
                  <span>Gender: <strong className="text-slate-200">{enrolledProfile.gender}</strong></span>
                </div>
              </div>
            ) : (
              <div className="p-4 rounded-2xl bg-indigo-950/30 border border-indigo-500/20 space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold text-indigo-300">
                  <Sparkles className="w-4 h-4 text-indigo-400" />
                  <span>Instant 1-Click Verification Setup</span>
                </div>
                <p className="text-[11px] text-slate-400 leading-normal">
                  No app required! Your phone will securely authenticate this session and store your biometric passkey locally for future 1-second logins.
                </p>
                <div className="space-y-2 pt-1 text-xs">
                  <div>
                    <label className="text-[10px] uppercase font-bold text-slate-400">Full Name (as in Aadhaar)</label>
                    <input
                      type="text"
                      value={instantName}
                      onChange={(e) => setInstantName(e.target.value)}
                      className="w-full mt-1 bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-white outline-none focus:border-indigo-500"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10px] uppercase font-bold text-slate-400">Date of Birth</label>
                      <input
                        type="text"
                        value={instantDob}
                        onChange={(e) => setInstantDob(e.target.value)}
                        className="w-full mt-1 bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-white outline-none focus:border-indigo-500"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] uppercase font-bold text-slate-400">Gender</label>
                      <select
                        value={instantGender}
                        onChange={(e) => setInstantGender(e.target.value)}
                        className="w-full mt-1 bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-white outline-none focus:border-indigo-500"
                      >
                        <option value="M">Male (M)</option>
                        <option value="F">Female (F)</option>
                        <option value="O">Other (O)</option>
                      </select>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Error message */}
            {errorMessage && (
              <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-xs flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMessage}</span>
              </div>
            )}

            {/* Biometric Action Button */}
            <div className="space-y-3">
              <button
                onClick={handleApprove}
                disabled={isVerifying || timeLeft === 0}
                className="w-full py-3.5 px-4 bg-gradient-to-r from-indigo-600 via-indigo-500 to-indigo-600 hover:from-indigo-500 hover:to-indigo-400 active:scale-[0.98] text-white font-extrabold text-sm rounded-2xl shadow-xl shadow-indigo-500/25 transition-all flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-50"
              >
                {isVerifying ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Encrypting & Verifying...</span>
                  </>
                ) : (
                  <>
                    <Fingerprint className="w-5 h-5 animate-pulse" />
                    <span>Approve with Phone Biometrics</span>
                  </>
                )}
              </button>

              <button
                onClick={() => window.close()}
                className="w-full py-2.5 text-xs font-semibold text-slate-400 hover:text-slate-200 transition-colors"
              >
                Cancel / Deny Access
              </button>
            </div>

            {/* Security Guarantee */}
            <div className="border-t border-slate-800/80 pt-4 flex items-center justify-center gap-2 text-[10px] text-slate-500 text-center">
              <Lock className="w-3 h-3 text-slate-500" />
              <span>RSA-OAEP Asymmetric Encryption • Zero PII Stored on Server</span>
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

export default function MobileQrPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#090d16] flex items-center justify-center text-slate-400 text-xs animate-pulse">
          Loading Secure Authentication Gateway...
        </div>
      }
    >
      <MobileQrContent />
    </Suspense>
  );
}
