# Contributing to HubbleID

Thank you for your interest in contributing to HubbleID!

## Getting Started

1. Fork the repository and create a feature branch from `main`:
   ```bash
   git checkout -b feat/your-feature-name
   ```
2. Copy `.env.example` to `.env` and set `TOKEN_ENCRYPTION_KEY` (generate with `openssl rand -hex 32`).
3. Install dependencies from the repository root:
   ```bash
   npm install
   ```
4. Build workspace packages and run type-checking:
   ```bash
   npm run build --workspace=packages/digilocker-adapter
   npm run build --workspace=packages/sdk
   npm run typecheck
   npm run lint
   ```

## Commit & PR Guidelines

- Use conventional commit messages (e.g., `feat(sdk): ...`, `fix(gateway): ...`, `docs: ...`).
- **Never commit secrets**, `.env` files, private keys (`*.pem`, `*.key`), or real API Setu / DigiLocker credentials.
- Ensure `npm run typecheck` and `npm run lint` pass before opening a Pull Request.

## License

By contributing to HubbleID, you agree that your contributions will be licensed under the repository's respective licenses (AGPL-3.0 for gateway/adapter packages, MIT for `packages/sdk`).
