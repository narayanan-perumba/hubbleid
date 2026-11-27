# hubbleID: Unified 3-Tier Identity Model & Universal QR Specification

**Document Version:** 1.0  
**Classification:** Architecture & Implementation Blueprint  
**Status:** Approved for Implementation  
**Last Updated:** October 2026  

---

## Executive Summary

hubbleID transforms government-backed eKYC (DigiLocker & MeriPehchaan SSO) into a **Zero-Footprint Passwordless Identity Network**. 

A central question in consumer authentication is:
> *"Does a user need to download an app to log in with their phone?"*

Forcing every retail user to download an 80MB mobile app introduces fatal friction (>70% drop-off rate). However, relying *only* on ephemeral browsers forfeits high-security enterprise contracts requiring hardware tamper detection and hardware attestation.

**The Solution: The 3-Tier Identity Progression Model**
1. **Tier 1: No-App (Instant Web & FIDO2)** — 0s friction, 100% web-native, camera-scanned.
2. **Tier 2: PWA (Progressive Web App)** — Add to Home Screen, offline identity card, Web Push, in-browser camera scanner.
3. **Tier 3: Enterprise Native App** — Flutter/iOS/Android with Hardware Security Module (HSM), Secure Enclave, Android StrongBox attestation.

### The Universal QR Rule: "One QR Code Irrespective of the Model"
**The QR code displayed on the screen MUST BE 100% IDENTICAL across all three models.** The desktop/kiosk screen does not know—and should not care—whether the user standing in front of it has the Flutter app, the PWA, or nothing installed.

A single Universal HTTPS URL payload satisfies all three tiers:
```text
https://<domain>/auth/qr?txId=<state>&challenge=<nonce>&timeNonce=<ts>&browserPubKey=<jwk_modulus>&backend_url=<url>
```
* **No App:** Phone Camera (iOS/Android) scans the QR code $\rightarrow$ OS recognizes HTTPS link $\rightarrow$ opens mobile browser $\rightarrow$ runs biometric WebAuthn or rapid identity approval $\rightarrow$ server notifies desktop.
* **PWA:** Scanned via PWA in-app camera or opened in standalone PWA window $\rightarrow$ uses cached local credentials.
* **Native App:** Scanned via Flutter in-app scanner or intercepted via OS Universal Links/App Links $\rightarrow$ signs with hardware Keystore.

---

## 1. The 3-Tier Identity Progression Model

```mermaid
graph TD
    subgraph T1["Tier 1: No App (Browser-Native)"]
        T1_Desc["Target: 80% Retail / E-commerce / Quick Logins<br/>• No download, 0MB footprint<br/>• OS Native Camera Scan<br/>• WebAuthn Passkeys / FIDO2<br/>• Web SubtleCrypto RSA-OAEP"]
    end

    subgraph T2["Tier 2: PWA (Installable Web)"]
        T2_Desc["Target: Returning Users / Contractors / SMBs<br/>• 'Add to Home Screen' (0.5MB)<br/>• Service Worker & Offline Storage<br/>• Web Push Notifications<br/>• In-App Barcode Scanner"]
    end

    subgraph T3["Tier 3: Enterprise App (Flutter / Native)"]
        T3_Desc["Target: BFSI / Banking / High-Value Contracts<br/>• Apple Secure Enclave & Android StrongBox<br/>• Hardware Attestation Keys<br/>• Background Push (APNs / FCM)<br/>• Root / Tamper Detection"]
    end

    T1 -->|Upgrade Prompt| T2
    T2 -->|Enterprise Upgrade| T3
```

### Detailed Tier Comparison

| Feature / Metric | Tier 1: No App (Web) | Tier 2: PWA | Tier 3: Native App |
| :--- | :--- | :--- | :--- |
| **Installation Friction** | **Zero (0 sec)** | **1-Tap Add to Home Screen** | App Store / Play Store (80MB) |
| **Scanner Trigger** | Phone Camera / Google Lens | In-PWA Camera Scanner | In-App Scanner / OS Universal Link |
| **Biometric Auth** | WebAuthn (Touch ID, Face ID, Windows Hello) | WebAuthn / IndexedDB Private Key | Hardware Keystore / Secure Enclave |
| **Hardware Attestation** | Platform Authenticator Attestation | Platform Authenticator Attestation | Android KeyStore / Apple Secure Enclave Attestation |
| **Push Notification** | Not available | W3C Web Push API (Service Worker) | Native FCM / APNs background wake-up |
| **Offline Capability** | Limited (session storage) | High (Cache API & IndexedDB) | Full (Encrypted SQLite Keystore) |
| **DigiLocker Sync** | 90-day warning in browser | Background Service Worker Sync | Background OS WorkManager sync |
| **Target Audience** | Retail consumers, one-time KYC | Daily users, gig economy, B2B portals | High-assurance banking, NBFC lending, border kiosks |

---

## 2. Universal QR Code Specification

### 2.1 The Architectural Dilemma & Solution
* **Legacy Design:** `hubbleid://auth?txId=...`  
  * *Flaw:* If a regular smartphone camera scans a custom URI scheme (`hubbleid://`), the camera app displays an error ("No usable application") because the OS does not know how to handle the protocol without the native app installed.
