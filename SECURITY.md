# Security

Use GitHub private vulnerability reporting if enabled. Otherwise contact the maintainer privately. Never post credentials, connection strings, personal data or exploit details in public issues.

The pilot uses a shared access password. It does not provide per-user authorization. Keep the Rust process on loopback and use the hosted gateway over HTTPS. Never expose the development server or an existing local database to the internet.

If credentials are disclosed, revoke and replace them immediately. Removing them from the current file alone cannot invalidate a disclosed credential.
