# HubbleID Gateway - Production Deployment Runbook (Vercel & Cloudflare)

This document details the production deployment architecture, DNS configurations, and routine update workflows for hosting **HubbleID Gateway** on **Vercel** with **Cloudflare DNS** and **Supabase Cloud PostgreSQL**.

---

## 🏗️ Production Architecture Overview

```
[User Browser]
       │
       ▼ (HTTPS to https://auth.yourdomain.com)
[Cloudflare Edge DNS & WAF]
       │
       ▼ (CNAME to <your-vercel-dns>.vercel-dns.com)
[Vercel Global Edge Network]
       │
       ├── Edge CDN (Global Asset Caching: /_next/static/ & /public/)
       │
       └── Serverless Functions (Node.js 22 / Next.js 16 App Router)
               │
               ▼ (Connection Pooling / Transaction Mode on Port 6543)
       [Supabase Cloud PostgreSQL]
       (<your-project>.pooler.supabase.com:6543)
```

---

## 🌐 DNS & Nameserver Configuration

### 1. Domain Registrar Nameservers
Delegate your domain to Cloudflare (or your preferred DNS provider).

### 2. Cloudflare DNS Records
| Type | Name | Target / Value | Proxy Status |
| :--- | :--- | :--- | :--- |
| `CNAME` | `auth` | `<your-vercel-dns>.vercel-dns.com` | DNS Only (or Proxied) |

---

## ⚡ Routine Deployment Workflow (Automatic CI/CD)

Deployments are fully automated via Git integration with Vercel:

### 1. Make Changes Locally
```bash
git add .
git commit -m "feat: your feature description"
```

### 2. Push to GitHub
```bash
git push origin main
```

### 3. Automatic Cloud Build
- Vercel automatically detects the push to `main`.
- Runs `npm install` and triggers `postinstall: "prisma generate"`.
- Runs `prisma generate && next build`.
- Deploys the new version globally in ~30–45 seconds with zero downtime.

---

## 🔑 Production Environment Variable Reference

Configured in **Vercel Project Settings -> Environment Variables**:

| Variable Name | Description |
| :--- | :--- |
| `DATABASE_URL` | Your PostgreSQL connection string (Supabase pooler recommended) |
| `NEXT_PUBLIC_APP_URL` | Public-facing gateway URL (e.g. `https://auth.yourdomain.com`) |
| `LOCKERAUTH_CORE_CALLBACK_URL` | OAuth callback URL (`<APP_URL>/api/v1/oauth/callback`) |
| `DIGILOCKER_ENVIRONMENT` | `mock`, `sandbox`, or `production` |
| `NEXT_PUBLIC_DIGILOCKER_ENVIRONMENT` | Same as above (client-side) |
| `APISETU_API_KEY` | Your API Setu API key |
| `DIGILOCKER_CENTRAL_CLIENT_ID` | Your DigiLocker client ID from API Setu portal |
| `DIGILOCKER_CENTRAL_CLIENT_SECRET` | Your DigiLocker client secret |
| `DIGILOCKER_DEFAULT_PURPOSE` | Default DigiLocker consent `purpose` (max 50 chars) |
| `DIGILOCKER_DEFAULT_SERVICE_NAME` | Default DigiLocker consent `service_name` (max 50 chars) |
| `MERIPEHCHAAN_CLIENT_ID` | Your MeriPehchaan OIDC client ID |
| `MERIPEHCHAAN_CLIENT_SECRET` | Your MeriPehchaan OIDC client secret |
| `MERIPEHCHAAN_MOCK_MODE` | `true` or `false` |
| `MERIPEHCHAAN_AUTH_URL` | MeriPehchaan authorization endpoint |
| `MERIPEHCHAAN_TOKEN_URL` | MeriPehchaan token endpoint |
| `MERIPEHCHAAN_LOGOUT_URL` | MeriPehchaan logout endpoint |
| `NEXT_PUBLIC_SUPABASE_URL` | Your Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase service role key (server-side only) |
| `TOKEN_ENCRYPTION_KEY` | 32-byte hex key for AES-256-GCM token encryption |

> **⚠️ Never commit real credentials to version control.** See `.env.example` for the full template.
