#!/usr/bin/env bash
# Usage: bash install.sh [install|update|uninstall]
(
  set -euo pipefail
  umask 077
  fail() { printf 'Live Plan: %s\n' "$*" >&2; exit 1; }
  action=${1:-install}
  case "$action" in install|update|uninstall) ;; *) fail 'Use install, update or uninstall.' ;; esac
  version=1.0.0
  file="opencode-live-plan-v$version.zip"
  base="https://github.com/TanWeiXuan/opencode-live-plan/releases/download/v$version"
  command -v opencode >/dev/null || fail 'Install OpenCode 2.7.0 first.'
  config=$(opencode debug paths | sed -n 's/^config[[:space:]]*//p')
  [[ $config == /* && $config != / && $config != *$'\n'* ]] || fail 'Cannot locate the OpenCode config directory.'
  target="$config/plugins/live-plan"
  [[ ! -L $target ]] || fail "Move the symlink at $target first."
  if [[ -e $target ]]; then
    [[ -d $target && -f $target/index.ts && -f $target/plan.ts && -f $target/tui.tsx ]] &&
      grep -Fq 'id: "live-plan"' "$target/index.ts" || fail "Unrecognized directory at $target. Move it first."
  fi
  if [[ $action == uninstall && ! -e $target ]]; then
    echo 'No folder installation found. For native installations use opencode plugin remove.'
    exit 0
  fi
  if [[ $action != uninstall ]]; then
    for f in "$config"/{opencode.json,opencode.jsonc,config.json}; do
      if [[ -f $f ]] && grep -Eiq 'opencode-live-plan|plugins[/\\]+live-plan' "$f"; then
        fail "Check for an existing Live Plan plugin entry in $f. Use one installation method."
      fi
    done
    for tool in curl unzip sha256sum; do command -v "$tool" >/dev/null || fail "Install $tool first."; done
    mkdir -p "$config/plugins"
    stage=$(mktemp -d "$config/.live-plan.XXXXXXXX")
    trap 'rm -rf -- "$stage"' EXIT
    for name in "$file" SHA256SUMS; do
      curl --proto '=https' --proto-redir '=https' --retry 2 -fsSL "$base/$name" -o "$stage/$name"
    done
    expected=$(awk -v file="$file" '$2 == file {print $1}' "$stage/SHA256SUMS")
    [[ $expected =~ ^[a-f0-9]{64}$ ]] || fail 'Missing or invalid checksum.'
    printf '%s  %s\n' "$expected" "$file" | (cd "$stage" && sha256sum -c -)
    mkdir "$stage/live-plan"
    for item in index.ts tui.tsx plan.ts LICENSE; do
      unzip -p "$stage/$file" "live-plan/$item" > "$stage/live-plan/$item"
      [[ -s $stage/live-plan/$item ]] || fail "Missing $item"
    done
  fi
  backup=''
  if [[ -e $target ]]; then
    mkdir -p "$config/backups"
    backup=$(mktemp -d "$config/backups/live-plan.XXXXXXXX")/live-plan
    mv -T -- "$target" "$backup"
    echo "Previous installation saved at $backup"
  fi
  if [[ $action == uninstall ]]; then
    echo 'Live Plan removed. Reopen OpenCode.'
  elif mv -T -- "$stage/live-plan" "$target"; then
    echo "Installed Live Plan v$version in $target. Reopen OpenCode."
  else
    if [[ -n $backup && ! -e $target ]]; then mv -T -- "$backup" "$target"; fi
    fail 'Installation failed.'
  fi
)
