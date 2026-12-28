'use strict';
'require view';
'require rpc';
'require poll';

var CSS_ID = 'pon-overview-css';
var CSS_HREF = L.resource('pon/pon.css') + '?v=1.0.0';

var callStatus = rpc.declare({
	object: 'pon',
	method: 'status',
	expect: { '': {} }
});

var ICONS = {
	refresh: '<path d="M20 11a8 8 0 0 0-14.7-3.5M4 13a8 8 0 0 0 14.7 3.5M4 4v4h4M20 20v-4h-4"/>',
	wan: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
	fttr: '<path d="M12 3v7m0 0 4 2m-4-2-4 2M5 14a7 7 0 0 0 2 4m10-4a7 7 0 0 1-2 4"/><circle cx="12" cy="10" r="1.4"/><circle cx="5" cy="20" r="1"/><circle cx="19" cy="20" r="1"/>',
	wifi: '<path d="M5 10a10 10 0 0 1 14 0M8 13a6 6 0 0 1 8 0M11 16a2 2 0 0 1 2 0M12 20h.01"/>',
	clients: '<rect x="3" y="5" width="18" height="12" rx="2"/><path d="M8 21h8M12 17v4"/>',
	system: '<path d="M4 17a8 8 0 1 1 16 0"/><path d="m12 17 4-5"/><circle cx="12" cy="17" r="1.2"/>',
	olt: '<path d="M5 21V9l7-5 7 5v12M9 21v-5h6v5M9 11h.01M15 11h.01"/>',
	subgateway: '<rect x="4" y="4" width="11" height="11" rx="2"/><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M12 16h4M12 19h4"/>'
};

function iconSvg(name) {
	return '<svg class="pon-ico" viewBox="0 0 24 24" aria-hidden="true">' + (ICONS[name] || '') + '</svg>';
}

function logoSvg() {
	return '<svg viewBox="-9 -1 100 100" aria-hidden="true">'
		+ '<path d="m40.5 50.8a6.6 6.6 0 1 0 0 13.2 6.6 6.6 0 0 0 0-13.2m-40.5-33.9 7 6.8a47.5 47.5 0 0 1 67.2 0l7-6.8a57.2 57.2 0 0 0-81.2 0" fill="currentColor"/>'
		+ '<path d="m12.5 29.2 6.8 7a30 30 0 0 1 42.6 0l6.8-7a39.7 39.7 0 0 0-56.3 0" fill="currentColor"/>'
		+ '<path d="m24.8 41.6 6.8 6.9a12.6 12.6 0 0 1 18 0l6.8-6.9a22.3 22.3 0 0 0-31.6 0" fill="currentColor"/>'
		+ '<path class="pon-logo-ring" d="m64.9 39.7a30.2 30.2 0 1 1-48.7 0l-6.9-7a39.9 39.9 0 1 0 62.5 0z"/>'
		+ '</svg>';
}

function noteBox(iconName) {
	return '<span class="pon-title-icon">' + iconSvg(iconName) + '</span>';
}

