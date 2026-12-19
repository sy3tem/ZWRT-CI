# SPDX-License-Identifier: GPL-2.0-only
include $(TOPDIR)/rules.mk

PKG_NAME:=zwrt-olt
PKG_VERSION:=3.1.3
PKG_RELEASE:=1
PKG_LICENSE:=GPL-2.0-only
PKG_FILE_DEPENDS:=$(CURDIR)/src

include $(INCLUDE_DIR)/package.mk

define Package/zwrt-olt
  SECTION:=net
  CATEGORY:=Network
  TITLE:=ZWRT pure-Rust ZX279201 Mini-OLT control engine
  DEPENDS:=@TARGET_zte
endef

define Package/zwrt-olt/description
  Port of Heroicus ZWRT-G100S Rust zwrt-olt for the G7615V2 companion
  ZX279201 Mini-OLT. Runs from procd and talks to /dev/peripheral.
endef

define Build/Prepare
	rm -rf $(PKG_BUILD_DIR)
	mkdir -p $(PKG_BUILD_DIR)
	$(CP) $(CURDIR)/src $(PKG_BUILD_DIR)/
	$(CP) $(CURDIR)/Cargo.toml $(PKG_BUILD_DIR)/
endef

define Build/Compile
	env \
		PATH="$(HOME)/.cargo/bin:$(PATH)" \
		STAGING_DIR="$(STAGING_DIR)" \
		CARGO_TARGET_DIR="$(PKG_BUILD_DIR)/target" \
		CARGO_TARGET_AARCH64_UNKNOWN_LINUX_MUSL_LINKER="$(TARGET_CROSS)gcc" \
		RUSTFLAGS="-C target-feature=-crt-static -C link-arg=-Wl,--gc-sections -C link-arg=-Wl,--as-needed" \
		cargo build --release --offline \
			--manifest-path $(PKG_BUILD_DIR)/Cargo.toml \
			--bin zwrt-olt --target aarch64-unknown-linux-musl
endef

define Package/zwrt-olt/install
	$(INSTALL_DIR) $(1)/usr/sbin $(1)/etc/init.d $(1)/etc/config $(1)/etc/rc.d
	$(INSTALL_BIN) $(PKG_BUILD_DIR)/target/aarch64-unknown-linux-musl/release/zwrt-olt $(1)/usr/sbin/zwrt-olt
	$(INSTALL_BIN) ./files/zwrt-olt.init $(1)/etc/init.d/zwrt-olt
	$(INSTALL_CONF) ./files/zwrt-olt.config $(1)/etc/config/zwrt-olt
	$(LN) ../init.d/zwrt-olt $(1)/etc/rc.d/S93zwrt-olt
	$(LN) ../init.d/zwrt-olt $(1)/etc/rc.d/K10zwrt-olt
endef

$(eval $(call BuildPackage,zwrt-olt))
