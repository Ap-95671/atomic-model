# Security

Use [GitHub private vulnerability reporting](https://github.com/Ap-95671/atomic-model/security/advisories/new) when the repository offers it. If private reporting is unavailable, contact a maintainer privately before sharing details. Public issues are appropriate for ordinary bugs and scientific discrepancies.

Include the affected commit or deployment, execution mode, prerequisites and an impact description. Remove personal data, credentials and unrelated logs. The Cloudflare edition has no Python backend. The full Python application is intended for loopback use. The [separate Docker public mode](docs/RAILWAY_DEPLOYMENT.md) provides a bounded subset of the local API.

Custom TDSE potentials are parsed as bounded arithmetic and evaluated as
sampled grid values inside the worker. Diatomic trajectory replay accepts
versioned JSON up to 256 KiB, validates units and numeric settings, and
recomputes the trajectory. Both workers enforce run limits and terminate
when requests are cancelled or superseded.
