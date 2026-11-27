# hubbleID Authenticator: Product Brochure

> ***"hubbleID is not just an authenticator — it's a secure identity wallet. The app carries your government-verified identity and delivers it encrypted, directly to any business, without the server ever seeing it. No other solution in the market can do this."***

## Why a Purpose-Built Authenticator — Not Google or Microsoft

---

## The Problem with Standard Authenticators

Every business today faces the same question: *"Can't we just use Google Authenticator?"*

The answer is **no** — and here's why.

Google Authenticator and Microsoft Authenticator are designed for one thing: generating 6-digit codes to protect **your login password**. They are brilliant at that. But they have no idea **who you are**. They don't verify your government identity. They don't encrypt your personal data. They don't talk to DigiLocker.

When a hotel needs to verify a guest's Aadhaar for police registration, when a fintech needs to confirm a borrower's age for compliance, when a gaming platform needs to prove a player is 18+ — a 6-digit code is useless.

**hubbleID fills the gap that no authenticator in the world addresses: a single app that proves who you are, protects your data, and lets you authenticate in one second — without exposing a single byte of personal information to anyone.**

---

## What Makes the hubbleID Authenticator Different

### 1. True Zero-Knowledge Identity Delivery

> *"Your server never sees the user's Aadhaar number. Not even for a millisecond."*

| Standard Authenticator Flow | hubbleID Authenticator Flow |
|---|---|
| User types 6-digit code | User taps fingerprint |
| Server verifies code | Server sends encrypted challenge |
| Server calls DigiLocker API | **App** calls DigiLocker profile |
| Server receives full profile in cleartext | **App encrypts profile** with the browser's unique key |
| Server forwards profile to business | Server forwards **sealed envelope** — it cannot read it |
| ⚠️ Server had cleartext access | ✅ Server had **zero cleartext access** |

The hubbleID app encrypts the user's verified identity on-device using the browser's one-time public key. The server acts as a relay — it passes the sealed envelope without ever being able to open it.

**Result:** Even if the hubbleID server is compromised, attackers get encrypted noise — not names, addresses, or Aadhaar numbers.

---

### 2. Hardware-Grade Biometric Security

The hubbleID app generates a cryptographic signing key inside the phone's **Secure Enclave** — the same chip that protects Apple Pay and Google Pay transactions.

- **Android:** Keys stored in Android Keystore (hardware-backed TEE/SE)
- **iOS:** Keys stored in iOS Secure Enclave (Secure Element)

These keys **never leave the chip**. They cannot be extracted, copied, or exported — not by the user, not by hubbleID, not by anyone. Authentication requires the user's live biometric (fingerprint or face) to unlock the key for a single signature operation.

**Why this matters over standard authenticators:**

| | Google/Microsoft Authenticator | hubbleID Authenticator |
|---|---|---|
| Secret storage | Software-level shared secret (TOTP seed) | Hardware Secure Enclave (ECDSA private key) |
| Can secret be backed up/exported? | Yes (cloud backup, screen screenshot) | **No** (hardware-bound, non-exportable) |
| Phishing risk | High — user can be tricked into typing the code on a fake site | **Zero** — challenge is cryptographically bound to the server's state |
| Biometric required? | Optional (app lock only) | **Mandatory** for every signature operation |

---

### 3. Instant QR Code Login (Swedish BankID Model)

Inspired by Sweden's BankID — the national digital identity used by 8.5 million Swedes for banking, healthcare, and government services.

**The flow:**

```
Desktop/Kiosk                          User's Phone
─────────────                          ────────────
1. Show dynamic QR code          
   (rotates every 5 seconds)     →    2. Scan QR with hubbleID app
                                       3. App prompts FaceID / Fingerprint
                                       4. App signs challenge + encrypts profile
                                 ←    5. Server relays sealed payload
6. Desktop receives verified identity
   in under 3 seconds total
```

- QR codes contain a rolling cryptographic nonce — **a screenshot of the QR is useless after 5 seconds**
- The browser generates a one-time encryption key — the profile can only be decrypted by the browser that displayed the QR
- No passwords, no OTPs, no typing

---

### 4. Silent Push Authentication

For returning users, the experience is even simpler:

```
User clicks "Login" on partner website
  → hubbleID server sends push notification to user's registered device
  → User's phone lights up: "Approve login to [Apex Hotels]?"
  → User taps fingerprint
  → Login completes on the website
```

Unlike Microsoft Authenticator's push (which only works with Azure AD/Entra ID), hubbleID push works with **any B2B tenant** registered on the platform.

---

### 5. Background Identity Sync (90-Day Refresh)

Identity data changes — people move addresses, change phone numbers, update names. Static KYC documents become stale.

The hubbleID app maintains a **background sync loop** using encrypted DigiLocker refresh tokens:

- Every 90 days, the app silently refreshes the user's identity from DigiLocker
- If the user's details have changed, the updated profile is available for the next authentication
- If the token expires or is revoked, the user is prompted to re-verify — maintaining data freshness without manual intervention

**No standard authenticator can do this.** Google Authenticator has no concept of identity data, let alone refreshing it.

---

## The Competitive Advantage Table

| Capability | Google Authenticator | Microsoft Authenticator | Traditional eKYC (Signzy / HyperVerge) | **hubbleID Authenticator** |
|---|---|---|---|---|
| **Verifies legal identity** | ❌ | ❌ | ✅ (one-time) | ✅ (persistent) |
| **Subsequent login speed** | ~10s (type code) | ~5s (approve push) | ~45s (re-verify OTP) | **~1s (biometric tap)** |
| **Zero PII on server** | N/A | N/A | ❌ (server processes PII) | ✅ |
| **DPDP Act compliant** | N/A | N/A | ⚠️ (client assumes liability) | ✅ (zero-footprint) |
| **Phishing resistant** | ❌ | ⚠️ (partial) | N/A | ✅ |
| **Works with Indian DPI** | ❌ | ❌ | ✅ | ✅ |
| **Push notifications** | ❌ | ✅ (Azure only) | ❌ | ✅ (any tenant) |
| **Client-side encryption** | ❌ | ❌ | ❌ | ✅ |
| **Background data refresh** | ❌ | ❌ | ❌ | ✅ |
| **Hardware key binding** | ❌ | ⚠️ (ecosystem-dependent) | ❌ | ✅ |

---

## For B2B Partners: Why Your Customers Need This App

### The 3-Line Pitch

> *"Your customers verify their government identity once. After that, every return visit is a 1-second biometric tap. You receive verified demographics without storing a single byte of PII. The hubbleID app makes this possible — no standard authenticator can."*

### What You Tell Your Legal Team

> *"Under the DPDP Act 2023, storing Aadhaar data is a liability of up to ₹250 crore per breach. With hubbleID, the user's identity is encrypted on their device and delivered directly to your application in a sealed envelope. Our server — and yours — never hold cleartext PII. This is audit-proof by architecture, not by policy."*

### What You Tell Your Product Team

> *"We're eliminating the 40% drop-off rate on government OTP verification. Returning users authenticate with fingerprint in 1 second. New users onboard via DigiLocker and never need to go through that flow again."*

---

## The Security Architecture at a Glance

```
┌─────────────────────────────────────────────────────────────────┐
│                     User's Phone                                │
│  ┌────────────────────────────────────────────────────────────┐ │
│  │  hubbleID Authenticator App                                │ │
│  │  ┌──────────────┐  ┌──────────────┐  ┌─────────────────┐ │ │
│  │  │ Secure Enclave│  │ Profile Cache│  │ Refresh Token   │ │ │
│  │  │ (Private Key) │  │ (Encrypted)  │  │ (AES-256-GCM)   │ │ │
│  │  │ Non-exportable│  │ Local only   │  │ Local only      │ │ │
│  │  └──────────────┘  └──────────────┘  └─────────────────┘ │ │
│  └────────────────────────────────────────────────────────────┘ │
└───────────────────────────────┬─────────────────────────────────┘
                                │ Signed challenge +
                                │ Encrypted profile
                                ▼
┌───────────────────────────────────────────────────────────────────┐
│                     hubbleID Gateway Server                       │
│                                                                   │
│  • Verifies signature using stored public key                     │
│  • Relays encrypted profile (CANNOT decrypt it)                   │
│  • Stores ZERO cleartext PII                                      │
│  • Receipt hash for audit trail only                              │
└───────────────────────────────┬───────────────────────────────────┘
                                │ Sealed envelope
                                ▼
┌───────────────────────────────────────────────────────────────────┐
│                     B2B Partner Browser                            │
│                                                                   │
│  • Decrypts profile with ephemeral private key (generated in-tab) │
│  • Displays verified name, DOB, gender to partner application     │
│  • Ephemeral key destroyed after use                              │
└───────────────────────────────────────────────────────────────────┘
```

**The private key never leaves the phone. The profile never touches the server in cleartext. The browser key is destroyed after one use.**

---

## Summary: The Custom App Is Not a Limitation — It's the Product

The hubbleID authenticator is not a cost we bear because we couldn't use Google Authenticator. It is the **core technology moat** that makes the entire zero-knowledge architecture possible.

Without it:
- The server must see cleartext profiles (breaks zero-knowledge)
- TOTP codes can be phished (breaks security guarantee)
- Push notifications cannot carry signed payloads (breaks UX)
- Background sync is impossible (breaks data freshness)
- Hardware key binding is best-effort (breaks trust model)

**With it, hubbleID delivers what no competitor in the Indian identity market can: government-verified identity, zero data liability, and 1-second biometric authentication — all in a single, auditable, DPDP-compliant pipeline.**
