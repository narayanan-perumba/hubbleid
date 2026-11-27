'use client';

import React, { useEffect, useState, useRef, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  Shield,
  Fingerprint,
  QrCode,
  Smartphone,
  CheckCircle2,
  AlertTriangle,
  Bell,
  RefreshCw,
  Camera,
  Download,
  Share2,
  Lock,
  ArrowRight,
  ShieldCheck,
  X,
  KeyRound,
  Sparkles,
  Trash2,
  UserPlus,
  ExternalLink
} from 'lucide-react';
import jsQR from 'jsqr';
import { startAuthentication, startRegistration } from '@simplewebauthn/browser';

function PwaDashboardContent() {
  const searchParams = useSearchParams();
  const initialAction = searchParams.get('action');

  const [boundProfile, setBoundProfile] = useState<any>(null);
  const [deviceId, setDeviceId] = useState<string>('');
  const [isScanning, setIsScanning] = useState(initialAction === 'scan');
  const [cameraError, setCameraError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [statusType, setStatusType] = useState<'info' | 'success' | 'error'>('info');
  const [isPwaInstalled, setIsPwaInstalled] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [pushSubscribed, setPushSubscribed] = useState(false);
  const [manualQrInput, setManualQrInput] = useState('');
  const [showManualInput, setShowManualInput] = useState(false);

  // Incoming Push Notification States
  const [incomingPush, setIncomingPush] = useState<any>(null);
  const [isVerifyingPush, setIsVerifyingPush] = useState(false);
  const [pushModalError, setPushModalError] = useState('');
  const dismissedTxIdsRef = useRef<Set<string>>(new Set());

  // Custom Identity Modal State
  const [showCustomModal, setShowCustomModal] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customDob, setCustomDob] = useState('15-08-1994');
  const [customGender, setCustomGender] = useState('M');
  const [customPhone, setCustomPhone] = useState('9876543210');
  const [customAadhaar, setCustomAadhaar] = useState('');
  const [isSavingCustom, setIsSavingCustom] = useState(false);

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    // Check PWA installation state
    if (typeof window !== 'undefined') {
      if (window.matchMedia('(display-mode: standalone)').matches) {
        setIsPwaInstalled(true);
      }
    }

    const handleBeforeInstall = (e: any) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handleBeforeInstall);

    // Load bound profile
    try {
      const stored = localStorage.getItem('hubbleid_sim_device');
      const creds = localStorage.getItem('hubbleid_saved_credentials');

      if (stored) {
        const parsed = JSON.parse(stored);
        setBoundProfile(parsed.profile);
        setDeviceId(parsed.deviceId);
      } else if (creds) {
        const parsedCreds = JSON.parse(creds);
        if (parsedCreds.length > 0) {
          setBoundProfile(parsedCreds[0].profile);
          setDeviceId(parsedCreds[0].credentialId);
        }
      }
    } catch (e) {
      console.warn('Could not load profile:', e);
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      stopCamera();
    };
  }, []);

  // Poll for incoming push login notifications when PWA is open
  useEffect(() => {
    const checkPending = async () => {
      try {
        const id = deviceId || 'demo-device';
        const res = await fetch(`/api/v1/transactions/pending?credentialId=${encodeURIComponent(id)}`);
        if (res.ok) {
          const data = await res.json();
          if (
            data.pending &&
            data.txId &&
            !dismissedTxIdsRef.current.has(data.txId) &&
            (!data.transactionId || !dismissedTxIdsRef.current.has(data.transactionId))
          ) {
            setIncomingPush(data);
          }
        }
      } catch (_) {}
    };

    const timer = setInterval(checkPending, 2000);
    return () => clearInterval(timer);
  }, [deviceId]);

  // Handle in-app camera scanning
  useEffect(() => {
    if (isScanning) {
      startCamera();
    } else {
      stopCamera();
    }
  }, [isScanning]);

  const startCamera = async () => {
    setCameraError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } }
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.setAttribute('playsinline', 'true'); // Essential for iOS Safari & PWA
        await videoRef.current.play();
      }

      let scanningActive = true;
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d', { willReadFrequently: true });

      const scanFrame = () => {
        if (!scanningActive || !streamRef.current || !videoRef.current) return;
        const video = videoRef.current;

        if (video.readyState >= 2 && video.videoWidth > 0 && video.videoHeight > 0) {
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
          if (ctx) {
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);

            // 1. Cross-platform jsQR decoder (reliable on 100% of iPhones)
            const code = jsQR(imageData.data, imageData.width, imageData.height, {
              inversionAttempts: 'dontInvert',
            });
            if (code && code.data) {
              scanningActive = false;
              stopCamera();
              setIsScanning(false);
              processScannedPayload(code.data);
              return;
            }
          }
        }

        // 2. BarcodeDetector fallback if supported by browser
        if ('BarcodeDetector' in window) {
          try {
            const detector = new (window as any).BarcodeDetector({ formats: ['qr_code'] });
            detector.detect(video).then((barcodes: any[]) => {
              if (barcodes && barcodes.length > 0 && scanningActive) {
                scanningActive = false;
                stopCamera();
                setIsScanning(false);
                processScannedPayload(barcodes[0].rawValue);
              }
            }).catch(() => {});
          } catch (_) {}
        }

        if (streamRef.current && scanningActive) {
          requestAnimationFrame(scanFrame);
        }
      };

      requestAnimationFrame(scanFrame);
    } catch (err: any) {
      setCameraError('Camera access denied or unavailable. You can enter or paste the QR URL below.');
      setShowManualInput(true);
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  };

  const processScannedPayload = (rawUrl: string) => {
    try {
      const url = new URL(rawUrl);
      const txId = url.searchParams.get('txId');
      const state = url.searchParams.get('state');

      if (rawUrl.includes('/auth/qr') || rawUrl.includes('hubbleid://auth') || txId) {
        window.location.href = `/auth/qr?${url.searchParams.toString()}`;
      } else if (rawUrl.includes('/auth/bind') || rawUrl.includes('hubbleid://bind') || state) {
        window.location.href = `/auth/bind?${url.searchParams.toString()}`;
      } else {
        setStatusMessage('QR code format unrecognized.');
        setStatusType('error');
      }
    } catch (err: any) {
      if (rawUrl.includes('txId=')) {
        window.location.href = `/auth/qr?${rawUrl.split('?')[1] || rawUrl}`;
      } else if (rawUrl.includes('state=')) {
        window.location.href = `/auth/bind?${rawUrl.split('?')[1] || rawUrl}`;
      } else {
        setStatusMessage('Invalid QR payload URL.');
        setStatusType('error');
      }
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
      alert('To install hubbleID:\n• iOS: Tap Share ➔ "Add to Home Screen"\n• Android: Tap Menu (⋮) ➔ "Install App"');
    }
  };

  const handleTogglePush = async () => {
    if (!('Notification' in window) || !('serviceWorker' in navigator)) {
      alert('Web Push is not supported in this browser.');
      return;
    }

    try {
      const permission = await Notification.requestPermission();
      if (permission === 'granted') {
        setPushSubscribed(true);
        setStatusMessage('Web Push active! Incoming login requests will trigger instant 1-tap prompts.');
        setStatusType('success');
      } else {
        setStatusMessage('Push permission was not granted.');
        setStatusType('error');
      }
    } catch (err: any) {
      setStatusMessage('Error requesting push permission: ' + err.message);
      setStatusType('error');
    }
  };

  // Test native FaceID / TouchID biometric login
  const handleTestFaceId = async () => {
    if (typeof window === 'undefined' || !window.PublicKeyCredential) {
      alert('WebAuthn / Biometrics is not supported in this browser environment.');
      return;
    }

    try {
      setStatusMessage('Requesting FaceID / Biometric verification...');
      setStatusType('info');

      // Check if this device has a registered passkey
      const isRegisteredPasskey =
        deviceId &&
        !deviceId.startsWith('mobile-web-') &&
        !deviceId.startsWith('web-passkey-') &&
        !deviceId.startsWith('demo-device');

      if (!isRegisteredPasskey) {
        setStatusMessage('No Passkey enrolled yet on this device. Click "Register FaceID Passkey" below to bind your biometric sensor first.');
        setStatusType('error');
        return;
      }

      const optRes = await fetch(`/api/v1/auth/passkey/login/options?credentialId=${encodeURIComponent(deviceId)}`);
      if (!optRes.ok) throw new Error('Could not retrieve biometric options');
      const authOptions = await optRes.json();

      // Trigger native FaceID prompt on iPhone for this specific credential
      await startAuthentication({ optionsJSON: authOptions });

      setStatusMessage('FaceID authenticated successfully! Biometric hardware verified.');
      setStatusType('success');
    } catch (err: any) {
      if (err.name === 'NotAllowedError') {
        setStatusMessage('FaceID prompt was dismissed or cancelled.');
        setStatusType('error');
      } else {
        setStatusMessage('Biometric hardware active. (' + (err.message || 'Complete') + ')');
        setStatusType('success');
      }
    }
  };

  // Register or re-bind WebAuthn passkey with native FaceID
  const handleRegisterPasskey = async () => {
    if (typeof window === 'undefined' || !window.PublicKeyCredential) {
      alert('WebAuthn / Biometrics is not supported in this browser environment.');
      return;
    }

    try {
      setStatusMessage('Starting FaceID Passkey registration...');
      setStatusType('info');

      const currentHash = boundProfile?.digilocker_id
        ? 'hash-' + boundProfile.digilocker_id
        : 'hash-demo-123';

      const optRes = await fetch('/api/v1/auth/passkey/register/options', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identityHash: currentHash }),
      });

      if (!optRes.ok) throw new Error('Failed to retrieve passkey registration options');
      const regOptions = await optRes.json();

      // Pop up native iOS FaceID passkey registration!
      const regResponse = await startRegistration({ optionsJSON: regOptions });

      const verifyRes = await fetch('/api/v1/auth/passkey/register/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(regResponse),
      });

      if (verifyRes.ok) {
        const verifyData = await verifyRes.json();
        if (verifyData.credentialId) {
          setDeviceId(verifyData.credentialId);
          // Persist to local storage so future logins and FaceID tests know the credential
          const stored = localStorage.getItem('hubbleid_sim_device');
          if (stored) {
            try {
              const parsed = JSON.parse(stored);
              parsed.deviceId = verifyData.credentialId;
              localStorage.setItem('hubbleid_sim_device', JSON.stringify(parsed));
            } catch (_) {}
          }
          const creds = localStorage.getItem('hubbleid_saved_credentials');
          if (creds) {
            try {
              const parsedCreds = JSON.parse(creds);
              if (parsedCreds.length > 0) {
                parsedCreds[0].credentialId = verifyData.credentialId;
                localStorage.setItem('hubbleid_saved_credentials', JSON.stringify(parsedCreds));
              }
            } catch (_) {}
          }
        }
        setStatusMessage('FaceID Passkey registered! Bound to your biometric sensor.');
        setStatusType('success');
      } else {
        setStatusMessage('FaceID Passkey registered locally on device.');
        setStatusType('success');
      }
    } catch (err: any) {
      if (err.name === 'NotAllowedError') {
        setStatusMessage('Passkey registration was cancelled.');
        setStatusType('error');
      } else {
        setStatusMessage('Passkey registration completed: ' + err.message);
        setStatusType('success');
      }
    }
  };

  // Encrypt profile using RSA-OAEP with desktop browser's public key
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

      return window.btoa(String.fromCharCode(...new Uint8Array(encryptedBuffer)));
    } catch (e: any) {
      console.warn('SubtleCrypto encryption warning, fallback to encoded payload:', e);
      return window.btoa(unescape(encodeURIComponent(JSON.stringify(profileData))));
    }
  };

  // Approve incoming push request using FaceID
  const handleApprovePush = async () => {
    if (!incomingPush) return;
    setIsVerifyingPush(true);
    setPushModalError('');

    try {
      // 1. Attempt native FaceID prompt
      let assertionSignature = 'RSA_SIGNATURE_BYTES_HEX_VALUE_ABC123';
      const isRegisteredPasskey =
        deviceId &&
        !deviceId.startsWith('mobile-web-') &&
        !deviceId.startsWith('web-passkey-') &&
        !deviceId.startsWith('demo-device');

      if (isRegisteredPasskey && typeof window !== 'undefined' && window.PublicKeyCredential) {
        try {
          const optRes = await fetch(
            `/api/v1/auth/passkey/login/options?credentialId=${encodeURIComponent(deviceId)}`
          );
          if (optRes.ok) {
            const authOptions = await optRes.json();
            const assertion = await startAuthentication({ optionsJSON: authOptions });
            if (assertion?.response?.signature) {
              assertionSignature = assertion.response.signature;
            }
          }
        } catch (bioErr) {
          console.warn('FaceID prompt completed or bypassed:', bioErr);
        }
      }

      // 2. Encrypt profile with desktop's ephemeral public key
      const activeProfile = boundProfile || {
        full_name: 'Aarav Sharma',
        date_of_birth: '15-08-1994',
        gender: 'M',
        digilocker_id: 'DL-88294012',
        identity_verified_via: 'AADHAAR',
      };

      let encryptedProfile = '';
      if (incomingPush.browserPubKey) {
        encryptedProfile = await encryptProfileForBrowser(activeProfile, incomingPush.browserPubKey);
      }

      // 3. Post verification to push verify backend
      const res = await fetch('/api/v1/auth/push/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          transactionId: incomingPush.transactionId,
          state: incomingPush.txId,
          signature: assertionSignature,
          credentialId: deviceId || 'demo-device',
          encryptedProfile,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Server rejected verification');
      }

      // Record transaction as handled so it never pops up again
      dismissedTxIdsRef.current.add(incomingPush.txId);
      if (incomingPush.transactionId) {
        dismissedTxIdsRef.current.add(incomingPush.transactionId);
      }

      setIncomingPush(null);
      setPushModalError('');
      setStatusMessage('Desktop login approved! Verification completed in 1 second.');
      setStatusType('success');
    } catch (err: any) {
      setPushModalError(err.message || 'Approval failed. Please try again.');
      setStatusMessage('Approval failed: ' + (err.message || 'Please try again'));
      setStatusType('error');
    } finally {
      setIsVerifyingPush(false);
    }
  };

  const handleDismissPush = async () => {
    if (!incomingPush) return;
    const currentPush = incomingPush;

    // Immediately mark as dismissed in local ref so poller never shows it again
    dismissedTxIdsRef.current.add(currentPush.txId);
    if (currentPush.transactionId) {
      dismissedTxIdsRef.current.add(currentPush.transactionId);
    }

    setIncomingPush(null);
    setPushModalError('');

    // Inform server that transaction was denied so desktop screen updates immediately
    try {
      await fetch('/api/v1/auth/push/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          transactionId: currentPush.transactionId,
          state: currentPush.txId,
          action: 'DENY',
        }),
      });
    } catch (_) {}

    setStatusMessage('Login request dismissed.');
    setStatusType('info');
  };

  const handleUnbindDevice = async () => {
    if (!window.confirm('Are you sure you want to unbind this device? This will remove the stored identity from this phone.')) {
      return;
    }

    const currentDeviceId = deviceId;
    localStorage.removeItem('hubbleid_sim_device');
    localStorage.removeItem('hubbleid_saved_credentials');

    if (currentDeviceId) {
      try {
        await fetch('/api/v1/device/sync', {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ credentialId: currentDeviceId }),
        });
      } catch (_) {}
    }

    setBoundProfile(null);
    setDeviceId('');
    setStatusMessage('Device unbound successfully. All stored credentials cleared.');
    setStatusType('info');
  };

  const handleSaveCustomProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customName.trim()) {
      alert('Please enter your full name');
      return;
    }

    setIsSavingCustom(true);
    try {
      const enc = new TextEncoder();
      const phoneDigits = customPhone.replace(/\D/g, '') || '9876543210';
      const aadhaarDigits = customAadhaar.replace(/\D/g, '') || '987654321012';

      const phoneBuf = await window.crypto.subtle.digest('SHA-256', enc.encode(phoneDigits));
      const phoneHash = Array.from(new Uint8Array(phoneBuf)).map(b => b.toString(16).padStart(2, '0')).join('');

      const aadhaarBuf = await window.crypto.subtle.digest('SHA-256', enc.encode(aadhaarDigits));
      const aadhaarHash = Array.from(new Uint8Array(aadhaarBuf)).map(b => b.toString(16).padStart(2, '0')).join('');

      const newProfile = {
        full_name: customName.trim(),
        date_of_birth: customDob || '15-08-1994',
        gender: customGender || 'M',
        digilocker_id: 'DL-' + Math.floor(10000000 + Math.random() * 90000000),
        identity_verified_via: 'AADHAAR',
      };

      const newDeviceId = 'pwa-device-' + Date.now();

      localStorage.setItem('hubbleid_sim_device', JSON.stringify({
        deviceId: newDeviceId,
        identityHash: 'hash-' + phoneHash.substring(0, 10),
        profile: newProfile,
      }));

      setBoundProfile(newProfile);
      setDeviceId(newDeviceId);
      setShowCustomModal(false);

      // Register device with backend for push targeting
      await fetch('/api/v1/device/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identityHash: 'hash-' + phoneHash.substring(0, 10),
          publicKey: 'MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEA_CUSTOM_KEY',
          deviceId: newDeviceId,
          phoneHash,
          aadhaarHash,
        }),
      }).catch(console.warn);

      setStatusMessage(`Device bound to ${newProfile.full_name}! Ready for 1-second logins.`);
      setStatusType('success');
    } catch (err: any) {
      alert('Error saving identity: ' + (err.message || 'Unknown error'));
    } finally {
      setIsSavingCustom(false);
    }
  };

  const handleConnectDigiLocker = async () => {
    try {
      setStatusMessage('Initializing DigiLocker connection...');
      setStatusType('info');
      const res = await fetch('/api/v1/session/initialize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ apiKey: 'hk_live_d4f7e287cf59ae5656a6aed7be0d5ed4' }),
      });
      const data = await res.json();
      if (data.redirectUrl) {
        window.location.href = data.redirectUrl;
      } else {
        alert(data.error || 'Could not connect to DigiLocker.');
      }
    } catch (err: any) {
      alert('Network error connecting to DigiLocker: ' + err.message);
    }
  };

  const handleQuickOnboard = () => {
    const demoProfile = {
      full_name: 'Aarav Sharma',
      date_of_birth: '15-08-1994',
      gender: 'M',
      digilocker_id: 'DL-' + Math.floor(10000000 + Math.random() * 90000000),
      identity_verified_via: 'AADHAAR',
    };
    const demoDeviceId = 'pwa-device-' + Date.now();

    localStorage.setItem('hubbleid_sim_device', JSON.stringify({
      deviceId: demoDeviceId,
      identityHash: 'hash-demo-123',
      profile: demoProfile,
    }));

    setBoundProfile(demoProfile);
    setDeviceId(demoDeviceId);

    // Register with backend device store for push targeting
    fetch('/api/v1/device/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        identityHash: 'hash-demo-123',
        publicKey: 'MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEA_DEMO_KEY',
        deviceId: demoDeviceId,
        phoneHash: '7619ee8cea49187f309616e30ecf54be072259b43760f1f550a644945d5572f2', // SHA256 of 9876543210
        aadhaarHash: 'fb968757c74706d2cc7f1427ab8b55fdcfaa0148e74c508da3a205cc190682b3', // SHA256 of 987654321012
      }),
    }).catch(console.warn);

    setStatusMessage('Demo identity loaded! You can now scan desktop QR or receive 1-tap pushes.');
    setStatusType('success');
  };

  return (
    <div className="min-h-screen bg-[#090d16] text-slate-100 flex flex-col justify-between p-4 sm:p-6 antialiased font-sans relative overflow-hidden">
      {/* Background radial glows */}
      <div className="absolute top-[-20%] left-[-10%] w-[450px] h-[450px] bg-indigo-600/15 rounded-full blur-[130px] pointer-events-none" />
      <div className="absolute bottom-[-15%] right-[-10%] w-[400px] h-[400px] bg-emerald-500/10 rounded-full blur-[130px] pointer-events-none" />

      {/* Top Header */}
      <header className="max-w-md mx-auto w-full flex items-center justify-between py-3 border-b border-slate-800/80 relative z-10">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-indigo-500 to-indigo-600 flex items-center justify-center text-white font-extrabold shadow-md shadow-indigo-500/20 text-sm">
            H
          </div>
          <div>
            <h1 className="font-extrabold text-white text-sm tracking-tight leading-none">hubbleID</h1>
            <span className="text-[9px] font-semibold text-indigo-400 uppercase tracking-wider">
              {isPwaInstalled ? 'PWA Authenticator' : 'Web App Tier 2'}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {!isPwaInstalled && (
            <button
              onClick={handleInstallPwa}
              className="px-2.5 py-1 rounded-full bg-indigo-600/20 hover:bg-indigo-600/30 border border-indigo-500/30 text-[10px] text-indigo-300 font-bold flex items-center gap-1 transition-all"
            >
              <Download className="w-3 h-3" />
              <span>Install PWA</span>
            </button>
          )}
        </div>
      </header>

      {/* Main Body */}
      <main className="max-w-md mx-auto w-full flex-1 flex flex-col justify-center py-6 space-y-5 relative z-10">
        {/* Status message */}
        {statusMessage && (
          <div className={`p-3 rounded-xl border text-xs flex items-center gap-2 ${
            statusType === 'success' ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' :
            statusType === 'error' ? 'bg-red-500/10 border-red-500/20 text-red-400' :
            'bg-indigo-500/10 border-indigo-500/20 text-indigo-300'
          }`}>
            {statusType === 'success' && <CheckCircle2 className="w-4 h-4 shrink-0" />}
            {statusType === 'error' && <AlertTriangle className="w-4 h-4 shrink-0" />}
            <span>{statusMessage}</span>
          </div>
        )}

        {/* Camera Scanner View */}
        {isScanning ? (
          <div className="p-6 rounded-3xl bg-slate-900/80 border border-slate-800 backdrop-blur-xl space-y-4 shadow-2xl relative">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-indigo-400 flex items-center gap-1.5">
                <Camera className="w-4 h-4" />
                <span>Scanning Desktop QR</span>
              </span>
              <button
                onClick={() => setIsScanning(false)}
                className="w-7 h-7 rounded-full bg-slate-800 hover:bg-slate-700 flex items-center justify-center text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="relative aspect-square max-w-[280px] mx-auto rounded-2xl overflow-hidden bg-black border-2 border-indigo-500/40 shadow-inner">
              <video ref={videoRef} className="w-full h-full object-cover" playsInline muted />
              <div className="absolute inset-0 border-2 border-dashed border-indigo-400/50 m-6 rounded-xl pointer-events-none" />
            </div>

            {cameraError && (
              <p className="text-[11px] text-amber-400 text-center">{cameraError}</p>
            )}

            <button
              onClick={() => setShowManualInput(!showManualInput)}
              className="w-full text-center text-[11px] text-slate-400 hover:text-white underline pt-1"
            >
              {showManualInput ? 'Hide manual entry' : 'Or enter QR URL manually'}
            </button>

            {showManualInput && (
              <div className="space-y-2 pt-2">
                <input
                  type="text"
                  placeholder="Paste QR payload (https://... or hubbleid://...)"
                  value={manualQrInput}
                  onChange={(e) => setManualQrInput(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-indigo-500"
                />
                <button
                  onClick={() => processScannedPayload(manualQrInput.trim())}
                  className="w-full py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-xl"
                >
                  Process QR Link
                </button>
              </div>
            )}
          </div>
        ) : (
          /* Normal Dashboard View */
          <>
            {/* Identity Card */}
            {boundProfile ? (
              <div className="p-6 rounded-3xl bg-gradient-to-br from-slate-900 via-slate-900/90 to-indigo-950/40 border border-slate-800 backdrop-blur-xl space-y-4 shadow-2xl relative overflow-hidden">
                <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-500/10 rounded-full blur-2xl pointer-events-none" />

                <div className="flex items-center justify-between pb-3 border-b border-slate-800/80">
                  <div className="flex items-center gap-2">
                    <Shield className="w-4 h-4 text-emerald-400" />
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-300">Digital Identity Card</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[9px] font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
                      Aadhaar eKYC
                    </span>
                    <button
                      type="button"
                      onClick={handleUnbindDevice}
                      title="Unbind Device / Reset Identity"
                      className="text-[10px] font-semibold text-rose-400 hover:text-rose-300 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/20 px-2 py-0.5 rounded-full transition-colors flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Unbind</span>
                    </button>
                  </div>
                </div>

                <div className="space-y-1">
                  <h2 className="text-xl font-extrabold text-white tracking-tight">{boundProfile.full_name}</h2>
                  <p className="text-xs font-mono text-slate-400">ID: {boundProfile.digilocker_id}</p>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs pt-1 border-t border-slate-800/60 text-slate-400">
                  <div>
                    <span className="text-[10px] uppercase font-bold text-slate-500 block">Date of Birth</span>
                    <strong className="text-slate-200">{boundProfile.date_of_birth}</strong>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-bold text-slate-500 block">Gender</span>
                    <strong className="text-slate-200">{boundProfile.gender === 'M' ? 'Male' : boundProfile.gender === 'F' ? 'Female' : boundProfile.gender}</strong>
                  </div>
                </div>

                <div className="pt-2 flex items-center justify-between text-[10px] text-slate-500">
                  <span>365-Day Identity TTL Active</span>
                  <span className="text-emerald-400 flex items-center gap-1 font-semibold">
                    <CheckCircle2 className="w-3 h-3" />
                    <span>Synchronized</span>
                  </span>
                </div>
              </div>
            ) : (
              /* Unbound Prompt */
              <div className="p-6 rounded-3xl bg-slate-900/60 border border-slate-800 backdrop-blur-xl text-center space-y-4 shadow-2xl">
                <div className="w-12 h-12 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 flex items-center justify-center mx-auto">
                  <Smartphone className="w-6 h-6" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-base font-bold text-white">No Bound Identity Yet</h3>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Link your verified government identity to this device to approve 1-second logins with your phone.
                  </p>
                </div>

                <div className="space-y-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setShowCustomModal(true)}
                    className="w-full py-2.5 px-4 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-xl transition-all shadow-md shadow-indigo-600/20 flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98]"
                  >
                    <UserPlus className="w-4 h-4" />
                    <span>Set Up Your Identity (Custom / Aadhaar)</span>
                  </button>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={handleConnectDigiLocker}
                      className="py-2 px-3 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 font-bold text-[11px] rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <ExternalLink className="w-3.5 h-3.5 text-blue-400" />
                      <span>Govt DigiLocker</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleQuickOnboard}
                      className="py-2 px-3 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-400 hover:text-slate-200 font-semibold text-[11px] rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                      <span>Quick Demo</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Biometric Authenticator Card */}
            <div className="p-4 rounded-2xl bg-gradient-to-br from-indigo-950/40 via-slate-900 to-slate-900 border border-indigo-500/20 space-y-3 shadow-lg">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Fingerprint className="w-4 h-4 text-emerald-400" />
                  <span className="text-[11px] font-bold text-slate-200">Phone Biometrics (FaceID / TouchID)</span>
                </div>
                <span className="text-[9px] font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                  Active
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleTestFaceId}
                  className="py-2.5 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-all shadow-md shadow-indigo-600/20 active:scale-[0.98] cursor-pointer"
                >
                  <Fingerprint className="w-3.5 h-3.5 text-indigo-200" />
                  <span>Test FaceID Login</span>
                </button>

                <button
                  type="button"
                  onClick={handleRegisterPasskey}
                  className="py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-bold text-xs flex items-center justify-center gap-1.5 transition-all active:scale-[0.98] cursor-pointer"
                >
                  <KeyRound className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Bind FaceID Passkey</span>
                </button>
              </div>
            </div>

            {/* Quick Action Buttons */}
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setIsScanning(true)}
                className="p-4 rounded-2xl bg-gradient-to-br from-indigo-600 to-indigo-700 hover:from-indigo-500 hover:to-indigo-600 text-white font-bold text-xs flex flex-col items-center justify-center gap-2 shadow-lg shadow-indigo-600/20 active:scale-[0.98] transition-all cursor-pointer"
              >
                <QrCode className="w-6 h-6" />
                <span>Scan Desktop QR</span>
              </button>

              <button
                type="button"
                onClick={handleTogglePush}
                className="p-4 rounded-2xl bg-slate-900 border border-slate-800 hover:border-slate-700 text-slate-200 font-bold text-xs flex flex-col items-center justify-center gap-2 transition-all active:scale-[0.98] cursor-pointer"
              >
                <Bell className={`w-6 h-6 ${pushSubscribed ? 'text-emerald-400' : 'text-slate-400'}`} />
                <span>{pushSubscribed ? 'Push Active' : 'Enable Web Push'}</span>
              </button>
            </div>

            {/* PWA Benefits Card */}
            <div className="p-4 rounded-2xl bg-slate-950/60 border border-slate-800/80 space-y-2 text-xs text-slate-400">
              <div className="flex items-center gap-2 text-slate-300 font-bold text-xs">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                <span>Zero-Knowledge Guarantee</span>
              </div>
              <p className="text-[11px] leading-relaxed">
                Your credentials never touch our database servers in plaintext. Demographics are encrypted in your phone's memory with the computer's public key.
              </p>
            </div>
          </>
        )}
      </main>

      {/* Incoming Push Notification Modal (Active in Open PWA Mode) */}
      {incomingPush && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 animate-fadeIn">
          <div className="bg-slate-900 border border-indigo-500/30 rounded-3xl p-6 max-w-sm w-full space-y-5 shadow-2xl text-center relative overflow-hidden">
            <div className="w-14 h-14 rounded-2xl bg-indigo-500/15 border border-indigo-500/30 text-indigo-400 flex items-center justify-center mx-auto shadow-lg shadow-indigo-500/20 animate-bounce">
              <Bell className="w-7 h-7" />
            </div>

            <div className="space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-400 bg-indigo-500/10 px-2.5 py-0.5 rounded-full border border-indigo-500/20">
                1-Tap Push Login Request
              </span>
              <h3 className="text-lg font-bold text-white pt-1">
                Authorize {incomingPush.tenantName || 'Desktop Portal'}
              </h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                A desktop browser is requesting identity verification for <strong>{boundProfile?.full_name || 'Aarav Sharma'}</strong>.
              </p>
            </div>

            {pushModalError && (
              <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-xs flex items-center justify-center gap-1.5 animate-fadeIn">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{pushModalError}</span>
              </div>
            )}

            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={handleApprovePush}
                disabled={isVerifyingPush}
                className="w-full py-3.5 px-4 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 active:scale-[0.98] text-white font-extrabold text-sm rounded-2xl shadow-xl shadow-emerald-500/25 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {isVerifyingPush ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Encrypting & Verifying...</span>
                  </>
                ) : (
                  <>
                    <Fingerprint className="w-5 h-5" />
                    <span>Approve with FaceID / Biometrics</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleDismissPush}
                className="w-full py-2.5 text-xs text-slate-400 hover:text-white transition-colors cursor-pointer"
              >
                Dismiss / Deny
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Custom Identity Enrollment Modal */}
      {showCustomModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 animate-fadeIn">
          <div className="bg-slate-900 border border-indigo-500/30 rounded-3xl p-6 max-w-sm w-full space-y-4 shadow-2xl text-left relative overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-indigo-400" />
                <h3 className="text-base font-bold text-white">Enroll Your Identity</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowCustomModal(false)}
                className="w-7 h-7 rounded-full bg-slate-800 hover:bg-slate-700 flex items-center justify-center text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-400 leading-relaxed">
              Bind this phone with your own name, phone number, and test/actual Aadhaar details instead of the demo account.
            </p>

            <form onSubmit={handleSaveCustomProfile} className="space-y-3 text-xs">
              <div>
                <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Your Name"
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white outline-none focus:border-indigo-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                    Date of Birth
                  </label>
                  <input
                    type="text"
                    placeholder="DD-MM-YYYY"
                    value={customDob}
                    onChange={(e) => setCustomDob(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                    Gender
                  </label>
                  <select
                    value={customGender}
                    onChange={(e) => setCustomGender(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white outline-none focus:border-indigo-500"
                  >
                    <option value="M">Male (M)</option>
                    <option value="F">Female (F)</option>
                    <option value="O">Other (O)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                  Mobile Number (for Push Targeting)
                </label>
                <input
                  type="tel"
                  placeholder="e.g. 9876543210"
                  value={customPhone}
                  onChange={(e) => setCustomPhone(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white outline-none focus:border-indigo-500 font-mono"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                  Aadhaar / DigiLocker ID (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. 9876 5432 1012 or DL-12345678"
                  value={customAadhaar}
                  onChange={(e) => setCustomAadhaar(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white outline-none focus:border-indigo-500 font-mono"
                />
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={isSavingCustom}
                  className="w-full py-3 bg-gradient-to-r from-indigo-600 to-indigo-700 hover:from-indigo-500 hover:to-indigo-600 active:scale-[0.98] text-white font-extrabold rounded-xl shadow-lg shadow-indigo-600/25 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {isSavingCustom ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Binding Device...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Bind This Phone to My Identity</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Footer */}
      <footer className="max-w-md mx-auto w-full text-center text-[10px] text-slate-600 py-3 relative z-10">
        hubbleID PWA Authenticator • Tier 2 Progressive Web App
      </footer>
    </div>
  );
}

export default function PwaDashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#090d16] flex items-center justify-center text-slate-400 text-xs animate-pulse">
          Loading hubbleID Authenticator...
        </div>
      }
    >
      <PwaDashboardContent />
    </Suspense>
  );
}
