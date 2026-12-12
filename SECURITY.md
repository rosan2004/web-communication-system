# Security Policy

## Reporting a vulnerability

Do not publish exploitable details in a public issue. Open a private security advisory for the repository or contact the maintainer through a private channel.

## Supported versions

Security fixes target the current `main` branch.

## Security requirements

- Keep `MONGO_URI`, `BOT_TOKEN`, `ADMIN_TOKEN`, and service credentials private.
- Use HTTPS in production.
- Configure `ALLOWED_ORIGINS` explicitly.
- Add a TURN server for reliable production WebRTC calls.
- Restrict administrator access and rotate credentials after any suspected exposure.
