# ZWRT-CI

Patch-based cloud build for [fxfall/ZWRT](https://github.com/fxfall/ZWRT).

- Upstream is cloned at build time; this repo only carries configs + patches.
- Targets (ZTE only, native mt76): `G7615AV5`, `G7615V2`, `G100S`, `G100P`.
- Unified default theme: `luci-theme-maofan` (MaoFan; plus luci-app-maofan, maofan-data, maofan-stun).
- G100P (1.0.38+): `luci-app-lan-wake` v1.1.1 from adminchenyu/LAN-Wake (pinned tag/commit; depends on etherwake).