var TEMPLATE = [
	'<div class="pon-head">',
		'<div class="pon-head-main">',
			'<h1 class="pon-title">PON 概览</h1>',
			'<p class="pon-sub"><span data-pon="sub"></span><span class="pon-fw-chip" data-pon="fwchip" style="display:none"></span></p>',
		'</div>',
		'<div class="pon-head-actions">',
			'<span class="pon-auto-pill"><span class="pon-dot pon-dot-good"></span>自动刷新 · 5s</span>',
			'<span class="pon-updated" data-pon="updated" aria-live="polite">尚未更新</span>',
			'<button type="button" class="pon-btn pon-btn-ghost" data-pon="refresh" title="立即刷新"><span class="pon-btn-icon">' + iconSvg('refresh') + '</span>刷新</button>',
		'</div>',
	'</div>',
	'<div class="pon-alert" data-pon="alert" role="alert" style="display:none"></div>',

	'<section class="pon-card pon-hero" data-pon="hero">',
		'<div class="pon-hero-main">',
			'<div class="pon-state-line">',
				'<span class="pon-pill pon-pill-muted" data-pon="heroPill"><span class="pon-dot"></span><span data-pon="heroPillText">加载中</span></span>',
				'<span class="pon-state-meta" data-pon="heroMeta"></span>',
			'</div>',
			'<h2 data-pon="headline">正在读取 PON 状态…</h2>',
			'<p class="pon-hero-desc" data-pon="heroDesc"></p>',
			'<div class="pon-optics">',
				'<div class="pon-optic">',
					'<div class="pon-optic-label">收光功率 <span class="pon-optic-tag">RX</span></div>',
					'<div class="pon-optic-value" data-pon="rxValue"><span data-pon="rx">--</span><span class="pon-unit">dBm</span></div>',
					'<div class="pon-optic-note" data-pon="rxNote"></div>',
				'</div>',
				'<div class="pon-optic">',
					'<div class="pon-optic-label">发光功率 <span class="pon-optic-tag">TX</span></div>',
					'<div class="pon-optic-value" data-pon="txValue"><span data-pon="tx">--</span><span class="pon-unit">dBm</span></div>',
					'<div class="pon-optic-note" data-pon="txNote"></div>',
				'</div>',
				'<div class="pon-optic">',
					'<div class="pon-optic-label">模块温度</div>',
					'<div class="pon-optic-value" data-pon="tempValue"><span data-pon="temp">--</span><span class="pon-unit">°C</span></div>',
					'<div class="pon-optic-note" data-pon="tempNote"></div>',
				'</div>',
				'<div class="pon-optic">',
					'<div class="pon-optic-label">偏置电流</div>',
					'<div class="pon-optic-value" data-pon="biasValue"><span data-pon="bias">--</span><span class="pon-unit">mA</span></div>',
					'<div class="pon-optic-note" data-pon="biasNote"></div>',
				'</div>',
			'</div>',
		'</div>',
		'<div class="pon-topology">',
			'<div class="pon-topo-head"><span>链路拓扑</span><span class="pon-topo-legend" data-pon="topoLegend"><span class="pon-dot" data-pon="topoLegendDot"></span><span data-pon="topoLegendText">—</span></span></div>',
			'<div class="pon-topo-flow">',
				'<div class="pon-topo-node"><span class="pon-node-icon">' + iconSvg('olt') + '</span><strong>局端 OLT</strong><span class="pon-node-sub" data-pon="oltSub">PON</span></div>',
				'<div class="pon-topo-link" data-pon="uplinkLink"><span class="pon-link-label" data-pon="uplinkLabel">PON 上联</span><span class="pon-wire"></span><span class="pon-link-sub" data-pon="uplinkSub">—</span></div>',
				'<div class="pon-topo-node pon-current"><span class="pon-node-icon">' + logoSvg() + '</span><strong data-pon="currentName">本机</strong><span class="pon-node-sub">本机网关</span></div>',
				'<div class="pon-topo-link pon-topo-fttr" data-pon="downlinkLink"><span class="pon-link-label">1490 nm</span><span class="pon-wire"></span><span class="pon-link-sub" data-pon="downlinkSub">—</span></div>',
				'<div class="pon-topo-node pon-topo-fttr" data-pon="fttrNode"><span class="pon-node-icon">' + iconSvg('subgateway') + '</span><strong>FTTR 从网关</strong><span class="pon-node-sub" data-pon="fttrNodeSub">—</span></div>',
			'</div>',
			'<div class="pon-topo-foot" data-pon="topoFoot"></div>',
		'</div>',
	'</section>',

	'<div class="pon-row pon-row-middle">',
		'<article class="pon-card pon-wan-card" data-pon="wanCard">',
			'<div class="pon-card-head">',
				'<div class="pon-card-title">' + noteBox('wan') + '<h3>上网链路</h3></div>',
				'<span class="pon-pill pon-pill-muted" data-pon="wanPill"><span class="pon-dot"></span><span data-pon="wanPillText">—</span></span>',
			'</div>',
			'<div class="pon-wan-body">',
				'<div class="pon-wan-facts">',
					'<div class="pon-fact"><span>WAN IPv4</span><strong data-pon="wanIpv4">--</strong></div>',
					'<div class="pon-fact"><span>默认网关</span><strong data-pon="wanGw">--</strong></div>',
					'<div class="pon-fact"><span>IPv6</span><strong data-pon="wanIpv6">--</strong></div>',
					'<div class="pon-fact"><span>DNS</span><strong data-pon="wanDns">--</strong></div>',
				'</div>',
				'<div class="pon-traffic">',
					'<div class="pon-traffic-stats">',
						'<div><span class="pon-t-label"><span class="pon-t-arrow pon-t-arrow-down">↓</span>下行</span><strong data-pon="wanDown"></strong></div>',
						'<div><span class="pon-t-label"><span class="pon-t-arrow pon-t-arrow-up">↑</span>上行</span><strong data-pon="wanUp"></strong></div>',
					'</div>',
					'<div class="pon-sparkline" aria-label="最近两分钟流量">',
						'<svg viewBox="0 0 260 54" preserveAspectRatio="none" aria-hidden="true">',
							'<path class="pon-spark-grid" d="M0 13.5H260M0 27H260M0 40.5H260"/>',
							'<path class="pon-spark-area" data-pon="sparkArea" d=""/>',
							'<path class="pon-spark-line pon-spark-down" data-pon="sparkDown" d=""/>',
							'<path class="pon-spark-line pon-spark-up" data-pon="sparkUp" d=""/>',
						'</svg>',
					'</div>',
					'<span class="pon-spark-caption" data-pon="sparkCaption"></span>',
				'</div>',
			'</div>',
			'<div class="pon-card-foot"><a data-pon="linkWan">网络接口</a><a data-pon="linkConnections">连接详情</a></div>',
		'</article>',

		'<article class="pon-card pon-fttr-card" data-pon="fttrCard">',
			'<div class="pon-card-head">',
				'<div class="pon-card-title">' + noteBox('fttr') + '<h3>下行光 · FTTR</h3></div>',
				'<span class="pon-pill pon-pill-muted" data-pon="fttrPill"><span class="pon-dot"></span><span data-pon="fttrPillText">—</span></span>',
			'</div>',
			'<div class="pon-fttr-main">',
				'<div class="pon-fttr-big-box">',
					'<div class="pon-fttr-label">主机发光 <span>1490 nm</span></div>',
					'<div class="pon-fttr-big" data-pon="fttrTxValue"><span data-pon="fttrTxNum">--</span><span class="pon-unit">dBm</span></div>',
				'</div>',
				'<div class="pon-fttr-metrics">',
					'<div><span>模块温度</span><strong><span data-pon="fttrTemp">--</span> <em>°C</em></strong></div>',
					'<div><span>偏置电流</span><strong><span data-pon="fttrBias">--</span> <em>mA</em></strong></div>',
					'<div><span>供电电压</span><strong><span data-pon="fttrVcc">--</span> <em>V</em></strong></div>',
				'</div>',
			'</div>',
			'<div class="pon-fttr-foot">',
				'<span class="pon-fttr-chip" data-pon="fttrChip">BOSA —</span>',
				'<span class="pon-connected"><span class="pon-dot" data-pon="fttrCountDot"></span><span data-pon="fttrCount">—</span></span>',
			'</div>',
			'<div class="pon-card-foot"><a data-pon="linkFttrStatus">FTTR 状态</a><a data-pon="linkFttrList">从网关列表</a></div>',
		'</article>',
	'</div>',

	'<div class="pon-row pon-row-bottom">',
		'<article class="pon-card pon-wireless-card" data-pon="wifiCard">',
			'<div class="pon-card-head">',
				'<div class="pon-card-title">' + noteBox('wifi') + '<h3>无线网络</h3></div>',
				'<span class="pon-count-note" data-pon="wifiCount">—</span>',
			'</div>',
			'<div class="pon-radio-list" data-pon="radioList"></div>',
			'<div class="pon-card-foot"><a data-pon="linkWifi">无线设置</a></div>',
		'</article>',

		'<article class="pon-card">',
			'<div class="pon-card-head">',
				'<div class="pon-card-title">' + noteBox('clients') + '<h3>在线终端</h3></div>',
				'<span class="pon-count-note">实时</span>',
			'</div>',
			'<div class="pon-clients-main">',
				'<div class="pon-clients-total"><strong data-pon="clientsTotal">0</strong><span>台在线</span></div>',
				'<div class="pon-clients-breakdown">',
					'<div><span class="pon-client-count" data-pon="phoneCount">0</span><span>手机</span></div>',
					'<div><span class="pon-client-count" data-pon="computerCount">0</span><span>电脑</span></div>',
					'<div><span class="pon-client-count" data-pon="otherCount">0</span><span>其他</span></div>',
				'</div>',
			'</div>',
			'<div class="pon-clients-meter" aria-hidden="true"><span data-pon="meterPhone"></span><span data-pon="meterComputer"></span><span data-pon="meterOther"></span></div>',
			'<div class="pon-card-foot"><a data-pon="linkClients">终端列表</a><span class="pon-foot-note" data-pon="clientsWired"></span></div>',
		'</article>',

		'<article class="pon-card">',
			'<div class="pon-card-head">',
				'<div class="pon-card-title">' + noteBox('system') + '<h3>设备状态</h3></div>',
				'<span class="pon-count-note">轻量摘要</span>',
			'</div>',
			'<div class="pon-system-rows">',
				'<div class="pon-meter-row"><span>CPU</span><div class="pon-meter"><i data-pon="cpuBar"></i></div><strong data-pon="cpuValue">--</strong></div>',
				'<div class="pon-meter-row"><span>内存</span><div class="pon-meter"><i data-pon="memBar"></i></div><strong data-pon="memValue">--</strong></div>',
				'<div class="pon-meter-row"><span>SoC 温度</span><div class="pon-meter"><i class="pon-meter-warm" data-pon="tempBar"></i></div><strong data-pon="socTempValue">--</strong></div>',
			'</div>',
			'<div class="pon-card-foot"><a data-pon="linkSystem">系统状态</a><span class="pon-foot-note" data-pon="uptime"></span></div>',
		'</article>',
	'</div>'
].join('');

