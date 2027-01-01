#!/bin/bash
# SPDX-License-Identifier: MIT
# ZWRT-CI third-party package preparation (ZTE / fxfall/ZWRT only).
# Called with CWD = <tree>/package.

cd "$GITHUB_WORKSPACE/wrt/package" || exit 1
PKG_PATH="$(pwd)/"
TREE_ROOT="$GITHUB_WORKSPACE/wrt"

echo "===== Custom Packages (cwd=$PKG_PATH) ====="

# MaoFan 主题固定到 v1.3.6（与 target-patch/zwrt/maofan/zte-telemetry.patch 对齐）。
# 之前不固定 ref 直接 clone main，上游改 dashboard.js 后补丁 hunk 失配导致
# Custom Packages 整步失败（2027-01-01）；固定 tag 并校验 commit 保证可复现。
MAOFAN_REF="v1.3.6"
MAOFAN_COMMIT="a919f4376efcd5f7974105e0faa5c99c0899cd62"

# ---- 给 CSS/JS 的 URL 带上固件版本号，升级后浏览器不会继续吃旧缓存 --------
# LuCI 把 luci.js?v=<resource_version> 作为所有 L.require 模块的版本参数；
# Vantage 主题模板里的静态 CSS/JS 链接由下面注入的 __ZWRT_VER__ 替换。
if [ -z "${WRT_VER:-}" ]; then
	echo "::error::WRT_VER 为空，无法给静态资源加版本号"
	exit 1
fi
LUCI_HEADER="$TREE_ROOT/feeds/luci/modules/luci-base/ucode/template/header.ut"
if [ ! -f "$LUCI_HEADER" ]; then
	echo "::error::找不到 LuCI header 模板: $LUCI_HEADER"
	exit 1
fi
if ! grep -q "pkgs_update_time }}-${WRT_VER}" "$LUCI_HEADER"; then
	sed -i "s/{{ pkgs_update_time }}/{{ pkgs_update_time }}-${WRT_VER}/" "$LUCI_HEADER"
fi
echo "LuCI resource_version now includes ZWRT ${WRT_VER}"

