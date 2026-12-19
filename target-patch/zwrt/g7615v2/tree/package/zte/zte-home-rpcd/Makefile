# SPDX-License-Identifier: GPL-2.0-only
include $(TOPDIR)/rules.mk

PKG_NAME:=zte-home-rpcd
PKG_VERSION:=1.0.0
PKG_RELEASE:=1
PKG_LICENSE:=GPL-2.0-only

include $(INCLUDE_DIR)/package.mk

define Package/zte-home-rpcd
  SECTION:=utils
  CATEGORY:=Utilities
  TITLE:=ZWRT homepage rpcd telemetry plugin
  DEPENDS:=@TARGET_zte +rpcd +libubus +libubox +libblobmsg-json +libjson-c +zte-pon-tools
endef

define Package/zte-home-rpcd/description
  Native rpcd plugin exposing zte.pon.home for the ported ZWRT homepage.
  Uses the upstream zte-ponctl status-json telemetry when the v4 SHM page
  is not available.
endef

define Package/zte-home-rpcd/postinst
#!/bin/sh
[ -n "$${IPKG_INSTROOT}" ] || /etc/init.d/rpcd reload >/dev/null 2>&1 || true
endef

define Build/Prepare
	mkdir -p $(PKG_BUILD_DIR)
	$(CP) ./rpcd_zte_pon.c ./home_*.inc ./zram_stats.h ./zte_pon_shm.h $(PKG_BUILD_DIR)/
endef

define Build/Compile
	$(TARGET_CC) $(TARGET_CFLAGS) $(TARGET_CPPFLAGS) -std=c11 -O2 \
		-fPIC -shared -I$(PKG_BUILD_DIR) \
		$(TARGET_LDFLAGS) -Wl,--as-needed \
		-o $(PKG_BUILD_DIR)/zte-pon.so $(PKG_BUILD_DIR)/rpcd_zte_pon.c \
		-lubus -lubox -lblobmsg_json -ljson-c
endef

define Package/zte-home-rpcd/install
	$(INSTALL_DIR) $(1)/usr/lib/rpcd
	$(INSTALL_BIN) $(PKG_BUILD_DIR)/zte-pon.so $(1)/usr/lib/rpcd/zte-pon.so
endef

$(eval $(call BuildPackage,zte-home-rpcd))
