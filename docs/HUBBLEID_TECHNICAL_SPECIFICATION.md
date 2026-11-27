# hubbleID: Unified National Identity Infrastructure Gateway
## Core Technical Specification, Cryptographic Standards, and DPDP Enforcement Manual

This specification serves as the comprehensive technical wiki and design reference for **hubbleID** (the Unified National Identity Infrastructure Gateway) and the **hubbleID Mobile Authenticator** app. It outlines the cryptographic protocols, threat mitigations, token synchronization mechanics, and architectural design decisions implemented to comply with Digital Personal Data Protection (DPDP) Act mandates and Digital Public Infrastructure (DPI) standards.

---

## 1. System Architecture & Information Topology

hubbleID operates as a secure, zero-footprint middleware gateway that abstracts government-level digital public infrastructure (DPI) APIs (such as API Setu, DigiLocker, and MeriPehchaan National SSO). It provides B2B clients with verified identity demographics while ensuring complete DPDP compliance by eliminating the storage of central PII.

```
                  +-------------------------------------------------+
                  |                User Browser                     |
                  |  +--------------------+  +-------------------+  |
                  |  |  B2B Partner Web   |  | hubbleID Popup UI |  |
                  |  +---------+----------+  +---------+---------+  |
                  +------------|-----------------------|------------+
                               | (Secure postMessage)  |
                               |                       | (HTTPS)
                               ▼                       ▼
                  +------------------------------------+------------+
                  |               hubbleID Backend                  |
                  |             (Next.js App / Prisma)              |
                  +--------------------+----------------------------+
                                       |              ▲
                 (Secure Server-       |              | (Secure Encrypted
                  to-Server APIs)      ▼              |  Push Callback)
                  +--------------------+---+  +-------+------------+
                  |  API Setu / Government |  |    Mobile App      |
                  |  DigiLocker eKYC Gateway |  |   (Flutter Client) |
                  +------------------------+  +--------------------+
```

---

## 2. Core Cryptographic Standards & Protocols

hubbleID is built entirely on industry-standard security protocols:

### 2.1 FIDO2 & WebAuthn (Passkey passwordless auth)
* **Enrollment:** During initial DigiLocker or MeriPehchaan verification, the browser triggers `startRegistration` via the `@simplewebauthn/browser` package. A public-private keypair (ECDSA P-256 or RSA-2048) is generated in the hardware Secure Enclave. The public key is stored on the server associated with the user's `identityHash` or `pehchaanId` mapping.
* **Assertion:** Subsequent logins query the public key and dispatch a random challenge. The hardware Enclave signs the challenge using the biometric prompt (TouchID/FaceID), validating user presence without sending private keys or raw biometrics over the wire.

### 2.2 OAuth 2.0 / OIDC with PKCE (S256)
* All redirects to API Setu and MeriPehchaan utilize the **Authorization Code Grant** supplemented by **Proof Key for Code Exchange (PKCE)** (RFC 7636).
* High-entropy `code_verifier` strings are hashed via SHA-256 to create `code_challenges` preventing intercept attacks:
  $$\text{code\_challenge} = \text{Base64URL}(\text{SHA-256}(\text{code\_verifier}))$$
