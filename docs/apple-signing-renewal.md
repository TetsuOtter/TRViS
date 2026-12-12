# Apple signing asset renewal

`.github/workflows/renew-apple-signing.yml` checks Apple distribution certificate
expiry monthly and can be run manually. It renews certificates within 45 days of
expiry, creates replacement App Store profiles with a date suffix (Apple rejects
duplicate profile names), then
updates the signing file and code-signing identity Actions secrets. iOS and the
two Mac identities are exported into separate P12 files directly with OpenSSL;
local Keychain access is not required. The Mac build imports both P12 files into
its temporary runner keychain using `P12_FILE_MAC_APP_BASE64`,
`P12_PASSWORD_MAC_APP`, `P12_FILE_MAC_INSTALLER_BASE64`, and
`P12_PASSWORD_MAC_INSTALLER`. It creates replacement certificates before
changing secrets and never revokes existing certificates.
If Apple's certificate quota is full, it stops and asks for an unused
certificate to be removed in the Apple Developer portal.

## One-time setup

1. In App Store Connect, have the Account Holder enable API access and create a
   **separate Team API key** with the **Admin** role and access to Certificates,
   Identifiers & Profiles. A Developer-level key cannot create the required
   distribution certificates. Keep the existing Developer key for normal
   publishing; do not replace it with this renewal key. The issuer ID can be
   the existing `APPSTORECONNECT_ISSUER_ID`.
2. Create a GitHub App, grant it **Repository permissions → Secrets: Read and
   write**, and install it on this repository only. Generate a private key.
   This App can update repository Actions secrets only; it does not need access
   to contents, workflows, or other repositories.
3. In **Settings → Environments**, create `apple-signing-renewal`. Restrict
   deployment branches to `main` (or the branch that contains this workflow).
   Do not add required reviewers if monthly unattended renewal is desired.
4. Add the following **Environment secrets** to `apple-signing-renewal`:
   `APPSTORECONNECT_KEY_ID`, `APPSTORECONNECT_PRIVATE_KEY` (the full `.p8`
   contents), `GH_APP_ID` (numeric), and `GH_APP_PRIVATE_KEY` (the full PEM
   contents). The existing repository secret `APPSTORECONNECT_ISSUER_ID` and
   profile-name secrets remain usable by this job.
5. Ensure the existing profile names are stored as Actions secrets
   `CODESIGN_PROVISION_NAME_IOS` and `CODESIGN_PROVISION_NAME_MAC`.
6. Run **Renew Apple signing assets** with `dry_run=true` first. This only
   reads certificate expiry and reports which platforms would be renewed. Run
   with `dry_run=false` to issue assets. Monthly scheduled runs use `false`.

The API key must be authorized to manage certificates and profiles. New certs
may be refused when the team has reached Apple's issuance limit; the workflow
does not revoke existing certificates automatically. On renewal the script
also updates `CODESIGN_KEY_NAME_IOS`, `CODESIGN_KEY_NAME_MAC`, and
`PACKAGE_SIGN_KEY_NAME_MAC` from the common names on the newly issued
certificates, so the CD build selects the replacements.

The signing credentials are high-impact secrets. Install the GitHub App only
on this repository, protect the default branch and workflow changes, and
revoke the App key if it is no longer needed.
