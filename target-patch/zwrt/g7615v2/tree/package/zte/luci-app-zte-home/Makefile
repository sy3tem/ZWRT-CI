# SPDX-License-Identifier: GPL-2.0-only
include $(TOPDIR)/rules.mk

LUCI_TITLE:=ZWRT 网络总览首页
LUCI_DESCRIPTION:=Homepage ported from Heroicus/ZWRT-G100S-17N3: optical topology, WAN traffic, hardware telemetry, ports and clients.
LUCI_DEPENDS:=+luci-base +rpcd +zte-home-rpcd
LUCI_PKGARCH:=all

PKG_NAME:=luci-app-zte-home
PKG_VERSION:=1.0.0
PKG_RELEASE:=1
PKG_LICENSE:=GPL-2.0-only

define Package/luci-app-zte-home/postinst
[ -n "$${IPKG_INSTROOT}" ] || { \
	rm -f /tmp/luci-indexcache.*
	rm -rf /tmp/luci-modulecache/
	/etc/init.d/rpcd reload 2>/dev/null
	exit 0
}
endef

include $(TOPDIR)/feeds/luci/luci.mk
