#!/bin/bash
# SPDX-License-Identifier: MIT
# ZWRT-CI third-party package preparation (ZTE / fxfall/ZWRT only).
# Called with CWD = <tree>/package.

cd "$GITHUB_WORKSPACE/wrt/package" || exit 1
PKG_PATH="$(pwd)/"
TREE_ROOT="$GITHUB_WORKSPACE/wrt"

echo "===== Custom Packages (cwd=$PKG_PATH) ====="

# ---- luci-theme-zwrt（全系统一主题）----------------------------------------
# 自包含主题包，不依赖 luci.mk；所有 ZWRT 机型由 workflow 的 WRT_THEME=zwrt 选中。
if [ ! -d "$PKG_PATH/luci-theme-zwrt" ]; then
	git clone -q --depth=1 https://github.com/AA9skillz-BN/luci-theme-zwrt.git "$TREE_ROOT/.zwrt-theme-src" || \
		echo "::warning::luci-theme-zwrt clone failed"
	if [ -d "$TREE_ROOT/.zwrt-theme-src/luci-theme-zwrt" ]; then
		cp -r "$TREE_ROOT/.zwrt-theme-src/luci-theme-zwrt" "$PKG_PATH/"
		echo "luci-theme-zwrt injected (d91d0e2276)"
	elif [ -d "$TREE_ROOT/.zwrt-theme-src" ]; then
		cp -r "$TREE_ROOT/.zwrt-theme-src" "$PKG_PATH/luci-theme-zwrt"
		rm -rf "$PKG_PATH/luci-theme-zwrt/.git"
		echo "luci-theme-zwrt injected (root package layout)"
	fi
	rm -rf "$TREE_ROOT/.zwrt-theme-src"
fi

# ---- ZWRT-CI theme CSS overrides (responsive/readable progress bars) ------
if [ -f "$GITHUB_WORKSPACE/target-patch/zwrt/theme-ci.css" ]; then
	THEME_CSS="$PKG_PATH/luci-theme-zwrt/htdocs/luci-static/zwrt/css/responsive.css"
	if [ -f "$THEME_CSS" ] && ! grep -q 'ZWRT-CI theme override' "$THEME_CSS"; then
		printf '\n/* ZWRT-CI theme override */\n' >> "$THEME_CSS"
		cat "$GITHUB_WORKSPACE/target-patch/zwrt/theme-ci.css" >> "$THEME_CSS"
		if (cd "$PKG_PATH/luci-theme-zwrt" && python3 scripts/build_bundle.py); then
			echo "theme CSS override applied and bundle rebuilt"
		else
			echo "::warning::luci-theme-zwrt bundle rebuild failed after CSS override"
		fi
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