function ensureCss() {
	if (typeof document === 'undefined' || document.getElementById(CSS_ID))
		return;
	var link = document.createElement('link');
	link.id = CSS_ID;
	link.rel = 'stylesheet';
	link.href = CSS_HREF;
	document.head.appendChild(link);
}

function errText(err) {
	if (err && err.message)
		return String(err.message);
	return String(err || '未知错误');
}

function isNum(v) {
	return typeof v === 'number' && isFinite(v);
}

function fmtPower(v) {
	if (!isNum(v))
		return '--';
	return (v >= 0 ? '+' : '') + v.toFixed(1);
}

function fmtTemp(v) {
	return isNum(v) ? v.toFixed(1) : '--';
}

function fmtBias(v) {
	return isNum(v) ? v.toFixed(1) : '--';
}

function fmtVcc(v) {
	return isNum(v) ? v.toFixed(2) : '--';
}

function fmtRate(v) {
	if (!isNum(v))
		return '--';
	if (v === 0)
		return '0';
	if (v >= 100)
		return v.toFixed(0);
	if (v >= 10)
		return v.toFixed(1);
	return v.toFixed(2);
}

function fmtUptime(sec) {
	var n = Number(sec);
	if (!isFinite(n) || n < 0)
		return '';
	var d = Math.floor(n / 86400),
	    h = Math.floor((n % 86400) / 3600),
	    m = Math.floor((n % 3600) / 60);
	if (d > 0)
		return '已运行 ' + d + ' 天 ' + h + ' 小时';
	if (h > 0)
		return '已运行 ' + h + ' 小时 ' + m + ' 分钟';
	return '已运行 ' + m + ' 分钟';
}

