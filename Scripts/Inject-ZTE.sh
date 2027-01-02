#!/bin/bash
# SPDX-License-Identifier: MIT
# ZTE ZX279133 / ZX279132（ZWRT）平台注入。
#
# 跟 RK / QCA 那些平台不同，这里不需要补设备树、board.d、分区脚本 —— 设备支持
# 全在 fxfall/ZWRT 上游里，本仓库只在它上面叠一层「CI 基线」补丁：
#
#   target-patch/zwrt/*.patch   按文件名顺序 git apply；补丁是上游对齐的增量
#   target-patch/zwrt/<file>    同一个文件的副本，补丁打不上时做文件级兜底
#
# 主题：WRT_THEME=lusion 时首启默认 luci-theme-lusion；maofan 时保留原 MaoFan 模板。
# 上游改了那个目录的写法时，补丁会失败，这里退回直接铺文件，并打 warning ——
# 编译不因此中断，但日志里会明确提示去看一眼。
#
# Called from Scripts/Settings.sh with CWD = source tree root.

set -uo pipefail

TPL="$GITHUB_WORKSPACE/target-patch/zwrt"
ZTE_UD="./target/linux/zte/zx279133/base-files/etc/uci-defaults"
THEME_UD="$ZTE_UD/99-zx279133-theme-ci"
# 所有 uci-defaults 片段统一写这里；必须在任何引用之前定义（脚本开了 set -u，
# 2026-12-03 就是因为这个变量只在后面的段落里定义，前面引用直接 unbound 退出）。
UDIR="./package/base-files/files/etc/uci-defaults"


# ---- 上游 master 自带的设备支持 -----------------------------------------
# master 已包含 G7615V2/G100S/G100P/G7716V6 的 DTS、board.mk、设备包和
# zte-core/npu-qos 等原生 NNP 栈，不再用本地旧树覆盖（覆盖会盖掉上游更新，
# 旧包版本也与 nnp 冲突）。这里只保留上游没有的增量内核补丁：
# G100P 的 HYF2GQ4UTACAE 只读补丁在这里铺入；G7716V6 的 2.5G PHY 早期
# 探测补丁按设备目录在下面 git apply。
G100P_HYF_PATCH="$TPL/g100s/tree/target/linux/zte/patches-7.3/191-mtd-g100p-hyf2gq4utacae-readonly.patch"
if [ -f "$G100P_HYF_PATCH" ]; then
	install -D -m 644 "$G100P_HYF_PATCH" ./target/linux/zte/patches-7.3/191-mtd-g100p-hyf2gq4utacae-readonly.patch
	echo "[0] G100P HYF2GQ4UTACAE 只读补丁已铺入"
fi

# ---- G100P 显示型号：去掉上游 DTS 的 "(256 MiB NAND)" 后缀（用户要求）----
# 只改显示 model；machine compatible "zte,g100p-17n3-256m" 与内部 profile 保持
# 不变，sysupgrade 兼容性/升级匹配仍按上游标识。
G100P_DTS_DIR="./target/linux/zte/files/arch/arm64/boot/dts/zte"
for dts in "$G100P_DTS_DIR/zx279133-zte-g100p-17n3-256m.dts" "$G100P_DTS_DIR/zx279133-zte-g100p-17n3-256m-nowifi.dts"; do
	[ -f "$dts" ] || continue
	sed -i -E 's/model = "ZTE ZXEN G100P-17N3 \(256 MiB NAND\)( NoWiFi)?";/model = "ZTE ZXEN G100P-17N3\1";/' "$dts"
done
if [ -f "$G100P_DTS_DIR/zx279133-zte-g100p-17n3-256m.dts" ] && \
   ! grep -q 'model = "ZTE ZXEN G100P-17N3";' "$G100P_DTS_DIR/zx279133-zte-g100p-17n3-256m.dts"; then
	echo "::error::G100P DTS 显示型号仍带 256 MiB NAND 后缀（上游格式变化？）"
	exit 1
