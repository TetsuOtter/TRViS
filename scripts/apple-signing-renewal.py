#!/usr/bin/env python3
"""Renew TRViS App Store signing assets via App Store Connect and gh CLI.

Runs only on macOS. It creates replacement certificates and profiles before
replacing repository secrets, and never revokes existing certificates.
"""
from __future__ import annotations

import base64
import datetime as dt
import json
import os
import pathlib
import secrets
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.parse
import urllib.request

if "--help" in sys.argv or "-h" in sys.argv:
    print("Renew TRViS App Store certificates/profiles and update Actions secrets.\n"
          "Requires ASC_ISSUER_ID, ASC_KEY_ID, ASC_PRIVATE_KEY_PATH, GH_TOKEN,\n"
          "GH_REPOSITORY, IOS_PROFILE_NAME, and MAC_PROFILE_NAME.")
    sys.exit(0)

API = "https://api.appstoreconnect.apple.com/v1"
BUNDLE_ID = os.getenv("APPLE_BUNDLE_ID", "dev.t0r.trvis")
ISSUER = os.environ["ASC_ISSUER_ID"]
KEY_ID = os.environ["ASC_KEY_ID"]
THRESHOLD = int(os.getenv("RENEW_WITHIN_DAYS", "45"))


def run(*args: str, input: bytes | None = None) -> bytes:
    result = subprocess.run(args, input=input, stdout=subprocess.PIPE,
                            stderr=subprocess.PIPE)
    if result.returncode:
        detail = result.stderr.decode(errors="replace").strip()
        raise RuntimeError(f"{args[0]} failed (exit {result.returncode}): {detail}")
    return result.stdout


def jwt_token() -> str:
    # PyJWT and cryptography are installed by the workflow.
    import jwt
    key = pathlib.Path(os.environ["ASC_PRIVATE_KEY_PATH"]).read_text()
    now = int(time.time())
    return jwt.encode({"iss": ISSUER, "iat": now, "exp": now + 900,
                       "aud": "appstoreconnect-v1"}, key, algorithm="ES256",
                      headers={"kid": KEY_ID, "typ": "JWT"})


