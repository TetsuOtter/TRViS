#!/usr/bin/env bash
set -euo pipefail

# Update the six signing secrets consumed by .github/workflows/cd-action.yml.
# Run after exporting the renewed certificates and downloading their profiles.
# Files and passwords are read locally; secret values are never printed.

usage() {
  cat <<'EOF'
Usage:
  scripts/update-apple-signing-secrets.sh [--ios-only | --mac-only]

The script prompts for the P12 and provisioning profile paths and the P12
passwords. It updates the existing repository's GitHub Actions secrets using
the `gh` CLI. Run `gh auth login` first, with permission to manage repository
Actions secrets. iOS P12 must contain the iOS Distribution identity only.
Mac P12 must contain both Mac App Distribution and Mac App Installer identities.
EOF
}

MODE=all
case "${1:-}" in
  "") ;;
  --ios-only) MODE=ios ;;
  --mac-only) MODE=mac ;;
  -h|--help) usage; exit 0 ;;
  *) usage >&2; exit 2 ;;
esac

command -v gh >/dev/null || { echo "gh CLI is required." >&2; exit 1; }
command -v base64 >/dev/null || { echo "base64 is required." >&2; exit 1; }
gh auth status >/dev/null || { echo "Authenticate with gh auth login first." >&2; exit 1; }

REPO=$(gh repo view --json nameWithOwner --jq .nameWithOwner)
[[ -n "$REPO" ]] || { echo "Could not determine the GitHub repository." >&2; exit 1; }
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT

read_file() {
  local prompt="$1" path
  while true; do
    read -r -p "$prompt: " path
    path="${path/#\~/$HOME}"
    if [[ -f "$path" && -s "$path" ]]; then REPLY="$path"; return; fi
    echo "File not found or empty: $path" >&2
  done
}

read_secret() {
  local name="$1" path="$2"
  gh secret set "$name" --repo "$REPO" < "$path"
  echo "Updated $name"
}

encode_file() {
  local input="$1" output="$2"
  base64 < "$input" | tr -d '\r\n' > "$output"
}

if [[ "$MODE" != mac ]]; then
  echo "iOS signing assets (existing profile name must remain unchanged)."
  read_file "Path to iOS distribution .p12"; IOS_P12="$REPLY"
  read -r -s -p "Password for iOS .p12: " IOS_PASSWORD; echo
  read_file "Path to iOS .mobileprovision"; IOS_PROFILE="$REPLY"
  encode_file "$IOS_P12" "$TMP/ios-p12.b64"
  read_secret P12_FILE_BASE64 "$TMP/ios-p12.b64"
  printf %s "$IOS_PASSWORD" > "$TMP/ios-password"
  read_secret P12_PASSWORD "$TMP/ios-password"
  encode_file "$IOS_PROFILE" "$TMP/ios-profile.b64"
  read_secret PROVISIONING_PROFILE "$TMP/ios-profile.b64"
  unset IOS_PASSWORD
fi

if [[ "$MODE" != ios ]]; then
  echo "Mac Catalyst signing assets (existing profile name must remain unchanged)."
  read_file "Path to Mac .p12 containing both application and installer identities"; MAC_P12="$REPLY"
  read -r -s -p "Password for Mac .p12: " MAC_PASSWORD; echo
  read_file "Path to Mac .provisionprofile"; MAC_PROFILE="$REPLY"
  encode_file "$MAC_P12" "$TMP/mac-p12.b64"
  read_secret P12_FILE_MAC_BASE64 "$TMP/mac-p12.b64"
  printf %s "$MAC_PASSWORD" > "$TMP/mac-password"
  read_secret P12_PASSWORD_MAC "$TMP/mac-password"
  encode_file "$MAC_PROFILE" "$TMP/mac-profile.b64"
  read_secret PROVISIONING_PROFILE_MAC "$TMP/mac-profile.b64"
  unset MAC_PASSWORD
fi

echo "Signing secrets updated for $REPO. Verify the next CD build before deleting/revoking old certificates."