# ---- luci-theme-vantage + luci-app-vantage（G7716V6 / G100P 主题与仪表盘）---
# 上游 v1.5.1 固定 tag/commit；只取主题与自带仪表盘，不自动带流量/AP 等插件。
# 两个补丁都以包根为工作目录：主题补丁设默认展开侧栏并隐藏主题更新检查；
# 应用补丁在自带仪表盘的网络路径中整合 PON 上联与 FTTR 从光猫（不再新增
# 独立 PON 概览页/卡片），上网信息里加入 NAT 类型（maofan-stun 按需探测），
# 并让代理状态显示实际在跑的内核；把 RPC 脚本安装为可执行。
if [ "${WRT_THEME:-}" = "vantage" ]; then
	VANTAGE_REF="v1.5.1"
	VANTAGE_COMMIT="85cc1f32feb2cb34b0cb4b101b30829301bade94"
	VANTAGE_SRC="$TREE_ROOT/.vantage-src"
	rm -rf "$VANTAGE_SRC" "$PKG_PATH/luci-theme-vantage" "$PKG_PATH/luci-app-vantage"
	vantage_ok=0
	for attempt in 1 2 3; do
		echo "vantage: cloning $VANTAGE_REF (attempt $attempt/3)"
		rm -rf "$VANTAGE_SRC"
		if git clone -q --depth=1 --branch "$VANTAGE_REF" \
			https://github.com/anothaDev/luci-theme-vantage.git "$VANTAGE_SRC"; then
			vantage_ok=1
			break
		fi
		sleep 10
	done
	if [ "$vantage_ok" != 1 ] || [ ! -d "$VANTAGE_SRC/luci-theme-vantage" ] || [ ! -d "$VANTAGE_SRC/luci-app-vantage" ]; then
		echo "::error::vantage source clone failed"
		rm -rf "$VANTAGE_SRC"
		exit 1
	fi
	vantage_got="$(git -C "$VANTAGE_SRC" rev-parse HEAD 2>/dev/null)"
	if [ "$vantage_got" != "$VANTAGE_COMMIT" ]; then
		echo "::error::vantage commit mismatch: got $vantage_got expected $VANTAGE_COMMIT"
		rm -rf "$VANTAGE_SRC"
		exit 1
	fi
	cp -a "$VANTAGE_SRC/luci-theme-vantage" "$PKG_PATH/"
	cp -a "$VANTAGE_SRC/luci-app-vantage" "$PKG_PATH/"
	rm -rf "$VANTAGE_SRC"
	VANTAGE_PATCH="$GITHUB_WORKSPACE/target-patch/vantage/vantage-ci.patch"
	if [ ! -f "$VANTAGE_PATCH" ]; then
		echo "::error::vantage localization patch missing: $VANTAGE_PATCH"
		exit 1
	fi
	if ( cd "$PKG_PATH/luci-theme-vantage" && patch -p1 --forward < "$VANTAGE_PATCH" ); then
		echo "vantage G7716V6 localization patch applied"
	else
		echo "::error::vantage localization patch failed"
		exit 1
	fi
	for f in "$PKG_PATH/luci-theme-vantage/ucode/template/themes/vantage/header.ut" \
		"$PKG_PATH/luci-theme-vantage/ucode/template/themes/vantage/sysauth.ut"; do
		if [ ! -f "$f" ]; then
			echo "::error::Vantage 模板缺失: $f"
			exit 1
		fi
		sed -i "s/__ZWRT_VER__/${WRT_VER}/g" "$f"
		if grep -q '__ZWRT_VER__' "$f"; then
			echo "::error::Vantage 模板里仍有未替换的 __ZWRT_VER__: $f"
			exit 1
		fi
	done
	echo "vantage static CSS/JS URLs versioned: ${WRT_VER}"
	VANTAGE_APP_PATCH="$GITHUB_WORKSPACE/target-patch/vantage/vantage-app-ci.patch"
	if [ ! -f "$VANTAGE_APP_PATCH" ]; then
		echo "::error::vantage dashboard patch missing: $VANTAGE_APP_PATCH"
		exit 1
	fi
	if ( cd "$PKG_PATH/luci-app-vantage" && patch -p1 --forward < "$VANTAGE_APP_PATCH" ); then
		# 新增的 App/品牌图标是二进制资产，patch 不能携带，按目录覆盖进包内
		if [ -d "$GITHUB_WORKSPACE/target-patch/vantage/assets/luci-app-vantage" ]; then
			cp -a "$GITHUB_WORKSPACE/target-patch/vantage/assets/luci-app-vantage/." "$PKG_PATH/luci-app-vantage/"
		fi
		chmod 755 "$PKG_PATH/luci-app-vantage/root/usr/libexec/rpcd/luci.vantage.pon"
		chmod 755 "$PKG_PATH/luci-app-vantage/root/etc/hotplug.d/dhcp/90-vantage-dhcp-fp"
		echo "vantage G7716V6 PON/FTTR dashboard patch applied"
	else
		echo "::error::vantage dashboard patch failed"
		exit 1
	fi
	# NAT 类型探测复用猫饭主题的 maofan-stun（RFC 5780 分类器）；
	# Vantage 只用这一个包，不把 maofan 的仪表盘/采集器带进镜像。
	MAOFAN_STUN_SRC="$TREE_ROOT/.maofan-stun-src"
	rm -rf "$MAOFAN_STUN_SRC" "$PKG_PATH/maofan-stun"
	if git clone -q --depth=1 --branch "$MAOFAN_REF" https://github.com/huladabang/luci-theme-maofan.git "$MAOFAN_STUN_SRC" \
		&& [ "$(git -C "$MAOFAN_STUN_SRC" rev-parse HEAD 2>/dev/null)" = "$MAOFAN_COMMIT" ] \
		&& [ -d "$MAOFAN_STUN_SRC/packages/maofan-stun" ]; then
		cp -a "$MAOFAN_STUN_SRC/packages/maofan-stun" "$PKG_PATH/"
		rm -rf "$MAOFAN_STUN_SRC"
		echo "maofan-stun injected for Vantage NAT detection (${MAOFAN_REF} pinned)"
	else
		echo "::error::maofan-stun clone failed or commit mismatch ($MAOFAN_REF)"
		rm -rf "$MAOFAN_STUN_SRC"
		exit 1
	fi
	echo "vantage packages injected: luci-theme-vantage + luci-app-vantage ($VANTAGE_REF)"
fi