fi
echo "[0] G100P 显示型号已去掉 256 MiB NAND 后缀（compatible 不变）"
# mt76 2026-12-09 的 mt7996 与 backports 6.18.67 的兼容（SCS/TTLM/EPCS/
# BWTW/TX_BLOCKED 等）已由上游 9ed68e89 (#807) 新增的 mt76 补丁 317 接管，
# 本地不再叠加 0092/800 覆盖补丁（会与 317 冲突，且缺少 TX_BLOCKED 保护）。

echo "===== Inject ZWRT (ZTE ZX279133) ====="

if [ ! -d "./target/linux/zte" ]; then
	echo "::error::源码树里没有 target/linux/zte —— 这个配置必须配 fxfall/ZWRT 用"
	exit 1
fi

# ---- 1) 补丁集 ------------------------------------------------------------
# 两层：
#   target-patch/zwrt/*.patch                 所有 ZTE 设备共用（CI 基线：默认主题）
#   target-patch/zwrt/<device>/*.patch        只在配置名带 <device> 时打（设备移植）
# 设备移植补丁动的是 DTS / PCIe 驱动 / 设备包，不能打到不匹配的机型上。
shopt -s nullglob
CFG_LC="${WRT_CONFIG,,}"

apply_patch() {
	local p="$1" name err
	name="$(basename "$p")"
	err="$(mktemp)"
	if git apply --whitespace=nowarn "$p" 2>"$err"; then
		echo "[1] applied $name"
	elif git apply --3way --whitespace=nowarn "$p" 2>>"$err"; then
		echo "[1] applied $name (3-way)"
	else
		echo "::warning::补丁 $name 打不上（上游文件可能已改）：$p"
		echo "[1] git: $(head -3 "$err" | tr '\n' ' ')"
		rm -f "$err"
		return 1
	fi
	rm -f "$err"
	return 0
}

