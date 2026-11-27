'use client';

import React, { useEffect, useState } from 'react';
import { ShieldCheck, Loader2 } from 'lucide-react';

interface VerifyButtonProps {
  apiKey: string;
  onSuccess: (data: any) => void;
  onError: (error: string) => void;
  className?: string;
}

export const LockerAuthVerifyButton: React.FC<VerifyButtonProps> = ({
  apiKey,
  onSuccess,
  onError,
  className = '',
}) => {
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const handleMessageEvent = (event: MessageEvent) => {
      // Validate that the message is coming from our own SDK wrapper
      if (event.data && event.data.source === 'lockerauth-sdk') {
        onSuccess(event.data.payload);
        setLoading(false);
      }
    };

    window.addEventListener('message', handleMessageEvent);
    return () => window.removeEventListener('message', handleMessageEvent);
  }, [onSuccess]);

  const triggerVerification = async () => {
    if (!apiKey) {
      onError('API Key is missing. Please configure a B2B tenant key.');
      return;
    }

    setLoading(true);
    try {
      // 1. Initialize the verification session
      const res = await fetch('/api/v1/session/initialize', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-lockerauth-key': apiKey,
        },
      });

      const data = await res.json();

      if (!res.ok || !data.redirectUrl) {
        throw new Error(data.error || 'Failed to initialize verification session.');
      }

      // 2. Open secure identity verification window centered on screen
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

      // Check if popup gets closed manually by the user
      const timer = setInterval(() => {
        if (popup.closed) {
          clearInterval(timer);
          setLoading((prev) => {
            if (prev) {
              setTimeout(() => {
                onError('Verification process cancelled by user.');
              }, 0);
            }
            return false;
          });
        }
      }, 1000);

    } catch (err: any) {
      onError(err.message || 'Verification initialization aborted.');
      setLoading(false);
    }
  };

  return (
    <button
      onClick={triggerVerification}
      disabled={loading}
      className={`relative inline-flex items-center justify-center gap-3 px-6 py-3.5 font-semibold text-white rounded-xl shadow-lg hover:shadow-blue-500/20 active:scale-[0.98] transition-all bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 disabled:opacity-50 disabled:pointer-events-none ${className}`}
      style={{
        backdropFilter: 'blur(8px)',
      }}
    >
      {loading ? (
        <Loader2 className="w-5 h-5 animate-spin text-white" />
      ) : (
        <ShieldCheck className="w-5 h-5 text-emerald-400" />
      )}
      <span>Verify with DigiLocker</span>
    </button>
  );
};
export default LockerAuthVerifyButton;
