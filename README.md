# ZWRT-CI

Patch-based cloud build for [fxfall/ZWRT](https://github.com/fxfall/ZWRT).

- Upstream is cloned at build time; this repo only carries configs + patches.
- Targets (ZTE only, native mt76): `G7615AV5`, `G7615V2`, `G100S`, `G100P`.
- Unified default theme: `luci-theme-maofan` (MaoFan; plus luci-app-maofan, maofan-data, maofan-stun).
