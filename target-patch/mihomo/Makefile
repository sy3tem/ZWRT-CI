# SPDX-License-Identifier: GPL-2.0-only
#
# Built-in Mihomo core for Nikki (ZTE ZX279133 / aarch64).
#
# Nikki (luci-app-nikki) is the transparent-proxy LuCI app; it does not ship
# a core itself and declares DEPENDS:=...+mihomo. This package provides that
# mihomo package with the prebuilt aarch64 core baked into the firmware:
#
#   /usr/bin/mihomo   (read-only squashfs, replaced wholesale on every upgrade)
#
# Nikki's init script uses PROG="/usr/bin/mihomo", so no runtime download is
# needed on first boot. The prebuilt aarch64 ELF is fetched and sha256-verified
# at CI time by Scripts/Packages.sh (see the "built-in Mihomo core" block
# there) and stored in this package's ./files/mihomo, so this Makefile only
# installs it and carries no download/compile rules. Keep the version / asset
# / sha in sync with the MIHOMO_VER / MIHOMO_ASSET / MIHOMO_SHA values in
# Scripts/Packages.sh.
#
# apk version note: upstream tags the release v1.19.34-zxsec.5, but apk rejects
# hyphenated versions ("package version is invalid"), so PKG_VERSION/PKG_RELEASE
# are 1.19.34 / 5.
#
# Size note: the release asset is a 13.4 MiB UPX-packed ELF; it does not
# compress further, so this adds ~13.5 MiB to the squashfs image.

include $(TOPDIR)/rules.mk

PKG_NAME:=mihomo
PKG_VERSION:=1.19.34
PKG_RELEASE:=5

PKG_LICENSE:=GPL-3.0-only
PKGARCH:=aarch64_cortex-a53

include $(INCLUDE_DIR)/package.mk

define Package/mihomo
  SECTION:=net
  CATEGORY:=Network
  TITLE:=Mihomo (Clash Meta) core (prebuilt arm64, for Nikki)
  URL:=https://github.com/v62p7w24s9-pixel/mihomo-zte
  DEPENDS:=+ca-bundle +ip-full +kmod-inet-diag +kmod-tun
endef

define Package/mihomo/description
  Prebuilt aarch64 Mihomo core (upstream tag v1.19.34-zxsec.5) from
  v62p7w24s9-pixel/mihomo-zte, installed at /usr/bin/mihomo for Nikki, so the
  proxy works out of the box without downloading a core at runtime.
endef

define Build/Prepare
	mkdir -p $(PKG_BUILD_DIR)
endef

define Build/Configure
endef

define Build/Compile
endef

define Package/mihomo/install
	$(INSTALL_DIR) $(1)/usr/bin
	$(INSTALL_BIN) ./files/mihomo $(1)/usr/bin/mihomo
endef

$(eval $(call BuildPackage,mihomo))
