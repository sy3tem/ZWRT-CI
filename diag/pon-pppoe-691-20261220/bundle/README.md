# G7615V2 / XG-PON 无 VLAN PPPoE：PADI→PADO→LCP→CHAP 正常，但 AAA 始终拒绝

原始诊断（2026-12-13）与两轮 PPPoE 抓包日志（2026-12-13、2026-12-17）已去掉 SN / LOID / PPPoE 账号 / MAC / 内网地址，并删除了 CHAP Response 的 MD5 值（由密码派生）。包序、长度与 CHAP Challenge 保持不变。

## 环境

- Device: ZTE ZXHN G7615V2 V2.0，target `zte/zx279133`，ZWRT `25.12-SNAPSHOT`
- 当前对照构建：`r0-18b484b`（问题从 2026-12-13 诊断起持续存在）
- OLT：HWTC，OMCC 180
- PON：`xgpon`，O5，LOID 认证状态 `authenticated`，`service_ready=1`
- 同一物理线路、同一 LOID/宽带账号在 OEM G100P 上正常在线；**不是宽带账号密码错误**
- V2 与 G100P 同为无 VLAN（VLANID=0）PPPoE，V2 的 PON MAC 已对齐为 G100P 当前在线的无 VLAN WAN MAC（脱敏后 `02:00:00:00:00:53`）
- `network.wan.device='pon'`、`proto='pppoe'`；没有 VLAN 子接口

## 现象

PPPoE 不卡在无 VLAN 发现阶段：PADI / PADO / PADR / PADS 完整完成，随后 LCP 完成，BRAS 发 CHAP Challenge、V2 发出 CHAP Response，但每次立即收到：

```
CHAP Failure: 109026008|109020210|AAA authenticate terminal failed.
```

2026-12-13 诊断抓包 5 次 CHAP 全部失败，2026-12-17 纠正 PON MAC 后 9 次 CHAP 也全部失败，没有一次认证成功。直接桥接给电脑拨号同样返回 691。

## PON 状态与数据面（2026-12-13 诊断包）

```
signal: LOS=0 OPSD=0 PLL=1 CDR=1 SYNC=1 (oem-xgpon)
PON: xgpon -> O5 (Operation)
ONU-ID: 8 (0x8), EqD 482500
loid_auth_status: 0x01 (authenticated)
service_ready: 1
flow_count: 5
omci_tx_mode=5, omci_ik_mode=1, enh_sec_mode=auto
```

`zte-pon-mgr datapath`（无 VLAN 单播流）：

```json
{"alloc_id":1032,"gem_id":1032,"vlan_id":4096,
 "uni_vid":65534,"ani_vid":65534,
 "vlan_act":0,"vlan_act_str":"pass",
 "pbit_mask":1,"multicast":false,"aes_enable":false}
```

另有三条带 VLAN 流：VLAN 8 → gem 1288、VLAN 30 → gem 1544、VLAN 100 → gem 1800（均 `pbit_mask=255`）。VLAN 8/30/100 是同一线路原有业务，INTERNET 为未打标签。

## 附件

- `diagnostic-pack/`：2026-12-13 20:24 的 `zte-pon-diag` 诊断包（11 个文件）
  - `01-summary.txt`、`02-hw-regs.txt`、`03-status.json`、`04-omci-ring.txt`、
    `05-omci-ring.json`、`05b-omci-mib.json`、`06-pond-events.json`、
    `07-uci-pon.txt`、`09-uci-network.txt`、`10-dmesg-pon.txt`、`11-logread-pon.txt`
  - 已脱敏：`sn`、`loid`、`mac`、`xgmac_sn_reg` 中的 SN、`factory.vssn` 等
- `captures-2026-12-13/`
  - `pppd-debug.log`：5 次 CHAP Failure（当次 PON MAC 仍为脱敏后的 `...52`，对应 G100P VLAN 8 的 WAN MAC，不作为最终无 VLAN 对照）
  - `pppoe.pcap`：对应原始抓包
  - `datapath-o5.json`、`pon-status-o5.txt`
- `captures-2026-12-17/`（主要证据）
  - `pppd53.log`：PON MAC 已对齐为 G100P 无 VLAN 在线 MAC 后的抓包日志，9 次 CHAP 全部被 AAA 拒绝
  - `pppoe53.pcap`：同次原始抓包

## 抓包中确认的流程

```
PADI (0x09) -> PADO (0x07) -> PADR (0x19) -> PADS (0x65)
LCP ConfReq/ConfAck
CHAP Challenge (code 1, value-length 16, name "Huawei")
CHAP Response (code 2, id 1, value-length 16, name <REDACTED>)
CHAP Failure (code 4): 109026008|109020210|AAA authenticate terminal failed.
```

无 VLAN 流的主 PPPoE 帧是 untagged（没有 0x8100）；PPP 帧类型、长度、CHAP id/长度均正常。

## 脱敏说明

- SN → `ZTEGREDACTED` / 出厂 `ZTEGFACTORY0`（`xgmac_sn_reg` 同步替换，字节长度不变）
- LOID / 宽带账号 → `REDACTED0000`（pcap 中 12 字节原位置等长替换）
- 设备/对端 MAC → 保持单播/组播类型与长度不变，用固定的 `02:00:00:xx:xx:xx` 映射
- 私网地址 → `192.0.2.x`（pcap 内 IPv4 同步并重算 IPv4 头校验和；IPv6 地址同步替换）
- **CHAP Response 的 16 字节 MD5 在日志与 pcap 中置零**（该值可用来离线穷举密码）；CHAP Challenge 保留
- 未包含任何明文密码、UCI 密码/PSK（原诊断里本来已是 `***REDACTED***`）
- `04/05 OMCI` 原始环数据中未发现 SN/LOID/账号明文；已全量扫描确认无原始标识残留

## 请上游关注

1. V2 在 O5、LOID 已认证、VLAN 0 untagged 流 `vlan_act=pass` 的情况下，PPPoE 的 PADI/PADO/LCP/CHAP 都能通到 BRAS，但 CHAP Response 被 AAA 一律拒绝。
2. 同账号/同 LOID/同无 VLAN/对齐 G100P VLAN0 WAN MAC 的 G100P 正常在线。
3. 请排查 XG-PON 无 VLAN 单播流（`gem 1032, pbit_mask=1`）在 CHAP 交互中的接收/上行路径是否存在数据不一致，或 `pbit_mask=1` 与 ME130 映射在 G7615V2 平台上的兼容性差异。
