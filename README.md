# ZWRT-CI

Patch-based cloud build for [fxfall/ZWRT](https://github.com/fxfall/ZWRT).

- Upstream is cloned at build time; this repo only carries configs + patches.
- Targets (ZTE only): `G7615AV5`, `G7615V2`, `G100S`, `G100P` (native mt76); experimental `G7716V6` (`ZWRT-G7716V6-ATH12K`, ath12k QCN9224 Wi-Fi 7, 1 GiB DDR, 3m-mirror boot).
- Unified default theme: `luci-theme-maofan` (MaoFan; plus luci-app-maofan, maofan-data, maofan-stun).
- G100P (1.0.38+): `luci-app-lan-wake` v1.1.1 from adminchenyu/LAN-Wake (pinned tag/commit; depends on etherwake).