# ---- OAF (OpenAppFilter) for G7716V6：活跃 App 卡片依赖的 fwx/appfilter ubus ---
# 仅 G7716V6；固定上游 commit，覆盖 feeds/packages 里同名旧版包（否则重复包符号）。
# 源码在 kernel 7.3.10 上需 3 处兼容（strncpy 已移除、补 netfilter_ipv4.h），
# 在注入时用 sed 修改（已在同内核 7.3.10 树验证可编译）。
if [ "${WRT_CONFIG^^}" = "ZWRT-G7716V6-ATH12K" ]; then
	OAF_REF="282ea051b10a4c0ffc67037d631793b655c50b9d"
	OAF_SRC="$TREE_ROOT/.openappfilter-src"
	rm -rf "$OAF_SRC" "$PKG_PATH/OpenAppFilter"
	oaf_ok=0
	for attempt in 1 2 3; do
		echo "OpenAppFilter: cloning $OAF_REF (attempt $attempt/3)"
		rm -rf "$OAF_SRC"
		if git clone -q https://github.com/destan19/OpenAppFilter.git "$OAF_SRC" && git -C "$OAF_SRC" checkout -q "$OAF_REF"; then
			oaf_ok=1
			break
		fi
		sleep 10
	done
	if [ "$oaf_ok" != 1 ] || [ ! -d "$OAF_SRC/oaf" ] || [ ! -d "$OAF_SRC/open-app-filter" ] || [ ! -d "$OAF_SRC/luci-app-oaf" ]; then
		echo "::error::OpenAppFilter clone failed"
		rm -rf "$OAF_SRC"
		exit 1
	fi
	oaf_got="$(git -C "$OAF_SRC" rev-parse HEAD 2>/dev/null)"
	if [ "$oaf_got" != "$OAF_REF" ]; then
		echo "::error::OpenAppFilter commit mismatch: got $oaf_got expected $OAF_REF"
		rm -rf "$OAF_SRC"
		exit 1
	fi
	# 内核 7.3 兼容（已在同内核 7.3.10 树编译验证）：strncpy 已移除，改用 strscpy 并补
	# linux/string.h；fwx_client.c 需 netfilter_ipv4.h。直接用 sed，避免跨平台换行上下文差异。
	for f in oaf/src/fwx_main.c oaf/src/fwx_client_fs.c oaf/src/fwx_utils.c; do
		sed -i 's/strncpy(/strscpy(/g' "$OAF_SRC/$f"
		grep -q '#include <linux/string.h>' "$OAF_SRC/$f" || sed -i '0,/#include/s//#include <linux\/string.h>\n#include/' "$OAF_SRC/$f"
	done
	f=oaf/src/fwx_client.c
	grep -q '#include <linux/netfilter_ipv4.h>' "$OAF_SRC/$f" || sed -i '0,/#include/s//#include <linux\/netfilter_ipv4.h>\n#include <linux\/string.h>\n#include/' "$OAF_SRC/$f"
	mkdir -p "$PKG_PATH/OpenAppFilter"
	cp -a "$OAF_SRC/oaf" "$OAF_SRC/open-app-filter" "$OAF_SRC/luci-app-oaf" "$PKG_PATH/OpenAppFilter/"
	rm -rf "$OAF_SRC"
	# feeds/packages 的旧版 open-app-filter（2025-07-03）也注册 kmod-oaf/appfilter，先移除
	rm -f "$PKG_PATH/feeds/packages/open-app-filter"
	rm -rf "$TREE_ROOT/feeds/packages/net/open-app-filter"
	echo "OpenAppFilter injected: oaf + appfilter + luci-app-oaf ($OAF_REF)"
fi

