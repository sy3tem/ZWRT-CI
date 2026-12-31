#!/bin/bash
# SPDX-License-Identifier: MIT
# ImmortalWrt unified build — per-config settings / source-tree injection.
#
# Called with CWD = the cloned source tree root ($GITHUB_WORKSPACE/wrt).
# Receives WRT_CONFIG / WRT_TARGET via env.

# ---- default theme + IP + hostname + timezone ----
# 本仓库只维护 ZTE(ZWRT) 设备；WRT_THEME 默认 maofan，G7716V6 / G100P 为 vantage。
sed -i "/attendedsysupgrade/d" $(find ./feeds/luci/collections/ -type f -name "Makefile" 2>/dev/null) 2>/dev/null
sed -i "s/luci-theme-bootstrap/luci-theme-$WRT_THEME/g" $(find ./feeds/luci/collections/ -type f -name "Makefile" 2>/dev/null) 2>/dev/null
sed -i "s/192\.168\.[0-9]*\.[0-9]*/$WRT_IP/g" $(find ./feeds/luci/modules/luci-mod-system/ -type f -name "flash.js" 2>/dev/null) 2>/dev/null

WIFI_UC="./package/network/config/wifi-scripts/files/lib/wifi/mac80211.uc"
if [ -f "$WIFI_UC" ]; then
	sed -i "s/ssid='.*'/ssid='$WRT_SSID'/g" $WIFI_UC
	sed -i "s/key='.*'/key='$WRT_WORD'/g" $WIFI_UC
	sed -i "s/country='.*'/country='CN'/g" $WIFI_UC
	sed -i "s/encryption='.*'/encryption='psk2+ccmp'/g" $WIFI_UC
fi

CFG_FILE="./package/base-files/files/bin/config_generate"
sed -i "s/192\.168\.[0-9]*\.[0-9]*/$WRT_IP/g" $CFG_FILE
sed -i "s/hostname='.*'/hostname='$WRT_NAME'/g" $CFG_FILE
sed -i "s/timezone='GMT0'/timezone='CST-8'/g" $CFG_FILE
sed -i "s/zonename='UTC'/zonename='Asia\\/Shanghai'/g" $CFG_FILE
echo "default timezone set to Asia/Shanghai (CST-8)!"

# default root password = "password" (md5crypt)
# 只替换 root 那一行，别整文件覆盖：base-files 的 /etc/shadow 里还有
# daemon / network / nobody 的锁定条目（`*`），用 `>` 重写会把它们全删掉。
SHADOW=./package/base-files/files/etc/shadow
{
	echo 'root:$1$4C5K7.$KQSzgarR6TWvov9ZTlKPS0:0:0:99999:7:::'
	grep -v '^root:' "$SHADOW" 2>/dev/null || true
} > "$SHADOW.new" && mv "$SHADOW.new" "$SHADOW"
echo "default root password set to 'password'!"

# ---- luci / theme / language appended to .config ----
echo "CONFIG_PACKAGE_luci=y" >> ./.config
echo "CONFIG_LUCI_LANG_zh_Hans=y" >> ./.config
echo "CONFIG_PACKAGE_luci-theme-$WRT_THEME=y" >> ./.config
if [ "${WRT_THEME:-}" = "maofan" ]; then
	# MaoFan complete bundle: dashboard + data helpers + static STUN probe.
	echo "CONFIG_PACKAGE_luci-app-maofan=y" >> ./.config
	echo "CONFIG_PACKAGE_maofan-data=y" >> ./.config
	echo "CONFIG_PACKAGE_maofan-stun=y" >> ./.config
fi
if [ "${WRT_THEME:-}" = "vantage" ]; then
	# Vantage dashboard + Chinese catalogues (theme and dashboard are separate packages).
	echo "CONFIG_PACKAGE_luci-app-vantage=y" >> ./.config
	echo "CONFIG_PACKAGE_luci-i18n-vantage-zh-cn=y" >> ./.config
	echo "CONFIG_PACKAGE_luci-i18n-vantage-theme-zh-cn=y" >> ./.config
	# NAT 类型检测使用猫饭主题的 maofan-stun 分类器（Vantage 仪表盘调用）。
	echo "CONFIG_PACKAGE_maofan-stun=y" >> ./.config
fi

# ---- apk feed = official (snapshots) ----
# dependency chain: IMAGEOPT -> VERSIONOPT -> VERSION_REPO (all three required,
# otherwise kconfig silently drops the repo and the source never takes effect).
echo 'CONFIG_IMAGEOPT=y' >> ./.config
echo 'CONFIG_VERSIONOPT=y' >> ./.config
echo 'CONFIG_VERSION_REPO="https://downloads.immortalwrt.org/snapshots"' >> ./.config

# ---- 当前固件版本（供 fwupdate OTA 与本机版本比较）----
# 内容就是仓库根目录的 VERSION（如 1.0.27），fwupdate 打补丁后读它做 Beta 版本比较。
if [ -n "${WRT_VER:-}" ]; then
	mkdir -p ./package/base-files/files/etc
	printf '%s\n' "$WRT_VER" > ./package/base-files/files/etc/zwrt-version
	echo "zwrt-version = $WRT_VER"
fi

