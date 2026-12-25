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
# The prebuilt aarch64 ELF is fetched and sha256-verified at CI time by
# Scripts/Packages.sh (see the "built-in Mihomo core" block there) and stored
# in this package's ./files/mihomo, so this Makefile only installs it and
# carries no download/compile rules. Keep the version/asset/sha in sync with
# the MIHOMO_VER / MIHOMO_SHA values in Scripts/Packages.sh.
#
# apk version note: upstream tags the release v1.19.34-zxsec.5, but apk rejects
# hyphenated versions ("package version is invalid"), so PKG_VERSION/PKG_RELEASE
# are 1.19.34 / 5.
#
# Size note: the release asset is a 13.4 MiB UPX-packed ELF; it does not
# compress further, so this adds ~13.5 MiB to the squashfs image.
#
# Package name is mihomo-zte (not mihomo) on purpose: feeds/packages/net/mihomo
# exists and defining a second PKG_NAME:=mihomo aborts the metadata scan.

include $(TOPDIR)/rules.mk

PKG_NAME:=mihomo-zte
PKG_VERSION:=1.19.34
PKG_RELEASE:=5

PKG_LICENSE:=GPL-3.0-only
PKGARCH:=aarch64_cortex-a53

include $(INCLUDE_DIR)/package.mk

define Package/mihomo-zte
  SECTION:=net
  CATEGORY:=Network
  TITLE:=Mihomo (Clash Meta) core for Prism (prebuilt arm64)
  URL:=https://github.com/v62p7w24s9-pixel/mihomo-zte
endef

define Package/mihomo-zte/description
  Prebuilt aarch64 Mihomo core (upstream tag v1.19.34-zxsec.5) from
  v62p7w24s9-pixel/mihomo-zte, installed at
  /usr/bin/mihomo so Prism ships with a built-in core and needs no runtime
  download. The user-downloaded core in /etc/prism/core/mihomo still takes
  precedence when present.
endef

define Build/Prepare
	mkdir -p $(PKG_BUILD_DIR)
endef

define Build/Configure
endef

define Build/Compile
endef

define Package/mihomo-zte/install
	$(INSTALL_DIR) $(1)/usr/bin
	$(INSTALL_BIN) ./files/mihomo $(1)/usr/bin/mihomo
endef

$(eval $(call BuildPackage,mihomo-zte))