function modeLabel(mode) {
	var m = String(mode || '').toLowerCase();
	if (m === 'xgpon' || m === 'xgspon' || m === '10gepon_sym')
		return 'XGPON';
	if (m === '10gepon_asym' || m === '10gepon')
		return '10G-EPON';
	if (m === 'gpon')
		return 'GPON';
	if (m === 'epon')
		return 'EPON';
	return m ? m.toUpperCase() : 'PON';
}

function protoLabel(proto) {
	var p = String(proto || '').toLowerCase();
	if (!p)
		return 'WAN';
	if (p.indexOf('pppoe') === 0)
		return 'PPPoE';
	if (p.indexOf('dhcp') === 0)
		return 'DHCP';
	if (p.indexOf('static') === 0)
		return '静态';
	return p.toUpperCase();
}

function shortModel(model) {
	var s = String(model || '').trim();
	s = s.replace(/\s*\([^)]*\)\s*$/, '');
	s = s.replace(/^(?:ZTE\s+)?(?:ZXHN|ZXEN)\s+/i, '');
	return s || '本机网关';
}

function linkSpeedLabel(mode) {
	var m = String(mode || '').toLowerCase();
	if (m.indexOf('xgpon') === 0 || m.indexOf('xgspon') === 0 || m.indexOf('10gepon') === 0)
		return '10G 上联';
	if (m.indexOf('gpon') === 0)
		return 'GPON 上联';
	if (m.indexOf('epon') === 0)
		return 'EPON 上联';
	return '上联光纤';
}

function rxNote(rx, los, ddm) {
	if (!isNum(rx))
		return los ? 'LOS 告警' : (ddm ? '无有效读数' : 'DDM 不可用');
	if (rx >= -25)
		return '安全区间';
	if (rx >= -28)
		return '临界区间';
	return '光功率偏弱';
}

function setPill(el, tone, text, textEl) {
	el.className = 'pon-pill pon-pill-' + tone;
	textEl.textContent = text;
}

function setTraffic(el, value) {
	el.textContent = '';
	el.appendChild(document.createTextNode(value));
	el.appendChild(E('span', { 'class': 'pon-traffic-unit' }, 'Mbps'));
}

function setSparkline(area, down, up, samples) {
	if (!samples || samples.length < 2) {
		area.setAttribute('d', '');
		down.setAttribute('d', '');
		up.setAttribute('d', '');
		return;
	}

	var max = 1;
	samples.forEach(function(s) {
		max = Math.max(max, s.down, s.up);
	});

	function xy(i, value) {
		var x = (i / (samples.length - 1)) * 260;
		var y = 46 - (value / max) * 38;
		return [x.toFixed(1), y.toFixed(1)];
	}

	function line(key) {
		return samples.map(function(s, i) {
			var p = xy(i, s[key]);
			return (i === 0 ? 'M' : 'L') + p[0] + ' ' + p[1];
		}).join(' ');
	}

	var downD = line('down');
	down.setAttribute('d', downD);
	up.setAttribute('d', line('up'));
	area.setAttribute('d', downD + ' L260 54 L0 54 Z');
}

function buildRadioRow(radio) {
	var band = String(radio.band || '');
	var tag = E('span', {
		'class': 'pon-band-tag' + (band === '5G' || band === '6G' ? ' pon-band-accent' : '')
	}, band || 'Wi-Fi');
	var name = E('strong', {}, String(radio.ssid || '隐藏 SSID'));
	var line = E('div', { 'class': 'pon-radio-name' }, [
		name,
		E('span', { 'class': 'pon-dot pon-dot-good', 'title': '正常' })
	]);
	var parts = [];
	if (isNum(radio.channel))
		parts.push('信道 ' + radio.channel);
	if (isNum(radio.width_mhz))
		parts.push(radio.width_mhz + ' MHz');
	if (radio.encryption)
		parts.push(String(radio.encryption));
	var sub = E('div', { 'class': 'pon-radio-sub' }, parts.join(' · '));
	var count = E('span', { 'class': 'pon-radio-clients' }, (isNum(radio.clients) ? radio.clients : 0) + ' 台');

	return E('div', { 'class': 'pon-radio-row' }, [
		tag,
		E('div', { 'class': 'pon-radio-main' }, [ line, sub ]),
		count
	]);
}

