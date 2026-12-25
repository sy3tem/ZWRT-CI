#!/bin/bash
# SPDX-License-Identifier: MIT
# ZWRT-CI third-party package preparation (ZTE / fxfall/ZWRT only).
# Called with CWD = <tree>/package.

cd "$GITHUB_WORKSPACE/wrt/package" || exit 1
PKG_PATH="$(pwd)/"
TREE_ROOT="$GITHUB_WORKSPACE/wrt"

echo "===== Custom Packages (cwd=$PKG_PATH) ====="

# ---- luci-theme-maofan（全系统一主题）----------------------------------------
# huladabang/luci-theme-maofan 的四个包：theme + dashboard + data + static stun.
if [ "${WRT_THEME:-}" = "maofan" ]; then
	MAOFAN_SRC="$TREE_ROOT/.maofan-theme-src"
	rm -rf "$MAOFAN_SRC"
	if git clone -q --depth=1 https://github.com/huladabang/luci-theme-maofan.git "$MAOFAN_SRC"; then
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
		echo "maofan packages injected: luci-theme-maofan luci-app-maofan maofan-data maofan-stun"
	else
		echo "::error::luci-theme-maofan clone failed"
		exit 1
	fi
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

# ---- Prism 内置静态 UI 面板（MetaCubeXD）-----------------------------------
# Prism 的 external-ui 默认在运行时从 GitHub 下载 metacubexd 的
# compressed-dist.tgz 到 /etc/prism/ui；离线或首次启动时会没有面板。
# 构建期把同一份压缩包解压预置进 prism 包，但装在只读的
# /usr/share/prism/ui（squashfs），不放 /etc（/etc/prism/ui 在 sysupgrade
# keep 列表里，放那里会盖掉新固件自带的面板，产生升级冲突）。
# 111-prism-builtin-ui.patch 让 prism-ctl 在 /etc/prism/ui 没有面板时
# 回退到 /usr/share/prism/ui；用户自己下载面板后仍以 /etc/prism/ui 优先。
# 字体按上游 strip_ui_fonts 的规则删掉。
PRISM_PKG="$TREE_ROOT/package/fxfall/luci-app-prism"
if [ -d "$PRISM_PKG" ] && [ -f "$PRISM_PKG/Makefile" ]; then
	UI_URL="https://github.com/MetaCubeX/metacubexd/releases/latest/download/compressed-dist.tgz"
	UI_TMP="$TREE_ROOT/.prism-ui-src"
	rm -rf "$UI_TMP"
	mkdir -p "$UI_TMP"
	ui_ok=0
	for attempt in 1 2 3; do
		echo "prism UI: downloading MetaCubeXD (attempt $attempt/3)"
		if curl -fsSL --connect-timeout 15 --max-time 180 -o "$UI_TMP/ui.tgz" "$UI_URL" \
			&& tar -xzf "$UI_TMP/ui.tgz" -C "$UI_TMP"; then
			ui_ok=1
			break
		fi
		sleep 10
	done
	UI_INDEX="$(find "$UI_TMP" -maxdepth 3 -type f -name index.html 2>/dev/null | head -1)"
	if [ "$ui_ok" != 1 ] || [ -z "$UI_INDEX" ]; then
		echo "::error::Prism UI (MetaCubeXD) download/extract failed"
		rm -rf "$UI_TMP"
		exit 1
	fi
	UI_SRC="$(dirname "$UI_INDEX")"
	UI_DST="$PRISM_PKG/root/usr/share/prism/ui"
	rm -rf "$PRISM_PKG/root/etc/prism/ui" "$UI_DST"
	mkdir -p "$UI_DST"
	cp -a "$UI_SRC/." "$UI_DST/"
	find "$UI_DST" -type f \( -name '*.woff2' -o -name '*.WOFF2' -o -name '*.woff' -o -name '*.WOFF' \
		-o -name '*.ttf' -o -name '*.TTF' -o -name '*.otf' -o -name '*.OTF' \) -delete 2>/dev/null || true
	rm -rf "$UI_TMP"
	# Makefile: 上游只 INSTALL_DIR 了 /etc/prism/ui 空目录，这里补上 /usr/share/prism/ui。
	if ! grep -q 'root/usr/share/prism/ui/\.' "$PRISM_PKG/Makefile"; then
		python3 - "$PRISM_PKG/Makefile" <<'PYEDIT'
import sys
p = sys.argv[1]
s = open(p).read()
anchor = "\t$(INSTALL_DATA) ./root/etc/prism/cn_ipv6.txt $(1)/etc/prism/cn_ipv6.txt\n"
add = ("\t$(INSTALL_DIR) $(1)/usr/share/prism/ui\n"
       "\t$(CP) ./root/usr/share/prism/ui/. $(1)/usr/share/prism/ui/\n")
if anchor in s and "root/usr/share/prism/ui/." not in s:
    s = s.replace(anchor, anchor + add, 1)
    open(p, 'w').write(s)
PYEDIT
	fi
	grep -q 'root/usr/share/prism/ui/\.' "$PRISM_PKG/Makefile" || {
		echo "::error::failed to patch prism Makefile for bundled UI"
		exit 1
	}
	echo "prism UI: bundled MetaCubeXD ($(find "$UI_DST" -type f | wc -l) files) -> /usr/share/prism/ui"
fi

# ---- 内置 Mihomo 内核（Prism 可选 mihomo 核心，无需在线下载）-----------------
# 上游 Prism 默认运行时从 v62p7w24s9-pixel/mihomo-zte 的 releases 下载 mihomo
# 到 /etc/prism/core/mihomo；这里在构建期就把该 release 的 arm64 预编译内核
# 打进固件 /usr/bin/mihomo（prism-ctl resolve_core_bin_for_type mihomo 已支持
# 该路径）。包名用 mihomo-zte，避免跟 feeds/packages/net/mihomo 重名。
# 二进制在 CI 期下载并校验 sha256，落盘到包的 files/mihomo；Makefile 只做
# install，不走 OpenWrt 的 PKG_SOURCE/download 流程。
MIHOMO_MK="$GITHUB_WORKSPACE/target-patch/mihomo/Makefile"
MIHOMO_PKG_DIR="$TREE_ROOT/package/fxfall/mihomo-zte"
if [ -f "$MIHOMO_MK" ]; then
	rm -rf "$MIHOMO_PKG_DIR"
	mkdir -p "$MIHOMO_PKG_DIR/files"
	cp -f "$MIHOMO_MK" "$MIHOMO_PKG_DIR/Makefile"

	# 与 target-patch/mihomo/Makefile 的 PKG_VERSION / 注释保持一致。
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
	echo "mihomo-zte package injected (built-in core $(stat -c %s "$MIHOMO_PKG_DIR/files/mihomo") bytes at /usr/bin/mihomo)"
fi

# ---- rust: disable ci-llvm (avoids the llvm-bpf host toolchain) -------------
RUST_FILE=$(find "$TREE_ROOT/feeds/packages/" -maxdepth 3 -type f -wholename "*/rust/Makefile" 2>/dev/null | head -1)
if [ -n "$RUST_FILE" ] && [ -f "$RUST_FILE" ]; then
	echo " "
	sed -i 's/ci-llvm=true/ci-llvm=false/g' "$RUST_FILE"
	echo "rust ci-llvm disabled!"
fi

echo "===== Custom Packages done ====="