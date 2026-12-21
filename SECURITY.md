# Security

Use GitHub private vulnerability reporting if enabled. Otherwise contact the maintainer privately. Never post credentials, connection strings, personal data or exploit details in public issues.

The hosted site is public. Anyone can read the venue catalog. The gateway blocks private observation access. Only structured check-ins and group planning have public write routes. Hosted reviews stay in page memory until refresh. The Rust API uses an internal credential and listens only on loopback. Keep database credentials in Render environment settings.

If credentials are disclosed, revoke and replace them immediately. Removing them from the current file alone cannot invalidate a disclosed credential.

Check-ins require affirmative consent, with no public text notes. Room invitations are bearer links. Keep links private and avoid personal details in names. The gateway checks origin, JSON content type and body size, with per-process limits of five check-ins or room creations and forty member updates per network address per ten minutes. These limits depend on the hosting proxy and reset on restart. They are not an identity or moderation system.