for p in "$TPL"/*.patch; do
	apply_patch "$p" || true
done

# 设备补丁目录必须按「基座在前、叠加在后」的顺序打：g7615v2 先于 g7615v2-wifi。
# 注意两个坑：
#   · bash glob 排序受 locale 影响（en_US.UTF-8 下 "-" 被忽略）；
#   · 目录名带结尾 "/"，字节序里 '/' (0x2F) 比 '-' (0x2D) 大，会把
#     "g7615v2-wifi/" 排到 "g7615v2/" 前面。
# 所以先去掉结尾斜杠，再用 LC_ALL=C 按字节序排。
dirs="$(printf '%s\n' "$TPL"/*/ | sed 's:/*$::' | LC_ALL=C sort)"
for d in $dirs; do
	[ -d "$d" ] || continue
	dname="$(basename "$d")"
	case "$CFG_LC" in
	*"$dname"*)
		npatch=$(ls "$d"/*.patch 2>/dev/null | wc -l)
		echo "[1] 设备补丁目录 $dname -> 打 $WRT_CONFIG（$npatch 个补丁）"
		for p in "$d"/*.patch; do
			if ! apply_patch "$p"; then
				# 变体补丁（*wifi*）打不上 = 这台机器的 Wi-Fi 试验版是半成品，
				# 宁可失败也别发出去让人刷。
				case "$dname" in
				*wifi*)
					echo "::error::变体补丁 $(basename "$p") 打不上，$WRT_CONFIG 会编成半成品，中止"
					exit 1
					;;
				esac
			fi
		done
		;;
	*)
		echo "[1] 跳过设备补丁 $dname（$WRT_CONFIG 不匹配）"
		;;
	esac
done

# ---- 1d) Wi-Fi 变体：242 补丁的 PCIe 段必须结构完整 -----------------------
# 0012 改的是「补丁里的补丁」——给上游 242 的 pcie-zx279133.c 段插 phase 打点。
# 这种嵌套 diff 一旦 hunk 头/行数算错，就会把内层 `++// SPDX` 这层壳吃掉，
# 落盘的 C 文件第一行变成 " *  - Dedicated ..."，编译报
#   pcie-zx279133.c:1:5: error: expected identifier or '(' before '-' token
# 上游 242 内容一变也会重演。这里直接验落盘结果，不等 C 编译器来告诉我们。
case "$CFG_LC" in
*nowifi*)
	echo "[1d] 无 Wi-Fi 机型，跳过 242 pcie 段校验"
	;;
*wifi*)
	P242="./target/linux/zte/patches-7.3/242-pci-zx279133-pcie.patch"
	if [ -f "$P242" ]; then
		HDR=$(awk '/^\+\+\+ b\/drivers\/pci\/controller\/dwc\/pcie-zx279133\.c$/{getline; print; exit}' "$P242")
		FIRST=$(awk '/^\+\+\+ b\/drivers\/pci\/controller\/dwc\/pcie-zx279133\.c$/{getline; getline; print; exit}' "$P242")
		# 注意：脚本开了 pipefail，grep -q 命中就退出会让 printf 吃 SIGPIPE，
# 整条管道变成非 0 → 守卫误报。这里不加 -q，输出丢 /dev/null。
		if ! printf '%s\n' "$HDR" | grep -E '^@@ -0,0 \+1,[0-9]+ @@$' >/dev/null ||
		   [ "$FIRST" != "+// SPDX-License-Identifier: GPL-2.0-only" ]; then
			echo "::error::242 的 pcie 段被 0012 打坏（hunk=$HDR first=$FIRST）"
			exit 1
		fi
		echo "[1d] 242 pcie 段结构 OK（$HDR，首行 SPDX）"
	else
		echo "::warning::没找到 $P242，Wi-Fi 变体的 PCIe 打点没落盘"
	fi
	;;
esac

# 设备补丁会在 image/ 下新增/修改 .mk（比如 boards/community/zte_g7615v2.mk）。
# feeds update 那一步已经生成过 tmp/.targetinfo，`make defconfig` 不会因为一个新
# 的 wildcard 文件而重扫，结果设备 profile 根本不在 Kconfig 里，defconfig 静默丢掉
# CONFIG_TARGET_*_DEVICE_*，最后 Post-Defconfig 报「没有选中任何设备」。
# 清掉 metadata，强制 defconfig 重新生成。
if [ -d ./tmp ]; then
	rm -f ./tmp/.targetinfo ./tmp/.config-target.in 2>/dev/null || true
	# Clearing only the merged files is not enough: scan.mk caches each target's
	# per-profile output under tmp/info.  If the injected device .mk was already
	# on disk before we changed it (cp -a preserves mtime), that cached scan is
	# reused and the new profile never reaches Kconfig.  Drop the scan caches so
	# make defconfig rebuilds them from the current tree.
	rm -rf ./tmp/info 2>/dev/null || true
	echo "[1] 清掉 tmp/.targetinfo + tmp/info（设备元数据会重新生成）"
fi

# ---- 2) 兜底 + 校验：首启默认主题随 WRT_THEME ----
mkdir -p "$ZTE_UD"
case "${WRT_THEME:-maofan}" in
	lusion)
		THEME_NAME="lusion"
		THEME_MARKER="lusion-v1"
		THEME_TEMPLATE="$TPL/99-zx279133-theme-ci-lusion"
		;;
	*)
		THEME_NAME="maofan"
		THEME_MARKER="maofan-v1"
		THEME_TEMPLATE="$TPL/99-zx279133-theme-ci"
		;;
esac
THEME_TARGET="$THEME_UD"
# 旧 Vantage / Footstrap 默认脚本不再进入镜像（保留配置升级时 99-zx279133-theme-ci
# 会把仍指向 Vantage 的默认主题切回 MaoFan）。
rm -f "$ZTE_UD/99-zx279133-theme-vantage" "$ZTE_UD/99-zx279133-theme-footstrap"
if [ ! -f "$THEME_TARGET" ] || ! grep -q "$THEME_MARKER" "$THEME_TARGET"; then
	install -D -m 755 "$THEME_TEMPLATE" "$THEME_TARGET"
	echo "[2] $(basename "$THEME_TARGET") 已铺入（文件级兜底）"
fi
if grep -q "$THEME_MARKER" "$THEME_TARGET"; then
	echo "[2] 默认主题 = luci-theme-$THEME_NAME（首启覆盖上游的 Design）"
else
	echo "::error::默认主题没改成 luci-theme-$THEME_NAME"
	exit 1
fi

# ---- 2a) zte-sqm 应用识别规则库：所有 ZWRT 机型全局内置 ----------------
# 这是 NPU 智能流控（zte-sqm / sqm-npu）读取的 oaf.db 规则数据，不是
# OpenAppFilter 插件，不需要 oafd / 内核模块。活跃应用板块不依赖 OAF。
if [ -f "$GITHUB_WORKSPACE/target-patch/zte-sqm/oaf.db" ]; then
	install -D -m 644 "$GITHUB_WORKSPACE/target-patch/zte-sqm/oaf.db" ./package/base-files/files/etc/sqm-npu/oaf.db
	echo "[2a] zte-sqm app rules embedded for all devices (/etc/sqm-npu/oaf.db)"
else
	echo "::error::target-patch/zte-sqm/oaf.db missing; refusing to build without app rules"
	exit 1
fi

# ---- 2b) 98-zwrt-defaults: sqm-npu / bbr / wifi defaults（所有机型）----
if [ -f "$TPL/98-zwrt-defaults" ]; then
	install -D -m 755 "$TPL/98-zwrt-defaults" "$UDIR/98-zwrt-defaults"
	echo "[2b] 98-zwrt-defaults installed"
fi

# ---- 2c) G7716V6：Docker 在 overlay/UBIFS 根上使用 VFS 存储驱动 ------------
# 保留用户已自行选择的 storage_driver；没有设置时首启（含保留配置升级）写入 vfs。
if [ "${WRT_CONFIG^^}" = "ZWRT-G7716V6-ATH12K" ] && \
   grep -q '^CONFIG_PACKAGE_dockerd=y' "$GITHUB_WORKSPACE/Config/$WRT_CONFIG.txt" 2>/dev/null; then
	if [ -f "$TPL/98-g7716v6-docker-vfs" ]; then
		install -D -m 755 "$TPL/98-g7716v6-docker-vfs" "$UDIR/98-g7716v6-docker-vfs"
		echo "[2c] 98-g7716v6-docker-vfs installed (Docker VFS default)"
	else
		echo "::error::98-g7716v6-docker-vfs 缺失，无法保证 G7716V6 Docker 可用"
		exit 1
	fi
fi

# ---- 2d) G7716V6：移除 coremark 定时跑分（新镜像不打包，保留配置升级清理旧残留）----
if [ "${WRT_CONFIG^^}" = "ZWRT-G7716V6-ATH12K" ]; then
	if ! grep -q '^CONFIG_PACKAGE_coremark=n' "$GITHUB_WORKSPACE/Config/$WRT_CONFIG.txt" 2>/dev/null; then
		echo "::error::G7716V6 必须显式关闭 coremark（CONFIG_PACKAGE_coremark=n）"
		exit 1
	fi
	if [ -f "$TPL/98-g7716v6-coremark-clean" ]; then
		install -D -m 755 "$TPL/98-g7716v6-coremark-clean" "$UDIR/98-g7716v6-coremark-clean"
		echo "[2d] 98-g7716v6-coremark-clean installed (old benchmark removed on upgrade)"
	else
		echo "::error::98-g7716v6-coremark-clean 缺失，无法清理旧版 coremark 定时任务"
		exit 1
	fi
fi

# ---- 2b) 默认 LAN IP 兜底：把板级默认 192.168.1.1 统一成 CI 基线 ----------
# 镜像里的 config_generate 已经是 WRT_IP（实测 16.41.39 里确实是 192.168.5.1），
# 但上游 package/zte/zte-pon-tools/files/99-zte-onu-network 会在首启**再写一次**
#   uci set network.lan.ipaddr=192.168.1.1
# 而 uci-defaults 按文件名排序执行：99-zte-default-ip < 99-zte-onu-network，
# 所以我们原来那个脚本先跑、被上游随后覆盖回 1.1 —— 这就是"IP 仍然是 1.1"的原因。
# 改成 99-zz-* 排在最后执行，只在上游写完之后再校正一次。
mkdir -p "$UDIR"
rm -f "$UDIR/99-zte-default-ip"
if [ -z "${WRT_IP:-}" ]; then
	echo "::warning::WRT_IP 为空，跳过默认 LAN IP 兜底"
else
	cat > "$UDIR/99-zz-zte-default-ip" <<'EOF'
#!/bin/sh
[ -f /etc/config/network ] || exit 0
[ -n "$(uci -q get network.lan)" ] || exit 0
cur="$(uci -q get network.lan.ipaddr)"
case "$cur" in
192.168.1.1|192.168.1.1/*)
	uci -q set network.lan.ipaddr="192.168.5.1"
	uci -q commit network
	;;
esac
exit 0
EOF
	# 把 WRT_IP 烧进脚本（构建期替换，运行期不依赖环境变量）
	sed -i "s|192.168.5.1|$WRT_IP|g" "$UDIR/99-zz-zte-default-ip"
	chmod +x "$UDIR/99-zz-zte-default-ip"
	echo "[2b] 99-zz-zte-default-ip installed (排在上游 99-zte-onu-network 之后，1.1 -> $WRT_IP)"
fi

# ---- 2c) 产品名 + mtwifi .dat 的 SSID 字段 ---------------------------------
# P6：/etc/openwrt_release 里 OPENWRT_DEVICE_PRODUCT=Generic，改成机型名。
cat > "$UDIR/98-zte-product-name" <<'EOF'
#!/bin/sh
[ -f /etc/openwrt_release ] || exit 0
board="$(cat /tmp/sysinfo/board_name 2>/dev/null)"
case "$board" in
zte,g7615v2) product="ZXHN G7615V2" ;;
zte,g7716v6) product="ZXHN G7716V6" ;;
zte,g100p-17n3-256m) product="ZTE ZXEN G100P-17N3" ;;
zte,f7015tv3) product="ZXHN F7015TV3" ;;
zte,g7615*)  product="ZXHN G7615" ;;
*) product="" ;;
esac
if [ -n "$product" ]; then
	sed -i "s/^OPENWRT_DEVICE_PRODUCT=.*/OPENWRT_DEVICE_PRODUCT=\"$product\"/" /etc/openwrt_release
fi

# 主机名显示机型本体（去掉 ZTE / ZXEN / ZXHN 前缀），首页大标题与之一致；
# 状态页「型号」仍读取 /tmp/sysinfo/model 原值，保留完整前缀。
model_src="$product"
if [ -z "$model_src" ] && [ -f /tmp/sysinfo/model ]; then
	model_src="$(cat /tmp/sysinfo/model 2>/dev/null)"
fi
hostname_new="$(printf '%s' "$model_src" | sed -e 's/^ZTE[[:space:]]*//' -e 's/^ZX[EH]N[[:space:]]*//' -e 's/[[:space:]]*$//')"
if [ -n "$hostname_new" ] && command -v uci >/dev/null 2>&1; then
	if [ "$(uci -q get system.@system[0].hostname)" != "$hostname_new" ]; then
		uci -q set system.@system[0].hostname="$hostname_new"
		uci -q commit system
	fi
fi
exit 0
EOF
chmod +x "$UDIR/98-zte-product-name"
echo "[2c] 98-zte-product-name installed"

# P4：出厂 .dat 只有 SSID1=，驱动不认；同时写 SSID= 才会出现在 beacon 里。
# 只在闭源 mtwifi 变体上装（配置名含 wifi，且不含 mt76 / nowifi）。
case "$CFG_LC" in
*mt76*|*nowifi*) : ;;
*wifi*)
	cat > "$UDIR/97-zte-mtwifi-ssid" <<'EOF'