* **Universal Design:** Standard HTTPS URL with query parameters:
  ```text
  https://auth.hubbleid.com/auth/qr?txId=TX_98127391823&challenge=CH_872364872364&timeNonce=1728148800&browserPubKey=AKSDJH...&backend_url=https%3A%2F%2Fauth.hubbleid.com
  ```

### 2.2 How It Executes Across All Three Tiers

```mermaid
sequenceDiagram
    autonumber
    actor User as User with Smartphone
    participant Cam as Smartphone Camera
    participant Desk as Desktop Browser (B2B Terminal)
    participant MobWeb as Mobile Web / PWA (/auth/qr)
    participant App as HubbleID Flutter App
    participant Srv as hubbleID Backend API

    Desk->>Desk: Generate Ephemeral RSA Keypair (JWK)<br/>Fetch Transaction Challenge
    Desk->>Desk: Render Universal HTTPS QR Code<br/>(Rolling 5s timeNonce)
    
    alt Model 1: User has NO APP
        User->>Cam: Points camera at Desktop Screen
        Cam->>User: Displays Link: 'Open auth.hubbleid.com'
        User->>MobWeb: Taps link, opens Mobile Safari/Chrome
        MobWeb->>MobWeb: Detects challenge & browserPubKey<br/>Prompts Biometric Passkey / Instant Consent
        MobWeb->>MobWeb: Asymmetric RSA-OAEP Encrypts Demographics
        MobWeb->>Srv: POST /api/v1/auth/qr/verify
    else Model 2: User has PWA Installed
        User->>MobWeb: Opens PWA from Home Screen $\rightarrow$ Taps 'Scan'
        MobWeb->>MobWeb: Built-in BarcodeDetector scans QR
        MobWeb->>MobWeb: Unlocks Cached Identity with Biometrics
        MobWeb->>Srv: POST /api/v1/auth/qr/verify
    else Model 3: User has Enterprise Native App
        User->>App: Opens Authenticator $\rightarrow$ Taps 'Scan'
        App->>App: Camera parses txId, challenge, browserPubKey
        App->>App: Prompts Secure Enclave Biometrics
        App->>App: Hardware Signs Challenge & RSA-OAEP Encrypts
        App->>Srv: POST /api/v1/auth/qr/verify
    end

    Srv->>Srv: Validate timeNonce (15s leeway)<br/>Verify Signature vs Registered Public Key<br/>Store Encrypted Profile in Transaction
    Srv->>Desk: Status Polling returns COMPLETED
    Desk->>Desk: Decrypts Profile with Private RSA Key
    Desk->>User: Desktop Logs in Instantly!
```

---

## 3. Cryptographic & Security Guarantee

1. **Zero-Knowledge / Zero-Footprint Pass-Through:**
   * Demographics are encrypted on the mobile device (whether web browser, PWA, or Flutter app) using **SubtleCrypto RSA-OAEP** with the desktop browser's ephemeral public key (`browserPubKey`).
   * The hubbleID server **never holds the private key** and cannot decrypt the demographics. The payload passes through RAM and is wiped immediately upon consumption.
2. **Replay & Screenshot Prevention (Rolling `timeNonce`):**
   * The QR code encodes a rolling timestamp `Math.floor(Date.now() / 5000) * 5`.
   * The verification endpoint enforces a 15-second validity window. Old screenshots or photographed QR codes are rejected with `QR Code has expired`.
3. **Identity TTL & Freshness:**
   * 365-day maximum hard TTL. If the bound identity exceeds 365 days, a re-verification through traditional DigiLocker OTP is enforced.
   * 90-day soft sync warning flag for DigiLocker OAuth token refresh.

---

## 4. Implementation Checklist

- [x] **Universal QR Formatter in Desktop Flow (`src/app/verify/page.tsx`)**:
  - Replace `hubbleid://auth` with `https://<domain>/auth/qr?...`
  - Replace `hubbleid://bind` with `https://<domain>/auth/bind?...`
  - Add visual badges: "Works with: Phone Camera (No App) • PWA • Authenticator App"
- [x] **Mobile Web Verification Page (`src/app/auth/qr/page.tsx`)**:
  - Responsive, high-polish mobile UI for Tier 1 & Tier 2
  - Biometric approval with WebAuthn Passkeys / Instant Consent
  - Asymmetric RSA-OAEP SubtleCrypto encryption in browser
  - Post-verification success state with "Add to Home Screen" PWA prompt
- [x] **Mobile Web Binding Page (`src/app/auth/bind/page.tsx`)**:
  - Handles `/auth/bind?state=...` scanned by phone camera
  - Registers device biometric credential in database via `/api/v1/device/register`
  - Caches enrolled profile in local browser storage
- [x] **Progressive Web App (PWA) Foundation**:
  - Web App Manifest: `public/manifest.json`
  - Service Worker: `public/sw.js` with offline caching and push handler
  - Dedicated PWA Dashboard / In-App Scanner: `src/app/auth/pwa/page.tsx`
  - PWA meta tags in `src/app/layout.tsx`
- [x] **Server Compatibility & Validation (`src/app/api/v1/auth/qr/verify/route.ts`)**:
  - Support both raw ECDSA signatures and WebAuthn signatures
  - Support simulator and mock mode seamlessly
- [x] **Hardware Simulator Update (`src/app/simulate/page.tsx`)**:
  - Support both Universal HTTPS links and legacy schemes
