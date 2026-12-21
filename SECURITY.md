# Security

Use GitHub private vulnerability reporting if enabled. Otherwise contact the maintainer privately. Never post credentials, connection strings, personal data or exploit details in public issues.

The hosted site is public. Anyone can read the venue catalog. The gateway blocks writes and never requests private observations. Hosted reviews stay in page memory until refresh. The Rust API uses an internal credential and listens only on loopback. Keep database credentials in Render environment settings.

If credentials are disclosed, revoke and replace them immediately. Removing them from the current file alone cannot invalidate a disclosed credential.