# ---- luci-theme-maofan（全系统一主题）----------------------------------------
# huladabang/luci-theme-maofan 的四个包：theme + dashboard + data + static stun.
if [ "${WRT_THEME:-}" = "maofan" ]; then
	MAOFAN_SRC="$TREE_ROOT/.maofan-theme-src"
	maofan_ok=0
	for attempt in 1 2 3; do
		echo "maofan: cloning $MAOFAN_REF (attempt $attempt/3)"
		rm -rf "$MAOFAN_SRC"
		if git clone -q --depth=1 --branch "$MAOFAN_REF" \
			https://github.com/huladabang/luci-theme-maofan.git "$MAOFAN_SRC"; then
			maofan_ok=1
			break
		fi
		sleep 10
	done
	if [ "$maofan_ok" != 1 ] || [ ! -d "$MAOFAN_SRC/packages" ]; then
		echo "::error::luci-theme-maofan clone failed ($MAOFAN_REF)"
		rm -rf "$MAOFAN_SRC"
		exit 1
	fi
	maofan_got="$(git -C "$MAOFAN_SRC" rev-parse HEAD 2>/dev/null)"
	if [ "$maofan_got" != "$MAOFAN_COMMIT" ]; then
		echo "::error::maofan commit mismatch: got $maofan_got expected $MAOFAN_COMMIT"
		rm -rf "$MAOFAN_SRC"
		exit 1
	fi
	cp -r "$MAOFAN_SRC/packages/." "$PKG_PATH/"
	# ZWRT-CI: ZTE PON optical/npu telemetry adapter for MaoFan
	MAOFAN_PATCH="$GITHUB_WORKSPACE/target-patch/zwrt/maofan/zte-telemetry.patch"
	if [ -f "$MAOFAN_PATCH" ]; then
		if ( cd "$PKG_PATH" && patch -p1 --forward < "$MAOFAN_PATCH" ); then
			echo "maofan ZTE PON/NPU telemetry patch applied"
		else
			echo "::error::maofan ZTE telemetry patch failed"
			exit 1
		fi
	fi
	echo "maofan packages injected: luci-theme-maofan luci-app-maofan maofan-data maofan-stun ($MAOFAN_REF pinned)"
	rm -rf "$MAOFAN_SRC"

	# luci-app-zte-pon sets every checkbox to 15px !important; maofan's own
	# 38x22 toggle geometry needs to win on the ZTE PON pages.
	MAOFAN_CSS="$PKG_PATH/luci-theme-maofan/htdocs/luci-static/maofan/cascade.css"
	if [ -f "$MAOFAN_CSS" ] && [ -f "$GITHUB_WORKSPACE/target-patch/zwrt/maofan-ci.css" ] && ! grep -q 'ZWRT-CI maofan override' "$MAOFAN_CSS"; then
		printf '\n/* ZWRT-CI maofan override */\n' >> "$MAOFAN_CSS"
		cat "$GITHUB_WORKSPACE/target-patch/zwrt/maofan-ci.css" >> "$MAOFAN_CSS"
		echo "maofan ZTE-PON switch CSS override applied"
	fi
fi

# 设备配置显式关闭 Nikki 时跳过 clone/内核下载（目前为 G7716V6 / G100P）。
if grep -q '^CONFIG_PACKAGE_luci-app-nikki=n' "$GITHUB_WORKSPACE/Config/$WRT_CONFIG.txt" 2>/dev/null; then
	echo "nikki + mihomo skipped for $WRT_CONFIG (disabled in config)"
else
# ---- Nikki（透明代理 LuCI 插件；上游 OpenWrt-nikki 固定 release）-------------
# 上游 OpenWrt-nikki 提供 nikki（运行时脚本 / nft / ucode）和 luci-app-nikki
# （LuCI 前端 + 中文翻译）。固定 release tag 保证可复现；只拷贝这两个包，
# 不引入其 mihomo-meta/mihomo-alpha 源码编译包（内核走下面的预编译内置包）。
NIKKI_REF="v1.27.0"
NIKKI_SRC="$TREE_ROOT/.nikki-src"
nikki_ok=0
for attempt in 1 2 3; do
	echo "nikki: cloning OpenWrt-nikki $NIKKI_REF (attempt $attempt/3)"
	rm -rf "$NIKKI_SRC"
	if git clone -q --depth=1 --branch "$NIKKI_REF" \
		https://github.com/nikkinikki-org/OpenWrt-nikki.git "$NIKKI_SRC"; then
		nikki_ok=1
		break
	fi
	sleep 10
done
if [ "$nikki_ok" != 1 ] || [ ! -d "$NIKKI_SRC/nikki" ] || [ ! -d "$NIKKI_SRC/luci-app-nikki" ]; then
	echo "::error::nikki source clone failed"
	rm -rf "$NIKKI_SRC"
	exit 1
fi
rm -rf "$PKG_PATH/nikki" "$PKG_PATH/luci-app-nikki"
cp -a "$NIKKI_SRC/nikki" "$PKG_PATH/nikki"
cp -a "$NIKKI_SRC/luci-app-nikki" "$PKG_PATH/luci-app-nikki"
rm -rf "$NIKKI_SRC"
echo "nikki packages injected: nikki + luci-app-nikki ($NIKKI_REF)"

