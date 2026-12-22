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

# ---- rust: disable ci-llvm (avoids the llvm-bpf host toolchain) -------------
RUST_FILE=$(find "$TREE_ROOT/feeds/packages/" -maxdepth 3 -type f -wholename "*/rust/Makefile" 2>/dev/null | head -1)
if [ -n "$RUST_FILE" ] && [ -f "$RUST_FILE" ]; then
	echo " "
	sed -i 's/ci-llvm=true/ci-llvm=false/g' "$RUST_FILE"
	echo "rust ci-llvm disabled!"
fi

echo "===== Custom Packages done ====="