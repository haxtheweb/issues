# HAX Security Policy

## Source of truth

This document is the source of truth for security policy across everything in `haxtheweb/*`.
Repository-level `SECURITY.md` files should point back to this policy.

## Scope

This policy applies to all HAX ecosystem repositories under `haxtheweb/*`, including `webcomponents`, `haxcms-php`, `haxcms-nodejs`, `HAXiam`, `create`, `haxcms-browser`, `haxcms-desktop`, `haxcms-mcp`, `mcp`, `praw`, and the network sites (`haxtheweb.org`, `learn`, `lab`).

## Supported versions

HAX is evergreen: the project supports only the latest release. Fixes land on the default branch of each repository and ship in the next patch release (for example 26.12.1, 26.12.2). The policy is tracked in https://github.com/haxtheweb/issues/issues/3469.

- **Front end:** the public CDN always serves the latest build, so sites that load HAX through it get front-end security fixes without republishing. Sites on a frozen CDN path, or that bundle their own copy, need to rebuild; the advisory says so.
- **Backends (haxcms-nodejs, haxcms-php):** long-term support for an older release comes from service providers, not the project. The project supports them with patch releases, published advisories and a backport path.
- **Content** made with HAX since 2020 keeps working: the front-end API of authorable elements doesn't change, so content needs no long-term support.

## Reporting a vulnerability

Please report vulnerabilities privately using GitHub Security Advisories in the `haxtheweb/issues` repository:
https://github.com/haxtheweb/issues/security/advisories/new

Please do not open public issues for unpatched vulnerabilities.

Include as much of the following as possible:

- affected repository/repositories
- affected versions, tags, or commit SHAs
- reproduction steps or proof of concept
- expected behavior vs actual behavior
- impact assessment (confidentiality, integrity, availability)

## Need to discuss first?

If you need to discuss a potential issue with the core team before filing an advisory, contact us via:

- Discord: https://discord.gg/aCGxmRHEJP
- Email: hax@psu.edu

## Response expectations

- initial acknowledgement target: within 3 business days
- triage and severity assessment target: within 10 business days
- remediation timelines vary based on severity and cross-repo impact

## Coordinated disclosure

The core team investigates reports privately, coordinates fixes across affected repositories, and publishes disclosure details after patches are available.

## Safe harbor

We support good-faith security research and coordinated disclosure under this policy.
