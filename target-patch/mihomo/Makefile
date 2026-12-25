# SPDX-License-Identifier: GPL-2.0-only
#
# Built-in Mihomo core for luci-app-prism (ZTE ZX279133 / aarch64).
#
# Prism normally downloads the Mihomo core at runtime from
# v62p7w24s9-pixel/mihomo-zte into /etc/prism/core/mihomo (persistent overlay,
# kept across sysupgrade). This package bakes the same upstream prebuilt core
# into the firmware instead:
#
#   /usr/bin/mihomo   (read-only squashfs, replaced wholesale on every upgrade)
#
# prism-ctl's resolve_core_bin_for_type mihomo already probes /usr/bin/mihomo
# after the user-configured path and /etc/prism/core/mihomo, so a core the
# user downloaded earlier still wins; otherwise the bundled one is used with
# no network access required on first boot.
#
# Size note: the release asset is a 13.4 MiB UPX-packed ELF; it does not
# compress further, so this adds ~13.5 MiB to the squashfs image.
#
# Package name is mihomo-zte (not mihomo) on purpose: feeds/packages/net/mihomo
# exists and defining a second PKG_NAME:=mihomo aborts the metadata scan.

include $(TOPDIR)/rules.mk

PKG_NAME:=mihomo-zte
PKG_VERSION:=1.19.34-zxsec.5
PKG_RELEASE:=1

PKG_SOURCE:=mihomo-linux-arm64-v$(PKG_VERSION).gz
PKG_SOURCE_URL:=https://github.com/v62p7w24s9-pixel/mihomo-zte/releases/download/v$(PKG_VERSION)
PKG_HASH:=7ec63a1d8c813b3fea314e4a2080713f8868135aefe3d3be314cb9f0031c907c

PKG_LICENSE:=GPL-3.0-only
PKGARCH:=aarch64_cortex-a53
PKG_BUILD_DIR:=$(BUILD_DIR)/$(PKG_NAME)-$(PKG_VERSION)

include $(INCLUDE_DIR)/package.mk

define Package/mihomo-zte
  SECTION:=net
  CATEGORY:=Network
  TITLE:=Mihomo (Clash Meta) core for Prism (prebuilt arm64)
  URL:=https://github.com/v62p7w24s9-pixel/mihomo-zte
endef

define Package/mihomo-zte/description
  Prebuilt aarch64 Mihomo core from v62p7w24s9-pixel/mihomo-zte, installed at
  /usr/bin/mihomo so Prism ships with a built-in core and needs no runtime
  download. The user-downloaded core in /etc/prism/core/mihomo still takes
  precedence when present.
endef

define Build/Prepare
	$(INSTALL_DIR) $(PKG_BUILD_DIR)
	gzip -dc $(DL_DIR)/$(PKG_SOURCE) > $(PKG_BUILD_DIR)/mihomo
	chmod 0755 $(PKG_BUILD_DIR)/mihomo
endef

define Build/Configure
endef

define Build/Compile
endef

define Package/mihomo-zte/install
	$(INSTALL_DIR) $(1)/usr/bin
	$(INSTALL_BIN) $(PKG_BUILD_DIR)/mihomo $(1)/usr/bin/mihomo
endef

$(eval $(call BuildPackage,mihomo-zte))
