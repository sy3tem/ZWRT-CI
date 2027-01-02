#!/usr/bin/env python3
"""Trim unused LuCI themes (and Vantage-only apps when ZWRT/MaoFan theme is used).

Run with CWD = OpenWrt tree root (reads/writes ./.config).

Selected theme is detected from .config / DEVICE_PACKAGES:
  * luci-theme-footstrap selected -> keep Footstrap only; also drop Vantage apps/
    plugins and their translations, which belong to the old Vantage dashboard.
  * luci-theme-maofan selected -> keep MaoFan only; also drop Vantage apps/plugins
    and their translations, which belong to the old Vantage dashboard.
  * luci-theme-lusion selected -> keep Lusion only; also drop Vantage apps/plugins
    and Maofan companion packages.
  * luci-theme-zwrt selected -> keep ZWRT only; also drop Vantage apps/plugins.
  * luci-theme-vantage selected -> keep Vantage only.
If no known theme is selected, leave .config untouched so a build can never end
up without a theme.
"""

import os
import re
import sys

VANTAGE_THEME = "luci-theme-vantage"
ZWRT_THEME = "luci-theme-zwrt"
MAOFAN_THEME = "luci-theme-maofan"
LUSION_THEME = "luci-theme-lusion"
FOOTSTRAP_THEME = "luci-theme-footstrap"
VANTAGE_EXTRA = {
    "luci-app-vantage",
    "luci-app-vantage-traffic",
}
MAOFAN_EXTRA = {
    "luci-app-maofan",
    "maofan-data",
    "maofan-stun",
}
THEME_RE = re.compile(r"^luci-theme-[A-Za-z0-9_-]+$")
VANTAGE_I18N_RE = re.compile(r"^luci-i18n-vantage(?:-|$)")
LINE = re.compile(r'^(\s*)(CONFIG_TARGET_DEVICE_PACKAGES_[A-Za-z0-9_-]+=")(.*)("\s*)$')


def has_pkg(text, name):
    return bool(re.search(rf"^CONFIG_PACKAGE_{re.escape(name)}=y$", text, re.M))


def selected_theme(text, lines):
    # WRT_THEME comes from the CI input; prefer it when that package is in
    # .config so stale companion packages cannot override the selected theme.
    preferred = os.environ.get("WRT_THEME", "").strip().lower()
    preferred_pkg = {
        "footstrap": FOOTSTRAP_THEME,
        "maofan": MAOFAN_THEME,
        "lusion": LUSION_THEME,
        "zwrt": ZWRT_THEME,
        "vantage": VANTAGE_THEME,
    }.get(preferred)
    if preferred_pkg and has_pkg(text, preferred_pkg):
        return preferred
    if has_pkg(text, FOOTSTRAP_THEME):
        return "footstrap"
    if has_pkg(text, LUSION_THEME):
        return "lusion"
    if has_pkg(text, MAOFAN_THEME):
        return "maofan"
    if has_pkg(text, ZWRT_THEME):
        return "zwrt"
    if has_pkg(text, VANTAGE_THEME):
        return "vantage"
    for line in lines:
        if not line.startswith("CONFIG_TARGET_DEVICE_PACKAGES_"):
            continue
        if FOOTSTRAP_THEME in line:
            return "footstrap"
        if LUSION_THEME in line:
            return "lusion"
        if MAOFAN_THEME in line:
            return "maofan"
        if ZWRT_THEME in line:
            return "zwrt"
        if VANTAGE_THEME in line:
            return "vantage"
    return None


with open(".config", encoding="utf-8-sig") as fh:
    text = fh.read()
lines = text.splitlines(keepends=True)

keep = selected_theme(text, lines)
if keep is None:
    print("post-defconfig: none of luci-theme-footstrap/maofan/lusion/zwrt/vantage selected, theme trim skipped")
    sys.exit(0)

keep_theme = {
    "footstrap": FOOTSTRAP_THEME,
    "zwrt": ZWRT_THEME,
    "maofan": MAOFAN_THEME,
    "lusion": LUSION_THEME,
    "vantage": VANTAGE_THEME,
}[keep]

# Device package tokens must keep the selected theme; drop other theme packages.
def drop_pkg(name):
    if name == keep_theme:
        return False
    if THEME_RE.match(name):
        return True
    if keep in ("zwrt", "maofan", "footstrap", "lusion"):
        if name in VANTAGE_EXTRA:
            return True
        if VANTAGE_I18N_RE.match(name):
            return True
    if keep == "lusion" and name in MAOFAN_EXTRA:
        return True
    return False


dropped_dev = 0
dropped_pkg = 0
seen_drops = []
out = []
for raw in lines:
    ln = raw.rstrip("\n")
    m = LINE.match(ln)
    if m:
        indent, key, val, tail = m.groups()
        pkgs = val.split()
        kept = [p for p in pkgs if not drop_pkg(p)]
        if len(kept) != len(pkgs):
            dropped_dev += len(pkgs) - len(kept)
            seen_drops.extend(p for p in pkgs if drop_pkg(p))
            label = key.replace("CONFIG_TARGET_DEVICE_PACKAGES_", "").rstrip('="')
            print(f"  {label}: dropped {' '.join(p for p in pkgs if drop_pkg(p))}")
        out.append(f"{indent}{key}{' '.join(kept)}{tail}\n")
        continue
    dm = re.match(r"^CONFIG_PACKAGE_([A-Za-z0-9_-]+)=y$", ln)
    if dm and drop_pkg(dm.group(1)):
        dropped_pkg += 1
        seen_drops.append(dm.group(1))
        out.append(f"# CONFIG_PACKAGE_{dm.group(1)} is not set\n")
        continue
    out.append(raw)

with open(".config", "w", encoding="utf-8", newline="\n") as fh:
    fh.writelines(out)

print(f"post-defconfig: themes trimmed (device list -{dropped_dev}, package lines -{dropped_pkg}); kept {keep_theme}")
if seen_drops:
    print("post-defconfig: dropped packages: " + " ".join(sorted(set(seen_drops))))