function replaceChildren(el, children) {
	el.textContent = '';
	children.forEach(function(child) {
		el.appendChild(child);
	});
}

function clampPct(v) {
	var n = Number(v);
	if (!isFinite(n) || n < 0)
		return 0;
	return Math.min(100, n);
}

function buildTopoFoot(hasFttr) {
	var children = [
		E('span', {}, 'OLT'),
		E('span', { 'class': 'pon-foot-sep' }, '→'),
		E('span', {}, '本机 ONU')
	];
	if (hasFttr)
		children.push(E('span', { 'class': 'pon-foot-sep' }, '→'), E('span', {}, '下挂从网关'));
	return children;
}

return view.extend({
	load: function() {
		ensureCss();
		return callStatus().then(function(data) {
			if (!data || data.ok === false)
				throw new Error((data && data.error) || '返回数据为空');
			return { data: data, error: null };
		}, function(err) {
			return { data: null, error: errText(err) };
		});
	},

	render: function(initial) {
		var root = E('div', { 'class': 'pon-page' });
		root.innerHTML = TEMPLATE;

		function ref(name) {
			return root.querySelector('[data-pon="' + name + '"]');
		}

		var refs = {
			sub: ref('sub'), fwchip: ref('fwchip'), updated: ref('updated'), refresh: ref('refresh'), alert: ref('alert'),
			hero: ref('hero'), heroPill: ref('heroPill'), heroPillText: ref('heroPillText'), heroMeta: ref('heroMeta'),
			headline: ref('headline'), heroDesc: ref('heroDesc'),
			rxValue: ref('rxValue'), rx: ref('rx'), rxNote: ref('rxNote'),
			txValue: ref('txValue'), tx: ref('tx'), txNote: ref('txNote'),
			tempValue: ref('tempValue'), temp: ref('temp'), tempNote: ref('tempNote'),
			biasValue: ref('biasValue'), bias: ref('bias'), biasNote: ref('biasNote'),
			topoLegend: ref('topoLegend'), topoLegendDot: ref('topoLegendDot'), topoLegendText: ref('topoLegendText'),
			oltSub: ref('oltSub'), uplinkLink: ref('uplinkLink'), uplinkLabel: ref('uplinkLabel'), uplinkSub: ref('uplinkSub'),
			currentName: ref('currentName'), downlinkLink: ref('downlinkLink'), downlinkSub: ref('downlinkSub'),
			fttrNode: ref('fttrNode'), fttrNodeSub: ref('fttrNodeSub'), topoFoot: ref('topoFoot'),
			wanCard: ref('wanCard'), wanPill: ref('wanPill'), wanPillText: ref('wanPillText'),
			wanIpv4: ref('wanIpv4'), wanGw: ref('wanGw'), wanIpv6: ref('wanIpv6'), wanDns: ref('wanDns'),
			wanDown: ref('wanDown'), wanUp: ref('wanUp'),
			sparkArea: ref('sparkArea'), sparkDown: ref('sparkDown'), sparkUp: ref('sparkUp'),
			sparkCaption: ref('sparkCaption'),
			linkWan: ref('linkWan'), linkConnections: ref('linkConnections'),
			fttrCard: ref('fttrCard'), fttrPill: ref('fttrPill'), fttrPillText: ref('fttrPillText'),
			fttrTxValue: ref('fttrTxValue'), fttrTxNum: ref('fttrTxNum'),
			fttrTemp: ref('fttrTemp'), fttrBias: ref('fttrBias'), fttrVcc: ref('fttrVcc'),
			fttrChip: ref('fttrChip'), fttrCountDot: ref('fttrCountDot'), fttrCount: ref('fttrCount'),
			linkFttrStatus: ref('linkFttrStatus'), linkFttrList: ref('linkFttrList'),
			wifiCard: ref('wifiCard'), wifiCount: ref('wifiCount'), radioList: ref('radioList'), linkWifi: ref('linkWifi'),
			clientsTotal: ref('clientsTotal'), phoneCount: ref('phoneCount'), computerCount: ref('computerCount'), otherCount: ref('otherCount'),
			meterPhone: ref('meterPhone'), meterComputer: ref('meterComputer'), meterOther: ref('meterOther'),
			linkClients: ref('linkClients'), clientsWired: ref('clientsWired'),
			cpuBar: ref('cpuBar'), cpuValue: ref('cpuValue'), memBar: ref('memBar'), memValue: ref('memValue'),
			tempBar: ref('tempBar'), socTempValue: ref('socTempValue'), linkSystem: ref('linkSystem'), uptime: ref('uptime')
		};

		refs.linkWan.href = L.url('admin/network/network');
		refs.linkConnections.href = L.url('admin/status/realtime/connections');
		refs.linkFttrStatus.href = L.url('admin/network/zte-fttr/overview');
		refs.linkFttrList.href = L.url('admin/network/zte-fttr/provision');
		refs.linkWifi.href = L.url('admin/network/wireless');
		refs.linkClients.href = L.url('admin/network/dhcp');
		refs.linkSystem.href = L.url('admin/system/system');

		var state = {
			data: initial.data,
			error: initial.error,
			lastUpdate: initial.data ? Date.now() : 0,
			busy: false,
			seq: 0,
			lastWan: null,
			samples: [],
			timer: null
		};

		function updateAlert() {
			if (!state.error) {
				refs.alert.style.display = 'none';
				refs.alert.textContent = '';
				return;
			}
			refs.alert.textContent = (state.data ? '无法读取实时状态：' : '无法读取 PON 状态：')
				+ state.error + (state.data ? '。当前显示的是上次读取的数据。' : '');
			refs.alert.style.display = '';
		}

		function updateClock() {
			if (!state.lastUpdate) {
				refs.updated.textContent = '尚未更新';
				return;
			}
			var seconds = Math.max(0, Math.floor((Date.now() - state.lastUpdate) / 1000));
			refs.updated.textContent = seconds === 0 ? '刚刚更新' : seconds + ' 秒前更新';
		}

		function renderUpstream(data) {
			var up = data.upstream || {};
			var present = !!up.present,
			    online = !!up.online,
			    los = !!up.rx_los,
			    ready = !!up.service_ready;
			var mode = modeLabel(up.mode);
			var stateCode = up.state_code || '';
			var chip = up.chip || '';
			var tone, pillText, headline, desc;

			if (!present) {
				tone = 'muted';
				pillText = '未检测到上联 PON';
				headline = '未检测到上联 PON 光模块';
				desc = '当前机型没有可用的上联 PON 状态数据；WAN、无线和系统摘要仍可查看。';
			} else if (online) {
				tone = 'good';
				pillText = '上联正常 · ' + (stateCode || 'O5');
				headline = '光纤主线工作正常';
				if (ready) {
					desc = up.ddm_valid
						? 'ONU 已注册到 ' + (stateCode || 'O5') + ' 运行态，收光、发光和模块温度正常；业务通道就绪。'
						: 'ONU 已注册到 ' + (stateCode || 'O5') + ' 运行态，业务通道就绪；此模块不支持 DDM，光功率和温度不可用。';
				} else {
					desc = 'ONU 已进入 ' + (stateCode || 'O5') + ' 运行态，但业务通道尚未就绪。';
				}
			} else if (los) {
				tone = 'danger';
				pillText = '上联无光 · ' + (stateCode || 'O1');
				headline = '上联光纤没有信号';
				desc = '未检测到上联收光（LOS）。检查光纤插头和线路后会自动重试注册。';
			} else {
				tone = 'danger';
				pillText = '上联未就绪 · ' + (stateCode || '未知');
				headline = '上联尚未注册';
				desc = 'ONU 当前为 ' + (up.state || stateCode || '未就绪') + '，尚未进入 O5 运行态；光模块在线时会自动重试注册。';
			}

			refs.hero.classList.toggle('pon-is-danger', present && !online);
			setPill(refs.heroPill, tone, pillText, refs.heroPillText);
			refs.heroMeta.textContent = present
				? [mode, chip, ready ? '服务就绪' : '服务未就绪'].filter(function(v) { return !!v; }).join(' · ')
				: 'PON 状态不可用';
			refs.headline.textContent = headline;
			refs.heroDesc.textContent = desc;

			refs.rx.textContent = fmtPower(up.rx_dbm);
			refs.rxValue.classList.toggle('pon-is-missing', !isNum(up.rx_dbm));
			refs.rxNote.textContent = present ? rxNote(up.rx_dbm, los, !!up.ddm_valid) : '无模块';

			refs.tx.textContent = fmtPower(up.tx_dbm);
			refs.txValue.classList.toggle('pon-is-missing', !isNum(up.tx_dbm));
			refs.txNote.textContent = chip || (present ? '模块未识别' : '无模块');

			refs.temp.textContent = fmtTemp(up.temp_c);
			refs.tempValue.classList.toggle('pon-is-missing', !isNum(up.temp_c));
			refs.tempNote.textContent = up.ddm_valid ? 'DDM 有效' : 'DDM 不可用';

			refs.bias.textContent = fmtBias(up.bias_ma);
			refs.biasValue.classList.toggle('pon-is-missing', !isNum(up.bias_ma));
			refs.biasNote.textContent = 'Vcc ' + (isNum(up.vcc_v) ? fmtVcc(up.vcc_v) + ' V' : '--');

			refs.oltSub.textContent = mode;
			refs.currentName.textContent = shortModel(data.board && data.board.model);
			refs.uplinkLink.classList.toggle('pon-danger', present && !online);
			refs.uplinkLink.classList.toggle('pon-muted', !present);
			refs.uplinkLabel.textContent = present ? mode + ' · ' + (stateCode || (online ? 'O5' : '—')) : 'PON 上联';
			refs.uplinkSub.textContent = online
				? linkSpeedLabel(up.mode)
				: (present ? (los ? '无信号' : '待注册') : '无模块');
			refs.topoLegend.classList.toggle('pon-danger', present && !online);
			refs.topoLegendDot.className = 'pon-dot'
				+ (online ? ' pon-dot-good' : (present ? ' pon-dot-danger' : ''));
			refs.topoLegendText.textContent = online
				? '链路正常'
				: (present ? '上联异常' : '上联不可用');
		}

		function renderFttr(data) {
			var f = data.fttr || {};
			var supported = !!f.supported;
			root.classList.toggle('pon-no-fttr', !supported);
			refs.topoFoot.textContent = '';
			replaceChildren(refs.topoFoot, buildTopoFoot(supported));
			if (!supported)
				return;

			var enabled = !!f.enabled,
			    calibrated = !!f.calibrated,
			    idOk = f.bob_id_ok !== false;
			var tone = 'good', pillText = '校准正常';
			if (!enabled) {
				tone = 'warn';
				pillText = '未启用';
			} else if (!calibrated) {
				tone = 'warn';
				pillText = '待校准';
			} else if (!idOk) {
				tone = 'warn';
				pillText = '芯片未识别';
			}
			setPill(refs.fttrPill, tone, pillText, refs.fttrPillText);

			refs.fttrTxNum.textContent = fmtPower(f.tx_dbm);
			refs.fttrTxValue.classList.toggle('pon-is-missing', enabled && !isNum(f.tx_dbm));
			refs.fttrTemp.textContent = fmtTemp(f.temp_c);
			refs.fttrBias.textContent = fmtBias(f.bias_ma);
			refs.fttrVcc.textContent = fmtVcc(f.vcc_v);
			refs.fttrChip.textContent = 'BOSA ' + (f.bob_chip || '未知');

			var count = isNum(f.online_count) ? f.online_count : 0;
			refs.fttrCountDot.className = 'pon-dot' + (enabled && count > 0 ? ' pon-dot-good' : '');
			refs.fttrCount.textContent = enabled ? '下挂 FTTR ' + count + ' 台' : 'FTTR 下行未启用';

			refs.downlinkLink.classList.toggle('pon-muted', !enabled);
			refs.downlinkSub.textContent = !enabled ? '已关闭' : (isNum(f.tx_dbm) ? fmtPower(f.tx_dbm) + ' dBm' : '--');
			refs.fttrNode.classList.toggle('pon-topo-idle', !enabled || count === 0);
			refs.fttrNodeSub.textContent = !enabled ? 'FTTR 已关闭' : (count > 0 ? count + ' 台在线' : '未接入从网关');
		}

		function renderWan(data) {
			var w = data.wan || {};
			var configured = !!w.configured, up = !!w.up;
			var label = protoLabel(w.proto);
			var tone = !configured ? 'muted' : (up ? 'good' : 'danger');
			var text = !configured ? 'WAN 未配置' : (up ? label + ' 已连接' : label + ' 未连接');

			setPill(refs.wanPill, tone, text, refs.wanPillText);
			refs.wanCard.classList.toggle('pon-is-offline', configured && !up);
			refs.wanCard.classList.toggle('pon-is-unconfigured', !configured);
			refs.wanIpv4.textContent = up && w.ipv4
				? w.ipv4 + (w.ipv4_mask != null ? ' / ' + w.ipv4_mask : '')
				: '--';
			refs.wanGw.textContent = up && w.gateway ? w.gateway : '--';
			refs.wanIpv6.textContent = up && w.ipv6 ? w.ipv6 : '--';
			refs.wanDns.textContent = up && Array.isArray(w.dns) && w.dns.length
				? w.dns.slice(0, 2).join(', ')
				: '--';

			var now = Date.now();
			if (!configured || !up) {
				state.lastWan = null;
				state.samples = [];
				setTraffic(refs.wanDown, '--');
				setTraffic(refs.wanUp, '--');
				refs.sparkCaption.textContent = !configured
					? '未配置 WAN，暂无流量'
					: label + ' 未连接，暂无流量';
				setSparkline(refs.sparkArea, refs.sparkDown, refs.sparkUp, state.samples);
				return;
			}

			var prev = state.lastWan;
			var down = null, upRate = null;
			var dev = String(w.device || '');
			var rx = Number(w.rx_bytes), tx = Number(w.tx_bytes);
			if (prev && prev.device === dev && now > prev.t && rx >= prev.rx && tx >= prev.tx) {
				down = (rx - prev.rx) * 8 / (now - prev.t) / 1000;
				upRate = (tx - prev.tx) * 8 / (now - prev.t) / 1000;
			} else if (!prev || prev.device !== dev || rx < prev.rx || tx < prev.tx) {
				state.samples = [];
			}
			state.lastWan = { device: dev, rx: rx, tx: tx, t: now };
			if (down !== null) {
				state.samples.push({ t: now, down: down, up: upRate });
				var cutoff = now - 120000;
				while (state.samples.length && state.samples[0].t < cutoff)
					state.samples.shift();
			}

			setTraffic(refs.wanDown, down === null ? '--' : fmtRate(down));
			setTraffic(refs.wanUp, upRate === null ? '--' : fmtRate(upRate));
			refs.sparkCaption.textContent = '最近 2 分钟流量';
			setSparkline(refs.sparkArea, refs.sparkDown, refs.sparkUp, state.samples);
		}

		function renderWireless(data) {
			var wr = data.wireless || {};
			var radios = Array.isArray(wr.radios) ? wr.radios : [];
			root.classList.toggle('pon-no-wireless', radios.length === 0);
			refs.wifiCount.textContent = radios.length + ' 个射频';
			replaceChildren(refs.radioList, radios.map(function(r) { return buildRadioRow(r); }));
		}

		function renderClients(data) {
			var c = data.clients || {};
			var total = Number(c.total) || 0;
			var cats = c.categories || {};
			var phone = Number(cats.phone) || 0;
			var computer = Number(cats.computer) || 0;
			var other = Number(cats.other) || 0;
			var wired = Number(c.wired) || 0;
			var wireless = Number(c.wireless) || 0;

			refs.clientsTotal.textContent = String(total);
			refs.phoneCount.textContent = String(phone);
			refs.computerCount.textContent = String(computer);
			refs.otherCount.textContent = String(other);
			refs.meterPhone.style.width = total ? clampPct(phone / total * 100) + '%' : '0';
			refs.meterComputer.style.width = total ? clampPct(computer / total * 100) + '%' : '0';
			refs.meterOther.style.width = total ? clampPct(other / total * 100) + '%' : '0';
			refs.clientsWired.textContent = '有线 ' + wired + ' · 无线 ' + wireless;
		}

		function renderSystem(data) {
			var s = data.system || {};
			var cpu = isNum(s.cpu_usage) ? clampPct(s.cpu_usage) : null;
			var mem = isNum(s.memory_used_pct) ? clampPct(s.memory_used_pct) : null;
			var temp = isNum(s.temp_c) ? clampPct(s.temp_c) : null;

			refs.cpuBar.style.width = (cpu === null ? 0 : cpu) + '%';
			refs.cpuValue.textContent = cpu === null ? '--' : Math.round(cpu) + '%';
			refs.memBar.style.width = (mem === null ? 0 : mem) + '%';
			refs.memValue.textContent = mem === null ? '--' : Math.round(mem) + '%';
			refs.tempBar.style.width = (temp === null ? 0 : temp) + '%';
			refs.socTempValue.textContent = temp === null ? '--' : Math.round(temp) + '°C';
			refs.uptime.textContent = fmtUptime(s.uptime);
		}

		function apply(data) {
			var board = data.board || {};
			var fttr = data.fttr || {};
			var mode = modeLabel(data.upstream && data.upstream.mode);
			var model = shortModel(board.model);
			var fttrText = fttr.supported ? ' / 下行 FTTR' : '';
			refs.sub.textContent = model + ' · ' + (data.upstream && data.upstream.present ? '上联 ' + mode : '未检测到上联 PON') + fttrText;
			refs.fwchip.textContent = board.version ? '固件 ' + board.version : '';
			refs.fwchip.style.display = board.version ? '' : 'none';

			renderUpstream(data);
			renderFttr(data);
			renderWan(data);
			renderWireless(data);
			renderClients(data);
			renderSystem(data);
		}

		function refresh() {
			if (state.busy)
				return Promise.resolve();
			state.busy = true;
			var seq = ++state.seq;
			return callStatus().then(function(data) {
				if (seq !== state.seq)
					return;
				if (!data || data.ok === false)
					throw new Error((data && data.error) || '返回数据为空');
				state.data = data;
				state.error = null;
				state.lastUpdate = Date.now();
				apply(data);
			}, function(err) {
				if (seq === state.seq)
					state.error = errText(err);
			}).catch(function(err) {
				if (seq === state.seq)
					state.error = errText(err);
			}).then(function() {
				if (seq === state.seq) {
					state.busy = false;
					updateAlert();
					updateClock();
				}
			});
		}

		refs.refresh.addEventListener('click', function() {
			refresh();
		});

		if (state.data)
			apply(state.data);
		updateAlert();
		updateClock();

		state.timer = setInterval(function() {
			if (!root.isConnected) {
				clearInterval(state.timer);
				return;
			}
			updateClock();
		}, 1000);

		poll.add(function() {
			return refresh();
		}, 5);

		return root;
	},

	handleSaveApply: null,
	handleSave: null,
	handleReset: null
});
