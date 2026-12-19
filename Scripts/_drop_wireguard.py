#!/usr/bin/env python3
"""Drop WireGuard completely after defconfig.

`wireguard-tools` installs /lib/netifd/proto/wireguard.sh, but the LuCI JS
(`protocol/wireguard.js`) lives in luci-proto-wireguard.  Mixing the two
causes a protocol/wireguard.js 404 in network.js.  Remove those two packages
(plus any forced DEVICE_PACKAGES entries) to avoid the broken handler and
the useless compile.  Keep kmod-wireguard: kmod-zte-fnoffload depends on it.
"""

import re
import sys

DROP = {
    "wireguard-tools",
    "luci-proto-wireguard",
}
LINE = re.compile(r'^(\s*)(CONFIG_TARGET_DEVICE_PACKAGES_[A-Za-z0-9_-]+=")(.*)("\s*)$')


def drop(name):
    return name in DROP or name.startswith("luci-i18n-wireguard")


with open('.config', encoding='utf-8-sig') as fh:
    lines = fh.read().splitlines(keepends=True)

dropped_dev = 0
dropped_pkg = 0
seen = []
out = []
for raw in lines:
    ln = raw.rstrip('\n')
    m = LINE.match(ln)
    if m:
        indent, key, val, tail = m.groups()
        pkgs = val.split()
        kept = [p for p in pkgs if not drop(p)]
        if len(kept) != len(pkgs):
            dropped_dev += len(pkgs) - len(kept)
            seen.extend(p for p in pkgs if drop(p))
            label = key.replace('CONFIG_TARGET_DEVICE_PACKAGES_', '').rstrip('="')
            print(f"  {label}: dropped {' '.join(p for p in pkgs if drop(p))}")
        out.append(f"{indent}{key}{' '.join(kept)}{tail}\n")
        continue
    dm = re.match(r'^CONFIG_PACKAGE_([A-Za-z0-9_-]+)=y$', ln)
    if dm and drop(dm.group(1)):
        dropped_pkg += 1
        seen.append(dm.group(1))
        out.append(f"# CONFIG_PACKAGE_{dm.group(1)} is not set\n")
        continue
    out.append(raw)

with open('.config', 'w', encoding='utf-8', newline='\n') as fh:
    fh.writelines(out)

print(f"post-defconfig: WireGuard userspace removed (device list -{dropped_dev}, package lines -{dropped_pkg}); kmod-wireguard kept")
if seen:
    print("post-defconfig: dropped packages: " + " ".join(sorted(set(seen))))
