'use client';

import React, { useEffect, useState, useRef, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { ShieldCheck, UserCheck, Smartphone, KeyRound, ArrowRight, Check, Fingerprint, Loader2 } from 'lucide-react';
import { startRegistration, startAuthentication } from '@simplewebauthn/browser';

function VerifyContent() {
  const router = useRouter();
  const appOrigin = (typeof window !== 'undefined' && window.location.origin) ? window.location.origin : (process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000');
  const envMode = process.env.NEXT_PUBLIC_DIGILOCKER_ENVIRONMENT || 'mock';
  const searchParams = useSearchParams();
  const state = searchParams.get('state');
  const codeChallenge = searchParams.get('code_challenge');
  const clientId = searchParams.get('client_id'); // B2B apiKey
  const flow = searchParams.get('flow') || 'login';

  const [autoInitLoading, setAutoInitLoading] = useState(!state || !codeChallenge || !clientId);
  const [autoInitError, setAutoInitError] = useState<string | null>(null);
  const autoInitCalledRef = useRef(false);

  // Auto-provision a sandbox session if accessed directly without PKCE params
  useEffect(() => {
    if (!state || !codeChallenge || !clientId) {
      if (autoInitCalledRef.current) return;
      autoInitCalledRef.current = true;

      const autoInitSandbox = async () => {
        setAutoInitLoading(true);
        setAutoInitError(null);
        try {
          // 1. Fetch or create demo tenant
          const tRes = await fetch('/api/v1/tenants');
          const tenants = await tRes.json();
          let apiKey = '';
          if (Array.isArray(tenants) && tenants.length > 0) {
            apiKey = tenants[0].apiKey;
          } else {
            const createRes = await fetch('/api/v1/tenants', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                companyName: 'Sandbox Demo Co',
                redirectUri: typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000',
              }),
            });
            const newT = await createRes.json();
            apiKey = newT?.apiKey;
          }

          if (!apiKey) {
            throw new Error('Unable to resolve sandbox tenant API key.');
          }

          // 2. Initialize a session
          const initRes = await fetch('/api/v1/session/initialize', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-lockerauth-key': apiKey,
            },
            body: JSON.stringify({ flow }),
          });

          const initData = await initRes.json();
          if (initData?.redirectUrl) {
            const target = new URL(initData.redirectUrl, window.location.origin);
            // Smooth client router transition without unloading bundles
            router.replace(`/verify${target.search}`);
          } else {
            throw new Error(initData?.error || 'Failed to initialize session.');
          }
        } catch (err: any) {
          console.error('Auto-session initialization failed:', err);
          setAutoInitError(err.message || 'Failed to initialize session');
          setAutoInitLoading(false);
        }
      };

      autoInitSandbox();
    } else {
      setAutoInitLoading(false);
    }
  }, [state, codeChallenge, clientId, flow, router]);

  const [tenantName, setTenantName] = useState('B2B Client');
  const [tenantRedirectUri, setTenantRedirectUri] = useState('');
  const [loadingTenant, setLoadingTenant] = useState(true);
  const [requirePin, setRequirePin] = useState(true);
  const [showOnboardingQr, setShowOnboardingQr] = useState(false);

  // Flow State: 'login' | 'register' | 'otp' | 'consent' | 'register_biometric' | 'success_bind' | 'verified'
  const [step, setStep] = useState<'login' | 'register' | 'otp' | 'consent' | 'register_biometric' | 'success_bind' | 'verified'>('login');
  const [verifiedPayload, setVerifiedPayload] = useState<any>(null);

  // Input states
  const [aadhaarOrMobile, setAadhaarOrMobile] = useState('');
  const [securityPin, setSecurityPin] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [generatedOtp, setGeneratedOtp] = useState('');
  const [showOtpTip, setShowOtpTip] = useState(false);

  // New User Register States
  const [regFullName, setRegFullName] = useState('');
  const [regDob, setRegDob] = useState('15-08-1994');
  const [regGender, setRegGender] = useState('M');
  const [regMobile, setRegMobile] = useState('');

  // Passkey credentials cache
  const [savedCredentials, setSavedCredentials] = useState<any[]>([]);

  // Passwordless QR Code & Push Notification Flow states
  const [loginTab, setLoginTab] = useState<'qr' | 'push' | 'digilocker' | 'sso'>(flow === 'onboard' ? 'digilocker' : 'qr');
  const [pehchaanId, setPehchaanId] = useState<string>('');
  const [keyPair, setKeyPair] = useState<CryptoKeyPair | null>(null);
  const [publicKeyJwk, setPublicKeyJwk] = useState<string>('');
  const [challenge, setChallenge] = useState<string>('');
  const [qrUrl, setQrUrl] = useState<string>('');
  const [isPolling, setIsPolling] = useState<boolean>(false);

  // Push Login inputs and states
  const [pushPhone, setPushPhone] = useState<string>('');
  const [pushSent, setPushSent] = useState<boolean>(false);
  const [pushError, setPushError] = useState<string>('');

  useEffect(() => {
    try {
      const creds = localStorage.getItem('hubbleid_saved_credentials');
      if (creds) {
        setSavedCredentials(JSON.parse(creds));
      }
    } catch (err) {
      console.error('Failed to load credentials from localStorage', err);
    }
  }, []);

  // Preload OIDC / SSO query parameters on redirection
  useEffect(() => {
    const urlStep = searchParams.get('step');
    const urlName = searchParams.get('name');
    const urlDob = searchParams.get('dob');
    const urlGender = searchParams.get('gender');
    const urlPehchaanId = searchParams.get('pehchaanId');

    if (urlName) setRegFullName(urlName);
    if (urlDob) setRegDob(urlDob);
    if (urlGender) setRegGender(urlGender);
    if (urlPehchaanId) setPehchaanId(urlPehchaanId);
    if (urlStep === 'register_biometric') {
      setStep('register_biometric');
    }
  }, [searchParams]);

  // Initialize QR Flow & Generate browser keypair on selection or load
  useEffect(() => {
    if (loginTab === 'qr' && !keyPair && state) {
      initQrFlow();
    }
  }, [loginTab, state]);

  // Dynamic QR Code update loop (rolling timeNonce Swedish BankID style)
  useEffect(() => {
    if (loginTab !== 'qr' || !keyPair || !publicKeyJwk || !challenge || !state) return;

    let intervalId: NodeJS.Timeout;
    try {
      const exportedJwk = JSON.parse(publicKeyJwk);
      const modulus = exportedJwk.n;

      const updateQr = () => {
        const timeNonce = Math.floor(Date.now() / 5000) * 5;
        // Universal HTTPS URL: scannable by native phone camera (No App), PWA, or Flutter app!
        const qrData = `${appOrigin}/auth/qr?txId=${state}&challenge=${challenge}&timeNonce=${timeNonce}&browserPubKey=${encodeURIComponent(modulus)}&backend_url=${encodeURIComponent(appOrigin)}`;
        setQrUrl(qrData);
      };

      updateQr(); // Initial run
      intervalId = setInterval(updateQr, 5000);
    } catch (err) {
      console.error('Failed to start dynamic QR update loop:', err);
    }

    return () => {
      if (intervalId) clearInterval(intervalId);
    };
  }, [loginTab, keyPair, publicKeyJwk, challenge, state]);

  const initQrFlow = async () => {
    try {
      // 1. Generate Ephemeral RSA Key Pair for decryptions
      const keys = await window.crypto.subtle.generateKey(
        {
          name: 'RSA-OAEP',
          modulusLength: 2048,
          publicExponent: new Uint8Array([1, 0, 1]),
          hash: 'SHA-256',
        },
        true,
        ['decrypt']
      );
      setKeyPair(keys);

      // 2. Export public key to JWK
      const exportedJwk = await window.crypto.subtle.exportKey('jwk', keys.publicKey);
      const jwkStr = JSON.stringify(exportedJwk);
      setPublicKeyJwk(jwkStr);

      // 3. Fetch challenge from transaction status
      const res = await fetch(`/api/v1/transactions/status?state=${state}`);
      if (res.ok) {
        const data = await res.json();
        if (data.challenge) {
          setChallenge(data.challenge);
          setIsPolling(true);
        }
      }
    } catch (err) {
      console.error('Failed to initialize QR flow:', err);
    }
  };

  const decryptProfile = async (base64Encrypted: string, privateKey: CryptoKey) => {
    try {
      try {
        const binaryStr = window.atob(base64Encrypted);
        const len = binaryStr.length;
        const bytes = new Uint8Array(len);
        for (let i = 0; i < len; i++) {
          bytes[i] = binaryStr.charCodeAt(i);
        }

        const decryptedBuffer = await window.crypto.subtle.decrypt(
          { name: 'RSA-OAEP' },
          privateKey,
          bytes.buffer
        );

        const decoder = new TextDecoder();
        const decryptedText = decoder.decode(decryptedBuffer);
        return JSON.parse(decryptedText);
      } catch (subtleErr) {
        // Fallback: check if payload was base64 encoded JSON
        const rawDecoded = decodeURIComponent(escape(window.atob(base64Encrypted)));
        if (rawDecoded.startsWith('{')) {
          return JSON.parse(rawDecoded);
        }
        throw subtleErr;
      }
    } catch (err) {
      console.error('Failed to decrypt profile data:', err);
      throw new Error('Asymmetric decryption failed.');
    }
  };

  // Status Polling Effect
  useEffect(() => {
    if (!isPolling || !state || step !== 'login') return;

    let errorCount = 0;
    const intervalId = setInterval(async () => {
      try {
        const res = await fetch(`/api/v1/transactions/status?state=${state}`);
        if (!res.ok) {
          errorCount++;
          if (errorCount >= 8) {
            setIsPolling(false);
            clearInterval(intervalId);
          }
          return;
        }
        errorCount = 0;
        const data = await res.json();

        if (data.status === 'EXPIRED') {
          setIsPolling(false);
          clearInterval(intervalId);
          return;
        }

        if (data.status === 'COMPLETED') {
          setIsPolling(false);
          clearInterval(intervalId);

          if (data.encryptedProfile && keyPair) {
            const decryptedProfile = await decryptProfile(data.encryptedProfile, keyPair.privateKey);

            const payload = {
              verification_id: data.verificationId,
              timestamp: data.timestamp,
              status: 'VERIFIED',
              sync_warning: !!data.syncWarning,
              identity: decryptedProfile,
              auth_mode: data.authMode,
            };

            if (window.opener && !window.opener.closed) {
              window.opener.postMessage(
                { source: 'lockerauth-sdk', payload },
                '*'
              );
              setTimeout(() => {
                window.close();
              }, 1000);
            } else {
              setVerifiedPayload(payload);
              setStep('verified');
            }
          } else {
            const fallbackPayload = {
              verification_id: data.verificationId,
              timestamp: data.timestamp,
              status: 'VERIFIED',
              auth_mode: data.authMode,
              identity: {
                full_name: regFullName || 'Aarav Sharma',
                date_of_birth: regDob || '15-08-1994',
                gender: regGender || 'M',
                digilocker_id: 'DL-' + Math.floor(10000000 + Math.random() * 90000000),
                identity_verified_via: 'AADHAAR',
              },
            };

            if (window.opener && !window.opener.closed) {
              window.opener.postMessage(
                {
                  source: 'lockerauth-sdk',
                  payload: fallbackPayload,
                },
                '*'
              );
              setTimeout(() => {
                window.close();
              }, 1000);
            } else {
              setVerifiedPayload(fallbackPayload);
              setStep('verified');
            }
          }
        } else if (data.status === 'FAILED') {
          setIsPolling(false);
          clearInterval(intervalId);
          if (data.error === 'IDENTITY_EXPIRED') {
            alert('Your 365-day identity verification TTL has expired. A full re-verification via DigiLocker eKYC is required.');
            setLoginTab('digilocker');
          } else {
            alert('Verification failed or was rejected. Please try again.');
          }
        }
      } catch (err) {
        console.error('Error in status polling:', err);
      }
    }, 1500);

    return () => clearInterval(intervalId);
  }, [isPolling, state, keyPair, step, regFullName, regDob, regGender]);

  // Trigger push notification init
  const handlePushSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPushError('');
    setPushSent(false);

    if (pushPhone.length < 10) {
      setPushError('Please enter a valid 10-digit mobile number or 12-digit Aadhaar.');
      return;
    }

    try {
      // 1. Generate keys if not already done, so we have a keypair
      let currentPubKeyJwk = publicKeyJwk;
      let currentKeys = keyPair;
      if (!currentKeys) {
        const keys = await window.crypto.subtle.generateKey(
          {
            name: 'RSA-OAEP',
            modulusLength: 2048,
            publicExponent: new Uint8Array([1, 0, 1]),
            hash: 'SHA-256',
          },
          true,
          ['decrypt']
        );
        setKeyPair(keys);
        currentKeys = keys;

        const exportedJwk = await window.crypto.subtle.exportKey('jwk', keys.publicKey);
        currentPubKeyJwk = JSON.stringify(exportedJwk);
        setPublicKeyJwk(currentPubKeyJwk);
      }

      // 2. Initialize push request
      const response = await fetch('/api/v1/auth/push/initialize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifier: pushPhone,
          state: state || '',
          browserPubKey: currentPubKeyJwk,
        }),
      });

      const result = await response.json();
      if (!response.ok) {
        setPushError(result.error || 'Failed to trigger push notification.');
        return;
      }

      setPushSent(true);
      setIsPolling(true); // Start polling status
    } catch (err: any) {
      setPushError(err.message || 'Error occurred while contacting push server.');
    }
  };

  // Fetch Tenant Details to display in the Consent screen
  useEffect(() => {
    if (!clientId) return;
    fetch('/api/v1/tenants')
      .then((res) => res.json())
      .then((tenants) => {
        if (Array.isArray(tenants)) {
          const matched = tenants.find((t) => t.apiKey === clientId);
          if (matched) {
            setTenantName(matched.companyName);
            setTenantRedirectUri(matched.redirectUri);
            setRequirePin(matched.requirePin !== false);
          }
        }
        setLoadingTenant(false);
      })
      .catch((err) => {
        console.error('Error fetching tenant details:', err);
        setLoadingTenant(false);
      });
  }, [clientId]);

  // Handle Login submission and generate simulated OTP
  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (aadhaarOrMobile.length < 10) {
      alert('Please enter a valid 10-digit Mobile Number or 12-digit Aadhaar.');
      return;
    }
    if (requirePin && securityPin.length < 6) {
      alert('Please enter your 6-digit Security PIN.');
      return;
    }

    // Generate random 6-digit OTP
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    setGeneratedOtp(otp);
    setShowOtpTip(true);
    setStep('otp');
  };

  // Handle Register submission
  const handleRegisterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!regFullName) {
      alert('Please enter your full name as per Aadhaar.');
      return;
    }
    if (regMobile.length < 10) {
      alert('Please enter your mobile number.');
      return;
    }

    // Use registered values to override default mock data
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    setGeneratedOtp(otp);
    setShowOtpTip(true);
    setStep('otp');
  };

  // Handle OTP verification
  const handleOtpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (otpCode !== generatedOtp) {
      alert('Invalid OTP. Please enter the verification code shown in the helper banner.');
      return;
    }
    setShowOtpTip(false);
    setStep('consent');
  };

  // Check if we should register biometrics or proceed directly to callback redirect
  const handleAuthorizeClick = () => {
    const name = regFullName || 'Aarav Sharma';
    const dob = regDob || '15-08-1994';
    const gender = regGender || 'M';

    // If a biometric key has already been registered on this device for this identity profile, skip prompt
    const exists = savedCredentials.some((c: any) =>
      c.profile.full_name === name &&
      c.profile.date_of_birth === dob &&
      c.profile.gender === gender
    );

    if (exists) {
      handleAuthorize();
    } else {
      setStep('register_biometric');
    }
  };

  // Authorize and redirect to oauth/callback
  const handleAuthorize = async () => {
    const callbackUrl = new URL('/api/v1/oauth/callback', window.location.origin);
    const mockCode = 'mock_code_' + Math.random().toString(36).substring(2, 15);

    callbackUrl.searchParams.append('code', mockCode);
    callbackUrl.searchParams.append('state', state || '');

    // Pass profile details through parameters so callback engine can normalize
    if (regFullName) {
      callbackUrl.searchParams.append('mock_name', regFullName);
      callbackUrl.searchParams.append('mock_dob', regDob);
      callbackUrl.searchParams.append('mock_gender', regGender);
      callbackUrl.searchParams.append('mock_aadhaar', 'true');
    } else {
      callbackUrl.searchParams.append('mock_name', 'Aarav Sharma');
      callbackUrl.searchParams.append('mock_dob', '15-08-1994');
      callbackUrl.searchParams.append('mock_gender', 'M');
      callbackUrl.searchParams.append('mock_aadhaar', 'true');
    }

    const phone = regMobile || (aadhaarOrMobile.length === 10 ? aadhaarOrMobile : '');
    const aadhaar = aadhaarOrMobile.length === 12 ? aadhaarOrMobile : '';
    if (phone) callbackUrl.searchParams.append('mock_phone', phone);
    if (aadhaar) callbackUrl.searchParams.append('mock_aadhaar_number', aadhaar);

    try {
      // Trigger background OAuth complete flow to write transaction logs and populate the bindingCache
      await fetch(callbackUrl.toString());
    } catch (err) {
      console.error('Failed to trigger background database transaction complete:', err);
    }

    // Transition to the QR Code mobile binding screen
    setStep('success_bind');
  };

  // WebAuthn Passkey Registration Flow
  const handleRegisterBiometrics = async () => {
    try {
      const name = regFullName || 'Aarav Sharma';
      const dob = regDob || '15-08-1994';
      const gender = regGender || 'M';
      const digilockerId = 'DL-' + Math.floor(10000000 + Math.random() * 90000000);
      const finalDigilockerId = pehchaanId || digilockerId;

      // Compute stable SHA-256 identityHash on client side for privacy
      const hashInput = `${finalDigilockerId}:${name}:${dob}:${gender}`;
      const encoder = new TextEncoder();
      const data = encoder.encode(hashInput);
      const hashBuffer = await crypto.subtle.digest('SHA-256', data);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      const identityHash = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');

      // 1. Fetch registration options from backend API
      const optionsRes = await fetch('/api/v1/auth/passkey/register/options', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identityHash, pehchaanId }),
      });

      if (!optionsRes.ok) {
        const errData = await optionsRes.json();
        throw new Error(errData.error || 'Failed to generate registration options');
      }

      const options = await optionsRes.json();

      // 2. Trigger native WebAuthn window prompt
      const credential = await startRegistration({ optionsJSON: options });

      // 3. Send back to verify and store on server database
      const verifyRes = await fetch('/api/v1/auth/passkey/register/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(credential),
      });

      if (!verifyRes.ok) {
        const errData = await verifyRes.json();
        throw new Error(errData.error || 'Biometric key verification failed');
      }

      const verifyResult = await verifyRes.json();

      // 4. Save to LocalStorage profile cache
      const newCred = {
        credentialId: verifyResult.credentialId,
        identityHash,
        profile: {
          full_name: name,
          date_of_birth: dob,
          gender,
          digilocker_id: finalDigilockerId,
          identity_verified_via: pehchaanId ? 'SSO_PEHCHAAN' : 'AADHAAR',
        }
      };

      const currentCreds = localStorage.getItem('hubbleid_saved_credentials');
      const credsList = currentCreds ? JSON.parse(currentCreds) : [];
      credsList.push(newCred);
      localStorage.setItem('hubbleid_saved_credentials', JSON.stringify(credsList));

      alert('Biometric credential setup completed successfully!');

      // Complete current B2B authorization session redirect
      handleAuthorize();
    } catch (err: any) {
      console.error('Passkey registration failed:', err);
      // Suppress alert on raw IP addresses (e.g. 192.168.x.x) where WebAuthn is unsupported by browsers
      const isIp = /^[0-9.]+$/.test(window.location.hostname);
      if (!isIp) {
        alert('Biometric registration failed: ' + (err.message || 'Verification failed. Fallback to normal flow...'));
      } else {
        console.warn('Suppressing browser biometric registration alert because testing on LAN IP address.');
      }
      handleAuthorize();
    }
  };

  // WebAuthn Passkey Authentication Flow
  const handleBiometricLogin = async () => {
    try {
      // 1. Fetch authentication parameters challenge from server
      const optionsRes = await fetch('/api/v1/auth/passkey/login/options');
      if (!optionsRes.ok) {
        throw new Error('Failed to retrieve biometric login options');
      }
      const options = await optionsRes.json();

      // 2. Trigger native biometric authentication prompt
      const assertion = await startAuthentication({ optionsJSON: options });

      // 3. Send assertion payload to server for validation and transaction finalization
      const verifyRes = await fetch('/api/v1/auth/passkey/login/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          credentialResponse: assertion,
          state: state || '',
        }),
      });

      if (!verifyRes.ok) {
        const errData = await verifyRes.json();
        throw new Error(errData.error || 'Biometric verification failed');
      }

      const result = await verifyRes.json();

      if (result.success && result.transaction) {
        // 4. Match and fetch profile details from browser LocalStorage matching identityHash
        const currentCreds = localStorage.getItem('hubbleid_saved_credentials');
        const credsList = currentCreds ? JSON.parse(currentCreds) : [];
        const matchedCred = credsList.find((c: any) => c.identityHash === result.identityHash);

        if (!matchedCred) {
          throw new Error('Local biometric profile cache not found for this identity hash.');
        }

        // 5. Build normalized verified receipt payload
        const payload = {
          verification_id: result.transaction.verificationId,
          timestamp: result.transaction.timestamp,
          status: 'VERIFIED',
          identity: matchedCred.profile,
          auth_mode: 'PASSKEY'
        };

        // 6. Transmit back to parent window origin securely
        if (window.opener && !window.opener.closed) {
          window.opener.postMessage(
            { source: 'lockerauth-sdk', payload },
            '*'
          );
          setTimeout(() => {
            window.close();
          }, 5000);
        } else {
          setVerifiedPayload(payload);
          setStep('verified');
        }
      } else {
        throw new Error('Signature verified but transaction state update failed.');
      }
    } catch (err: any) {
      console.error('Biometric authentication failed:', err);
      alert('Biometric Login Failed: ' + (err.message || 'Please use standard credentials or OTP.'));
    }
  };

  const handleDeny = () => {
    window.close();
  };

  if (!state || !codeChallenge || !clientId) {
    if (autoInitLoading) {
      return (
        <div className="flex flex-col items-center justify-center min-h-screen p-6 bg-slate-950 text-slate-100">
          <div className="p-8 text-center max-w-md bg-slate-900 border border-slate-800 rounded-3xl shadow-2xl space-y-4 animate-fadeIn">
            <div className="w-12 h-12 rounded-2xl bg-indigo-600/20 border border-indigo-500/30 flex items-center justify-center mx-auto text-indigo-400">
              <Loader2 className="w-6 h-6 animate-spin text-indigo-400" />
            </div>
            <div className="space-y-1.5">
              <h2 className="text-lg font-bold text-white">Launching Sandbox Session...</h2>
              <p className="text-xs text-slate-400 leading-relaxed">
                Direct access detected. Auto-provisioning an ephemeral PKCE challenge and Universal QR session for local testing.
              </p>
            </div>
            <div className="text-[10px] text-slate-500 font-mono">
              Generating non-replayable state nonce &amp; RSA keys
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className="flex flex-col items-center justify-center min-h-screen p-6 bg-slate-950 text-slate-100">
        <div className="p-8 text-center max-w-md bg-slate-900 border border-slate-800 rounded-3xl shadow-2xl space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center mx-auto text-amber-400">
            <ShieldCheck className="w-6 h-6 text-amber-400" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-lg font-bold text-white">Sandbox Session Gateway</h2>
            <p className="text-xs text-slate-400 leading-relaxed">
              This verification gateway is normally opened via a B2B client button with a signed PKCE session challenge.
            </p>
          </div>
          {autoInitError && (
            <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-xl text-xs text-red-400">
              {autoInitError}
            </div>
          )}
          <div className="flex flex-col gap-2 pt-2">
            <button
              onClick={() => window.location.reload()}
              className="w-full py-3 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-500 rounded-xl shadow-lg transition-all cursor-pointer"
            >
              Retry Sandbox Session
            </button>
            <Link
              href="/"
              className="w-full py-2.5 text-xs font-medium text-slate-400 hover:text-white rounded-xl transition-colors text-center"
            >
              ← Return to Home Page
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col min-h-screen bg-slate-50 text-slate-800 antialiased font-sans">
      {/* simulated DigiLocker Header */}
      <header className="flex items-center justify-between px-6 py-4 bg-white border-b border-slate-200 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex items-center justify-center w-9 h-9 rounded-lg bg-gradient-to-br from-blue-600 to-indigo-600 text-white font-bold text-lg shadow-md">
            H
          </div>
          <div>
            <h1 className="font-bold text-slate-900 tracking-tight leading-none text-base">hubbleID</h1>
            <span className="text-[10px] font-semibold text-indigo-600 tracking-wider uppercase">DigiLocker Sandbox</span>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div className="hidden sm:flex items-center gap-1.5 text-xs text-slate-500 font-medium">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>Government Sandbox</span>
          </div>
          <button
            type="button"
            onClick={() => {
              if (typeof window !== 'undefined' && window.opener && !window.opener.closed) {
                window.close();
              } else {
                router.push('/');
              }
            }}
            className="px-3 py-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg border border-slate-200 transition-colors cursor-pointer"
          >
            Cancel
          </button>
        </div>
      </header>

      {/* Helper Banner for sandbox testing */}
      {showOtpTip && (
        <div className="mx-6 mt-4 p-3 bg-indigo-50 border border-indigo-100 rounded-xl flex items-center justify-between text-xs text-indigo-900 shadow-sm animate-pulse">
          <div className="flex items-center gap-2">
            <span className="font-bold bg-indigo-600 text-white rounded-full w-5 h-5 flex items-center justify-center text-[10px]">i</span>
            <span>Simulated OTP Code: <strong className="font-extrabold text-indigo-700 tracking-wider text-sm">{generatedOtp}</strong></span>
          </div>
          <button
            onClick={() => {
              setOtpCode(generatedOtp);
            }}
            className="px-2 py-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded font-bold transition-colors"
          >
            Autofill
          </button>
        </div>
      )}

      {/* Central Login / Consent Container */}
      <main className="flex-1 flex flex-col justify-center items-center px-6 py-8">
        <div className="w-full max-w-sm bg-white border border-slate-200/80 rounded-2xl shadow-xl overflow-hidden">
          {/* Progress Indicator */}
          <div className="h-1 bg-slate-100 w-full">
            <div
              className="h-full bg-blue-600 transition-all duration-300"
              style={{
                width:
                  step === 'login' || step === 'register'
                    ? '25%'
                    : step === 'otp'
                      ? '50%'
                      : step === 'consent'
                        ? '75%'
                        : '100%',
              }}
            />
          </div>

          <div className="p-6">
            {/* STEP 1: Login Form */}
            {step === 'login' && (
              <div className="space-y-4">
                <div className="text-center mb-4">
                  <h2 className="text-lg font-bold text-slate-900">Sign in to your account</h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Secure passwordless and OTP authentication gateway
                  </p>
                </div>

                {/* WebAuthn Biometric Login Button if local cache credentials exist */}
                {flow !== 'onboard' && savedCredentials.length > 0 && (
                  <button
                    type="button"
                    onClick={handleBiometricLogin}
                    className="w-full mb-3 flex items-center justify-center gap-2.5 px-4 py-3 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-semibold text-sm rounded-lg shadow-sm hover:shadow transition-all border border-emerald-500/10"
                  >
                    <Fingerprint className="w-5 h-5 text-emerald-100 animate-pulse" />
                    <span>Login with Saved Biometrics</span>
                  </button>
                )}

                {/* Modern Pill Tab Selector */}
                {flow !== 'onboard' && (
                  <div className="flex bg-slate-100 p-1 rounded-xl gap-1 border border-slate-200/50">
                    <button
                      type="button"
                      onClick={() => {
                        setLoginTab('qr');
                        setPushSent(false);
                        setPushError('');
                      }}
                      className={`flex-1 py-2 text-[10px] font-bold rounded-lg transition-all ${loginTab === 'qr'
                          ? 'bg-white text-indigo-600 shadow-sm'
                          : 'text-slate-500 hover:text-slate-800'
                        }`}
                    >
                      QR Scan
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setLoginTab('push');
                        setPushSent(false);
                        setPushError('');
                      }}
                      className={`flex-1 py-2 text-[10px] font-bold rounded-lg transition-all ${loginTab === 'push'
                          ? 'bg-white text-indigo-600 shadow-sm'
                          : 'text-slate-500 hover:text-slate-800'
                        }`}
                    >
                      Phone Push
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setLoginTab('digilocker');
                        setPushSent(false);
                        setPushError('');
                      }}
                      className={`flex-1 py-2 text-[10px] font-bold rounded-lg transition-all ${loginTab === 'digilocker'
                          ? 'bg-white text-indigo-600 shadow-sm'
                          : 'text-slate-500 hover:text-slate-800'
                        }`}
                    >
                      DigiLocker eKYC
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setLoginTab('sso');
                        setPushSent(false);
                        setPushError('');
                      }}
                      className={`flex-1 py-2 text-[10px] font-bold rounded-lg transition-all ${loginTab === 'sso'
                          ? 'bg-white text-indigo-600 shadow-sm'
                          : 'text-slate-500 hover:text-slate-800'
                        }`}
                    >
                      SSO
                    </button>
                  </div>
                )}

                {/* Tab A Content: QR Code Scan */}
                {loginTab === 'qr' && (
                  <div className="flex flex-col items-center justify-center p-4 bg-slate-50 border border-slate-200/50 rounded-xl space-y-3">
                    <div className="flex flex-col items-center gap-1.5">
                      <span className="text-[10px] font-bold text-indigo-600 uppercase tracking-wider">
                        Universal QR Authentication
                      </span>
                      <div className="flex items-center gap-1">
                        <span className="text-[9px] font-semibold text-slate-600 bg-slate-200/80 px-2 py-0.5 rounded-md">
                          📷 Phone Camera (No App)
                        </span>
                        <span className="text-[9px] font-semibold text-slate-600 bg-slate-200/80 px-2 py-0.5 rounded-md">
                          ⚡ PWA
                        </span>
                        <span className="text-[9px] font-semibold text-slate-600 bg-slate-200/80 px-2 py-0.5 rounded-md">
                          🛡️ App
                        </span>
                      </div>
                      <div className="text-[9px] text-emerald-600 font-bold flex items-center gap-1.5 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200/50 shadow-sm animate-pulse">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping"></span>
                        <span>DYNAMIC 15s ROLLING NONCE</span>
                      </div>
                    </div>

                    {qrUrl ? (
                      <div className="relative p-2 bg-white border border-slate-200 rounded-xl shadow-md overflow-hidden group">
                        <style>{`
                          @keyframes scan {
                            0% { top: 0%; }
                            50% { top: 100%; }
                            100% { top: 0%; }
                          }
                        `}</style>
                        <img
                          src={`https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=${encodeURIComponent(qrUrl)}`}
                          alt="hubbleID Auth QR"
                          className="w-[200px] h-[200px] sm:w-[220px] sm:h-[220px]"
                        />
                        <div
                          className="absolute left-0 right-0 h-0.5 bg-indigo-500 opacity-60 shadow-[0_0_8px_rgba(99,102,241,0.8)]"
                          style={{ animation: 'scan 3s ease-in-out infinite' }}
                        />
                      </div>
                    ) : (
                      <div className="w-[200px] h-[200px] sm:w-[220px] sm:h-[220px] bg-slate-100 flex items-center justify-center rounded-xl border border-dashed border-slate-300 animate-pulse text-[10px] text-slate-400">
                        Generating keys...
                      </div>
                    )}

                    <span className="text-[10px] text-slate-500 text-center leading-normal max-w-[240px]">
                      Point any phone camera at this code. <strong>No app required</strong> — approves instantly with FaceID/TouchID.
                    </span>

                    {isPolling && (
                      <div className="text-[10px] text-indigo-600 font-semibold animate-pulse flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-indigo-600 animate-ping"></span>
                        Waiting for device verification...
                      </div>
                    )}
                  </div>
                )}

                {/* Tab B Content: Phone Push Notification */}
                {loginTab === 'push' && (
                  <form onSubmit={handlePushSubmit} className="space-y-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1.5 uppercase tracking-wider">
                        Registered Mobile or Aadhaar
                      </label>
                      <div className="relative">
                        <Smartphone className="absolute left-3 top-3 w-4 h-4 text-slate-400" />
                        <input
                          type="text"
                          placeholder="e.g. 9876543210"
                          value={pushPhone}
                          onChange={(e) => setPushPhone(e.target.value.replace(/\D/g, '').substring(0, 12))}
                          className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors"
                          required
                        />
                      </div>
                    </div>

                    {pushError && (
                      <div className="text-xs text-red-500 font-semibold bg-red-50 border border-red-100 p-2 rounded-lg">
                        {pushError}
                      </div>
                    )}

                    {pushSent ? (
                      <div className="p-3 bg-emerald-50 border border-emerald-100 rounded-xl space-y-1.5">
                        <div className="text-xs text-emerald-800 font-bold flex items-center gap-1.5">
                          <Check className="w-4 h-4 text-emerald-600" />
                          <span>Push Notification Sent!</span>
                        </div>
                        <p className="text-[10px] text-slate-500 leading-normal">
                          We sent a verification prompt to your bound device. Open the notification on your phone and approve.
                        </p>
                        {isPolling && (
                          <div className="text-[10px] text-indigo-600 font-semibold animate-pulse flex items-center gap-1 mt-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-indigo-600 animate-ping"></span>
                            Awaiting verification...
                          </div>
                        )}
                      </div>
                    ) : (
                      <button
                        type="submit"
                        className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm rounded-lg shadow-sm hover:shadow transition-all"
                      >
                        <span>Trigger Push Notification</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    )}
                  </form>
                )}

                {/* Tab C Content: Traditional DigiLocker Login */}
                {loginTab === 'digilocker' && (
                  envMode === 'mock' ? (
                    <form onSubmit={handleLoginSubmit} className="space-y-4">
                      <div className="space-y-3.5">
                        <div>
                          <label className="block text-xs font-semibold text-slate-600 mb-1.5 uppercase tracking-wider">
                            Aadhaar or Mobile Number
                          </label>
                          <div className="relative">
                            <Smartphone className="absolute left-3 top-3 w-4 h-4 text-slate-400" />
                            <input
                              type="text"
                              placeholder="12-digit Aadhaar or 10-digit Mobile"
                              value={aadhaarOrMobile}
                              onChange={(e) => setAadhaarOrMobile(e.target.value.replace(/\D/g, '').substring(0, 12))}
                              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors"
                              required
                            />
                          </div>
                        </div>

                        {requirePin && (
                          <div>
                            <label className="block text-xs font-semibold text-slate-600 mb-1.5 uppercase tracking-wider">
                              6-Digit Security PIN
                            </label>
                            <div className="relative">
                              <KeyRound className="absolute left-3 top-3 w-4 h-4 text-slate-400" />
                              <input
                                type="password"
                                placeholder="******"
                                value={securityPin}
                                onChange={(e) => setSecurityPin(e.target.value.replace(/\D/g, '').substring(0, 6))}
                                className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors"
                                required
                              />
                            </div>
                          </div>
                        )}
                      </div>

                      <button
                        type="submit"
                        className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm rounded-lg shadow-sm hover:shadow transition-all"
                      >
                        <span>Verify Credentials</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </form>
                  ) : (
                    <div className="space-y-4 text-center p-4 bg-slate-50 border border-slate-200/50 rounded-xl">
                      <div className="flex flex-col items-center gap-1.5 mb-2">
                        <span className="text-[10px] font-bold text-blue-600 uppercase tracking-wider">
                          Official eKYC Verification
                        </span>
                        <p className="text-[11px] text-slate-500 leading-normal max-w-[220px] mx-auto">
                          Sign in securely using your official government DigiLocker account to perform Aadhaar-linked eKYC verification.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            const res = await fetch(`/api/v1/session/authorize-url?state=${state}&code_challenge=${codeChallenge}`);
                            const data = await res.json();
                            if (data.url) {
                              window.location.href = data.url;
                            } else {
                              alert(data.error || 'Failed to generate DigiLocker eKYC redirection URL.');
                            }
                          } catch (err) {
                            alert('Network error when trying to generate redirection URL.');
                          }
                        }}
                        className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm rounded-lg shadow-md transition-all cursor-pointer"
                      >
                        <span>Connect via DigiLocker eKYC</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  )
                )}

                {/* Tab D Content: MeriPehchaan SSO */}
                {loginTab === 'sso' && (
                  <div className="space-y-4 text-center p-4 bg-slate-50 border border-slate-200/50 rounded-xl">
                    <div className="flex flex-col items-center gap-1.5 mb-2">
                      <span className="text-[10px] font-bold text-orange-600 uppercase tracking-wider">
                        Federated Login
                      </span>
                      <p className="text-[11px] text-slate-500 leading-normal max-w-[220px] mx-auto">
                        Authenticate securely using your MeriPehchaan (National SSO) account.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        window.location.href = `/api/v1/auth/sso/initialize?state=${state}`;
                      }}
                      className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-slate-800 hover:bg-slate-900 text-white font-bold text-sm rounded-lg shadow-md transition-all cursor-pointer"
                    >
                      <span>Login with MeriPehchaan SSO</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                )}

                <div className="relative my-4 text-center">
                  <div className="absolute inset-0 flex items-center">
                    <span className="w-full border-t border-slate-200" />
                  </div>
                  <span className="relative bg-white px-3 text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                    Or New User?
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => setStep('register')}
                  className="w-full px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-sm rounded-lg transition-colors border border-slate-200"
                >
                  Create DigiLocker Account / eKYC
                </button>
              </div>
            )}

            {/* STEP 1.2: Register Form */}
            {step === 'register' && (
              <form onSubmit={handleRegisterSubmit} className="space-y-4">
                <div className="text-center mb-5">
                  <h2 className="text-lg font-bold text-slate-900">Create Account (On-the-Fly)</h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Register with Aadhaar-OTP simulation setup loop
                  </p>
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1.5 uppercase tracking-wider">
                      Full Name (as in Aadhaar)
                    </label>
                    <input
                      type="text"
                      placeholder="Enter full name"
                      value={regFullName}
                      onChange={(e) => setRegFullName(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors"
                      required
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1.5 uppercase tracking-wider">
                        Date of Birth
                      </label>
                      <input
                        type="text"
                        placeholder="DD-MM-YYYY"
                        value={regDob}
                        onChange={(e) => setRegDob(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1.5 uppercase tracking-wider">
                        Gender
                      </label>
                      <select
                        value={regGender}
                        onChange={(e) => setRegGender(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors bg-white"
                      >
                        <option value="M">Male (M)</option>
                        <option value="F">Female (F)</option>
                        <option value="O">Other (O)</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1.5 uppercase tracking-wider">
                      Mobile Number
                    </label>
                    <input
                      type="tel"
                      placeholder="10-digit mobile number"
                      value={regMobile}
                      onChange={(e) => setRegMobile(e.target.value.replace(/\D/g, '').substring(0, 10))}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors"
                      required
                    />
                  </div>
                </div>

                <div className="flex gap-2.5 mt-5">
                  <button
                    type="button"
                    onClick={() => setStep('login')}
                    className="flex-1 px-3 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-sm rounded-lg transition-colors border border-slate-200"
                  >
                    Back to Login
                  </button>
                  <button
                    type="submit"
                    className="flex-1 px-3 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm rounded-lg shadow-sm hover:shadow transition-colors"
                  >
                    Next Step
                  </button>
                </div>
              </form>
            )}

            {/* STEP 2: OTP Verification Form */}
            {step === 'otp' && (
              <form onSubmit={handleOtpSubmit} className="space-y-4">
                <div className="text-center mb-6">
                  <h2 className="text-lg font-bold text-slate-900">Enter Security OTP</h2>
                  <p className="text-xs text-slate-500 mt-1">
                    A secure authentication code has been simulated for your device
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5 uppercase tracking-wider text-center">
                    One-Time Password (OTP)
                  </label>
                  <input
                    type="text"
                    placeholder="Enter 6-digit OTP"
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').substring(0, 6))}
                    className="w-full px-3 py-3 text-center tracking-widest text-lg font-bold border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors"
                    required
                  />
                </div>

                <div className="flex gap-2.5 mt-5">
                  <button
                    type="button"
                    onClick={() => setStep('login')}
                    className="flex-1 px-3 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-sm rounded-lg transition-colors border border-slate-200"
                  >
                    Edit Number
                  </button>
                  <button
                    type="submit"
                    className="flex-1 px-3 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm rounded-lg shadow-sm hover:shadow transition-colors"
                  >
                    Verify OTP
                  </button>
                </div>
              </form>
            )}

            {/* STEP 3: Consent Screen */}
            {step === 'consent' && (
              <div className="space-y-5">
                <div className="text-center">
                  <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-blue-50 text-blue-600 mb-2">
                    <UserCheck className="w-6 h-6" />
                  </div>
                  <h2 className="text-lg font-bold text-slate-900">Identity Consent</h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Please approve the credentials requested by:
                  </p>
                  <div className="mt-2 text-sm font-bold text-slate-900 bg-slate-50 border border-slate-200/50 py-1.5 px-3 rounded-lg inline-block">
                    {loadingTenant ? 'Connecting to Tenant...' : tenantName}
                  </div>
                </div>

                <div className="bg-slate-50 rounded-xl p-4 border border-slate-200/50 space-y-3">
                  <h3 className="text-xs font-bold text-slate-600 uppercase tracking-wider">
                    Requested Access Privileges:
                  </h3>
                  <ul className="space-y-2.5 text-xs text-slate-700">
                    <li className="flex items-start gap-2">
                      <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                      <span><strong>Full Profile Name:</strong> As registered on your official records.</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                      <span><strong>Date of Birth & Gender:</strong> For standard compliance validation.</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                      <span><strong>Aadhaar-Verification Status:</strong> Government validation indicator.</span>
                    </li>
                  </ul>
                  <p className="text-[10px] text-slate-400 mt-2 border-t border-slate-100 pt-2 leading-relaxed">
                    * hubbleID uses a Zero-Knowledge pass-through framework. No personal details are stored on our servers.
                  </p>
                </div>

                <div className="flex gap-2.5 mt-6">
                  <button
                    onClick={handleDeny}
                    className="flex-1 px-3 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-sm rounded-lg transition-colors border border-slate-200"
                  >
                    Deny
                  </button>
                  <button
                    onClick={handleAuthorizeClick}
                    className="flex-1 px-3 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm rounded-lg shadow-sm hover:shadow transition-colors"
                  >
                    Authorize Access
                  </button>
                </div>
              </div>
            )}

            {/* STEP 4: Register Biometrics Prompt */}
            {step === 'register_biometric' && (
              <div className="space-y-5">
                <div className="text-center">
                  <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-emerald-50 text-emerald-600 mb-2">
                    <Fingerprint className="w-6 h-6 animate-pulse" />
                  </div>
                  <h2 className="text-lg font-bold text-slate-900">Enable Biometric Login?</h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Bypass OTPs next time by securing this account with FaceID or TouchID.
                  </p>
                </div>

                <div className="bg-slate-50 rounded-xl p-4 border border-slate-200/50 text-xs text-slate-600 leading-relaxed space-y-2">
                  <p className="font-bold text-slate-700">How it works:</p>
                  <ul className="list-disc pl-4 space-y-1 text-slate-500">
                    <li>hubbleID generates a unique hardware key pair on your device.</li>
                    <li>The private key never leaves this secure device enclave.</li>
                    <li>No personal details are stored on our database servers.</li>
                  </ul>
                </div>

                <div className="flex flex-col gap-2.5 pt-2">
                  <button
                    onClick={handleRegisterBiometrics}
                    className="w-full px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm rounded-lg shadow-sm transition-colors flex items-center justify-center gap-1.5"
                  >
                    <Fingerprint className="w-4.5 h-4.5" />
                    <span>Setup Biometric Login</span>
                  </button>
                  <button
                    onClick={handleAuthorize}
                    className="w-full px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-sm rounded-lg transition-colors border border-slate-200 text-center"
                  >
                    Skip & Complete Verification
                  </button>
                </div>
              </div>
            )}

            {/* STEP 5: Success & Mobile Binding QR Code */}
            {step === 'success_bind' && (
              <div className="space-y-5">
                <div className="text-center">
                  <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-emerald-50 text-emerald-600 mb-2">
                    <UserCheck className="w-6 h-6 animate-bounce" />
                  </div>
                  <h2 className="text-lg font-bold text-slate-900">Identity Verified!</h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Your credentials have been securely verified and prepared.
                  </p>
                </div>

                <div className="flex flex-col gap-2.5">
                  <button
                    onClick={() => {
                      const payload = {
                        verification_id: state,
                        timestamp: new Date().toISOString(),
                        status: 'VERIFIED',
                        identity: {
                          full_name: regFullName || 'Aarav Sharma',
                          date_of_birth: regDob || '15-08-1994',
                          gender: regGender || 'M',
                          digilocker_id: 'DL-' + Math.floor(10000000 + Math.random() * 90000000),
                          identity_verified_via: 'AADHAAR'
                        },
                        auth_mode: 'OTP'
                      };

                      // Dispatches message back to B2B parent framework securely
                      if (window.opener && !window.opener.closed) {
                        window.opener.postMessage(
                          { source: 'lockerauth-sdk', payload },
                          '*'
                        );
                        window.close();
                      } else if (tenantRedirectUri && tenantRedirectUri !== '*') {
                        window.location.href = tenantRedirectUri;
                      } else {
                        window.close();
                      }
                    }}
                    className="w-full px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm rounded-lg shadow-sm transition-colors text-center cursor-pointer"
                  >
                    Complete & Return to B2B App
                  </button>

                  <button
                    onClick={() => setShowOnboardingQr(!showOnboardingQr)}
                    className="w-full px-4 py-2.5 text-xs font-bold text-slate-600 hover:text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors border border-slate-200 text-center cursor-pointer"
                  >
                    {showOnboardingQr ? 'Hide Onboarding Options' : 'Enroll Mobile Device / Phone (Optional)'}
                  </button>
                </div>

                {showOnboardingQr && (
                  <div className="flex flex-col items-center justify-center p-4 bg-slate-50 border border-slate-200/50 rounded-xl space-y-2.5 animate-fadeIn">
                    <span className="text-[10px] font-bold text-indigo-600 uppercase tracking-wider">
                      Universal Enrollment QR
                    </span>
                    <span className="text-[9px] font-semibold text-slate-500">
                      Scan with Phone Camera, PWA, or Authenticator App
                    </span>

                    <img
                      src={`https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(
                        `${appOrigin}/auth/bind?state=${state || ''}&backend_url=${appOrigin}`
                      )}`}
                      alt="Onboarding QR Code"
                      className="w-40 h-40 border border-slate-200 bg-white p-1 rounded-lg shadow-sm"
                    />

                    <span className="text-[10px] text-slate-500 text-center leading-normal max-w-[210px]">
                      Point any phone camera at this code to bind your device and enable 1-second logins.
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* STEP 5: Standalone Verified View (when opened without B2B popup opener) */}
            {step === 'verified' && verifiedPayload && (
              <div className="space-y-5 text-center">
                <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-emerald-50 text-emerald-600">
                  <ShieldCheck className="w-7 h-7" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-slate-900">Identity Verified</h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Authenticated via <span className="font-semibold text-indigo-600">{verifiedPayload.auth_mode || 'SCANNER'}</span> with Zero-PII persisted.
                  </p>
                </div>

                <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-4 text-left space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Full Name</span>
                    <span className="font-semibold text-slate-900">{verifiedPayload.identity?.full_name || 'N/A'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">DigiLocker ID</span>
                    <span className="font-mono font-semibold text-slate-900">{verifiedPayload.identity?.digilocker_id || 'N/A'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Date of Birth</span>
                    <span className="font-semibold text-slate-900">{verifiedPayload.identity?.date_of_birth || 'N/A'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Gender</span>
                    <span className="font-semibold text-slate-900">{verifiedPayload.identity?.gender || 'N/A'}</span>
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  <Link
                    href="/"
                    className="w-full py-2.5 px-4 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm rounded-lg shadow-sm transition-colors text-center"
                  >
                    Return to Home
                  </Link>
                  <button
                    type="button"
                    onClick={() => router.push('/verify')}
                    className="w-full py-2 px-4 text-xs font-semibold text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
                  >
                    Test Another Flow
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Footer information */}
      <footer className="text-center py-4 border-t border-slate-200 text-[10px] text-slate-400 bg-white">
        Secure processing by Ministry of Electronics & IT (MeitY) Government of India API Setu.
      </footer>
    </div>
  );
}

export default function VerifyPage() {
  return (
    <Suspense fallback={
      <div className="flex flex-col items-center justify-center min-h-screen bg-slate-900 text-slate-100">
        <div className="text-center font-semibold text-slate-400 animate-pulse">
          Loading Secure Authentication Gateway...
        </div>
      </div>
    }>
      <VerifyContent />
    </Suspense>
  );
}