def api(method: str, path: str, body: dict | None = None) -> dict:
    req = urllib.request.Request(API + path,
        data=json.dumps(body).encode() if body is not None else None,
        method=method, headers={"Authorization": "Bearer " + jwt_token(),
                                "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req) as response:
            if response.status == 204:
                return {}
            return json.load(response)
    except urllib.error.HTTPError as exc:
        detail = exc.read().decode(errors="replace")
        raise RuntimeError(f"App Store Connect API {method} {path}: HTTP {exc.code}: {detail}") from exc


def pages(path: str) -> list[dict]:
    result = []
    while path:
        data = api("GET", path)
        result.extend(data.get("data", []))
        path = data.get("links", {}).get("next", "")
        if path.startswith(API):
            path = path[len(API):]
    return result


def certs() -> list[dict]:
    return pages("/certificates?limit=200&fields%5Bcertificates%5D=certificateType%2CexpirationDate%2CdisplayName%2Cactivated")


def cert_expiry(cert: dict) -> dt.datetime:
    return dt.datetime.fromisoformat(cert["attributes"]["expirationDate"].replace("Z", "+00:00"))


def is_due(certificates: list[dict], types: list[str]) -> bool:
    now = dt.datetime.now(dt.timezone.utc)
    owned = [c for c in certificates if c["attributes"].get("certificateType") in types
             and c["attributes"].get("activated", True)]
    if not owned:
        return True
    return any(cert_expiry(c) <= now + dt.timedelta(days=THRESHOLD) for c in owned)


def create_cert(kind: str, work: pathlib.Path, label: str) -> tuple[str, pathlib.Path]:
    key = work / f"{label}.key"
    csr = work / f"{label}.csr"
    run("openssl", "genrsa", "-out", str(key), "2048")
    run("openssl", "req", "-new", "-key", str(key), "-out", str(csr),
        "-subj", f"/CN=TRViS {label}")
    payload = {"data": {"type": "certificates", "attributes": {
        "certificateType": kind,
        # csrContent is the PEM CSR text itself. Base64-encoding the entire
        # PEM file a second time makes Apple's API reject it as Invalid Certificate.
        "csrContent": csr.read_text()}}}
    response = api("POST", "/certificates", payload)["data"]
    cert = work / f"{label}.cer"
    cert.write_bytes(base64.b64decode(response["attributes"]["certificateContent"]))
    return response["id"], cert


def make_p12(label: str, cert: pathlib.Path, path: pathlib.Path, password: str) -> None:
    """Create a single-identity Apple-compatible P12 without touching Keychain."""
    pem = path.parent / f"{label}.pem"
    key = path.parent / f"{label}.key"
    run("openssl", "x509", "-inform", "DER", "-in", str(cert), "-out", str(pem))
    # macOS Keychain requires the legacy PKCS#12 PBE algorithms; OpenSSL's
    # modern default produces a file that Keychain rejects as MAC verification failure.
    run("openssl", "pkcs12", "-export", "-legacy", "-inkey", str(key), "-in", str(pem),
        "-out", str(path), "-passout", "pass:" + password)


def identity_common_name(cert_der: pathlib.Path) -> bytes:
    subject = run("openssl", "x509", "-inform", "DER", "-in", str(cert_der),
                  "-noout", "-subject", "-nameopt", "RFC2253").decode().strip()
    for part in subject.removeprefix("subject=").split(","):
        if part.startswith("CN="):
            return part[3:].encode()
    raise RuntimeError(f"Apple certificate has no common name: {cert_der.name}")


def profile(bundle_id_id: str, name: str, kind: str, cert_id: str) -> bytes:
    payload = {"data": {"type": "profiles", "attributes": {
        "name": name, "profileType": kind}, "relationships": {
        "bundleId": {"data": {"type": "bundleIds", "id": bundle_id_id}},
        "certificates": {"data": [{"type": "certificates", "id": cert_id}]}}}}
    result = api("POST", "/profiles", payload)["data"]
    return base64.b64decode(result["attributes"]["profileContent"])


def gh_secret(name: str, value: bytes) -> None:
    run("gh", "secret", "set", name, "--repo", REPO, input=value)


def main() -> None:
    if sys.platform != "darwin":
        raise RuntimeError("Run on macOS (GitHub macos runner) for keychain export.")
    run("gh", "auth", "status")
    old = certs()
    due_ios = is_due(old, ["IOS_DISTRIBUTION"])
    due_mac = is_due(old, ["MAC_APP_DISTRIBUTION", "MAC_INSTALLER_DISTRIBUTION"])
    if not due_ios and not due_mac:
        print(f"Signing certificates remain valid beyond {THRESHOLD} days; no changes made.")
        return
    # Refuse to exceed Apple's small distribution-certificate quotas. Never
    # revoke existing assets automatically; an administrator must free capacity.
    if os.getenv("DRY_RUN", "false").lower() == "true":
        print(f"Dry run: iOS renewal needed={due_ios}; Mac renewal needed={due_mac}; "
              f"threshold={THRESHOLD} days. No certificates, profiles, or secrets changed.")
        return
    global REPO, IOS_PROFILE_NAME, MAC_PROFILE_NAME
    REPO = os.environ["GH_REPOSITORY"]
    suffix = dt.datetime.now(dt.timezone.utc).strftime("%Y%m%d")
    def refreshed_profile_name(value: str) -> str:
        # Profiles cannot be replaced by name through the API. Use a fresh
        # deterministic name each rotation, without accumulating old suffixes.
        import re
        base = re.sub(r"_\d{8}$", "", value)
        return f"{base}_{suffix}"
    IOS_PROFILE_NAME = refreshed_profile_name(os.environ["IOS_PROFILE_NAME"])
    MAC_PROFILE_NAME = refreshed_profile_name(os.environ["MAC_PROFILE_NAME"])
    kinds = (["IOS_DISTRIBUTION"] if due_ios else []) + (
        ["MAC_APP_DISTRIBUTION", "MAC_INSTALLER_DISTRIBUTION"] if due_mac else [])
    counts = {k: sum(1 for c in old if c["attributes"].get("certificateType") == k
                     and c["attributes"].get("activated", True)) for k in kinds}
    limits = {"IOS_DISTRIBUTION": 3, "MAC_APP_DISTRIBUTION": 3, "MAC_INSTALLER_DISTRIBUTION": 3}
    if any(counts[k] >= limits[k] for k in counts):
        raise RuntimeError("Apple certificate quota is full. No existing certificate was revoked; remove/revoke an unused certificate and retry.")
    bundle = pages("/bundleIds?limit=200&filter%5Bidentifier%5D=" + urllib.parse.quote(BUNDLE_ID))
    matches = [b for b in bundle if b["attributes"].get("identifier") == BUNDLE_ID]
    if not matches:
        raise RuntimeError(f"Apple bundle identifier {BUNDLE_ID} was not found.")
    bundle_id_id = matches[0]["id"]
    with tempfile.TemporaryDirectory(prefix="trvis-signing-") as directory:
        work = pathlib.Path(directory)
        secrets_map: dict[str, bytes] = {}
        if due_ios:
            ident, cer = create_cert("IOS_DISTRIBUTION", work, "ios")
            pwd = secrets.token_urlsafe(24)
            p12 = work / "ios.p12"
            make_p12("ios", cer, p12, pwd)
            secrets_map.update(P12_FILE_BASE64=base64.b64encode(p12.read_bytes()),
                               P12_PASSWORD=pwd.encode(),
                               PROVISIONING_PROFILE=base64.b64encode(profile(bundle_id_id, IOS_PROFILE_NAME, "IOS_APP_STORE", ident)),
                               CODESIGN_KEY_NAME_IOS=identity_common_name(cer),
                               CODESIGN_PROVISION_NAME_IOS=IOS_PROFILE_NAME.encode())
        if due_mac:
            app_id, app_cer = create_cert("MAC_APP_DISTRIBUTION", work, "mac-app")
            installer_id, installer_cer = create_cert("MAC_INSTALLER_DISTRIBUTION", work, "mac-installer")
            app_pwd = secrets.token_urlsafe(24)
            installer_pwd = secrets.token_urlsafe(24)
            app_p12 = work / "mac-app.p12"
            installer_p12 = work / "mac-installer.p12"
            make_p12("mac-app", app_cer, app_p12, app_pwd)
            make_p12("mac-installer", installer_cer, installer_p12, installer_pwd)
            secrets_map.update(P12_FILE_MAC_APP_BASE64=base64.b64encode(app_p12.read_bytes()),
                               P12_PASSWORD_MAC_APP=app_pwd.encode(),
                               P12_FILE_MAC_INSTALLER_BASE64=base64.b64encode(installer_p12.read_bytes()),
                               P12_PASSWORD_MAC_INSTALLER=installer_pwd.encode(),
                               PROVISIONING_PROFILE_MAC=base64.b64encode(profile(bundle_id_id, MAC_PROFILE_NAME, "MAC_APP_STORE", app_id)),
                               CODESIGN_KEY_NAME_MAC=identity_common_name(app_cer),
                               PACKAGE_SIGN_KEY_NAME_MAC=identity_common_name(installer_cer),
                               CODESIGN_PROVISION_NAME_MAC=MAC_PROFILE_NAME.encode())
        # Set profiles/certificates first; credentials last. Builds triggered
        # during rotation should be avoided by scheduling this well before expiry.
        for name, value in secrets_map.items():
            gh_secret(name, value)
            print(f"Updated {name}")
    print("Replacement signing assets created. Existing Apple certificates were retained.")


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        sys.exit(1)
