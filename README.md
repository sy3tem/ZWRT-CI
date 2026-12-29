# ZWRT-CI

Patch-based cloud build for [fxfall/ZWRT](https://github.com/fxfall/ZWRT).

- Upstream is cloned at build time; this repo only carries configs + patches.
- Targets (ZTE only): `G7615AV5`, `G7615V2`, `G100S`, `G100P` (native mt76), and `G7716V6` (`ZWRT-G7716V6-ATH12K`, ath12k QCN9224 Wi-Fi 7, 1 GiB DDR, `3m-mirror` boot).
- Default theme: `luci-theme-maofan` (MaoFan; plus luci-app-maofan, maofan-data, maofan-stun). G7716V6 is the exception and uses `luci-theme-footstrap` with a light/white default.
- G100P (1.0.38+): `luci-app-lan-wake` v1.1.1 from adminchenyu/LAN-Wake (pinned tag/commit; depends on etherwake).
- G7716V6 (1.0.50): this model only switches to `luci-theme-footstrap` with a light/white default, adds the read-only PON overview (`luci-app-pon`) as the first menu entry/default landing page, enables Docker (`docker`, `dockerd`, `containerd`, `runc`, `tini`, `docker-compose`, `luci-app-dockerman` + zh-cn) and removes Nikki/Mihomo/Tailscale. Because its root filesystem is overlayfs on UBIFS, the 1.0.50 first-boot rule selects Docker's VFS storage driver when no driver was saved, so containers can start; the overlay has about 50 MiB free, so larger images need external or expanded storage. Other models keep their existing theme, Docker, Nikki and Tailscale settings and do not package `luci-app-pon`.
- G7716V6 (1.0.48): hardware-validated on ZX279133 with 1 GiB DDR, persistent ZWRT 7.3.10 boot, and automatic `ZTE ZX279051` 2.5G PHY binding on MDIO1. The target uses the explicit-only PHY ID node plus `900-net-phy-zx279051-tolerate-early-probe.patch`; FTTR downlink (mini-OLT) is functional once enabled. 1.0.48 declares the G7716V6 downstream BOSA as UX3326S so `zte-fttrd` loads the per-unit `bob_ux3326s.bin` calibration from the OEM parameter-tags partition and reports its DDM optical power. The workflow-dispatch `WRT_IP` input allows overriding the image LAN IP for isolated bring-up.