#!/bin/sh
fixed=0
for f in /etc/wireless/mediatek/*.dat /etc/wireless/*.dat; do
	[ -f "$f" ] || continue
	if ! grep -q '^SSID=' "$f" && grep -q '^SSID1=' "$f"; then
		sed -i 's/^SSID1=\(.*\)$/SSID1=\1\nSSID=\1/' "$f"
		fixed=1
	fi
done
[ "$fixed" = 1 ] || exit 0
# .dat 只在驱动 init 时读取：重载一次让 SSID 立刻生效（只做一次）
[ -x /etc/init.d/zte-mtwifi-caldata ] && /etc/init.d/zte-mtwifi-caldata restart >/dev/null 2>&1
rmmod mt_wifi 2>/dev/null; modprobe mt_wifi 2>/dev/null
exit 0
EOF
	chmod +x "$UDIR/97-zte-mtwifi-ssid"
	echo "[2c] 97-zte-mtwifi-ssid installed (vendor mtwifi only)"
	;;
esac

# ---- 3) 不再安装 99-zte-flow-offload-off ------------------------------------
# NPU SQM 的 flowtable 统计需要 flow_offloading=1；当前 fw4 也能正常生成 flowtable，
# 因此保留 99-fullcone-defaults 写入的默认值，不要在这里首启强制关闭。

# ---- 3b) 上游那个把主题写死成 Design 的脚本还在吗 ----
# 我们的主题文件排在它后面才生效。它要是被上游改名/删掉，这里提醒一下，
# 不中断（上游首启脚本行为变化会记录 warning）。
if [ -f "$ZTE_UD/99-zx279133-theme" ]; then
	echo "[3] 上游 99-zx279133-theme 在位，我们的脚本排在它后面"
else
	echo "::warning::上游 99-zx279133-theme 不见了（改了名？），确认主题首启默认是否还有效"
fi

# ---- 4) ZTE 栈落点自检：对应 profile 必须在这棵树里 ----
for f in "./target/linux/zte/image/pon-onus.mk" \
	"./target/linux/zte/zx279133/target.mk" \
	"./target/linux/zte/image/Config.in"; do
	[ -f "$f" ] || echo "::warning::没找到 $f —— ZWRT 目录结构和上游对不上了"
done

# Read the actual device profile from the chosen Config instead of maintaining a
# hand-written name map.  This covers zte_g7615v2 / zte_g7615av5 / zte_g100s-17n3
# and the G100P 256M profile zte_g100p-17n3-256m from the same source of truth.
DEV_NAME="$(sed -n 's/^CONFIG_TARGET_zte_zx279133_DEVICE_\([A-Za-z0-9_-]*\)=y$/\1/p' "$GITHUB_WORKSPACE/Config/$WRT_CONFIG.txt" 2>/dev/null | head -n1)"
if [ -n "$DEV_NAME" ]; then
	DEV_PROFILE="Device/$DEV_NAME"
else
	DEV_PROFILE=""
fi
if [ -z "$DEV_PROFILE" ]; then
	echo "::warning::不认识 $WRT_CONFIG 对应哪个 Device/<profile>，跳过 profile 自检"
elif grep -rq "$DEV_PROFILE" ./target/linux/zte/image/ 2>/dev/null; then
	echo "[4] 设备 profile ${DEV_PROFILE#Device/} 在位"
else
	echo "::error::target/linux/zte/image/ 里没有 $DEV_PROFILE —— 设备支持补丁没打上，或者上游删了这个 profile"
	exit 1
fi

# ---- 5) G7716V6: Docker/OAF 清理 ----
if [ "${WRT_CONFIG^^}" = "ZWRT-G7716V6-ATH12K" ]; then
	rm -f "$UDIR/98-g7716v6-drop-docker"
	cat > "$UDIR/98-g7716v6-drop-docker" <<'EOF'
#!/bin/sh
# Docker 已从 G7716V6 固件移除：清掉保留配置升级带来的配置与数据目录，
# 以及旧配置里遗留的 Docker 网络/防火墙段。
rm -f /etc/config/dockerd /etc/config/docker /etc/config/dockerman
rm -rf /opt/docker /opt/containerd /var/lib/docker /etc/docker
CHANGED=0
if uci -q get network.docker >/dev/null 2>&1; then
	uci -q delete network.docker
	CHANGED=1
fi
for I in $(uci -q show network 2>/dev/null | sed -n "s/^network\.@device\[\([0-9]*\)\]\.name='docker0'$/\1/p" | sort -rn); do
	uci -q delete "network.@device[$I]" 2>/dev/null && CHANGED=1
done
[ "$CHANGED" = "1" ] && uci -q commit network
if uci -q get firewall.docker >/dev/null 2>&1; then
	uci -q delete firewall.docker
	uci -q commit firewall
fi
exit 0
EOF
	chmod +x "$UDIR/98-g7716v6-drop-docker"
	rm -f "$UDIR/98-g7716v6-drop-oaf"
	cat > "$UDIR/98-g7716v6-drop-oaf" <<'EOF'
#!/bin/sh
# OAF 已移除（与 NPU 加速冲突）：清掉保留配置升级带来的 OAF 配置与数据。
rm -f /etc/config/app_filter /etc/config/appfilter /etc/config/appfilter_whitelist \
	/etc/config/fwx /etc/config/fwx_dashboard /etc/config/fwx_record \
	/etc/config/mac_blacklist /etc/config/macfilter \
	/etc/config/macfilter_whitelist /etc/config/user_info
rm -rf /etc/fwxd
exit 0
EOF
	chmod +x "$UDIR/98-g7716v6-drop-oaf"
	echo "[5] G7716V6: Docker/OAF cleanup"
fi

# ---- 6) MosDNS 5.3.3 v5 default config（全系，GENERAL.txt 已选中 mosdns）----
# feed 的 files/config.yaml 是 v4 语法（data_providers/servers），5.3.3 会拒绝加载。
# 换成已在同版本二进制上验证过的 v5 默认配置；仅监听 loopback:6052，不改 dnsmasq
# 上游，因此与 G100P 的 HomeProxy DNS/分流互不抢占。
if grep -q '^CONFIG_PACKAGE_mosdns=y' ./.config 2>/dev/null; then
	MOSDNS_DEF="./feeds/packages/net/mosdns/files/config.yaml"
	if [ ! -f "$MOSDNS_DEF" ]; then
		echo "::error::mosdns feed default config not found: $MOSDNS_DEF"
		exit 1
	fi
	install -m 644 "$GITHUB_WORKSPACE/target-patch/mosdns/config.yaml" "$MOSDNS_DEF"
	rm -f "$UDIR/99-zz-mosdns-enable"
	cat > "$UDIR/99-zz-mosdns-enable" <<'EOF'
#!/bin/sh
# MosDNS: 1.0.67 带的是 v4 旧配置（sha256 见下），5.3.3 无法加载。
# 用户没改过它时，用新固件只读卷 /rom 里的 v5 默认配置替换（升级保留旧配置）。
if [ -f /rom/etc/mosdns/config.yaml ]; then
	if [ ! -f /etc/mosdns/config.yaml ] || [ "$(sha256sum /etc/mosdns/config.yaml | cut -d' ' -f1)" = "d9f766af43a49b8f85169089fc94f6905c94c866ebbd7bc5e18ddc29889e7534" ]; then
		cp /rom/etc/mosdns/config.yaml /etc/mosdns/config.yaml
	fi
fi
# 使用包内默认配置，首次启动启用并拉起服务
if [ -x /etc/init.d/mosdns ]; then
	/etc/init.d/mosdns enable 2>/dev/null
	/etc/init.d/mosdns running 2>/dev/null || /etc/init.d/mosdns start 2>/dev/null
fi
exit 0
EOF
	chmod +x "$UDIR/99-zz-mosdns-enable"
	echo "[6] MosDNS v5 default config/enable installed for $WRT_CONFIG"
fi

echo "===== Inject ZWRT done ====="