* **MeriPehchaan OIDC Specs:** Authenticates users via CDAC OIDC Gateway. Requests scopes `openid`, `profile`. Decodes JWS payloads to fetch OIDC claims (e.g. `sub` mapping to user's unique `pehchaanId`, `name`, `birthdate`, `gender`).

### 2.3 Securing Cross-Origin postMessage
* To transmit payloads from the sandboxed popup back to the parent merchant frame, the SDK restricts messages to whitelisted target origins loaded dynamically from the whitelisted tenant database:
  ```javascript
  window.opener.postMessage({ source: 'lockerauth-sdk', payload }, tenant.redirectUri);
  ```
  Wildcard origins (`*`) are disallowed to prevent cross-origin scripting (XSS) packet sniffing.

---

## 3. Security Threat Model & Mitigation Matrix

| Attack Vector | Threat Detail | hubbleID Mitigation Remedy |
| :--- | :--- | :--- |
| **Data Breach / Compliance Liabilities (India DPDP Act)** | Server database compromisation leaks names, Aadhaar numbers, and addresses. | **Zero-PII Footprint Architecture:** No customer profile data is written to the database. Demographics are parsed purely in-memory (RAM) and immediately sent to the client browser popup. Auditing relies on salted cryptographic receipt hashes: <br> $$\text{Receipt Hash} = \text{SHA-256}(\text{TenantSecret} + \text{TransactionID} + \text{Timestamp})$$ |
| **Replay Attacks** | An attacker captures a QR code screenshot or intercepts a push notification signature to spoof authentication. | **Dynamic Nonces and Sliding Time Windows:** QR codes incorporate a rolling `timeNonce` updated every 5 seconds (Swedish BankID paradigm). The server validates signatures against this nonce within a narrow $\pm 15$-second drift window ([qr/verify/route.ts:L31-L43](file:///Users/admin/projects/hubbleId/src/app/api/v1/auth/qr/verify/route.ts#L31-L43)). Single-use delivery locks ensure challenges are invalidated instantly. |
| **Man-In-The-Middle (MITM)** | Interception of Authorization Codes in the browser callback query params. | **Mandatory PKCE:** Next.js callback endpoints exchange codes server-to-server utilizing the original `code_verifier` ([callback/route.ts:L105](file:///Users/admin/projects/hubbleId/src/app/api/v1/oauth/callback/route.ts#L105)), ensuring intercepted codes are useless without the source verifier. |
| **Brute-Force & PIN Attacks** | Attackers attempt to guess mobile PINs or signature keys. | **Enclave Hardening:** Private signing keys reside inside Android Keystore / iOS Secure Enclave. Access requires native biometrics check or passcode validation. Multiple failed biometric attempts fall back to local lockout and trigger re-binding. |
| **Database Token Theft** | Attackers compromise the server db and steal refresh tokens to silently pull user data indefinitely. | **AES-256-GCM Token Encryption at Rest:** The server encrypts refresh tokens using Galois/Counter Mode with a 12-byte random IV. The master decryption key is kept in system environment variables, preventing offline database dumps from revealing active API access tokens. |

---

## 4. Token Cryptography & Storage Mechanics (AES-256-GCM)

To perform background status checks without centralizing PII, the server stores the DigiLocker `refreshToken` inside the [UserCredential table](file:///Users/admin/projects/hubbleId/prisma/schema.prisma#L48-L63). The token is encrypted using AES-256-GCM:

```
Encryption Flow:
  [Raw Refresh Token] ──► Cipher (AES-256-GCM + IV + MASTER_KEY) ──► [IV : AuthTag : Ciphertext] ──► DB Store
                                                                            
Decryption Flow:
  DB String ──► Split (":") ──► Decipher (AES-256-GCM + IV + AuthTag + MASTER_KEY) ──► [Raw Refresh Token]
```

### Cryptographic Helper Reference: [utils.ts](file:///Users/admin/projects/hubbleId/src/lib/utils.ts#L75-L107)
* **Initialization Vector (IV):** A cryptographically secure 12-byte random buffer.
* **Authentication Tag:** A 16-byte tag generated by GCM cipher ensuring integrity and authenticity (preventing ciphertext tampering).
* **Key Derivation:** The server's 32-byte key is read from `.env` (`TOKEN_ENCRYPTION_KEY`). The key is **required** and must be set before the gateway can encrypt or decrypt tokens:
  ```typescript
  const getEncryptionKey = (): Buffer => {
    const envKey = process.env.TOKEN_ENCRYPTION_KEY;
    if (!envKey) {
      throw new Error('TOKEN_ENCRYPTION_KEY environment variable is required.');
    }
    return Buffer.from(envKey.padEnd(32, '0').slice(0, 32), 'utf8');
  };
  ```

---

## 5. Token Synchronization & Lifecycle Model

Aadhaar records change dynamically (e.g. mobile operators, address relocations). While FIDO2 keys verify user identity cryptographically, they bypass DigiLocker. To solve data decay without causing user friction, hubbleID implements a two-tier synchronization lifecycle:

```
  Day 1                              Day 90                             Day 365
  Binding Onboarding                 Sync Token Expires                 Identity TTL Expires
  +----------------------------------+----------------------------------+----------------------------------+
  |  - Full DigiLocker eKYC          |  - Background sync offline       |  - Absolute identity expiry      |
  |  - Generate signing keys         |  - Device logins still pass      |  - Device signatures rejected    |
  |  - Encrypt & save 90d refresh    |  - SDK shows 'SYNC_EXPIRED' warning|  - User forced to full login   |
  |  - Sync checks active            |  - Tap toast to renew refresh    |  - Database re-enrolled          |
  +----------------------------------+----------------------------------+----------------------------------+
```

### 5.1 The 90-Day Background Sync Loop (Strategy C)
* **Background Check:** Periodically (or during logins), the authenticator calls `POST /api/v1/device/sync` ([sync/route.ts](file:///Users/admin/projects/hubbleId/src/app/api/v1/device/sync/route.ts)).
* **Refreshed Authority:** The server decrypts the token, calls DigiLocker's token endpoint (`POST /oauth2/1/token` or `/v3/oauth/token`), and fetches the latest profile:
  ```typescript
  const tokenResponse = await fetch(tokenUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'refresh_token',
      refresh_token: decryptedToken,
      client_id: process.env.DIGILOCKER_CENTRAL_CLIENT_ID!,
      client_secret: process.env.DIGILOCKER_CENTRAL_CLIENT_SECRET!,
    }),
  });
  ```
* **Rotation:** If DigiLocker issues a rotated refresh token, the server encrypts and writes the new token, resetting the 90-day expiry.
* **Consent Revocation:** If the token has been revoked, the database clears token entries and alerts the user to re-link.

### 5.2 The 365-Day Identity TTL Enforcement
* **Trust Window:** B2B tenants trust the identity for up to 365 days.
* **Enforcement:** If `now - identityCreatedAt > 365 days` ([qr/verify/route.ts:L55](file:///Users/admin/projects/hubbleId/src/app/api/v1/auth/qr/verify/route.ts#L55)), subsequent logins are rejected:
  ```typescript
  if (identityAgeMs > 365 * 24 * 60 * 60 * 1000) {
    await prisma.transaction.update({
      where: { id: transaction.id },
      data: { status: 'FAILED', encryptedProfile: JSON.stringify({ error: 'IDENTITY_EXPIRED' }) },
    });
    return NextResponse.json({ error: 'IDENTITY_EXPIRED' }, { status: 403 });
  }
  ```
* **Redirection Loop:** The secure popup catches the `IDENTITY_EXPIRED` polling code, displays a warning, redirects the user to the standard DigiLocker eKYC page to re-verify, and resets their 365-day TTL on success.

---

## 6. Implementation Reference

The following codebase files compose the implementation of this specification:

### 6.1 Database Schema
* [schema.prisma](file:///Users/admin/projects/hubbleId/prisma/schema.prisma): Stores `UserCredential` database fields tracing public keys, phone/Aadhaar identifier hashes, encrypted refresh tokens, and sync history.

### 6.2 Backend Route Controllers
* [oauth/callback/route.ts](file:///Users/admin/projects/hubbleId/src/app/api/v1/oauth/callback/route.ts): Handles initial token swaps and cache storage.
* [device/register/route.ts](file:///Users/admin/projects/hubbleId/src/app/api/v1/device/register/route.ts): Performs AES-256-GCM encryption on the refresh token during device registration and links the device signature to `pehchaanId` if provided.
* [device/sync/route.ts](file:///Users/admin/projects/hubbleId/src/app/api/v1/device/sync/route.ts): Handles token rotations, background synchronization loops, and drift simulations.
* [qr/verify/route.ts](file:///Users/admin/projects/hubbleId/src/app/api/v1/auth/qr/verify/route.ts): Enforces signature checks, dynamic nonces, sync warning states, and 365-day identity expirations.
* [sso/initialize/route.ts](file:///Users/admin/projects/hubbleId/src/app/api/v1/auth/sso/initialize/route.ts): Registers transient OIDC nonces and returns the MeriPehchaan target URL.
* [sso/callback/route.ts](file:///Users/admin/projects/hubbleId/src/app/api/v1/auth/sso/callback/route.ts): Completes OIDC authorization code exchange, maps `pehchaanId` parameters, and routes the user.
* [sso/logout/route.ts](file:///Users/admin/projects/hubbleId/src/app/api/v1/auth/sso/logout/route.ts): Clears local authentication state and routes users to the CDAC Single Logout endpoint.

### 6.3 Authenticator App Client
* [qr_scanner_screen.dart](file:///Users/admin/projects/hubbleId/hubbleid_authenticator/lib/screens/qr_scanner_screen.dart): Manages QR camera scanning, parses transient tokens (including `pehchaanId` mapping) during pairing, and registers hardware keystore keys on the server.
* [home_screen.dart](file:///Users/admin/projects/hubbleId/hubbleid_authenticator/lib/screens/home_screen.dart): Handles background push-notification polling, forwards the device `credentialId` during push signature verification, and handles descriptive error parsing for expired states.
* [secure_storage_service.dart](file:///Users/admin/projects/hubbleId/hubbleid_authenticator/lib/services/secure_storage_service.dart): Wraps keychain and EncryptedSharedPreferences on the physical mobile client.