# ---- manual package tweaks ----
if [ -n "$WRT_PACKAGE" ]; then
	echo -e "$WRT_PACKAGE" >> ./.config
fi

# ---- base-files uci-defaults (shared dir for the snippets below) ----
UDIR="./package/base-files/files/etc/uci-defaults"
mkdir -p "$UDIR"

# iStore 的 taskd 日志目录修复已随 iStore 一起删除；这里只留下 apk 源清理：
# snapshot 的 video feed 一直是 404，留着会让 `apk update` 每次报错。
cat > "$UDIR/00-clean-apk-feeds" <<'EOF'
#!/bin/sh
sed -i '\#/video/packages.adb#d' /etc/apk/repositories.d/distfeeds.list 2>/dev/null
exit 0
EOF
chmod +x "$UDIR/00-clean-apk-feeds"

# ---- DHCP 池：从 .2 开始，依次分配 -----------------------------------------
# OpenWrt 默认 start=100 / limit=150（.100–.249），用久了地址看着乱。
# 这里改成 .2 起、放到 .249（limit=248），并按 start 顺序发号。
# 只在 lan 这个 dhcp 段存在时动手，旁路由/单臂这种没 lan 池的场景不影响。
cat > "$UDIR/97-dhcp-pool" <<'EOF'
#!/bin/sh
if uci -q get dhcp.lan >/dev/null 2>&1; then
	uci set dhcp.lan.start='2'
	uci set dhcp.lan.limit='248'
	uci commit dhcp
fi
exit 0
EOF
chmod +x "$UDIR/97-dhcp-pool"

# ---- IPv6 relay (bridge ONT without DHCPv6-PD) ----
cat > "$UDIR/98-ipv6-relay" <<'EOF'
#!/bin/sh
if uci -q get network.wan6 >/dev/null && [ "$(uci -q get dhcp.lan.ra)" != "relay" ]; then
	uci set dhcp.lan.dhcpv6='relay'
	uci set dhcp.lan.ra='relay'
	uci set dhcp.lan.ndp='relay'
	uci -q delete dhcp.lan.ra_flags
	uci set dhcp.wan6='dhcp'
	uci set dhcp.wan6.interface='wan6'
	uci set dhcp.wan6.master='1'
	uci set dhcp.wan6.ra='relay'
	uci set dhcp.wan6.dhcpv6='relay'
	uci set dhcp.wan6.ndp='relay'
	uci commit dhcp
fi
exit 0
EOF
chmod +x "$UDIR/98-ipv6-relay"

# ==============================================================================
# ZTE（ZWRT）平台注入：本仓库只维护 ZTE 设备
# ==============================================================================
CFG_LC="${WRT_CONFIG,,}"
case "$CFG_LC" in
zwrt-*)
	# 设备支持在上游 fxfall/ZWRT 树里；这里叠加 CI 基线补丁并做首启兜底。
	bash "$GITHUB_WORKSPACE/Scripts/Inject-ZTE.sh" || {
		echo "::error::Inject-ZTE.sh 失败，中止（避免编出缺补丁的半成品）"
		exit 1
	}
	;;
*)
	echo "::error::不支持的配置 '$WRT_CONFIG'：本仓库只维护 ZWRT-*（ZTE）设备"
	exit 1
	;;
esac

# ---- G100P：代理栈切换后的首启清理（OpenClash/Passwall -> HomeProxy）----
# 旧固件可能把 firewall.openclash/firewall.passwall、dnsmasq 的 127.0.0.1#7874
# 或旧代理 cron 带进保留配置。zz- 前缀排在 HomeProxy 的 luci-homeproxy 之后，
# 清掉这些运行时残留并启用 HomeProxy，之后在 HomeProxy 里添加节点即可使用。
if [ "${WRT_CONFIG^^}" = "ZWRT-G100P-MT76" ] && [ "${WRT_TEST:-}" != "true" ]; then
cat > "$UDIR/zz-g100p-proxy-migrate" <<'EOF'
#!/bin/sh
for s in openclash passwall nikki; do
	[ -x "/etc/init.d/$s" ] && "/etc/init.d/$s" stop >/dev/null 2>&1
done
for sec in openclash passwall nikki; do
	uci -q delete "firewall.$sec"
done
uci -q commit firewall
uci -q del_list dhcp.@dnsmasq[0].server='127.0.0.1#7874'
uci -q del_list dhcp.@dnsmasq[0].server='127.0.0.1#11400'
uci -q set dhcp.@dnsmasq[0].noresolv='0'
uci -q set dhcp.@dnsmasq[0].localuse='1'
uci -q commit dhcp
if [ -f /etc/crontabs/root ]; then
	sed -i -e '/openclash/d' -e '/passwall/d' -e '/nikki/d' /etc/crontabs/root
	[ -x /etc/init.d/cron ] && /etc/init.d/cron restart >/dev/null 2>&1
fi
[ -x /etc/init.d/homeproxy ] && /etc/init.d/homeproxy enable
rm -rf /etc/openclash /etc/config/openclash /etc/passwall /etc/config/passwall /etc/nikki /etc/config/nikki
exit 0
EOF
chmod +x "$UDIR/zz-g100p-proxy-migrate"
echo "G100P proxy migration uci-defaults installed"
fi
