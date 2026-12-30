# SPDX-License-Identifier: GPL-2.0-only
# Community board drop-in profile for ZTE ZXHN G7716V6
# (ZX279133 + ZX279201 companion 2.5G + QCN9224 Wi-Fi 7, 1 GiB DDR)
#
# WIRED LAYOUT: The 3 MiB OEM U-Boot partition keeps mirrored factory images
# at 0x140000 and 0x1a0000. The ZWRT installer therefore uses the 3m-mirror
# layout (Slot A 0x200000, Slot B 0x240000, Env 0x280000) so all factory
# images remain untouched and only the two free erase blocks are reclaimed.
#
# PERSISTENT NAND LAYOUT: 16 MiB raw FIT kernel at 0x1700000 plus a shared
# 217 MiB linux,ubi partition at 0x2700000 (MTD partitions above 0x1700000
# are a single UBI image; the factory kernel2/osgi/plugin_data regions are
# intentionally not preserved).

define Device/zte_g7716v6
  $(Device/zte-xgpon-onu-nand-ubi)
  DEVICE_VENDOR := ZTE
  DEVICE_MODEL := ZXHN G7716V6
  DEVICE_DTS := zx279133-zte-g7716v6
  DEVICE_DTS_CONFIG := config-1
  KERNEL_SIZE := 16384k
  DEVICE_PACKAGES += kmod-zte-zx279201 \
	kmod-ath12k ath12k-firmware-qcn9274 wpad-openssl \
	zte-fttrd luci-app-zte-fttr \
	$(ZTE_WIFI_MESH_PACKAGES)
  SUPPORTED_DEVICES := zte,g7716v6 zte,zxhn-g7716v6 zte,zx279133-g7716v6
endef
TARGET_DEVICES += zte_g7716v6
