# Security Policy

## Reporting a Vulnerability

If you discover a security vulnerability in HubbleID (such as authentication bypass, secret leakage, cryptographic flaw, or PII exposure), **please do not open a public GitHub issue**.

Instead, report it privately via GitHub Security Advisories or contact the maintainers directly so we can investigate and patch the issue before public disclosure.

## Security Best Practices for Self-Hosters

- Always generate a unique 32-byte `TOKEN_ENCRYPTION_KEY` (`openssl rand -hex 32`) and never reuse development keys in production.
- Never commit `.env`, `*.pem`, or `*.key` files.
- Keep `DIGILOCKER_ENVIRONMENT` set to `mock` or `sandbox` during development, and restrict tenant `redirectUri` values to exact HTTPS origins in production.
