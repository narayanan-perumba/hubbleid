# HubbleID

**Zero-Knowledge & WebAuthn Identity Verification Gateway** for DigiLocker, API Setu, and MeriPehchaan (National SSO).

HubbleID lets relying parties verify user identity with cryptographic audit receipts while persisting **zero raw PII** on the gateway database.

---

## Architecture

```text
[Relying Party App] ──(@hubbleid/sdk)──▶ [HubbleID Gateway (Next.js)]
                                                │
                       ┌────────────────────────┼────────────────────────┐
                       ▼                        ▼                        ▼
               [DigiLocker / API Setu]   [MeriPehchaan OIDC]    [WebAuthn / Passkey]
               (@hubbleid/digilocker-adapter)                   (QR / Push / Biometric)
                       │                        │                        │
                       └────────────────────────┼────────────────────────┘
                                                ▼
                                    [PostgreSQL (Prisma)]
                              (Hashes & Encrypted Tokens Only)
```

### Monorepo Layout

| Path | Description | License |
| :--- | :--- | :--- |
| [`apps/gateway`](apps/gateway) | Next.js Identity Provider & Verification Gateway | AGPL-3.0 |
| [`apps/demo-client`](apps/demo-client) | Sample relying-party web app ("Verify with HubbleID") | AGPL-3.0 |
| [`packages/sdk`](packages/sdk) | Lightweight TypeScript client & server SDK (`@hubbleid/sdk`) | MIT |
| [`packages/digilocker-adapter`](packages/digilocker-adapter) | Decoupled OAuth 2.0 + PKCE adapter for DigiLocker / API Setu | AGPL-3.0 |

---

## Key Features

- **Zero-PII Storage:** Only SHA-256 identity hashes, tenant metadata, and cryptographic receipt hashes are stored in PostgreSQL. Refresh tokens are encrypted at rest with AES-256-GCM (`TOKEN_ENCRYPTION_KEY`).
- **Multiple Auth Modes:** OTP (DigiLocker OAuth + PKCE), WebAuthn/Passkey, QR Scanner, Mobile Push, and MeriPehchaan National SSO.
- **Multi-Tenant Isolation:** Per-tenant `apiKey` / `apiSecret` pairs and whitelisted `redirectUri` origins.
- **Sandbox Mock Mode:** Develop and test end-to-end locally without government credentials (`DIGILOCKER_ENVIRONMENT="mock"`).

---

## Quickstart (Docker Compose)

1. **Copy the environment template:**
   ```bash
   cp .env.example .env
   ```
   Generate a 32-byte encryption key and set `TOKEN_ENCRYPTION_KEY` in `.env`:
   ```bash
   openssl rand -hex 32
   ```

2. **Start PostgreSQL, the Gateway, and the Demo Client:**
   ```bash
   docker compose up --build
   ```

3. **Test the flow:**
   - Gateway & Dashboard: `http://localhost:3000/dashboard`
   - Demo Client: `http://localhost:3005`
   - Register a tenant in the dashboard with Redirect URI `http://localhost:3005`, copy its Public API Key (`hk_live_...`), and test verification in the demo client.

---

## Local Development (Without Docker)

```bash
npm install
npm run build --workspace=packages/digilocker-adapter
npm run build --workspace=packages/sdk
npm run dev
```

In a second terminal, start the demo client:
```bash
npm run dev:demo
```

---

## SDK Usage (`@hubbleid/sdk`)

### Browser Client
```ts
import { HubbleIDClient } from '@hubbleid/sdk';

const client = new HubbleIDClient({
  apiKey: 'hk_live_your_public_key',
  gatewayUrl: 'https://auth.yourdomain.com',
});

const profile = await client.verify();
console.log(profile.identity.full_name, profile.verification_id);
```

### Server Receipt Verification
```ts
import { HubbleIDServer } from '@hubbleid/sdk';

const server = new HubbleIDServer({
  gatewayUrl: 'https://auth.yourdomain.com',
  apiKey: process.env.HUBBLEID_API_KEY!,
  apiSecret: process.env.HUBBLEID_API_SECRET!,
});

const receipt = await server.verifyReceipt(transactionId, timestamp);
```

---

## Documentation

- [Technical Specification](docs/HUBBLEID_TECHNICAL_SPECIFICATION.md)
- [Production Deployment Runbook](docs/DEPLOYMENT_RUNBOOK.md)
- [eKYC Use Cases](docs/ekyc_use_cases.md)
- [Contributing](CONTRIBUTING.md)
- [Security Policy](SECURITY.md)

---

## License

- **Gateway & Adapter (`apps/`, `packages/digilocker-adapter`):** [AGPL-3.0](LICENSE)
- **Client/Server SDK (`packages/sdk`):** [MIT](packages/sdk/LICENSE)