# ---- 内置 Mihomo 内核（nikki 的 +mihomo 依赖，随固件内置）-------------------
# nikki 自身不带内核，依赖 mihomo 包；这里在构建期把 v62p7w24s9-pixel/
# mihomo-zte 的 arm64 预编译内核（v1.19.34-zxsec.5，含 ZTE 优化）打进固件
# /usr/bin/mihomo（nikki init 的 PROG=/usr/bin/mihomo）。只读 squashfs，
# 随固件整体升级，不需要首次运行时联网下载。
# 二进制在 CI 期下载并校验 sha256，落盘到包的 files/mihomo；Makefile 只做
# install，不走 OpenWrt 的 PKG_SOURCE/download 流程。
# 如 feeds 存在同名 mihomo 包，先移除避免重复包名。
MIHOMO_MK="$GITHUB_WORKSPACE/target-patch/mihomo/Makefile"
MIHOMO_PKG_DIR="$PKG_PATH/mihomo"
if [ -f "$MIHOMO_MK" ]; then
	rm -rf "$MIHOMO_PKG_DIR" "$PKG_PATH/feeds/packages/mihomo" "$PKG_PATH/feeds/packages/net/mihomo"
	mkdir -p "$MIHOMO_PKG_DIR/files"
	cp -f "$MIHOMO_MK" "$MIHOMO_PKG_DIR/Makefile"

	# 与 target-patch/mihomo/Makefile 的 PKG_VERSION / PKG_RELEASE 保持一致。
	MIHOMO_VER="1.19.34-zxsec.5"
	MIHOMO_ASSET="mihomo-linux-arm64-v${MIHOMO_VER}.gz"
	MIHOMO_SHA="7ec63a1d8c813b3fea314e4a2080713f8868135aefe3d3be314cb9f0031c907c"
	MIHOMO_TMP="$TREE_ROOT/.mihomo-src"
	rm -rf "$MIHOMO_TMP"
	mkdir -p "$MIHOMO_TMP"
	mihomo_ok=0
	for url in \
		"https://github.com/v62p7w24s9-pixel/mihomo-zte/releases/download/v${MIHOMO_VER}/${MIHOMO_ASSET}" \
		"https://gh-proxy.com/https://github.com/v62p7w24s9-pixel/mihomo-zte/releases/download/v${MIHOMO_VER}/${MIHOMO_ASSET}" \
		"https://ghfast.top/https://github.com/v62p7w24s9-pixel/mihomo-zte/releases/download/v${MIHOMO_VER}/${MIHOMO_ASSET}"; do
		rm -f "$MIHOMO_TMP/$MIHOMO_ASSET"
		echo "mihomo core: downloading $url"
		if curl -fsSL --connect-timeout 20 --max-time 300 -o "$MIHOMO_TMP/$MIHOMO_ASSET" "$url"; then
			got_sha="$(sha256sum "$MIHOMO_TMP/$MIHOMO_ASSET" | awk '{print $1}')"
			if [ "$got_sha" = "$MIHOMO_SHA" ]; then
				mihomo_ok=1
				break
			fi
			echo "mihomo core: sha256 mismatch ($got_sha)"
		fi
	done
	if [ "$mihomo_ok" != 1 ]; then
		echo "::error::mihomo core download/verify failed"
		rm -rf "$MIHOMO_TMP"
		exit 1
	fi
	gzip -dc "$MIHOMO_TMP/$MIHOMO_ASSET" > "$MIHOMO_PKG_DIR/files/mihomo"
	chmod 0755 "$MIHOMO_PKG_DIR/files/mihomo"
	rm -rf "$MIHOMO_TMP"
	echo "mihomo package injected (built-in core $(stat -c %s "$MIHOMO_PKG_DIR/files/mihomo") bytes at /usr/bin/mihomo)"
fi
fi

# ---- rust: disable ci-llvm (avoids the llvm-bpf host toolchain) -------------
RUST_FILE=$(find "$TREE_ROOT/feeds/packages/" -maxdepth 3 -type f -wholename "*/rust/Makefile" 2>/dev/null | head -1)
if [ -n "$RUST_FILE" ] && [ -f "$RUST_FILE" ]; then
	echo " "
	sed -i 's/ci-llvm=true/ci-llvm=false/g' "$RUST_FILE"
	echo "rust ci-llvm disabled!"
fi

echo "===== Custom Packages done ====="
