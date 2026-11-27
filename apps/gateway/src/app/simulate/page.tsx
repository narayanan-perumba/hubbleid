'use client';

import React, { useState, useEffect } from 'react';
import { Shield, Fingerprint, QrCode, Smartphone, Database, CheckCircle2, AlertTriangle, Terminal, Key } from 'lucide-react';

export default function SimulatorPage() {
  // Simulator state: bound profile in localStorage
  const [boundProfile, setBoundProfile] = useState<any>(null);
  const [deviceId, setDeviceId] = useState<string>('mock-simulator-device-id');
  const [identityHash, setIdentityHash] = useState<string>('');

  // Forms inputs
  const [qrInput, setQrInput] = useState<string>('');
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [statusType, setStatusType] = useState<'info' | 'success' | 'error'>('info');

  // Encryption & Verification States
  const [activeTransaction, setActiveTransaction] = useState<any>(null);
  const [isScanning, setIsScanning] = useState<boolean>(false);
  const [scanProgress, setScanProgress] = useState<number>(0);
  const [authCompleted, setAuthCompleted] = useState<boolean>(false);

  // Terminal Console Logs
  const [logs, setLogs] = useState<string[]>([]);

  const addLog = (msg: string) => {
    setLogs((prev) => [...prev, `[${new Date().toLocaleTimeString()}] ${msg}`]);
  };

  useEffect(() => {
    // Load bound device state from localStorage if exists
    const stored = localStorage.getItem('hubbleid_sim_device');
    if (stored) {
      const parsed = JSON.parse(stored);
      setBoundProfile(parsed.profile);
      setDeviceId(parsed.deviceId);
      setIdentityHash(parsed.identityHash);
      addLog(`Loaded registered simulator device: ${parsed.deviceId} (Bound to ${parsed.profile.full_name})`);
    } else {
      addLog('Simulator device unbound. Ready for device enrollment binding.');
    }
  }, []);

  // 1. Handle Onboarding Binding QR
  const handleOnboardingBind = async (urlStr: string) => {
    setStatusMessage('Parsing enrollment QR...');
    setStatusType('info');
    try {
      const url = new URL(urlStr);
      const state = url.searchParams.get('state');
      const backendUrl = url.searchParams.get('backend_url') || window.location.origin;

      if (!state) {
        throw new Error('Invalid QR Code: state nonce missing.');
      }

      addLog(`Querying backend verify-binding with state: ${state}`);
      const res = await fetch(`${backendUrl}/api/v1/session/verify-binding?state=${state}`);
      
      if (!res.ok) {
        throw new Error('Verification binding session not found on server or expired (2m TTL).');
      }

      const sessionData = await res.json();
      const profile = sessionData.profile;
      addLog(`Successfully fetched verified identity from session: ${profile.full_name}`);

      // Simulate biometrics activation
      setIsScanning(true);
      setScanProgress(10);
      const interval = setInterval(() => {
        setScanProgress((prev) => {
          if (prev >= 100) {
            clearInterval(interval);
            setIsScanning(false);
            completeBinding(
              profile, 
              sessionData.identityHash, 
              sessionData.phoneHash, 
              sessionData.aadhaarHash, 
              sessionData.refreshToken || null,
              sessionData.refreshTokenExpiresAt || null,
              backendUrl
            );
            return 100;
          }
          return prev + 30;
        });
      }, 200);

    } catch (err: any) {
      setStatusMessage(err.message || 'Onboarding binding failed.');
      setStatusType('error');
      addLog(`Error: ${err.message}`);
    }
  };

  const completeBinding = async (
    profile: any, 
    idHash: string, 
    phoneHash: string, 
    aadhaarHash: string, 
    refreshToken: string | null,
    refreshTokenExpiresAt: number | null,
    backendUrl: string
  ) => {
    try {
      const mockPubKey = 'MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEA0G_SIMULATED_PUBLIC_KEY';
      addLog(`Registering simulator device at: ${backendUrl}/api/v1/device/register`);

      const res = await fetch(`${backendUrl}/api/v1/device/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identityHash: idHash,
          publicKey: mockPubKey,
          deviceId: deviceId,
          phoneHash,
          aadhaarHash,
          refreshToken,
          refreshTokenExpiresAt,
        }),
      });

      if (!res.ok) {
        throw new Error('Backend failed to register device credential.');
      }

      const deviceData = {
        deviceId,
        identityHash: idHash,
        profile,
      };

      localStorage.setItem('hubbleid_sim_device', JSON.stringify(deviceData));
      setBoundProfile(profile);
      setIdentityHash(idHash);

      setStatusMessage(`Device bound successfully to ${profile.full_name}!`);
      setStatusType('success');
      addLog(`Device binding complete! Bound profile cached in secure SQLite mockup.`);
    } catch (err: any) {
      setStatusMessage(err.message);
      setStatusType('error');
    }
  };

  const triggerSync = async () => {
    try {
      addLog(`Initiating manual synchronization check for device: ${deviceId}`);
      const res = await fetch(`/api/v1/device/sync`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ credentialId: deviceId }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || 'Sync failed.');
      }
      setStatusMessage('Sync successful! DigiLocker refresh token swapped and validation complete.');
      setStatusType('success');
      addLog(`SUCCESS: Sync complete. Next expiry: ${new Date(data.refreshTokenExpiresAt).toLocaleDateString()}`);
    } catch (err: any) {
      setStatusMessage(err.message);
      setStatusType('error');
      addLog(`Sync Error: ${err.message}`);
    }
  };

  const applyTimeDrift = async (driftType: '95_DAYS' | '366_DAYS') => {
    try {
      addLog(`Simulating timeline drift: ${driftType}`);
      const res = await fetch(`/api/v1/device/sync`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ credentialId: deviceId, simulateDrift: driftType }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || 'Timeline travel failed.');
      }
      setStatusMessage(`Timeline traveled! ${data.message}`);
      setStatusType('info');
      addLog(`SUCCESS: ${data.message}`);
    } catch (err: any) {
      setStatusMessage(err.message);
      setStatusType('error');
      addLog(`Timeline Drift Error: ${err.message}`);
    }
  };

  // 2. Handle Login Authentication QR
  const handleAuthQR = async (urlStr: string) => {
    setStatusMessage('Parsing authentication QR...');
    setStatusType('info');
    try {
      if (!boundProfile) {
        throw new Error('Device is unbound. Please perform device binding first.');
      }

      const url = new URL(urlStr);
      const txId = url.searchParams.get('txId');
      const challengeParam = url.searchParams.get('challenge');
      const browserPubKey = url.searchParams.get('browserPubKey');
      const timeNonce = url.searchParams.get('timeNonce');
      const backendUrl = url.searchParams.get('backend_url') || window.location.origin;

      if (!txId || !challengeParam) {
        throw new Error('Invalid authentication QR: parameters missing.');
      }

      addLog(`Found active login session. txId: ${txId}, challenge: ${challengeParam.substring(0, 10)}...`);
      if (timeNonce) {
        addLog(`Found dynamic timeNonce: ${timeNonce}`);
      }
      if (browserPubKey) {
        addLog('Browser Ephemeral Public Key (JWK/Modulus) received for profile encryption.');
      }

      setActiveTransaction({
        txId,
        challenge: challengeParam,
        browserPubKey,
        backendUrl,
        timeNonce,
      });

      setStatusMessage('Authentication request parsed. Scan finger/face to complete verification.');
      setStatusType('info');
    } catch (err: any) {
      setStatusMessage(err.message);
      setStatusType('error');
      addLog(`Error: ${err.message}`);
    }
  };

  // 3. Simulate TouchID / FaceID & Sign / Encrypt Profile
  const triggerAuthentication = async () => {
    if (!activeTransaction || !boundProfile) return;

    try {
      setIsScanning(true);
      setScanProgress(0);

      // Biometric scanning animation
      const interval = setInterval(async () => {
        setScanProgress((prev) => {
          if (prev >= 100) {
            clearInterval(interval);
            setIsScanning(false);
            executeVerification();
            return 100;
          }
          return prev + 25;
        });
      }, 250);

    } catch (err: any) {
      addLog(`Authentication failed: ${err.message}`);
      setStatusMessage(err.message);
      setStatusType('error');
    }
  };

  const executeVerification = async () => {
    try {
      const { txId, challenge: txChallenge, browserPubKey, backendUrl, timeNonce } = activeTransaction;
      
      addLog('Biometrics verified successfully.');
      addLog('Signing cryptographic challenge with device private key...');
      
      const signature = 'RSA_SIGNATURE_BYTES_HEX_VALUE_ABC123'; // Mock signature recognized by sandbox
      addLog(`Cryptographic signature generated: ${signature}`);

      let encryptedProfile = '';
      if (browserPubKey) {
        addLog('Encrypting user demographics locally in browser using SubtleCrypto...');
        
        // Asymmetric RSA-OAEP encryption
        let keyData;
        const decodedKey = decodeURIComponent(browserPubKey);
        if (decodedKey.startsWith('{')) {
          keyData = JSON.parse(decodedKey);
        } else {
          keyData = {
            kty: 'RSA',
            e: 'AQAB',
            n: decodedKey
          };
        }

        delete keyData.key_ops;
        delete keyData.use;
        keyData.ext = true;

        const publicKey = await window.crypto.subtle.importKey(
          'jwk',
          keyData,
          { name: 'RSA-OAEP', hash: 'SHA-256' },
          true,
          ['encrypt']
        );

        const encoder = new TextEncoder();
        const rawProfileBytes = encoder.encode(JSON.stringify({
          full_name: boundProfile.full_name,
          date_of_birth: boundProfile.date_of_birth,
          gender: boundProfile.gender,
          digilocker_id: boundProfile.digilocker_id,
          identity_verified_via: boundProfile.identity_verified_via || 'AADHAAR'
        }));

        const encryptedBuffer = await window.crypto.subtle.encrypt(
          { name: 'RSA-OAEP' },
          publicKey,
          rawProfileBytes
        );

        // Convert encrypted buffer to base64
        encryptedProfile = window.btoa(
          String.fromCharCode(...new Uint8Array(encryptedBuffer))
        );
        addLog(`Asymmetric encryption completed. Base64 payload length: ${encryptedProfile.length}`);
      }

      addLog(`Submitting verification response to: ${backendUrl}/api/v1/auth/qr/verify`);
      const verifyRes = await fetch(`${backendUrl}/api/v1/auth/qr/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          state: txId,
          signature,
          credentialId: deviceId,
          encryptedProfile,
          timeNonce: timeNonce || null,
        }),
      });

      if (!verifyRes.ok) {
        const errorData = await verifyRes.json();
        throw new Error(errorData.error || 'Server rejected signature verification.');
      }

      setStatusMessage('Verification Approved! Your computer browser will log in instantly.');
      setStatusType('success');
      setAuthCompleted(true);
      addLog('SUCCESS: Transaction completed. Check your B2B parent window.');
      
      setTimeout(() => {
        setActiveTransaction(null);
        setAuthCompleted(false);
      }, 5000);

    } catch (err: any) {
      setStatusMessage(err.message);
      setStatusType('error');
      addLog(`Verification Error: ${err.message}`);
    }
  };

  const handleParseBtn = () => {
    const input = qrInput.trim();
    if (!input) {
      setStatusMessage('Please paste a valid QR Code payload URL.');
      setStatusType('error');
      return;
    }

    if (input.includes('/bind') || input.includes('state=')) {
      handleOnboardingBind(input);
    } else if (input.includes('/auth') || input.includes('txId=')) {
      handleAuthQR(input);
    } else {
      setStatusMessage('QR Code payload format unrecognized.');
      setStatusType('error');
    }
  };

  const handleUnbind = () => {
    localStorage.removeItem('hubbleid_sim_device');
    setBoundProfile(null);
    setIdentityHash('');
    setStatusMessage('Device reset. Demographics and keys erased.');
    setStatusType('info');
    addLog('Simulator device unbound. Cache cleared.');
  };

  return (
    <div className="min-h-screen bg-[#090d16] text-slate-100 font-sans p-6 md:p-12 relative overflow-hidden flex flex-col justify-between">
      {/* Background radial glows */}
      <div className="absolute top-[-30%] left-[-20%] w-[600px] h-[600px] bg-indigo-600/10 rounded-full blur-[150px] pointer-events-none"></div>
      <div className="absolute bottom-[-20%] right-[-10%] w-[500px] h-[500px] bg-sky-500/10 rounded-full blur-[150px] pointer-events-none"></div>

      <header className="max-w-5xl mx-auto w-full flex items-center justify-between border-b border-slate-800/80 pb-6 mb-8 relative z-10">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-500 to-indigo-600 flex items-center justify-center text-white font-extrabold shadow-lg shadow-indigo-500/20">
            <Shield className="w-5 h-5 text-indigo-100" />
          </div>
          <div>
            <h1 className="font-extrabold text-white text-lg tracking-tight leading-none">hubbleID Authenticator</h1>
            <span className="text-[10px] text-indigo-400 font-semibold tracking-wider uppercase">App Hardware Simulator</span>
          </div>
        </div>
        <div className="flex items-center gap-1.5 text-xs text-emerald-400 bg-emerald-500/5 border border-emerald-500/10 px-3 py-1.5 rounded-lg font-medium">
          <Database className="w-4 h-4 text-emerald-500 animate-pulse" />
          <span>Local SQLite Sandbox Sandbox: Bound</span>
        </div>
      </header>

      <main className="max-w-5xl mx-auto w-full grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch flex-1 relative z-10">
        {/* Left Panel: QR Scanner & Actions */}
        <section className="lg:col-span-7 rounded-2xl bg-slate-900/30 border border-slate-800/80 p-6 md:p-8 flex flex-col justify-between space-y-6 backdrop-blur-md">
          <div className="space-y-6">
            <div>
              <h2 className="text-xl font-bold text-white mb-1.5">Scan Simulator Camera</h2>
              <p className="text-xs text-slate-400 leading-relaxed">
                Paste the URL payload generated in the hubbleID popup (e.g. from the binding success screen or QR Login tab) to simulate camera scanning.
              </p>
            </div>

            <div className="space-y-4">
              <div className="space-y-2">
                <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400">QR Code Payload URL</label>
                  <textarea
                    value={qrInput}
                    onChange={(e) => setQrInput(e.target.value)}
                    placeholder="Paste Universal QR payload (https://.../auth/qr?txId=... or hubbleid://...)"
                    className="w-full bg-slate-950 border border-slate-800 focus:border-indigo-500 hover:border-slate-700 text-xs font-mono rounded-xl px-4 py-3 text-slate-300 outline-none transition-colors min-h-[90px]"
                  />
              </div>

              <button
                onClick={handleParseBtn}
                className="w-full py-3 px-6 text-xs font-bold rounded-xl text-white bg-indigo-600 hover:bg-indigo-500 transition-all flex items-center justify-center gap-2 shadow-lg shadow-indigo-500/10 active:scale-[0.99]"
              >
                <QrCode className="w-4 h-4" />
                <span>Simulate Camera Scan</span>
              </button>
            </div>

            {/* Display feedback status messages */}
            {statusMessage && (
              <div className={`p-4 rounded-xl border text-xs leading-normal flex items-start gap-2.5 ${
                statusType === 'success' ? 'bg-emerald-500/5 border-emerald-500/10 text-emerald-400' :
                statusType === 'error' ? 'bg-red-500/5 border-red-500/10 text-red-400' :
                'bg-blue-500/5 border-blue-500/10 text-blue-400'
              }`}>
                {statusType === 'success' && <CheckCircle2 className="w-4 h-4 shrink-0" />}
                {statusType === 'error' && <AlertTriangle className="w-4 h-4 shrink-0" />}
                {statusType === 'info' && <Smartphone className="w-4 h-4 shrink-0 animate-bounce" />}
                <span>{statusMessage}</span>
              </div>
            )}

            {/* Simulated Biometrics Scan Modal Box */}
            {isScanning && (
              <div className="p-8 bg-slate-950 border border-slate-800 rounded-2xl flex flex-col items-center justify-center space-y-4">
                <div className="relative flex items-center justify-center">
                  <div className="absolute w-16 h-16 rounded-full border-4 border-indigo-500/10 animate-ping"></div>
                  <div className="w-14 h-14 rounded-full bg-indigo-500/10 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
                    <Fingerprint className="w-7 h-7 animate-pulse" />
                  </div>
                </div>
                <div className="text-center">
                  <p className="text-xs font-bold text-white">Verifying Biometrics...</p>
                  <p className="text-[10px] text-slate-500 mt-1">Simulating TouchID/FaceID Enclave Check</p>
                </div>
                <div className="w-full max-w-[150px] bg-slate-900 rounded-full h-1.5">
                  <div className="bg-indigo-500 h-1.5 rounded-full transition-all duration-300" style={{ width: `${scanProgress}%` }}></div>
                </div>
              </div>
            )}

            {/* Active authentication view */}
            {activeTransaction && !isScanning && (
              <div className="p-6 bg-indigo-500/5 border border-indigo-500/10 rounded-2xl space-y-4">
                <div className="flex items-start justify-between">
                  <div>
                    <h4 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
                      <Key className="w-4 h-4 text-indigo-400" />
                      <span>Pending Verification Prompt</span>
                    </h4>
                    <p className="text-[10px] text-slate-400 mt-1">
                      Challenge: <span className="font-mono text-indigo-300">{activeTransaction.challenge.substring(0, 16)}...</span>
                    </p>
                  </div>
                  <span className="text-[9px] font-bold text-indigo-400 uppercase tracking-widest bg-indigo-500/10 px-2.5 py-1 rounded-full">Active</span>
                </div>

                <div className="text-xs space-y-2 text-slate-400 border-t border-indigo-500/10 pt-3 leading-normal">
                  <p><strong>Approve access for:</strong> {boundProfile?.full_name}</p>
                  <p><strong>DigiLocker ID:</strong> {boundProfile?.digilocker_id}</p>
                </div>

                <button
                  onClick={triggerAuthentication}
                  disabled={authCompleted}
                  className={`w-full py-2.5 px-4 text-xs font-bold rounded-xl text-white transition-all flex items-center justify-center gap-2 ${
                    authCompleted ? 'bg-emerald-600 hover:bg-emerald-600' : 'bg-gradient-to-r from-indigo-600 to-indigo-700 hover:from-indigo-500 hover:to-indigo-600'
                  }`}
                >
                  <Fingerprint className="w-4 h-4" />
                  <span>{authCompleted ? 'Authentication Completed' : 'Approve with Biometrics'}</span>
                </button>
              </div>
            )}
          </div>

          <div className="border-t border-slate-800/80 pt-4 flex items-center justify-between text-[10px] text-slate-500">
            <span>hubbleID Simulator Client v1.0</span>
            {boundProfile && (
              <button onClick={handleUnbind} className="text-red-400 hover:underline">
                Unbind Simulator Device
              </button>
            )}
          </div>
        </section>

        {/* Right Panel: Bound Device & Logs Console */}
        <section className="lg:col-span-5 flex flex-col gap-6">
          {/* Card: Registered Device Profile */}
          <div className="rounded-2xl bg-slate-900/30 border border-slate-800/80 p-6 space-y-4 backdrop-blur-md">
            <h3 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
              <Smartphone className="w-4.5 h-4.5 text-indigo-400" />
              <span>Bound Device</span>
            </h3>

            {boundProfile ? (
              <div className="space-y-3">
                <div className="p-4 bg-emerald-500/5 border border-emerald-500/10 rounded-xl">
                  <div className="text-[10px] font-bold text-emerald-400 uppercase tracking-widest mb-1.5 flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Bound & Enrolled</span>
                  </div>
                  <div className="text-sm font-bold text-white">{boundProfile.full_name}</div>
                  <div className="text-[10px] text-slate-400 mt-1">Device UUID: {deviceId}</div>
                </div>

                 <div className="text-xs space-y-2 border-t border-slate-800 pt-3 text-slate-400">
                  <div className="flex justify-between gap-3"><span className="text-[10px] uppercase shrink-0">Locker ID</span><span className="font-mono text-white text-[10px] break-all text-right">{boundProfile.digilocker_id}</span></div>
                  <div className="flex justify-between"><span className="text-[10px] uppercase">DOB</span><span className="text-white text-[11px]">{boundProfile.date_of_birth}</span></div>
                  <div className="flex justify-between"><span className="text-[10px] uppercase">Gender</span><span className="text-white text-[11px]">{boundProfile.gender}</span></div>
                </div>

                <div className="space-y-2 border-t border-slate-800 pt-3">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Sync & TTL Travel Simulator</span>
                  <div className="grid grid-cols-3 gap-2 pt-1">
                    <button
                      onClick={triggerSync}
                      className="px-2 py-1.5 text-[9px] font-bold bg-emerald-600/20 text-emerald-400 hover:bg-emerald-600/30 rounded-lg transition-colors border border-emerald-500/10 text-center"
                    >
                      Sync Token
                    </button>
                    <button
                      onClick={() => applyTimeDrift('95_DAYS')}
                      className="px-2 py-1.5 text-[9px] font-bold bg-amber-600/20 text-amber-400 hover:bg-amber-600/30 rounded-lg transition-colors border border-amber-500/10 text-center"
                    >
                      Drift 95d
                    </button>
                    <button
                      onClick={() => applyTimeDrift('366_DAYS')}
                      className="px-2 py-1.5 text-[9px] font-bold bg-red-600/20 text-red-400 hover:bg-red-600/30 rounded-lg transition-colors border border-red-500/10 text-center"
                    >
                      Drift 366d
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="p-8 bg-slate-950 border border-dashed border-slate-800 rounded-xl text-center space-y-2">
                <Smartphone className="w-8 h-8 text-slate-600 mx-auto animate-pulse" />
                <p className="text-xs font-bold text-slate-400">Unbound Simulator Device</p>
                <p className="text-[10px] text-slate-500 leading-normal max-w-[180px] mx-auto">
                  Paste the device onboarding QR URL code on the left to register credentials.
                </p>
              </div>
            )}
          </div>

          {/* Console logs terminal */}
          <div className="rounded-2xl bg-slate-900/30 border border-slate-800/80 p-6 flex-1 flex flex-col space-y-3.5 backdrop-blur-md min-h-[260px]">
            <h3 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
              <Terminal className="w-4.5 h-4.5 text-indigo-400" />
              <span>Simulator Logs</span>
            </h3>

            <div className="flex-1 bg-slate-950/80 rounded-xl p-3 border border-slate-800 font-mono text-[10px] text-indigo-300 overflow-y-auto space-y-2 max-h-[220px]">
              {logs.map((log, idx) => (
                <div key={idx} className="leading-relaxed whitespace-pre-wrap">{log}</div>
              ))}
              {logs.length === 0 && <div className="text-slate-600">No logs generated. Perform simulator actions.</div>}
            </div>
          </div>
        </section>
      </main>

      <footer className="max-w-5xl mx-auto w-full text-center text-[10px] text-slate-600 mt-8 border-t border-slate-900 pt-4">
        © 2026 hubbleID Gateway Sandbox Simulator. Zero PII logs compliance.
      </footer>
    </div>
  );
}
