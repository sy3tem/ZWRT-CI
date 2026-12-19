'use strict';
'require view';
'require rpc';
'require poll';

var SVG_NS = 'http://www.w3.org/2000/svg';
var CSS_ID = 'zwrt-home-stylesheet-v200';
var THEME_STORAGE_KEY = 'zwrt_theme';

/* 鈹€鈹€ RPC Declarations 鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€ */

var callPonHome = rpc.declare({
	object: 'zte.pon',
	method: 'home',
	expect: { '': {} }
});

var callOtaCheck = rpc.declare({
	object: 'luci.zte-ota',
	method: 'check',
	params: [ 'force', 'background', 'channel' ],
	expect: { '': {} }
});

var callOtaDownload = rpc.declare({
	object: 'luci.zte-ota',
	method: 'download',
	params: [ 'background', 'source', 'keep_config' ],
	expect: { '': {} }
});

var callOtaVerify = rpc.declare({
	object: 'luci.zte-ota',
	method: 'verify',
	params: [ 'keep_config' ],
	expect: { '': {} }
});

var callOtaApply = rpc.declare({
	object: 'luci.zte-ota',
	method: 'apply',
	params: [ 'keep_config' ],
	expect: { '': {} }
});

var callOtaCancel = rpc.declare({
	object: 'luci.zte-ota',
	method: 'cancel',
	expect: { '': {} }
});

var callOtaSetMirror = rpc.declare({
	object: 'luci.zte-ota',
	method: 'config_set',
	params: [ 'mirror_mode' ],
	expect: { '': {} }
});

/* 鈹€鈹€ URL & Safe DOM Helpers (Safe DOM only) 鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€ */

function luciUrl(path) {
	if (typeof L !== 'undefined' && typeof L.url === 'function')
		return L.url(path);
	return '/cgi-bin/luci/' + String(path || '').replace(/^\/+/, '');
}

function staticResource(subpath) {
	if (typeof L !== 'undefined' && typeof L.resource === 'function')
		return L.resource(subpath);
	return '/luci-static/resources/' + String(subpath || '').replace(/^\/+/, '');
}

function homeCssUrl() {
	if (typeof L !== 'undefined' && L.env && typeof L.env.resource === 'string' && L.env.resource)
		return L.env.resource.replace(/\/resources\/?$/, '') + '/zte-home/home.css?v=201';
	return '/luci-static/zte-home/home.css?v=201';
}

function resolveDefault(promise, fallback) {
	if (typeof L !== 'undefined' && typeof L.resolveDefault === 'function')
		return L.resolveDefault(promise, fallback);
	return Promise.resolve(promise).catch(function() { return fallback; });
}

function el(tag, attrs, children) {
	var node = document.createElement(tag);
	if (attrs) {
		var keys = Object.keys(attrs);
		for (var i = 0; i < keys.length; i++) {
			var k = keys[i];
			var v = attrs[k];
			if (v == null || v === false)
				continue;
			if (k === 'className' || k === 'class')
				node.className = String(v);
			else if (k === 'text')
				node.textContent = String(v);
			else if (k === 'hidden')
				node.hidden = !!v;
			else if (k === 'disabled')
				node.disabled = !!v;
			else if (k === 'checked')
				node.checked = !!v;
			else if (k === 'style' && typeof v === 'object') {
				var sk = Object.keys(v);
				for (var s = 0; s < sk.length; s++)
					node.style[sk[s]] = v[sk[s]];
			} else if (k.indexOf('on') === 0 && typeof v === 'function')
				node.addEventListener(k.slice(2).toLowerCase(), v);
			else
				node.setAttribute(k, v === true ? '' : String(v));
		}
	}
	appendChildren(node, children);
	return node;
}

function svgEl(tag, attrs, children) {
	var node = document.createElementNS(SVG_NS, tag);
	if (attrs) {
		var keys = Object.keys(attrs);
		for (var i = 0; i < keys.length; i++) {
			var k = keys[i];
			var v = attrs[k];
			if (v == null || v === false)
				continue;
			if (k === 'text')
				node.textContent = String(v);
			else
				node.setAttribute(k, String(v));
		}
	}
	appendChildren(node, children);
	return node;
}

function appendChildren(parent, children) {
	if (children == null)
		return;
	if (!Array.isArray(children))
		children = [ children ];
	for (var i = 0; i < children.length; i++) {
		var c = children[i];
		if (c == null || c === false)
			continue;
		if (typeof c === 'string' || typeof c === 'number')
			parent.appendChild(document.createTextNode(String(c)));
		else
			parent.appendChild(c);
	}
}

function clearNode(node) {
	if (!node)
		return;
	while (node.firstChild)
		node.removeChild(node.firstChild);
}

function openDialog(dlg) {
	if (!dlg)
		return;
	if (typeof dlg.showModal === 'function') {
		if (!dlg.open) {
			try {
				dlg.showModal();
			} catch (e) {
				dlg.setAttribute('open', '');
				dlg.open = true;
			}
		}
	} else {
		dlg.setAttribute('open', '');
		dlg.open = true;
	}
}

function closeDialog(dlg) {
	if (!dlg)
		return;
	if (typeof dlg.close === 'function') {
		if (dlg.open)
			dlg.close();
	} else {
		dlg.removeAttribute('open');
		dlg.open = false;
	}
}

/* 鈹€鈹€ Static Vector Icons (1:1 from GPT ZWRT 2.0 Spec) 鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€ */

var ICON_SPEC = {
	grid: [
		['rect', { x: 3, y: 3, width: 7, height: 7, rx: 1.7 }],
		['rect', { x: 14, y: 3, width: 7, height: 7, rx: 1.7 }],
		['rect', { x: 3, y: 14, width: 7, height: 7, rx: 1.7 }],
		['rect', { x: 14, y: 14, width: 7, height: 7, rx: 1.7 }]
	],
	clients: [
		['rect', { x: 2, y: 4, width: 14, height: 12, rx: 2 }],
		['rect', { x: 15, y: 9, width: 7, height: 12, rx: 1.5, fill: 'var(--paper)' }],
		['path', { d: 'M6 20h6m-3-4v4m9.5-2h.1' }]
	],
	pon: [
		['rect', { x: 2, y: 12, width: 20, height: 8, rx: 2.5 }],
		['path', { d: 'M6 12 4 3m14 9 2-9M6 16h.1m3.5 0h.1m5.5 0h3' }]
	],
	onu: [
		['rect', { x: 2, y: 13.5, width: 20, height: 7, rx: 2 }],
		['path', { d: 'M5.6 17h.1m3.4 0h.1m5.8 0h3.2M5 5.8q7-6 14 0M8.2 9q3.8-3.4 7.6 0' }],
		['circle', { cx: 12, cy: 11, r: '.7', fill: 'currentColor', stroke: 'none' }]
	],
	bolt: [
		['path', { d: 'M14 2 4 13h7l-1 9 10-12h-7z' }]
	],
	mesh: [
		['circle', { cx: 12, cy: 12, r: 2.4 }],
		['path', { d: 'M7.5 7.5a6.4 6.4 0 0 0 0 9m9-9a6.4 6.4 0 0 1 0 9M4.8 4.8a10.2 10.2 0 0 0 0 14.4M19.2 4.8a10.2 10.2 0 0 1 0 14.4' }]
	],
	diag: [
		['path', { d: 'M20.5 7a6 6 0 0 1-7.4 7.6L6.6 21a2.6 2.6 0 0 1-3.7-3.6l6.5-6.5A6 6 0 0 1 17 3l-4 4 4 4z' }]
	],
	wifi: [
		['path', { d: 'M2 8a16 16 0 0 1 20 0M5.4 12a10.4 10.4 0 0 1 13.2 0M9 16a5 5 0 0 1 6 0' }],
		['circle', { cx: 12, cy: 19.5, r: '.8', fill: 'currentColor' }]
	],
	world: [
		['circle', { cx: 12, cy: 12, r: 9.5 }],
		['ellipse', { cx: 12, cy: 12, rx: 4.2, ry: 9.5 }],
		['path', { d: 'M3 12h18' }]
	],
	shield: [
		['path', { d: 'm12 2 8.5 3.5V11Q20 18 12 22 4 18 3.5 11V5.5Z' }]
	],
	store: [
		['path', { d: 'M4 11v8.5q0 1.5 1.5 1.5h13q1.5 0 1.5-1.5V11M2 9l3-6h14l3 6a3.4 3.4 0 0 1-6.7.5 3.4 3.4 0 0 1-6.6 0A3.4 3.4 0 0 1 2 9Z' }],
		['path', { d: 'M10 21v-5h4v5' }]
	],
	folder: [
		['path', { d: 'M2.3 6a2 2 0 0 1 2-2h5l2.8 3h7.6a2 2 0 0 1 2 2v9.3a2 2 0 0 1-2 2H4.3a2 2 0 0 1-2-2Z' }]
	],
	stats: [
		['path', { d: 'M4 20v-7m8 7V4m8 16V9', 'stroke-width': 2.3 }]
	],
	settings: [
		['circle', { cx: 12, cy: 12, r: 3.2 }],
		['path', { d: 'm9.6 4 .6-2h3.6l.6 2 2.3 1.3 2-.5 1.9 3.1-1.5 1.7v4.8l1.5 1.7-1.9 3.1-2-.5-2.3 1.3-.6 2h-3.6l-.6-2-2.3-1.3-2 .5-1.9-3.1 1.5-1.7V9.6L3.4 7.9l1.9-3.1 2 .5Z' }]
	],
	search: [
		['circle', { cx: 10.5, cy: 10.5, r: 7.4 }],
		['path', { d: 'm16 16 5 5' }]
	],
	moon: [
		['path', { d: 'M21 13A9.3 9.3 0 0 1 11 3a9.3 9.3 0 1 0 10 10Z' }]
	],
	sun: [
		['circle', { cx: 12, cy: 12, r: 4 }],
		['path', { d: 'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4M19 19l-1.4-1.4M5 19l1.4-1.4M19 5l-1.4 1.4' }]
	],
	maximize: [
		['path', { d: 'M3.5 9V3.5H9m6 0h5.5V9m0 6v5.5H15m-6 0H3.5V15' }]
	],
	minimize: [
		['path', { d: 'M3 9h6V3m6 0v6h6m0 6h-6v6m-6 0v-6H3' }]
	],
	menu: [
		['path', { d: 'M3 5h18M3 12h18M3 19h18' }]
	],
	right: [
		['path', { d: 'm9 5 7 7-7 7' }]
	],
	down: [
		['path', { d: 'm5 9 7 7 7-7' }]
	],
	x: [
		['path', { d: 'M5 5l14 14M19 5 5 19' }]
	],
	activity: [
		['path', { d: 'M1.5 12.5H6L10 3l4.5 18 3.5-8.5h4.5' }]
	],
	clock: [
		['circle', { cx: 12, cy: 12, r: 9 }],
		['path', { d: 'M12 7v5l3 2' }]
	],
	network: [
		['rect', { x: 8, y: 2, width: 8, height: 6, rx: 1.5 }],
		['rect', { x: 2, y: 15, width: 7, height: 6, rx: 1.5 }],
		['rect', { x: 15, y: 15, width: 7, height: 6, rx: 1.5 }],
		['path', { d: 'M12 8v3.5m-6.5 3V13q0-1.5 1.5-1.5h10q1.5 0 1.5 1.5v1.5' }]
	],
	cpu: [
		['rect', { x: 5, y: 5, width: 14, height: 14, rx: 2.5 }],
		['rect', { x: 9, y: 9, width: 6, height: 6, rx: 1 }],
		['path', { d: 'M9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3' }]
	],
	jack: [
		['path', { d: 'M2 5h20v13h-6v3H8v-3H2zM6 5v5m4-5v5m4-5v5m4-5v5' }]
	],
	dl: [
		['path', { d: 'M12 3v17m-7-7 7 7 7-7' }]
	],
	ul: [
		['path', { d: 'M12 21V4m-7 7 7-7 7 7' }]
	],
	download: [
		['path', { d: 'M12 3v12m-5-5 5 5 5-5M4 19h16' }]
	]
};

function makeIcon(key) {
	var spec = ICON_SPEC[key] || ICON_SPEC.grid;
	var svg = svgEl('svg', { 'class': 'ic', viewBox: '0 0 24 24', 'aria-hidden': 'true' });
	for (var i = 0; i < spec.length; i++)
		svg.appendChild(svgEl(spec[i][0], spec[i][1]));
	return svg;
}

/* 鈹€鈹€ Shared SVG Defs (ZWRT Logo + 3D Gateway Router + Metallic Gradients) 鈹€ */

function makeLinearGrad(id, attrs, stops) {
	var g = svgEl('linearGradient', Object.assign({ id: id }, attrs || {}));
	for (var i = 0; i < stops.length; i++) {
		var st = { 'stop-color': stops[i][1] };
		if (stops[i][0] != null)
			st.offset = stops[i][0];
		if (stops[i][2] != null)
			st['stop-opacity'] = stops[i][2];
		g.appendChild(svgEl('stop', st));
	}
	return g;
}

function makeRadialGrad(id, stops) {
	var g = svgEl('radialGradient', { id: id });
	for (var i = 0; i < stops.length; i++) {
		var st = { 'stop-color': stops[i][1] };
		if (stops[i][0] != null)
			st.offset = stops[i][0];
		if (stops[i][2] != null)
			st['stop-opacity'] = stops[i][2];
		g.appendChild(svgEl('stop', st));
	}
	return g;
}

function buildSvgDefs() {
	var vents = svgEl('g', { id: 'zwrt-vents', fill: '#74869c' });
	for (var i = 0; i < 19; i++) {
		vents.appendChild(svgEl('rect', {
			x: (170 + 2.4 * i).toFixed(1),
			y: (89 - 1.4 * i).toFixed(1),
			width: '1.35',
			height: '7',
			rx: '.7',
			fill: '#607791'
		}));
	}
	for (var j = 0; j < 24; j++) {
		vents.appendChild(svgEl('path', {
			d: 'M' + (83 + j * 5) + ' ' + (31 + 0.87 * j).toFixed(2) + 'l-7 3.5',
			stroke: '#96a6bb',
			'stroke-width': '1',
			opacity: '.64'
		}));
	}

	var leds = svgEl('g', { id: 'zwrt-leds', transform: 'matrix(1 .21 0 1 45 86)' });
	for (var k = 0; k < 6; k++) {
		leds.appendChild(svgEl('circle', { cx: k * 11, cy: 0, r: '3.2', fill: '#00ffc0', opacity: '.14' }));
		leds.appendChild(svgEl('circle', { cx: k * 11, cy: 0, r: '1.32', fill: '#6fffd4' }));
	}

	var defs = svgEl('defs', {}, [
		makeLinearGrad('zwrt-z1', { x2: '.9', y2: '.7' }, [
			[null, '#05b7ff'], ['.74', '#0065ff'], ['1', '#123ad6']
		]),
		makeLinearGrad('zwrt-z2', { x2: '.9', y2: '.2' }, [
			[null, '#1a4ddc'], ['1', '#009fff']
		]),
		svgEl('symbol', { id: 'zwrt-logo', viewBox: '0 0 38 38' }, [
			svgEl('path', { fill: 'url(#zwrt-z1)', d: 'M6 8Q6 4 10 4H33L29.5 11.5H14.5V16.5H27.5L24.2 23.5H14.5V34H8.5Q6 34 6 31.5Z' }),
			svgEl('path', { fill: 'url(#zwrt-z2)', d: 'M21.5 26.5H32.5L29.2 34H18.2Z' }),
			svgEl('path', { fill: '#defbff', opacity: '.28', d: 'M14.5 4H33L29.5 11.5H14.5Z' })
		]),
		makeRadialGrad('zwrt-sh', [
			[null, '#1a477f', '.45'], ['.65', '#467abb', '.18'], ['1', '#638cc9', '0']
		]),
		makeRadialGrad('zwrt-aura', [
			[null, '#168bff', '.6'], ['1', '#3099ff', '0']
		]),
		makeLinearGrad('zwrt-chrome', {}, [
			[null, '#8799b6'], ['.04', '#becbdc'], ['.13', '#edf3fa'], ['.33', '#bacadc'],
			['.53', '#fafcff'], ['.69', '#c0cbdb'], ['.9', '#eff2fa'], ['1', '#8fa1bb']
		]),
		makeLinearGrad('zwrt-pearl', { x1: '.1', y1: '0', x2: '.65', y2: '1' }, [
			[null, '#f8fdff'], ['.56', '#fff'], ['.95', '#e3ebf6'], ['1', '#c5d3e5']
		]),
		makeLinearGrad('zwrt-side', { x2: '.1', y2: '1' }, [
			[null, '#70819a'], ['.15', '#c4d0e2'], ['.35', '#a2b6d2'], ['1', '#7187ab']
		]),
		makeLinearGrad('zwrt-case', {}, [
			[null, '#a3b5cb'], ['.06', '#f7faff'], ['.62', '#d3dfee'], ['.68', '#fff'],
			['.72', '#c0cdde'], ['.96', '#8798b0'], ['1', '#c0cbda']
		]),
		makeLinearGrad('zwrt-ledFace', {}, [
			[null, '#546678'], ['.06', '#1a242f'], ['.55', '#253444'], ['.68', '#667b90'],
			['.72', '#1b2b3f'], ['1', '#293a53']
		]),
		makeLinearGrad('zwrt-lid', { x2: '.3', y2: '1' }, [
			[null, '#f2f6fb'], ['.64', '#fff'], ['1', '#e5edf8']
		]),
		svgEl('path', { id: 'zwrt-base', d: 'M21 66V54l66-26 132 23v15q0 4-8 9l-43 25q-9 5-25 2.4L29 78q-8-2-8-12Z' }),
		svgEl('path', { id: 'zwrt-topPlate', d: 'M27 51 79 27q7-3 18-1.5l113 19.8c10 1.8 12 6.5 4 11l-48 27q-8 4.5-22 2l-115-24c-10-2-10.5-6.5-2-10.3Z' }),
		svgEl('symbol', { id: 'zwrt-gateway', viewBox: '0 0 240 150' }, [
			svgEl('ellipse', { fill: 'url(#zwrt-sh)', cx: 120, cy: 99, rx: 118, ry: 39, opacity: '.83' }),
			svgEl('path', { fill: '#395673', opacity: '.38', d: 'm25 95 65-37 121 27v6l-50 33q-9 4-26 0Z' }),
			svgEl('use', { href: '#zwrt-base', transform: 'translate(0 21)', fill: 'url(#zwrt-side)', stroke: '#8393ae', 'stroke-width': '.5' }),
			svgEl('use', { href: '#zwrt-base', transform: 'translate(0 19)', fill: 'url(#zwrt-case)' }),
			svgEl('use', { href: '#zwrt-base', transform: 'translate(0 11)', fill: 'url(#zwrt-ledFace)' }),
			svgEl('use', { href: '#zwrt-base', transform: 'translate(0 10)', fill: '#13263d', opacity: '.36' }),
			svgEl('use', { href: '#zwrt-base', fill: 'url(#zwrt-case)', stroke: '#b5c4d9', 'stroke-width': '.75' }),
			svgEl('use', { href: '#zwrt-topPlate', fill: 'url(#zwrt-lid)', stroke: '#c7d5e7', 'stroke-width': '.95' }),
			svgEl('use', { href: '#zwrt-topPlate', transform: 'translate(3 1) scale(.975 .97)', fill: 'none', stroke: '#fff', 'stroke-width': '1.4' }),
			svgEl('g', { transform: 'matrix(1 .202 -1 .51 118 55)' }, [
				svgEl('text', {
					'text-anchor': 'middle',
					'font-family': 'Arial,sans-serif',
					'font-size': '11.5',
					'font-weight': '800',
					fill: '#8c9bb0',
					'letter-spacing': '.2',
					text: 'FerroOS'
				})
			]),
			vents,
			svgEl('path', { d: 'm28 77.5 116 24.6q13 3 23-2l47-28', fill: 'none', stroke: 'white', opacity: '.7', 'stroke-width': '.75' }),
			leds,
			svgEl('path', { d: 'm135 105 6 1.4', stroke: '#b0ebff', 'stroke-width': '1.6', 'stroke-linecap': 'round' }),
			svgEl('path', { d: 'M31 92 144 116q12 2 23-2l45-27', fill: 'none', stroke: '#fff', 'stroke-width': '1', opacity: '.7' })
		])
	]);

	return svgEl('svg', {
		'aria-hidden': 'true',
		width: '0',
		height: '0',
		style: 'position:absolute;overflow:hidden'
	}, [ defs ]);
}

/* 鈹€鈹€ Realistic Metallic Port SVGs (SC / 2.5G Gold / Chrome RJ45 / USB 3.0) 鈹€ */

function buildPortSvg(kind, isUp, isGold) {
	var svg = svgEl('svg', { viewBox: '0 0 64 48', 'aria-hidden': 'true' });
	svg.appendChild(svgEl('ellipse', {
		fill: 'url(#zwrt-sh)',
		cx: 32,
		cy: kind === 'usb' ? 38 : 42,
		rx: 32,
		ry: 5
	}));

	if (kind === 'pon') {
		appendChildren(svg, [
			svgEl('rect', { x: 11, y: 4, width: 42, height: 40, rx: 4, fill: '#00805f' }),
			svgEl('rect', { x: 13, y: 5, width: 38, height: 37, rx: 3, fill: '#0ec28c' }),
			svgEl('path', { d: 'M18 11H46V37H18Z', fill: '#05654f', stroke: '#76e9b5' }),
			svgEl('rect', { x: 22, y: 14, width: 20, height: 20, rx: 3, fill: '#063d37' }),
			svgEl('circle', { cx: 32, cy: 24, r: '7.5', fill: '#edf3fa', stroke: '#849da6' }),
			svgEl('circle', { cx: 32, cy: 24, r: '3.7', fill: '#172833' }),
			svgEl('circle', { cx: 32, cy: 24, r: '1.5', fill: '#8a9eae' })
		]);
		return svg;
	}

	if (kind === 'usb') {
		appendChildren(svg, [
			svgEl('rect', { x: 5, y: 10, width: 54, height: 28, rx: 4, fill: 'url(#zwrt-chrome)', stroke: '#929fb3' }),
			svgEl('rect', { x: 8, y: 13, width: 48, height: 22, rx: 2, fill: '#101d35' }),
			svgEl('rect', { x: 10, y: 16, width: 44, height: 9, rx: 1, fill: '#1479ee' }),
			svgEl('path', { d: 'M10 17h44', stroke: '#71c5ff', 'stroke-width': '1.8' })
		]);
		for (var u = 0; u < 4; u++) {
			svg.appendChild(svgEl('path', {
				d: 'M' + (17 + u * 9) + ' 24v-3',
				stroke: '#b0ddff',
				'stroke-width': '3'
			}));
		}
		return svg;
	}

	if (kind === 'sfp') {
		var sfpFrame = isUp ? '#0e9f6e' : '#8b97a8';
		var sfpFrameStroke = isUp ? '#087a54' : '#657184';
		var sfpCage = isUp ? '#0b3b34' : '#2a3442';
		var sfpHole = '#101a26';
		var sfpLed = isUp ? '#15df8b' : '#96a3b4';
		appendChildren(svg, [
			svgEl('rect', { x: 6, y: 7, width: 52, height: 34, rx: 3, fill: sfpFrame, stroke: sfpFrameStroke }),
			svgEl('rect', { x: 9, y: 10, width: 46, height: 28, rx: 2, fill: sfpCage }),
			svgEl('circle', { cx: 21, cy: 25, r: '5.4', fill: sfpHole, stroke: sfpFrame, 'stroke-width': '1.5' }),
			svgEl('circle', { cx: 43, cy: 25, r: '5.4', fill: sfpHole, stroke: sfpFrame, 'stroke-width': '1.5' }),
			svgEl('circle', { cx: 21, cy: 25, r: '2.1', fill: sfpFrame }),
			svgEl('circle', { cx: 43, cy: 25, r: '2.1', fill: sfpFrame }),
			svgEl('rect', { x: 27, y: 13, width: 10, height: 4, rx: 1, fill: sfpLed }),
			svgEl('rect', { x: 29, y: 33, width: 6, height: 2.4, rx: '.8', fill: sfpFrame })
		]);
		return svg;
	}

	var frame = isGold ? '#efad3b' : 'url(#zwrt-chrome)';
	var frameStroke = isGold ? '#c9871a' : '#919eb2';
	var innerFill = isGold ? '#ffce6c' : '#e3e8ee';
	var ledLeft = isUp ? '#15df8b' : '#96a3b4';
	var ledRight = isUp ? (isGold ? '#ff9000' : '#15df8b') : '#96a3b4';

	appendChildren(svg, [
		svgEl('rect', { x: 4, y: 6, width: 56, height: 36, rx: 4, fill: frame, stroke: frameStroke }),
		svgEl('rect', { x: 6, y: 8, width: 52, height: 32, rx: '2.2', fill: innerFill }),
		svgEl('path', { d: 'M13 12h38v18h-8v5h-5v3H26v-3h-5v-5h-8Z', fill: '#1c2736', stroke: '#5f6c7f', 'stroke-width': '1.6' }),
		svgEl('path', { d: 'M15 14h34v12H15Z', fill: '#0c1422' })
	]);
	for (var p = 0; p < 8; p++) {
		svg.appendChild(svgEl('rect', {
			x: 17 + p * 4,
			y: 14,
			width: 2,
			height: '7.5',
			rx: '.6',
			fill: '#deb777'
		}));
	}
	svg.appendChild(svgEl('rect', { x: 8, y: 34, width: 8, height: 4, rx: 1, fill: ledLeft, stroke: '#728774', 'stroke-width': '.65' }));
	svg.appendChild(svgEl('rect', { x: 48, y: 34, width: 8, height: 4, rx: 1, fill: ledRight }));
	return svg;
}

/* 鈹€鈹€ Smooth SVG Curves (Catmull-Rom Cubic Bezier, Safe DOM only) 鈹€鈹€鈹€鈹€鈹€鈹€ */

function buildCurveGroup(values, maxVal, gradId, color, mini, totalSlots) {
	var g = svgEl('g');
	if (!values || !values.length)
		return g;

	var safeMax = maxVal > 0 ? maxVal : 10;
	var slots = totalSlots && totalSlots >= values.length ? totalSlots : Math.max(values.length, 2);
	var stepX = 600 / (slots - 1);
	var startSlot = slots - values.length;

	var defs = svgEl('defs', {}, [
		makeLinearGrad(gradId, { x1: '0', y1: '0', x2: '0', y2: '1' }, [
			[null, color, '.27'],
			['1', color, '.015']
		])
	]);
	g.appendChild(defs);

	if (values.length === 1) {
		var y0 = Math.max(0, Math.min(140, 140 - 140 * Math.max(0, values[0]) / safeMax));
		if (!mini) {
			g.appendChild(svgEl('path', {
				d: 'M0 ' + y0.toFixed(2) + ' H600',
				stroke: color,
				'stroke-opacity': '.35',
				'stroke-dasharray': '5 5',
				fill: 'none',
				'stroke-width': '1.6',
				'vector-effect': 'non-scaling-stroke'
			}));
			g.appendChild(svgEl('circle', {
				cx: '596',
				cy: y0.toFixed(2),
				r: '3.5',
				fill: color
			}));
		} else {
			g.appendChild(svgEl('path', {
				d: 'M0 ' + y0.toFixed(2) + ' H600 V140 H0Z',
				fill: 'url(#' + gradId + ')'
			}));
			g.appendChild(svgEl('path', {
				d: 'M0 ' + y0.toFixed(2) + ' H600',
				stroke: color,
				fill: 'none',
				'stroke-width': '1.7',
				'vector-effect': 'non-scaling-stroke'
			}));
		}
		return g;
	}

	var xs = [];
	var ys = [];
	for (var i = 0; i < values.length; i++) {
		xs.push((startSlot + i) * stepX);
		var clamped = Math.max(0, Math.min(safeMax, Number(values[i]) || 0));
		ys.push(140 - 140 * clamped / safeMax);
	}

	var line = 'M' + xs[0].toFixed(2) + ' ' + ys[0].toFixed(2);
	for (var idx = 1; idx < ys.length; idx++) {
		var prev = (ys[idx] - ys[Math.max(0, idx - 2)]) / 6;
		var next = (ys[Math.min(idx + 1, ys.length - 1)] - ys[idx - 1]) / 6;
		var cx1 = xs[idx - 1] + stepX / 3;
		var cy1 = Math.max(0, Math.min(140, ys[idx - 1] + prev));
		var cx2 = xs[idx] - stepX / 3;
		var cy2 = Math.max(0, Math.min(140, ys[idx] - next));
		line += ' C' + cx1.toFixed(2) + ' ' + cy1.toFixed(2) + ' ' +
			cx2.toFixed(2) + ' ' + cy2.toFixed(2) + ' ' +
			xs[idx].toFixed(2) + ' ' + ys[idx].toFixed(2);
	}

	g.appendChild(svgEl('path', {
		d: line + ' V140 H' + xs[0].toFixed(2) + 'Z',
		fill: 'url(#' + gradId + ')'
	}));
	g.appendChild(svgEl('path', {
		d: line,
		stroke: color,
		fill: 'none',
		'stroke-width': mini ? '1.7' : '2.3',
		'vector-effect': 'non-scaling-stroke',
		'stroke-linecap': 'round',
		'stroke-linejoin': 'round'
	}));
	return g;
}

/* 鈹€鈹€ Formatting Helpers 鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€ */

function fmtSigned(num, digits) {
	if (num == null || !isFinite(Number(num)))
		return '--';
	var n = Number(num);
	var s = Math.abs(n).toFixed(digits);
	if (n < 0)
		return '\u2212' + s;
	if (n > 0)
		return '+' + s;
	return s;
}

function fmtBytes(bytes) {
	if (bytes == null || !isFinite(Number(bytes)))
		return '--';
	var v = Math.max(0, Number(bytes));
	if (v >= 1099511627776)
		return (v / 1099511627776).toFixed(2) + ' TB';
	if (v >= 1073741824)
		return (v / 1073741824).toFixed(1) + ' GB';
	if (v >= 1048576)
		return (v / 1048576).toFixed(1) + ' MB';
	if (v >= 1024)
		return (v / 1024).toFixed(1) + ' KB';
	return Math.round(v) + ' B';
}

function fmtSpeedBps(bps) {
	if (bps == null || !isFinite(Number(bps)))
		return '--';
	var v = Math.max(0, Number(bps));
	if (v >= 1e9)
		return (v / 1e9).toFixed(2) + ' Gbps';
	if (v >= 1e6)
		return (v / 1e6).toFixed(1) + ' Mbps';
	if (v >= 1e3)
		return (v / 1e3).toFixed(1) + ' Kbps';
	return Math.round(v) + ' bps';
}

function fmtByteRate(bytesPerSec) {
	if (bytesPerSec == null || !isFinite(Number(bytesPerSec)) || Number(bytesPerSec) <= 0)
		return '--';
	var v = Number(bytesPerSec);
	if (v >= 1048576)
		return (v / 1048576).toFixed(2) + ' MB/s';
	if (v >= 1024)
		return (v / 1024).toFixed(1) + ' KB/s';
	return Math.round(v) + ' B/s';
}

function fmtEta(sec) {
	if (sec == null || !isFinite(Number(sec)) || Number(sec) < 0)
		return '--';
	var s = Math.round(Number(sec));
	if (s < 60)
		return s + ' 绉?;
	var m = Math.floor(s / 60);
	var rem = s % 60;
	return m + ' 鍒?' + rem + ' 绉?;
}

function fmtUptime(sec) {
	if (sec == null || !isFinite(Number(sec)) || Number(sec) < 0)
		return '--';
	var s = Math.floor(Number(sec));
	var days = Math.floor(s / 86400);
	var hours = Math.floor((s % 86400) / 3600);
	var mins = Math.floor((s % 3600) / 60);
	if (days > 0)
		return '宸茶繍琛?' + days + ' 澶?' + hours + ' 灏忔椂';
	if (hours > 0)
		return '宸茶繍琛?' + hours + ' 灏忔椂 ' + mins + ' 鍒嗛挓';
	return '宸茶繍琛?' + mins + ' 鍒嗛挓';
}

function fmtPortSpeed(speedMbps, up) {
	if (!up)
		return '鏈繛鎺?;
	var sp = Number(speedMbps) || 0;
	if (sp >= 10000)
		return '10 Gbps';
	if (sp >= 2500)
		return '2.5 Gbps';
	if (sp >= 1000)
		return '1 Gbps';
	if (sp >= 100)
		return '100 Mbps';
	if (sp > 0)
		return sp + ' Mbps';
	return '宸茶繛鎺?;
}

function fmtPonModeLabel(mode) {
	var m = String(mode || '').trim();
	if (!m)
		return '鍏夊彛鎺ュ叆';
	var u = m.toUpperCase();
	if (u === 'XG-PON' || u === 'XGPON')
		return 'XG-PON 10G';
	if (u === 'XGS-PON' || u === 'XGSPON')
		return 'XGS-PON 10G';
	if (u === '10G-EPON' || u === '10GEPON')
		return '10G-EPON';
	return m;
}

function isPonStateOnline(pon) {
	if (!pon)
		return false;
	var st = String(pon.state || '').trim();
	return /^O5\b/i.test(st) || st === 'EPON_LINK_UP' || Number(pon.state_num) === 5 || pon.service_ready === true;
}

function shortPonState(pon) {
	var st = String((pon && pon.state) || '').trim();
	var m = st.match(/^(O[0-7])\b/i);
	if (m)
		return m[1].toUpperCase();
	if (st === 'EPON_LINK_UP')
		return '鍦ㄧ嚎';
	if (st === 'EPON_WAIT_LINK')
		return '绛夊緟娉ㄥ唽';
	if (pon && pon.state_num != null && Number(pon.state_num) >= 1 && Number(pon.state_num) <= 7)
		return 'O' + Number(pon.state_num);
	return st;
}

function shortPonCap(pon, ponRec) {
	var mode = String((pon && pon.mode) || '').toUpperCase();
	if (mode.indexOf('XG') >= 0 || mode.indexOf('10G') >= 0)
		return '10G';
	if (mode.indexOf('GPON') >= 0)
		return '2.5G';
	if (mode.indexOf('EPON') >= 0)
		return '1G';
	var rawCap = String((ponRec && ponRec.cap) || '10G').trim();
	return rawCap.split('/')[0] || '10G';
}

function fmtWifiMode(wifi) {
	var m = String((wifi && wifi.mode) || '').trim().toLowerCase();
	if ((wifi && wifi.woe_enabled === true) || m.indexOf('woe') >= 0 || m.indexOf('hw') >= 0)
		return 'Wi-Fi 7 路 纭欢鐩撮€?;
	if (m.indexOf('sw') >= 0 || m.indexOf('linux') >= 0)
		return 'Wi-Fi 7 路 鏍囧噯杞彂';
	return 'Wi-Fi 7';
}

function niceYMax(peakMbps) {
	var target = Math.max(Number(peakMbps) || 0, 1) * 1.15;
	var steps = [ 10, 20, 40, 80, 100, 200, 400, 800, 1000, 1600, 2000, 2400, 4000, 10000 ];
	for (var i = 0; i < steps.length; i++) {
		if (steps[i] >= target)
			return steps[i];
	}
	return Math.ceil(target / 1000) * 1000;
}

function formatAxisVal(v) {
	if (v >= 1000 && v % 1000 === 0)
		return (v / 1000) + 'k';
	return String(Math.round(v));
}

function fmtDateShort(iso) {
	if (!iso)
		return '--';
	var s = String(iso);
	var m = s.match(/^(\d{4}-\d{2}-\d{2})/);
	return m ? m[1] : s;
}

var CAT_COLOR = {
	0: '#94a3b8', 1: '#8b5cf6', 2: '#0ea5e9', 3: '#ec4899',
	4: '#f97316', 5: '#10b981', 6: '#3b82f6', 7: '#6366f1',
	8: '#14b8a6', 9: '#eab308', 10: '#a855f7', 11: '#ef4444', 12: '#64748b'
};

/* 鈹€鈹€ Navigation & Route Registry 鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€ */

var NAV_GROUPS = [
	{ title: '', items: [ 'home', 'clients' ] },
	{ title: '鍏夌尗绠＄悊', items: [ 'pon', 'multidial', 'accel', 'olt', 'mesh', 'meshd', 'diag' ] },
	{ title: '缃戠粶璁剧疆', items: [ 'wifi', 'wan', 'firewall' ] },
	{ title: '搴旂敤涓庣郴缁?, items: [ 'store', 'share', 'apps', 'os' ] }
];

var ROUTE_META = {
	home:     { title: '缃戠粶鎬昏',     icon: 'grid',     route: null,                      words: '棣栭〉 姒傝 鎬昏' },
	clients:  { title: '缁堢璁惧',     icon: 'clients',  route: null,                      modal: true, words: '鍦ㄧ嚎 瀹㈡埛绔?璁惧 DHCP 绉熺害' },
	pon:      { title: '鍏夌尗閰嶇疆',     icon: 'pon',      route: 'admin/ont/config',        words: 'SN LOID 璁よ瘉 鍏夊彛 XG-PON GPON EPON' },
	multidial:{ title: '澶氭嫧涓婄綉',     icon: 'world',    route: 'admin/ont/multidial',     words: '澶氭嫧 鍙屾嫧 澶氳处鍙?PPPoE 骞跺彂 涓诲' },
	accel:    { title: '纭欢鍔犻€?,     icon: 'bolt',     route: 'admin/ont/npu',           words: 'NPU SQM ZCAM PPU 鍔犻€?闃熷垪' },
	olt:      { title: '涓嬭仈鍏夊彛锛團TTR锛?, icon: 'pon', route: 'admin/ont/olt', words: 'FTTR 涓嬭仈鍏夊彛 Mini-OLT 浠庡厜鐚?鍏夌氦 鎷撴墤 鍏夎矾 鍑嗗叆 DDM' },
	mesh:     { title: '鍏ㄥ厜鏃犵紳婕父', icon: 'mesh',     route: 'admin/ont/roam',          words: '11k 11v usteer 婕父 MLD FTTR' },
	meshd:    { title: 'Mesh 缁勭綉',   icon: 'mesh',     route: 'admin/ont/mesh',          words: 'Mesh 缁勭綉 浠庣尗 涓嬭仈 鍏夌氦 FTTR 鑺傜偣 涓户 閰嶅' },
	diag:     { title: '璇婃柇缁存姢',     icon: 'diag',     route: 'admin/ont/diagnostics',   words: 'OMCI 鎶撳寘 璇婃柇 鏍″噯 澶囦唤' },
	wifi:     { title: 'Wi-Fi 7 鏃犵嚎', icon: 'wifi',     route: 'admin/network/wireless',  words: 'wifi MLO 鏃犵嚎璁剧疆 5G 2.4G' },
	wan:      { title: '鎺ュ彛涓庢嫧鍙?,   icon: 'world',    route: 'admin/network/network',   words: 'WAN 缃戝彛 涓婄綉 PPPoE LAN' },
	firewall: { title: '闃茬伀澧欎笌 IPTV',icon: 'shield',   route: 'admin/network/firewall',  words: 'NAT 闃茬伀澧?绔彛杞彂 IPTV' },
	iptv:     { title: 'IPTV 涓撶綉',    icon: 'network',  route: 'admin/network/zte-iptv',  words: '缁勬挱 鏈洪《鐩?涓撶綉 IPTV' },
	store:    { title: 'iStore 鍟嗗簵',  icon: 'store',    route: 'admin/store',             words: '鎻掍欢 鐢熸€?杞欢涓績 鍟嗗簵' },
	share:    { title: 'ksmbd 鏂囦欢鍏变韩', icon: 'folder',  route: 'admin/services/ksmbd',    words: 'SMB NAS 鏂囦欢澶?USB 鍏变韩' },
	apps:     { title: '搴旂敤娴侀噺缁熻', icon: 'stats',    route: 'admin/status/apps',       words: '娲昏穬搴旂敤 娴侀噺缁熻 DPI' },
	os:       { title: '绯荤粺涓庡浐浠?,   icon: 'settings', route: null,                      modal: true, words: '绯荤粺鍗囩骇 鐗堟湰 OTA 鍥轰欢 鍒锋満' },
	ota:      { title: '鍥轰欢鍦ㄧ嚎鍗囩骇', icon: 'download', route: null,                      ota: true, words: 'OTA 鍦ㄧ嚎鍗囩骇 鏇存柊 妫€鏌ョ増鏈? }
};

var DETAIL_FINDER_KEYS = [
	{ key: 'chain',    title: '鍏ㄥ厜閾捐矾璇︽儏', icon: 'network',  words: '鍏夎矾 缃戠粶鎷撴墤 閾捐矾' },
	{ key: 'hardware', title: '纭欢鐘舵€?,     icon: 'cpu',      words: 'CPU 澶勭悊鍣?鎬ц兘 璋冮 璐熻浇' },
	{ key: 'memory',   title: '鍐呭瓨鐘舵€?,     icon: 'cpu',      words: '鍐呭瓨 鍘嬬缉 缂撳瓨 鐗╃悊鍐呭瓨' },
	{ key: 'temp',     title: '璁惧娓╁害',     icon: 'activity', words: '娓╂帶 鏁ｇ儹 浼犳劅鍣?娓╁害' },
	{ key: 'ports',    title: '鐗╃悊鎺ュ彛',     icon: 'jack',     words: 'LAN USB PON 缃戝彛 閫熺巼' }
];

/* 鈹€鈹€ CSS & Theme Management 鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€ */

function ensureCss() {
	if (typeof document === 'undefined' || !document.head)
		return;
	if (!document.getElementById(CSS_ID)) {
		var link = document.createElement('link');
		link.id = CSS_ID;
		link.rel = 'stylesheet';
		link.href = homeCssUrl();
		document.head.appendChild(link);
	}
}

function enforceLightTheme() {
	if (typeof document !== 'undefined') {
		if (document.documentElement) {
			document.documentElement.classList.remove('dark');
			document.documentElement.classList.add('light');
			document.documentElement.setAttribute('data-darkmode', 'false');
		}
		if (document.body)
			document.body.setAttribute('theme', 'light');
	}
	try {
		if (typeof window !== 'undefined' && window.localStorage && window.localStorage.getItem(THEME_STORAGE_KEY) === 'dark')
			window.localStorage.removeItem(THEME_STORAGE_KEY);
	} catch (e) {}
}

function hasGlobalZwrtTheme() {
	/* ZWRT-CI: luci-theme-zwrt is always the outer shell for this view. */
	return true;
}

function normalizeVerBadge(raw) {
	var s = String(raw || '').trim().replace(/^v/i, '');
	if (!s || s === '--')
		return '';
	return 'v' + s;
}

function detectBrandVersion(homeData) {
	var otaVer = homeData && homeData.update_summary &&
		(homeData.update_summary.current_version ||
		 (homeData.update_summary.device && homeData.update_summary.device.current_version));
	if (otaVer)
		return normalizeVerBadge(otaVer);
	var devVer = homeData && homeData.device && homeData.device.version;
	if (devVer)
		return normalizeVerBadge(devVer);
	if (typeof document !== 'undefined') {
		var attr = (document.documentElement && document.documentElement.getAttribute('data-zwrt-version')) ||
			(document.body && document.body.getAttribute('data-zwrt-version')) || '';
		if (attr)
			return normalizeVerBadge(attr);
	}
	return '';
}

function readIconPack() {
	if (typeof fetch !== 'function')
		return Promise.resolve(null);
	return fetch(staticResource('zte-app-icons/apps.json'), { credentials: 'same-origin' })
		.then(function(r) { return r.ok ? r.json() : null; })
		.catch(function() { return null; });
}

function confirmedUpgrade(plan, snapshot) {
	return !!(plan && snapshot && snapshot.available === true && snapshot.phase === 'confirmed' &&
		plan.transaction_id && snapshot.transaction_id === plan.transaction_id &&
		plan.boot_id_before && snapshot.boot_id && snapshot.boot_id !== plan.boot_id_before &&
		plan.target_version && snapshot.current_version === plan.target_version &&
		plan.target_build_id && snapshot.build_id === plan.target_build_id);
}

return view.extend({
	load: function() {
		ensureCss();
		return Promise.all([
			resolveDefault(callPonHome(), null),
			readIconPack()
		]);
	},

	render: function(initial) {
		var self = this;
		ensureCss();

		var initHome = Array.isArray(initial) ? initial[0] : null;
		var icons = (Array.isArray(initial) && initial[1]) || {};
		var embeddedShell = hasGlobalZwrtTheme();

		if (typeof document !== 'undefined') {
			if (document.body) {
				document.body.classList.add('zwrt-home-active');
				if (embeddedShell)
					document.body.classList.add('zwrt-home-embedded');
			}
			if (document.documentElement) {
				document.documentElement.classList.add('zwrt-home-active');
				if (embeddedShell)
					document.documentElement.classList.add('zwrt-home-embedded');
			}
		}

		var state = {
			disposed: false,
			rangeSec: 60,
			probeIdx: 0,
			chartMax: 10,
			chartSlice: [],
			trafficRing: [],
			lastTrafficTsMs: null,
			cpu0Ring: [],
			cpu1Ring: [],
			home: null,
			homeOk: false,
			homeErr: '',
			lastPollTs: 0,
			appsData: null,
			appsList: [],
			appsPrevMap: null,
			appsPrevTs: 0,
			lastAppsSig: '',
			lastPortsSig: '',
			ota: null,
			otaAutoChecked: false,
			otaBusy: false,
			otaError: '',
			otaSource: 'auto',
			otaKeepConfig: true,
			otaFlashTimer: null,
			otaFlashing: false,
			finderSelected: 0,
			finderKeys: []
		};

		enforceLightTheme();

		/* 鈹€鈹€ Build Static Shell (1:1 GPT Layout, Safe DOM only) 鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€ */

		var refs = {};

		/* Sidebar */
		refs.navClose = el('button', {
			type: 'button',
			'class': 'btn icon',
			id: 'navClose',
			'aria-label': '鏀惰捣瀵艰埅'
		}, [ makeIcon('x') ]);

		var initBrandVer = detectBrandVersion(initHome);
		refs.brandVer = el('b', { 'class': initBrandVer ? '' : 'hide', text: initBrandVer });

		var brand = el('div', { 'class': 'brand row' }, [
			svgEl('svg', { 'class': 'logo', 'aria-hidden': 'true' }, [
				svgEl('use', { href: '#zwrt-logo' })
			]),
			el('strong', { text: 'FerroOS' }),
			refs.brandVer,
			refs.navClose
		]);

		refs.nav = el('nav', { id: 'nav' });
		refs.navClientsCount = el('small', { text: '--' });

		for (var gi = 0; gi < NAV_GROUPS.length; gi++) {
			var grp = NAV_GROUPS[gi];
			if (grp.title)
				refs.nav.appendChild(el('div', { 'class': 'group', text: grp.title }));
			for (var ii = 0; ii < grp.items.length; ii++) {
				var navKey = grp.items[ii];
				var meta = ROUTE_META[navKey];
				var navBtn = el('button', {
					type: 'button',
					'class': 'side-link' + (navKey === 'home' ? ' active' : ''),
					'aria-current': navKey === 'home' ? 'page' : null,
					'data-nav': navKey
				}, [
					makeIcon(meta.icon),
					meta.title,
					navKey === 'clients' ? refs.navClientsCount : null
				]);
				refs.nav.appendChild(navBtn);
			}
		}

		refs.devModelSide = el('b', { text: '--' });
		refs.devOsSide = el('small', { text: 'iStoreOS 25.12' });
		var deviceBtn = el('button', {
			type: 'button',
			'class': 'device row',
			'data-nav': 'os'
		}, [
			el('span', { 'class': 'mini-router' }, [
				svgEl('svg', { viewBox: '0 0 240 150', 'aria-hidden': 'true' }, [
					svgEl('use', { href: '#zwrt-gateway' })
				])
			]),
			el('span', {}, [ refs.devModelSide, refs.devOsSide ]),
			makeIcon('right')
		]);

		refs.sidebar = el('aside', { id: 'sidebar', 'aria-label': '涓诲鑸? }, [
			brand,
			refs.nav,
			el('div', { 'class': 'device-wrap' }, [ deviceBtn ])
		]);

		refs.veil = el('div', { id: 'veil' });

		/* Header Topbar */
		refs.menuBtn = el('button', {
			type: 'button',
			id: 'menu',
			'class': 'btn icon',
			'aria-label': '灞曞紑瀵艰埅',
			'aria-expanded': 'false',
			'aria-controls': 'sidebar'
		}, [ makeIcon('menu') ]);

		refs.statusText = el('span', { text: '杩炴帴涓€? });
		refs.statusWrap = el('span', { 'class': 'status' }, [
			el('i', { 'class': 'dot' }),
			refs.statusText
		]);
		refs.runtime = el('span', { 'class': 'runtime', text: '--' });

		refs.otaPillText = el('span', { text: '' });
		refs.otaPill = el('button', {
			type: 'button',
			id: 'otaPill',
			'class': 'btn ota-pill hide',
			'aria-label': '鏌ョ湅鍥轰欢鏇存柊'
		}, [
			el('i', { 'class': 'ota-pill-dot' }),
			refs.otaPillText
		]);

		refs.searchBtn = el('button', {
			type: 'button',
			'class': 'search row',
			id: 'search',
			'aria-label': '鎼滅储鍔熻兘鎴栬缃?
		}, [
			makeIcon('search'),
			el('span', { text: '鎼滅储鍔熻兘鎴栬缃? }),
			el('kbd', { text: '\u2318 K' })
		]);

		refs.fullBtn = el('button', {
			type: 'button',
			'class': 'btn icon',
			id: 'full',
			'aria-label': '鍏ㄥ睆',
			title: '鍏ㄥ睆'
		}, [ makeIcon('maximize') ]);
		if (typeof document !== 'undefined' && !document.fullscreenEnabled)
			refs.fullBtn.classList.add('hide');

		var topHeader = el('div', { 'class': 'top row', role: 'banner' }, [
			refs.menuBtn,
			el('h1', { text: '缃戠粶鎬昏' }),
			refs.statusWrap,
			refs.runtime,
			el('div', { 'class': 'tools row' }, [
				refs.otaPill,
				refs.searchBtn,
				refs.fullBtn
			])
		]);

		/* Card 1: Full-Optical Topology */
		refs.topoPonMode = el('span', { 'class': 'k', text: 'XG-PON 10G' });
		refs.topoPonRx = el('b', { text: '--' });
		refs.topoPonWay = el('em', { text: '--' });

		refs.topoNpuHit = el('b', { text: '--' });
		refs.topoNpuWay = el('em', { text: '纭欢鐩撮€? });

		refs.topoModel = el('span', { 'class': 'k', text: '--' });
		refs.topoClientsTotal = el('b', { text: '--' });

		refs.topoWired = el('b', { text: '--' });
		refs.topoWifiSub = el('span', { 'class': 'v', text: 'Wi-Fi 7' });
		refs.topoWireless = el('b', { text: '--' });

		var topologyCard = el('section', { 'class': 'card topology', 'aria-labelledby': 'topo-h' }, [
			el('div', { 'class': 'cap' }, [
				el('h2', { 'class': 'title', id: 'topo-h' }, [ makeIcon('network'), '鍏ㄥ厜閾捐矾' ]),
				el('div', { 'class': 'row' }, [
					el('button', { type: 'button', 'class': 'btn snapshot', 'data-detail': 'snapshot' }, [
						makeIcon('clock'), '鏁版嵁蹇収'
					]),
					el('span', { 'class': 'sep' }),
					el('button', { type: 'button', 'class': 'btn more', 'data-detail': 'chain' }, [
						'閾捐矾璇︽儏', makeIcon('right')
					])
				])
			]),
			el('div', { 'class': 'network' }, [
				el('button', { type: 'button', 'class': 'node', 'data-detail': 'pon' }, [
					el('span', { 'class': 'tile' }, [ makeIcon('world') ]),
					refs.topoPonMode,
					el('span', { 'class': 'v' }, [ '鏀跺厜 ', refs.topoPonRx, ' dBm' ]),
					el('span', { 'class': 'way', 'aria-hidden': 'true' }, [ refs.topoPonWay ])
				]),
				el('button', { type: 'button', 'class': 'node', 'data-detail': 'accel' }, [
					el('span', { 'class': 'tile' }, [ makeIcon('cpu') ]),
					el('span', { 'class': 'k', text: '纭欢鍔犻€? }),
					el('span', { 'class': 'v' }, [ '纭欢杩炴帴鍗犳瘮 ', refs.topoNpuHit ]),
					el('span', { 'class': 'way', 'aria-hidden': 'true' }, [ refs.topoNpuWay ])
				]),
				el('button', { type: 'button', 'class': 'node gateway', 'data-detail': 'gateway' }, [
					el('span', { 'class': 'tile' }, [ makeIcon('onu') ]),
					refs.topoModel,
					el('span', { 'class': 'v' }, [ '鍦ㄧ嚎缁堢 ', refs.topoClientsTotal, ' 鍙? ])
				]),
				el('div', { 'class': 'exits' }, [
					svgEl('svg', {
						'class': 'fork',
						viewBox: '0 0 160 120',
						preserveAspectRatio: 'none',
						'aria-hidden': 'true'
					}, [
						svgEl('path', { d: 'M0 26H160 M51 26C91 26 78 94 117 94H160' })
					]),
					el('button', { type: 'button', 'class': 'endpoint', 'data-detail': 'ports' }, [
						el('span', { 'class': 'tile' }, [ makeIcon('jack') ]),
						el('span', {}, [
							el('span', { 'class': 'k', text: '鏈夌嚎缁堢' }),
							el('span', { 'class': 'v', text: '2.5G / 1G LAN' })
						]),
						el('span', { 'class': 'amount' }, [ refs.topoWired, ' 鍙? ])
					]),
					el('button', { type: 'button', 'class': 'endpoint', 'data-detail': 'wifi' }, [
						el('span', { 'class': 'tile' }, [ makeIcon('wifi') ]),
						el('span', {}, [
							el('span', { 'class': 'k', text: '鏃犵嚎缁堢' }),
							refs.topoWifiSub
						]),
						el('span', { 'class': 'amount' }, [ refs.topoWireless, ' 鍙? ])
					])
				])
			])
		]);

		/* Card 2: Network Traffic */
		refs.periodLabel = el('span', { text: '杩?60 绉? });
		refs.periodBtn = el('button', {
			type: 'button',
			'class': 'btn hours',
			id: 'period',
			'aria-expanded': 'false',
			'aria-controls': 'options'
		}, [ refs.periodLabel, makeIcon('down') ]);

		refs.rangeOptionBtns = [ 15, 30, 60 ].map(function(sec) {
			return el('button', {
				type: 'button',
				'data-count': String(sec),
				'aria-pressed': sec === 60 ? 'true' : 'false',
				text: '杩?' + sec + ' 绉?
			});
		});
		refs.optionsMenu = el('div', { id: 'options', 'class': 'range-options', hidden: true }, refs.rangeOptionBtns);

		refs.dlTotal = el('span', { 'class': 'total', text: '绱 --' });
		refs.dlRate = el('strong', { text: '0.0' });
		refs.ulTotal = el('span', { 'class': 'total', text: '绱 --' });
		refs.ulRate = el('strong', { text: '0.0' });
		refs.rttVal = el('strong', { text: '--' });

		refs.yticks = el('div', { 'class': 'yticks' });
		refs.xticks = el('div', { 'class': 'xticks' });
		refs.plot = svgEl('svg', {
			id: 'plot',
			viewBox: '0 0 600 140',
			preserveAspectRatio: 'none',
			'aria-hidden': 'true'
		});
		refs.probeDotDl = el('i', { style: { background: 'var(--chart)' } });
		refs.probeDotUl = el('i', { style: { background: 'var(--chart-up)' } });
		refs.probeTime = el('div', { text: '' });
		refs.probeDl = el('div', { text: '' });
		refs.probeUl = el('div', { text: '' });
		refs.probeBox = el('div', { 'aria-live': 'polite' }, [ refs.probeTime, refs.probeDl, refs.probeUl ]);
		refs.probe = el('div', { id: 'probe', hidden: true }, [
			refs.probeDotDl,
			refs.probeDotUl,
			refs.probeBox
		]);
		refs.fig = el('div', {
			'class': 'fig',
			tabindex: '0',
			role: 'group',
			'aria-label': '瀹炴椂缃戠粶閫熺巼鏇茬嚎锛屼娇鐢ㄥ乏鍙虫柟鍚戦敭鏌ョ湅閲囨牱鐐癸紝鍗曚綅 Mbps'
		}, [
			refs.yticks,
			refs.xticks,
			refs.plot,
			refs.probe
		]);

		var trafficCard = el('section', { 'class': 'card traffic', 'aria-labelledby': 'traffic-h' }, [
			el('div', { 'class': 'cap' }, [
				el('h2', { 'class': 'title', id: 'traffic-h' }, [ makeIcon('activity'), '缃戠粶娴侀噺' ]),
				el('div', { 'class': 'range' }, [ refs.periodBtn, refs.optionsMenu ])
			]),
			el('div', { 'class': 'summary' }, [
				el('div', { 'class': 'speed' }, [
					el('div', { 'class': 'row' }, [
						el('span', { 'class': 'arrow' }, [ makeIcon('dl') ]),
						'涓嬭閫熺巼',
						refs.dlTotal
					]),
					refs.dlRate,
					el('span', { 'class': 'unit', text: 'Mbps' })
				]),
				el('div', { 'class': 'speed up' }, [
					el('div', { 'class': 'row' }, [
						el('span', { 'class': 'arrow' }, [ makeIcon('ul') ]),
						'涓婅閫熺巼',
						refs.ulTotal
					]),
					refs.ulRate,
					el('span', { 'class': 'unit', text: 'Mbps' })
				]),
				el('div', { 'class': 'speed ping' }, [
					el('div', { 'class': 'row' }, [
						el('span', { 'class': 'arrow' }, [ makeIcon('clock') ]),
						'閾捐矾寤惰繜'
					]),
					refs.rttVal,
					el('span', { 'class': 'unit', text: 'ms' })
				])
			]),
			refs.fig
		]);

		/* Card 3: Hardware Status */
		refs.cpu0Mhz = el('span', { text: '-- MHz' });
		refs.spark0 = svgEl('svg', { id: 'spark0', viewBox: '0 0 600 140', preserveAspectRatio: 'none', 'aria-hidden': 'true' });
		refs.cpu0Pct = el('strong', { text: '--' });
		refs.cpu0Row = el('button', { type: 'button', 'class': 'srow', 'data-detail': 'hardware' }, [
			el('b', { text: 'CPU 0' }),
			refs.cpu0Mhz,
			refs.spark0,
			refs.cpu0Pct
		]);

		refs.cpu1Mhz = el('span', { text: '-- MHz' });
		refs.spark1 = svgEl('svg', { id: 'spark1', viewBox: '0 0 600 140', preserveAspectRatio: 'none', 'aria-hidden': 'true' });
		refs.cpu1Pct = el('strong', { text: '--' });
		refs.cpu1Row = el('button', { type: 'button', 'class': 'srow', 'data-detail': 'hardware' }, [
			el('b', { text: 'CPU 1' }),
			refs.cpu1Mhz,
			refs.spark1,
			refs.cpu1Pct
		]);

		refs.memSpan = el('span', { text: '-- / -- MiB' });
		refs.memTicks = el('i', { 'class': 'ticks', id: 'memTicks' });
		refs.memPct = el('strong', { text: '--' });
		refs.memRow = el('button', { type: 'button', 'class': 'srow memory', 'data-detail': 'memory' }, [
			el('b', { text: '鍐呭瓨' }),
			refs.memSpan,
			refs.memTicks,
			refs.memPct
		]);

		function makeTempCell(label) {
			var numNode = document.createTextNode('--');
			var strong = el('strong', {}, [ numNode, el('small', { text: '掳C' }) ]);
			var wrap = el('span', {}, [ strong, label ]);
			return { wrap: wrap, num: numNode };
		}
		var tSoc = makeTempCell('SoC 涓绘帶');
		var tW5 = makeTempCell('5 GHz');
		var tW24 = makeTempCell('2.4 GHz');
		var tOpt = makeTempCell('鍏夋ā鍧?);
		refs.tempSoc = tSoc.num;
		refs.tempW5 = tW5.num;
		refs.tempW24 = tW24.num;
		refs.tempOpt = tOpt.num;

		var systemCard = el('section', { 'class': 'card system', 'aria-labelledby': 'cpu-h' }, [
			el('div', { 'class': 'cap' }, [
				el('h2', { 'class': 'title', id: 'cpu-h' }, [ makeIcon('cpu'), '纭欢鐘舵€? ]),
				el('button', { type: 'button', 'class': 'btn more', 'data-detail': 'hardware' }, [
					'鏌ョ湅璇︽儏', makeIcon('right')
				])
			]),
			refs.cpu0Row,
			refs.cpu1Row,
			refs.memRow,
			el('button', { type: 'button', 'class': 'thermal', 'data-detail': 'temp' }, [
				tSoc.wrap,
				tW5.wrap,
				tW24.wrap,
				tOpt.wrap
			])
		]);

		/* Card 4: Physical Ports */
		refs.portsCountText = document.createTextNode('-- 涓綉缁滃彛宸茶繛鎺?);
		refs.portsGrid = el('div', { 'class': 'ports', id: 'ports' });
		var chassisCard = el('section', { 'class': 'card chassis', 'aria-labelledby': 'jacks-h' }, [
			el('div', { 'class': 'cap' }, [
				el('h2', { 'class': 'title', id: 'jacks-h' }, [ makeIcon('jack'), '鐗╃悊鎺ュ彛' ]),
				el('button', { type: 'button', 'class': 'btn more', 'data-detail': 'ports' }, [
					refs.portsCountText, makeIcon('right')
				])
			]),
			refs.portsGrid
		]);

		/* Card 5: Active Apps */
		refs.appsGrid = el('div', { 'class': 'apps', id: 'apps' }, [
			el('div', { 'class': 'apps-empty', text: '姝ｅ湪璇诲彇娲昏穬搴旂敤鈥? })
		]);
		var servicesCard = el('section', { 'class': 'card services', 'aria-labelledby': 'apps-h' }, [
			el('div', { 'class': 'cap' }, [
				el('h2', { 'class': 'title', id: 'apps-h' }, [ makeIcon('grid'), '娲昏穬搴旂敤' ]),
				el('button', { type: 'button', 'class': 'btn more', 'data-nav': 'apps' }, [
					'鍏ㄩ儴搴旂敤', makeIcon('right')
				])
			]),
			refs.appsGrid
		]);

		refs.mainEl = el('main', {}, [
			el('div', { 'class': 'wrap' }, [
				topHeader,
				el('div', { 'class': 'grid' }, [ topologyCard, trafficCard, systemCard, chassisCard, servicesCard ])
			])
		]);

		/* Dialog 1: Detail Modal */
		refs.detailIcon = el('span', { 'class': 'dialog-ico', id: 'detailIcon' });
		refs.detailTitle = el('h2', { id: 'detail-h', text: '' });
		refs.detailBody = el('div', { 'class': 'dialog-body' });
		refs.detailDialog = el('dialog', { id: 'detail', 'aria-labelledby': 'detail-h' }, [
			el('div', { 'class': 'row dialog-top' }, [
				refs.detailIcon,
				refs.detailTitle,
				el('button', {
					type: 'button',
					'class': 'icon btn',
					'aria-label': '鍏抽棴',
					'data-dismiss': '1'
				}, [ makeIcon('x') ])
			]),
			refs.detailBody
		]);

		/* Dialog 2: Command Finder (Cmd/Ctrl + K) */
		refs.queryInput = el('input', {
			type: 'search',
			id: 'query',
			placeholder: '鎼滅储鍔熻兘銆佹帴鍙ｆ垨搴旂敤鈥?,
			'aria-label': '鎼滅储',
			autocomplete: 'off'
		});
		refs.hits = el('div', { id: 'hits' });
		refs.finderDialog = el('dialog', { id: 'finder', 'aria-label': '鍔熻兘鎼滅储' }, [
			el('div', { 'class': 'row dialog-top' }, [
				makeIcon('search'),
				refs.queryInput,
				el('button', {
					type: 'button',
					'class': 'icon btn',
					'aria-label': '鍏抽棴鎼滅储',
					'data-dismiss': '1'
				}, [ makeIcon('x') ])
			]),
			refs.hits
		]);

		/* Dialog 3: One-Click OTA Upgrade Modal */
		refs.otaBody = el('div', { 'class': 'dialog-body' });
		refs.otaCloseBtn = el('button', {
			type: 'button',
			'class': 'icon btn',
			'aria-label': '鍏抽棴鍥轰欢鏇存柊',
			'data-dismiss': '1'
		}, [ makeIcon('x') ]);
		refs.otaDialog = el('dialog', { id: 'otaDialog', 'aria-labelledby': 'ota-h' }, [
			el('div', { 'class': 'row dialog-top' }, [
				el('span', { 'class': 'dialog-ico' }, [ makeIcon('download') ]),
				el('h2', { id: 'ota-h', text: '绯荤粺鍥轰欢鏇存柊' }),
				refs.otaCloseBtn
			]),
			refs.otaBody
		]);

		var rootChildren = [ buildSvgDefs() ];
		if (!embeddedShell) {
			rootChildren.push(refs.sidebar);
			rootChildren.push(refs.veil);
		}
		rootChildren.push(refs.mainEl);
		rootChildren.push(refs.detailDialog);
		rootChildren.push(refs.finderDialog);
		rootChildren.push(refs.otaDialog);

		var root = el('div', {
			id: 'zwrt-home-root',
			'class': embeddedShell ? 'zwrt-home zwrt-home-embedded' : 'zwrt-home'
		}, rootChildren);

		/* 鈹€鈹€ Chart Rendering & Interactive Pointer Probe 鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€ */

		function getRangeSlots(sec) {
			return Math.max(2, Math.round(sec / 2) + 1);
		}

		function renderTrafficChart() {
			var sec = state.rangeSec;
			var slots = getRangeSlots(sec);
			var slice = state.trafficRing.slice(-slots);
			state.chartSlice = slice;

			var peak = 0;
			for (var i = 0; i < slice.length; i++) {
				if (slice[i].dl > peak)
					peak = slice[i].dl;
				if (slice[i].ul > peak)
					peak = slice[i].ul;
			}
			var maxVal = niceYMax(peak);
			state.chartMax = maxVal;

			/* Y ticks */
			clearNode(refs.yticks);
			for (var yi = 0; yi < 5; yi++) {
				var yv = maxVal - yi * (maxVal / 4);
				refs.yticks.appendChild(el('span', {
					style: { top: (yi * 25) + '%' },
					text: formatAxisVal(yv)
				}));
			}

			/* X ticks */
			clearNode(refs.xticks);
			var xSteps = sec === 15 ? 5 : 6;
			for (var xi = 0; xi <= xSteps; xi++) {
				var xLabel = xi === xSteps ? '鐜板湪' : Math.round(sec - xi * (sec / xSteps)) + 's';
				refs.xticks.appendChild(el('span', {
					style: { left: (xi * 100 / xSteps).toFixed(4) + '%' },
					text: xLabel
				}));
			}

			/* Gridlines + Curves */
			clearNode(refs.plot);
			for (var gi = 0; gi < 5; gi++) {
				refs.plot.appendChild(svgEl('path', {
					d: 'M0 ' + (gi * 35) + 'H600',
					stroke: 'var(--border)',
					'stroke-dasharray': gi === 4 ? 'none' : '4 4',
					'vector-effect': 'non-scaling-stroke'
				}));
			}

			if (slice.length > 0) {
				var dlVals = slice.map(function(p) { return p.dl; });
				var ulVals = slice.map(function(p) { return p.ul; });
				refs.plot.appendChild(buildCurveGroup(dlVals, maxVal, 'zwrt-grad-dl', 'var(--chart)', false, slots));
				refs.plot.appendChild(buildCurveGroup(ulVals, maxVal, 'zwrt-grad-ul', 'var(--chart-up)', false, slots));
			}
		}

		function showProbeAtSlot(slotIdx) {
			var slots = getRangeSlots(state.rangeSec);
			var slice = state.chartSlice;
			if (!slice.length) {
				refs.probe.hidden = true;
				return;
			}
			var startSlot = slots - slice.length;
			var clampedSlot = Math.max(startSlot, Math.min(slots - 1, slotIdx));
			state.probeIdx = clampedSlot;

			var pt = slice[clampedSlot - startSlot];
			if (!pt) {
				refs.probe.hidden = true;
				return;
			}

			var frac = slots > 1 ? (clampedSlot / (slots - 1)) : 1;
			var secAgo = Math.round((slots - 1 - clampedSlot) * 2);

			refs.probe.hidden = false;
			refs.probe.style.left = (frac * 100).toFixed(3) + '%';
			refs.probe.classList.toggle('reverse', frac > 0.5);

			var dlPct = Math.max(0, Math.min(100, 100 - (pt.dl / state.chartMax) * 100));
			var ulPct = Math.max(0, Math.min(100, 100 - (pt.ul / state.chartMax) * 100));
			refs.probeDotDl.style.top = dlPct.toFixed(2) + '%';
			refs.probeDotUl.style.top = ulPct.toFixed(2) + '%';

			refs.probeTime.textContent = secAgo === 0 ? '鐜板湪' : (secAgo + ' 绉掑墠');
			refs.probeDl.textContent = '\u2193 ' + pt.dl.toFixed(1) + ' Mbps';
			refs.probeUl.textContent = '\u2191 ' + pt.ul.toFixed(1) + ' Mbps';
		}

		function renderCpuSparklines() {
			var c0 = state.cpu0Ring;
			var c1 = state.cpu1Ring;
			var max0 = 12;
			var max1 = 12;
			for (var i = 0; i < c0.length; i++)
				if (c0[i] * 1.25 > max0) max0 = Math.min(100, c0[i] * 1.25);
			for (var j = 0; j < c1.length; j++)
				if (c1[j] * 1.25 > max1) max1 = Math.min(100, c1[j] * 1.25);

			clearNode(refs.spark0);
			if (c0.length)
				refs.spark0.appendChild(buildCurveGroup(c0, max0, 'zwrt-spark0', 'var(--chart)', true, c0.length));
			clearNode(refs.spark1);
			if (c1.length)
				refs.spark1.appendChild(buildCurveGroup(c1, max1, 'zwrt-spark1', 'var(--chart-up)', true, c1.length));
		}

		/* 鈹€鈹€ Normalize & Render Ports (7 Physical Slots) 鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€ */

		function getNormalizedPorts(d) {
			var rawPorts = Array.isArray(d && d.ports) ? d.ports : [];
			var byName = {};
			for (var i = 0; i < rawPorts.length; i++) {
				var p = rawPorts[i];
				if (p && p.name)
					byName[String(p.name).toLowerCase()] = p;
			}
			var pon = (d && d.pon) || {};
			var usb = (d && d.usb) || (d && d.ports && !Array.isArray(d.ports) ? d.ports.usb : null) || {};
			var npu = (d && d.npu) || {};
			var hasSfp = !!npu.sfp_combo;
			var sfpActive = hasSfp && !!npu.sfp_active;
			var sfpPresent = hasSfp && !!npu.sfp_present;

			var ponRec = byName.pon || rawPorts[0] || {};
			var ponUp = ponRec.up === true || isPonStateOnline(pon);
			var ponCap = shortPonCap(pon, ponRec);
			var ponStateShort = shortPonState(pon) || (ponUp ? '鍦ㄧ嚎' : '绂荤嚎');
			var ponSub = ponUp ? (ponCap + ' \u00b7 ' + ponStateShort) : '鏈繛鎺?;

			var list = [
				{
					idx: 0,
					key: 'pon',
					label: 'PON',
					kind: 'pon',
					up: ponUp,
					isGold: false,
					sub: ponSub,
					cap: ponCap,
					speed: ponRec.speed || (ponUp ? 10000 : 0),
					duplex: ponRec.duplex || (ponUp ? 'full' : ''),
					rx_bps: ponRec.rx_bps,
					tx_bps: ponRec.tx_bps,
					rx_bytes: ponRec.rx_bytes,
					tx_bytes: ponRec.tx_bytes,
					route: 'pon'
				}
			];

			/*
			 * LAN1 is a 2.5G Combo jack shared between the RTL8221B RJ45 PHY
			 * and the SFP cage through the SGM7300AN mux. When the kernel
			 * reports sfp_combo, surface the cage as its own port card and
			 * mark whichever side is currently muxed away as "澶嶇敤涓?.
			 */
			var l1Rec = byName.lan1 || rawPorts[1] || {};
			var l1Up = l1Rec.up === true;
			var l1Sp = Number(l1Rec.speed) || 0;
			if (hasSfp) {
				var sfpUp = sfpActive && l1Up;
				var sfpSub = sfpActive ? fmtPortSpeed(l1Sp, sfpUp) :
					(l1Up ? '澶嶇敤涓? : (sfpPresent ? '宸叉彃鍏? : '鏈繛鎺?));
				list.push({
					idx: list.length,
					key: 'sfp',
					label: 'SFP',
					kind: 'sfp',
					up: sfpUp,
					isGold: false,
					sub: sfpSub,
					cap: '2.5G Combo',
					speed: sfpUp ? l1Sp : 0,
					duplex: sfpUp ? 'full' : '',
					rx_bps: sfpUp ? l1Rec.rx_bps : 0,
					tx_bps: sfpUp ? l1Rec.tx_bps : 0,
					rx_bytes: sfpUp ? l1Rec.rx_bytes : 0,
					tx_bytes: sfpUp ? l1Rec.tx_bytes : 0,
					route: 'wan'
				});
			}

			for (var n = 1; n <= 5; n++) {
				var nm = 'lan' + n;
				var rec = byName[nm] || rawPorts[n] || {};
				var isUp = rec.up === true;
				var sp = Number(rec.speed) || 0;
				var cap = rec.cap || (n === 1 ? '2.5G' : '1G');
				if (n === 1 && hasSfp)
					cap = '2.5G Combo';
				var isGold = n === 1 && (String(cap).indexOf('2.5') >= 0 || sp >= 2500);
				var lanItem = {
					idx: list.length,
					key: nm,
					label: 'LAN ' + n,
					kind: 'rj45',
					up: isUp,
					isGold: isGold,
					sub: fmtPortSpeed(sp, isUp),
					cap: cap,
					speed: sp,
					duplex: rec.duplex || '',
					rx_bps: rec.rx_bps,
					tx_bps: rec.tx_bps,
					rx_bytes: rec.rx_bytes,
					tx_bytes: rec.tx_bytes,
					route: 'wan'
				};
				if (n === 1 && sfpActive) {
					lanItem.comboMuted = true;
					lanItem.up = false;
					lanItem.sub = '澶嶇敤涓?;
					lanItem.speed = 0;
					lanItem.duplex = '';
					lanItem.rx_bps = 0;
					lanItem.tx_bps = 0;
					lanItem.rx_bytes = 0;
					lanItem.tx_bytes = 0;
				}
				list.push(lanItem);
			}

			var usbMounted = usb.mounted === true;
			list.push({
				idx: list.length,
				key: 'usb',
				label: 'USB 3.0',
				kind: 'usb',
				up: usbMounted,
				isGold: false,
				sub: usbMounted ? '宸叉寕杞? : '鏈帴鍏?,
				device: usb.device ? String(usb.device) : '',
				mountpoint: usb.mountpoint ? String(usb.mountpoint) : '',
				route: 'share'
			});

			return list;
		}

		function renderPorts(d) {
			var list = getNormalizedPorts(d);
			var netUpCount = 0;
			var sigParts = [];
			for (var i = 0; i < list.length; i++) {
				if (list[i].kind !== 'usb' && list[i].up)
					netUpCount++;
				sigParts.push(list[i].key + ':' + (list[i].up ? '1' : '0') + ':' + (list[i].isGold ? 'g' : '') + ':' + list[i].sub);
			}
			refs.portsCountText.nodeValue = netUpCount + ' 涓綉缁滃彛宸茶繛鎺?;

			var sig = sigParts.join('|');
			if (sig === state.lastPortsSig)
				return;
			state.lastPortsSig = sig;

			var hasSfpGrid = list.length > 7;
			refs.portsGrid.className = hasSfpGrid ? 'ports has-sfp' : 'ports';
			clearNode(refs.portsGrid);
			for (var j = 0; j < list.length; j++) {
				var pt = list[j];
				var cls = 'port';
				if (pt.kind === 'sfp') {
					cls += ' sfp';
					if (pt.up)
						cls += ' sfp-up';
				}
				if (!pt.up)
					cls += ' off';
				else if (pt.kind === 'pon')
					cls += ' pon-up';
				else if (pt.isGold)
					cls += ' gold';

				var btn = el('button', {
					type: 'button',
					'class': cls,
					'data-detail': 'port' + pt.idx
				}, [
					buildPortSvg(pt.kind, pt.up, pt.isGold),
					el('b', { text: pt.label }),
					el('small', { text: pt.sub })
				]);
				refs.portsGrid.appendChild(btn);
			}
		}

		/* 鈹€鈹€ Apply Live Telemetry from zte.pon.home 鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€ */

		function applyHomeData(d) {
			if (!d || typeof d !== 'object' || d.ok !== true) {
				state.homeOk = false;
				state.homeErr = (d && d.error) ? String(d.error) : '鏃犳硶璇诲彇璁惧瀹炴椂鐘舵€?;
				refs.statusWrap.className = 'status is-err';
				refs.statusText.textContent = '閲囬泦寮傚父';
				return;
			}

			state.home = d;
			state.homeOk = true;
			state.homeErr = '';
			state.lastPollTs = Date.now();
			applyAppsData(d.apps);
			if (!state.otaFlashing)
				applyOtaStatus(d.update_summary || { available: false });

			var dev = d.device || {};
			var cpu = d.cpu || {};
			var mem = d.memory || {};
			var therm = d.thermal || {};
			var pon = d.pon || {};
			var npu = d.npu || {};
			var wifi = d.wifi || {};
			var wan = d.wan || {};
			var clients = d.clients || {};

			/* Device identity & uptime */
			var model = dev.model ? String(dev.model) : 'FerroOS';
			var osName = dev.os ? String(dev.os) : 'iStoreOS 25.12';
			refs.devModelSide.textContent = model;
			refs.devOsSide.textContent = osName;
			refs.topoModel.textContent = model;
			refs.topoModel.title = model;
			refs.runtime.textContent = fmtUptime(dev.uptime_sec);

			/* Header status pill */
			var ponOnline = pon.present === true && isPonStateOnline(pon);
			/* Connectivity is decided once in the backend (home.internet.*).
			 * Fall back to the legacy client derivation only for older rpcd. */
			var internet = d.internet || {};
			var wanKnown = !!wan.ifname && typeof wan.up === 'boolean';
			var netOk = typeof internet.up === 'boolean'
				? internet.up === true
				: (wanKnown ? wan.up === true : ponOnline);
			if (netOk) {
				refs.statusWrap.className = 'status';
				refs.statusText.textContent = '杩愯姝ｅ父';
			} else if (ponOnline) {
				refs.statusWrap.className = 'status is-warn';
				refs.statusText.textContent = '瀹藉甫鏈繛鎺?;
			} else {
				refs.statusWrap.className = 'status is-warn';
				refs.statusText.textContent = '鍏夊彛绂荤嚎';
			}

			/* Topology Card */
			var ponModeText = fmtPonModeLabel(pon.mode);
			refs.topoPonMode.textContent = ponModeText;
			refs.topoPonMode.title = ponModeText;
			refs.topoPonRx.textContent = pon.rx_dbm != null ? fmtSigned(pon.rx_dbm, 2) : '--';
			var ponWayState = shortPonState(pon);
			if (ponOnline)
				refs.topoPonWay.textContent = (ponWayState && ponWayState !== '鍦ㄧ嚎') ? (ponWayState + ' 鍦ㄧ嚎') : '鍦ㄧ嚎';
			else if (ponWayState)
				refs.topoPonWay.textContent = ponWayState + ' 绂荤嚎';
			else
				refs.topoPonWay.textContent = '鏈敞鍐?;

			refs.topoNpuHit.textContent = (npu.hw_flow_pct != null && isFinite(Number(npu.hw_flow_pct)))
				? Number(npu.hw_flow_pct).toFixed(1) + '%'
				: '--';
			refs.topoNpuWay.textContent = npu.hw_offload_enabled === true
				? '纭欢鐩撮€?
				: (npu.offload_enabled === true ? '杞欢鍔犻€? : '甯歌杞彂');

			var cTotal = clients.total != null ? Number(clients.total) : null;
			var cWired = clients.wired != null ? Number(clients.wired) : null;
			var cWireless = clients.wireless != null ? Number(clients.wireless) : null;
			refs.topoClientsTotal.textContent = cTotal != null ? String(cTotal) : '--';
			refs.navClientsCount.textContent = cTotal != null ? String(cTotal) : '--';
			refs.topoWired.textContent = cWired != null ? String(cWired) : '--';
			refs.topoWireless.textContent = cWireless != null ? String(cWireless) : '--';
			refs.topoWifiSub.textContent = 'Wi-Fi 7';

			/* Traffic Card */
			var rxMbps = wan.rx_bps != null && isFinite(Number(wan.rx_bps)) ? Math.max(0, Number(wan.rx_bps) / 1e6) : 0;
			var txMbps = wan.tx_bps != null && isFinite(Number(wan.tx_bps)) ? Math.max(0, Number(wan.tx_bps) / 1e6) : 0;
			var sampleTsMs = (d.ts_ms != null && isFinite(Number(d.ts_ms))) ? Number(d.ts_ms) : null;
			refs.dlRate.textContent = rxMbps.toFixed(1);
			refs.ulRate.textContent = txMbps.toFixed(1);
			refs.dlTotal.textContent = '绱 ' + fmtBytes(wan.rx_bytes);
			refs.dlTotal.title = refs.dlTotal.textContent;
			refs.ulTotal.textContent = '绱 ' + fmtBytes(wan.tx_bytes);
			refs.ulTotal.title = refs.ulTotal.textContent;
			refs.rttVal.textContent = (wan.rtt_ms != null && isFinite(Number(wan.rtt_ms)) && Number(wan.rtt_ms) > 0)
				? Number(wan.rtt_ms).toFixed(1)
				: '--';

			if (state.trafficRing.length === 0) {
				state.trafficRing.push({ dl: rxMbps, ul: txMbps, ts: sampleTsMs != null ? sampleTsMs : Date.now() });
				if (sampleTsMs != null)
					state.lastTrafficTsMs = sampleTsMs;
			} else if (sampleTsMs != null && state.lastTrafficTsMs != null) {
				var dtTraffic = sampleTsMs - state.lastTrafficTsMs;
				if (dtTraffic >= 1000) {
					state.trafficRing.push({ dl: rxMbps, ul: txMbps, ts: sampleTsMs });
					if (state.trafficRing.length > 61)
						state.trafficRing.shift();
					state.lastTrafficTsMs = sampleTsMs;
				} else if (dtTraffic < 0) {
					state.trafficRing[state.trafficRing.length - 1] = { dl: rxMbps, ul: txMbps, ts: sampleTsMs };
					state.lastTrafficTsMs = sampleTsMs;
				} else {
					state.trafficRing[state.trafficRing.length - 1] = { dl: rxMbps, ul: txMbps, ts: sampleTsMs };
				}
			} else {
				state.trafficRing.push({ dl: rxMbps, ul: txMbps, ts: sampleTsMs != null ? sampleTsMs : Date.now() });
				if (state.trafficRing.length > 61)
					state.trafficRing.shift();
				if (sampleTsMs != null)
					state.lastTrafficTsMs = sampleTsMs;
			}
			renderTrafficChart();

			/* Hardware Card: CPU 0 / CPU 1 / Memory / Thermal */
			var mhz0 = cpu.cpu0_khz ? Math.round(Number(cpu.cpu0_khz) / 1000) : null;
			var mhz1 = cpu.cpu1_khz ? Math.round(Number(cpu.cpu1_khz) / 1000) : mhz0;
			var pct0 = cpu.cpu0_pct != null && isFinite(Number(cpu.cpu0_pct)) ? Math.max(0, Math.min(100, Math.round(Number(cpu.cpu0_pct)))) : null;
			var pct1 = cpu.cpu1_pct != null && isFinite(Number(cpu.cpu1_pct)) ? Math.max(0, Math.min(100, Math.round(Number(cpu.cpu1_pct)))) : null;

			refs.cpu0Mhz.textContent = mhz0 != null ? (mhz0 + ' MHz') : '-- MHz';
			refs.cpu1Mhz.textContent = mhz1 != null ? (mhz1 + ' MHz') : '-- MHz';
			refs.cpu0Pct.textContent = pct0 != null ? (pct0 + '%') : '--';
			refs.cpu1Pct.textContent = pct1 != null ? (pct1 + '%') : '--';
			refs.cpu0Row.setAttribute('aria-label', 'CPU 0锛? + refs.cpu0Mhz.textContent + '锛岃礋杞?' + refs.cpu0Pct.textContent);
			refs.cpu1Row.setAttribute('aria-label', 'CPU 1锛? + refs.cpu1Mhz.textContent + '锛岃礋杞?' + refs.cpu1Pct.textContent);

			if (pct0 != null) {
				state.cpu0Ring.push(pct0);
				if (state.cpu0Ring.length > 26)
					state.cpu0Ring.shift();
			}
			if (pct1 != null) {
				state.cpu1Ring.push(pct1);
				if (state.cpu1Ring.length > 26)
					state.cpu1Ring.shift();
			}
			renderCpuSparklines();

			var memTotalMib = mem.total_kb != null ? Math.round(Number(mem.total_kb) / 1024) : null;
			var memUsedMib = mem.used_kb != null ? Math.round(Number(mem.used_kb) / 1024) : null;
			var memPct = mem.used_pct != null && isFinite(Number(mem.used_pct))
				? Math.max(0, Math.min(100, Math.round(Number(mem.used_pct))))
				: (memTotalMib ? Math.round(memUsedMib * 100 / memTotalMib) : 0);

			refs.memSpan.textContent = (memUsedMib != null && memTotalMib != null)
				? (memUsedMib + ' / ' + memTotalMib + ' MiB')
				: '-- / -- MiB';
			refs.memPct.textContent = (memTotalMib != null) ? (memPct + '%') : '--';
			refs.memTicks.style.background = 'linear-gradient(to right,var(--chart) ' + memPct + '%,var(--border) ' + memPct + '%)';

			refs.tempSoc.nodeValue = therm.soc_c != null && isFinite(Number(therm.soc_c)) ? Number(therm.soc_c).toFixed(1) : '--';
			refs.tempW5.nodeValue = therm.wifi5_c != null && isFinite(Number(therm.wifi5_c)) ? Number(therm.wifi5_c).toFixed(1) : '--';
			refs.tempW24.nodeValue = therm.wifi24_c != null && isFinite(Number(therm.wifi24_c)) ? Number(therm.wifi24_c).toFixed(1) : '--';
			refs.tempOpt.nodeValue = therm.optical_c != null && isFinite(Number(therm.optical_c)) ? Number(therm.optical_c).toFixed(1) : '--';

			/* Physical Ports Card */
			renderPorts(d);
		}

		/* 鈹€鈹€ Active applications from the same bounded home snapshot 鈹€ */

		function applyAppsData(data) {
			if (!data || typeof data !== 'object' || !data.available || !Array.isArray(data.apps) || !data.apps.length) {
				state.appsData = data || null;
				state.appsList = [];
				if (state.lastAppsSig !== 'empty') {
					state.lastAppsSig = 'empty';
					clearNode(refs.appsGrid);
					refs.appsGrid.appendChild(el('div', { 'class': 'apps-empty', text: '鏆傛棤娲昏穬搴旂敤' }));
				}
				return;
			}

			state.appsData = data;
			var now = Date.now();
			var dt = state.appsPrevTs > 0 ? (now - state.appsPrevTs) / 1000 : 0;
			var validDt = dt >= 0.5 && dt <= 60;
			var nextMap = Object.create(null);

			var cols = Math.max(1, Number(icons.cols) || 10);
			var rows = Math.max(1, Number(icons.rows) || 10);
			var iconVer = icons.ver ? String(icons.ver) : '';
			var spriteUrl = staticResource('zte-app-icons/sprite.webp') + (iconVer ? ('?v=' + encodeURIComponent(iconVer)) : '');

			var enriched = data.apps.map(function(ap) {
				var name = String(ap.name || '搴旂敤');
				var pos = (icons.by_name && icons.by_name[name]) || (icons.by_id && icons.by_id[ap.id]);
				var bytes = Math.max(0, Number(ap.bytes) || 0);
				var hits = Math.max(0, Number(ap.hits) || 0);
				var prev = state.appsPrevMap ? state.appsPrevMap[name] : null;
				var dBytes = (validDt && prev && bytes >= prev.bytes) ? (bytes - prev.bytes) : 0;
				var dHits = (validDt && prev && hits >= prev.hits) ? (hits - prev.hits) : 0;
				var live = dBytes > 0 || dHits > 0;
				nextMap[name] = { bytes: bytes, hits: hits };

				var devs = Array.isArray(ap.devs) ? ap.devs.map(String) : [];
				var devCount = Number(ap.dev_count) || devs.length;
				var devLabel = devCount > 1
					? ((devs[0] || '缁堢') + ' +' + (devCount - 1))
					: (devs[0] || '鍦ㄧ嚎缁堢');

				return {
					id: Number(ap.id) || 0,
					cat_id: Number(ap.cat_id) || 0,
					name: name,
					pos: (Array.isArray(pos) && pos.length >= 2) ? [ Number(pos[0]), Number(pos[1]) ] : null,
					bytes: bytes,
					hits: hits,
					active_sec: Number(ap.active_sec) || 0,
					delta_bytes: dBytes,
					live: live,
					devs: devs,
					devLabel: devLabel
				};
			});

			enriched.sort(function(a, b) {
				if (a.live !== b.live)
					return a.live ? -1 : 1;
				if (b.delta_bytes !== a.delta_bytes)
					return b.delta_bytes - a.delta_bytes;
				return b.bytes - a.bytes;
			});

			state.appsPrevMap = nextMap;
			state.appsPrevTs = now;
			var top5 = enriched.slice(0, 5);
			state.appsList = top5;

			var sig = top5.map(function(a) {
				return a.name + ':' + a.devLabel + ':' + (a.pos ? a.pos.join(',') : 'fb');
			}).join('|');
			if (sig === state.lastAppsSig)
				return;
			state.lastAppsSig = sig;

			clearNode(refs.appsGrid);
			for (var i = 0; i < top5.length; i++) {
				var item = top5[i];
				var icoInner;
				if (item.pos) {
					var posX = cols > 1 ? (item.pos[0] / (cols - 1) * 100) : 0;
					var posY = rows > 1 ? (item.pos[1] / (rows - 1) * 100) : 0;
					icoInner = el('span', {
						'class': 'app-ico-sprite',
						style: {
							backgroundImage: 'url("' + spriteUrl + '")',
							backgroundSize: (cols * 100) + '% ' + (rows * 100) + '%',
							backgroundPosition: posX.toFixed(4) + '% ' + posY.toFixed(4) + '%'
						}
					});
				} else {
					icoInner = el('span', {
						'class': 'app-ico-fb',
						style: { background: CAT_COLOR[item.cat_id] || '#3b82f6' },
						text: item.name.slice(0, 2)
					});
				}

				var btn = el('button', {
					type: 'button',
					'class': 'app',
					'data-detail': 'app' + i,
					title: item.name + ' 路 ' + item.devLabel,
					'aria-label': item.name + '锛? + item.devLabel
				}, [
					el('span', { 'class': 'app-ico-box' }, [ icoInner ]),
					el('b', { title: item.name, text: item.name }),
					el('small', { title: item.devLabel, text: item.devLabel })
				]);
				refs.appsGrid.appendChild(btn);
			}
		}

		// Actions are explicit writes. A single native read supplies all progress and app data.
		function refreshUpgrade() {
			return callPonHome().then(function(res) {
				if (!state.disposed && res)
					applyHomeData(res);
			});
		}

		function updateOtaPill() {
			var o = state.ota;
			if (!o || o.ok === false || o.available === false) {
				refs.otaPill.classList.add('hide');
				return;
			}
			var ph = o.phase || (o.state && o.state.phase) || 'idle';
			var pct = (o.state && o.state.percent != null) ? Math.round(Number(o.state.percent)) : 0;
			var hasUpdate = o.update_available === true || (o.check && o.check.update_available === true);
			var latestVer = o.latest_version || (o.check && o.check.latest_version) || '';

			if (ph === 'downloading') {
				refs.otaPillText.textContent = '鍥轰欢涓嬭浇 ' + pct + '%';
				refs.otaPill.classList.remove('hide');
			} else if (ph === 'verifying') {
				refs.otaPillText.textContent = '姝ｅ湪鏍￠獙鍥轰欢鈥?;
				refs.otaPill.classList.remove('hide');
			} else if (ph === 'ready') {
				refs.otaPillText.textContent = '鍥轰欢灏辩华 路 鍙崌绾?;
				refs.otaPill.classList.remove('hide');
			} else if (hasUpdate && latestVer) {
				refs.otaPillText.textContent = '鏂扮増 v' + String(latestVer).replace(/^v/i, '');
				refs.otaPill.classList.remove('hide');
			} else {
				refs.otaPill.classList.add('hide');
			}
		}

		function shouldAutoCheckOta(o) {
			if (!o || o.ok === false || o.available === false)
				return false;
			if (o.config && o.config.enabled === false)
				return false;
			var curVer = o.current_version || (o.device && o.device.current_version) || '';
			if (!curVer)
				return false;
			var ph = o.phase || (o.state && o.state.phase) || 'idle';
			if (ph === 'downloading' || ph === 'verifying' || ph === 'ready' || ph === 'flashing')
				return false;
			var chk = o.check;
			if (!chk || !chk.checked_at)
				return true;
			if (chk.error)
				return true;
			if (chk.current_version && chk.current_version !== curVer)
				return true;
			var intervalHours = (o.config && Number(o.config.check_interval_hours) >= 1)
				? Number(o.config.check_interval_hours)
				: 6;
			var nowSec = Math.floor(Date.now() / 1000);
			if (nowSec > 1735689600) {
				var checkedAt = Number(chk.checked_at) || 0;
				if (checkedAt > nowSec || (nowSec - checkedAt) >= intervalHours * 3600)
					return true;
			}
			return false;
		}

		function applyOtaStatus(res) {
			if (!res || typeof res !== 'object')
				return;
			state.ota = res;
			if (res.config && res.config.mirror_mode && !state.otaBusy) {
				var mm = String(res.config.mirror_mode);
				if (mm === 'auto' || mm === 'direct' || mm === 'proxy')
					state.otaSource = mm;
			}
			if (res.state && typeof res.state.keep_config === 'boolean' &&
				(res.phase === 'downloading' || res.phase === 'verifying' || res.phase === 'ready')) {
				state.otaKeepConfig = res.state.keep_config;
			}
			updateOtaPill();
			if (refs.brandVer) {
				var liveVer = detectBrandVersion(state.home) ||
					normalizeVerBadge(res.current_version || (res.device && res.device.current_version));
				if (liveVer) {
					refs.brandVer.textContent = liveVer;
					refs.brandVer.classList.remove('hide');
				}
			}
			if (refs.otaDialog.open)
				renderOtaDialog();
			if (!state.otaAutoChecked && !state.otaFlashing && !state.otaBusy && shouldAutoCheckOta(res)) {
				state.otaAutoChecked = true;
				resolveDefault(callOtaCheck(false, true, null), null);
			}
		}

		function startRebootProbe(plan) {
			var attempts = 0;
			if (state.otaFlashTimer)
				clearTimeout(state.otaFlashTimer);
			function waitForBoot() {
				if (state.disposed)
					return;
				if (++attempts > 80) {
					state.otaFlashing = false;
					state.otaError = '灏氭湭纭鍗囩骇缁撴灉锛岃閲嶆柊鐧诲綍鏌ョ湅鍥轰欢鐗堟湰鍜岄厤缃仮澶嶇姸鎬併€?;
					renderOtaDialog();
					return;
				}
				state.otaFlashTimer = setTimeout(probe, 3000);
			}
			function probe() {
				if (state.disposed)
					return;
				if (typeof document !== 'undefined' && document.hidden) {
					state.otaFlashTimer = setTimeout(probe, 3000);
					return;
				}
				callPonHome().then(function(data) {
					if (state.disposed)
						return;
					var result = data && data.update_summary;
					if (confirmedUpgrade(plan, result)) {
						window.location.reload();
						return;
					}
					if (result && result.transaction_id === plan.transaction_id && result.phase === 'error') {
						state.otaFlashing = false;
						state.otaError = '鍗囩骇鏈幏纭锛岃妫€鏌ヨ澶囩増鏈拰閰嶇疆鎭㈠鐘舵€併€?;
						applyOtaStatus(result);
						return;
					}
					waitForBoot();
				}).catch(waitForBoot);
			}
			state.otaFlashTimer = setTimeout(probe, 15000);
		}

		function renderOtaDialog() {
			clearNode(refs.otaBody);
			var o = state.ota || {};
			var dev = o.device || {};
			var chk = o.check && o.check.checked_at ? o.check : null;
			var st = o.state || {};
			var phase = state.otaFlashing ? 'flashing' : (o.phase || st.phase || 'idle');
			var curVer = o.current_version || dev.current_version || '--';
			var latestVer = o.latest_version || (chk && chk.latest_version) || '';
			var hasUpdate = o.update_available === true || (chk && chk.update_available === true);
			var readyToFlash = phase === 'ready' && (o.ready_to_flash === true || st.ready_to_flash === true);
			var inFlight = phase === 'downloading' || phase === 'verifying' || phase === 'flashing';

			refs.otaCloseBtn.disabled = phase === 'flashing';

			/* Version Summary Header */
			var badgeText = '宸叉槸鏈€鏂?;
			var badgeClass = 'ota-badge is-ok';
			if (phase === 'flashing') {
				badgeText = '姝ｅ湪鍒峰啓';
				badgeClass = 'ota-badge';
			} else if (phase === 'downloading') {
				badgeText = '涓嬭浇涓?' + (Number(st.percent) || 0) + '%';
				badgeClass = 'ota-badge';
			} else if (phase === 'verifying') {
				badgeText = '鏍￠獙涓?;
				badgeClass = 'ota-badge';
			} else if (readyToFlash) {
				badgeText = '鏍￠獙閫氳繃 路 鍙崌绾?;
				badgeClass = 'ota-badge is-ok';
			} else if (phase === 'error') {
				badgeText = '鎿嶄綔澶辫触';
				badgeClass = 'ota-badge is-err';
			} else if (hasUpdate) {
				badgeText = '鍙戠幇鏂扮増鏈?;
				badgeClass = 'ota-badge';
			} else if (!chk) {
				badgeText = '鏈鏌?;
				badgeClass = 'ota-badge';
			}

			var verChildren = [
				el('span', { 'class': 'ota-ver', text: 'v' + String(curVer).replace(/^v/i, '') })
			];
			if (hasUpdate && latestVer) {
				verChildren.push(el('span', { 'class': 'ota-arrow', text: '\u2192' }));
				verChildren.push(el('span', { 'class': 'ota-ver ota-ver-new', text: 'v' + String(latestVer).replace(/^v/i, '') }));
			}

			refs.otaBody.appendChild(el('div', { 'class': 'ota-head-card' }, [
				el('div', {}, [
					el('div', { 'class': 'ota-ver-pair' }, verChildren),
					el('div', {
						'class': 'ota-meta',
						style: { marginTop: '4px' },
						text: (dev.board_label ? String(dev.board_label) : (state.home && state.home.device ? String(state.home.device.model) : '')) +
							(dev.layout ? (' \u00b7 ' + String(dev.layout)) : '')
					})
				]),
				el('span', { 'class': badgeClass, text: badgeText })
			]));

			/* Release Notes & Artifact Meta */
			if (chk && chk.notes) {
				refs.otaBody.appendChild(el('div', { 'class': 'ota-notes', text: String(chk.notes) }));
			} else if (!chk) {
				refs.otaBody.appendChild(el('div', { 'class': 'ota-notes', text: '灏氭湭鑾峰彇杩滅鐗堟湰娓呭崟锛岀偣鍑讳笅鏂广€岄噸鏂版鏌ャ€嶈幏鍙栨渶鏂扮増鏈俊鎭€? }));
			} else if (!hasUpdate) {
				refs.otaBody.appendChild(el('div', { 'class': 'ota-notes', text: '褰撳墠宸茶繍琛屾渶鏂扮ǔ瀹氱増鏈紝鏃犻渶鏇存柊銆? }));
			}

			if (chk && (chk.size || chk.published_at || chk.filename)) {
				var metaItems = [];
				if (chk.published_at)
					metaItems.push('鍙戝竷鏃ユ湡锛? + fmtDateShort(chk.published_at));
				if (chk.size)
					metaItems.push('鍥轰欢澶у皬锛? + fmtBytes(chk.size));
				if (chk.source)
					metaItems.push('娓呭崟鏉ユ簮锛? + (chk.source === 'direct' ? '鐩磋繛' : '闀滃儚'));
				refs.otaBody.appendChild(el('div', { 'class': 'ota-meta', text: metaItems.join('  \u00b7  ') }));
			}

			/* Safety Guards (Board / Compat / Min Version / RAM Guard) */
			var guardBlocked = false;
			var guardMsg = '';
			if (chk && hasUpdate) {
				if (chk.board_supported === false) {
					guardBlocked = true;
					guardMsg = '褰撳墠鍙戝竷娓呭崟涓嶅寘鍚湰鏈哄瀷鍥轰欢锛屽凡闃绘涓嬭浇銆?;
				} else if (chk.compat_matched === false) {
					guardBlocked = true;
					guardMsg = '鍒嗗尯甯冨眬涓嶅吋瀹癸紝璇蜂娇鐢ㄥ搴斿垎鍖虹増鏈殑鎵嬪姩鍒峰啓鍖呫€?;
				} else if (chk.min_version_ok === false) {
					guardBlocked = true;
					guardMsg = '褰撳墠鐗堟湰杩囦綆锛屼笉婊¤冻璺ㄧ増鏈洿鎺ュ崌绾ф潯浠躲€?;
				} else if (chk.ram_guard && chk.ram_guard.enough_ram === false) {
					guardBlocked = true;
					guardMsg = '鍙敤鍐呭瓨涓嶈冻锛? + (chk.ram_guard.message ? String(chk.ram_guard.message) : '璇烽噴鏀惧唴瀛樺悗閲嶈瘯銆?);
				}
			}
			if (guardMsg)
				refs.otaBody.appendChild(el('div', { 'class': 'ota-alert is-warn', text: guardMsg }));

			/* Mirror Source Selector & Keep Config Checkbox */
			var sources = [
				{ id: 'auto', label: '鑷姩鍔犻€燂紙澶氶暅鍍忥級' },
				{ id: 'direct', label: 'GitHub 鐩磋繛' },
				{ id: 'proxy', label: '鍥藉唴闀滃儚' }
			];
			var segGroup = el('div', { 'class': 'ota-seg', role: 'group', 'aria-label': '涓嬭浇婧愰€夋嫨' }, sources.map(function(src) {
				return el('button', {
					type: 'button',
					'class': state.otaSource === src.id ? 'is-active' : '',
					disabled: inFlight || readyToFlash || state.otaBusy,
					text: src.label,
					onClick: function() {
						if (src.id === state.otaSource)
							return;
						state.otaBusy = true;
						state.otaError = '';
						renderOtaDialog();
						callOtaSetMirror(src.id).then(function(res) {
							if (!res || !res.ok)
								throw new Error('鏃犳硶淇濆瓨涓嬭浇绾胯矾');
							state.otaSource = src.id;
							return callOtaCheck(true, true, null);
						}).then(function(res) {
							if (!res || !res.ok)
								throw new Error('鏃犳硶妫€鏌ユ洿鏂?);
							state.otaBusy = false;
							return refreshUpgrade();
						}).catch(function() {
							state.otaBusy = false;
							state.otaError = '鏃犳硶鍒囨崲绾胯矾鎴栨鏌ユ洿鏂帮紝璇风◢鍚庨噸璇曘€?;
							renderOtaDialog();
						});
					}
				});
			}));

			var keepCb = el('input', {
				type: 'checkbox',
				checked: state.otaKeepConfig,
				disabled: inFlight || state.otaBusy,
				onChange: function(ev) {
					state.otaKeepConfig = !!ev.target.checked;
					if (readyToFlash) {
						state.otaBusy = true;
						state.otaError = '';
						renderOtaDialog();
						callOtaVerify(state.otaKeepConfig).then(function(res) {
							state.otaBusy = false;
							if (res && res.ok === false)
								state.otaError = res.error || '閲嶆柊鏍￠獙澶辫触';
							return refreshUpgrade();
						}).catch(function(err) {
							state.otaBusy = false;
							state.otaError = (err && err.message) ? String(err.message) : '閲嶆柊鏍￠獙澶辫触';
							renderOtaDialog();
						});
					} else {
						renderOtaDialog();
					}
				}
			});

			refs.otaBody.appendChild(el('div', { 'class': 'ota-controls' }, [
				el('div', { 'class': 'ota-field' }, [
					el('span', { text: '涓嬭浇绾胯矾' }),
					segGroup
				]),
				el('label', { 'class': 'ota-check-label' }, [
					keepCb,
					el('span', { text: '淇濈暀褰撳墠缃戠粶銆佹棤绾夸笌鎻掍欢閰嶇疆锛堟帹鑽愶級' })
				])
			]));

			/* Progress Bar (Downloading / Verifying / Ready / Flashing) */
			if (phase === 'downloading' || phase === 'verifying' || readyToFlash || phase === 'flashing') {
				var pct = phase === 'ready' || phase === 'flashing' ? 100 : Math.max(0, Math.min(100, Number(st.percent) || 0));
				var progTitle = phase === 'downloading'
					? '姝ｅ湪涓嬭浇鍥轰欢鈥?
					: (phase === 'verifying' ? '姝ｅ湪鏍￠獙瀹屾暣鎬т笌鍏煎鎬р€? : (phase === 'flashing' ? '姝ｅ湪鍐欏叆鍥轰欢骞堕噸鍚€? : '鍥轰欢宸插氨缁?));
				var srcLabel = st.active_source === 'proxy'
					? '鍥藉唴闀滃儚'
					: (st.active_source === 'direct' ? 'GitHub 鐩磋繛' : (st.active_source === 'custom' ? '鑷畾涔夋簮' : ''));
				var doneStr = fmtBytes(st.bytes_done) + ' / ' + fmtBytes(st.bytes_total || (chk && chk.size) || 0);
				var speedEta = phase === 'downloading'
					? (fmtByteRate(st.speed_bps) + '  \u00b7  鍓╀綑 ' + fmtEta(st.eta_sec) + (srcLabel ? ('  \u00b7  ' + srcLabel) : ''))
					: (srcLabel ? ('鏉ユ簮锛? + srcLabel) : '');

				refs.otaBody.appendChild(el('div', { 'class': 'ota-progress' }, [
					el('div', { 'class': 'ota-prog-top' }, [
						el('span', { text: progTitle }),
						el('span', { text: pct + '%' })
					]),
					el('div', { 'class': 'ota-bar' }, [
						el('div', { 'class': 'ota-bar-fill', style: { width: pct + '%' } })
					]),
					el('div', { 'class': 'ota-prog-meta' }, [
						el('span', { text: doneStr }),
						el('span', { text: speedEta })
					])
				]));

				/* 3-Step Verification Checklist (Size / SHA-256 / Sysupgrade Pre-check) */
				var sizeDone = readyToFlash || phase === 'flashing' || phase === 'verifying' ||
					(st.bytes_total > 0 && st.bytes_done >= st.bytes_total);
				var shaDone = readyToFlash || phase === 'flashing' ||
					(!!st.actual_sha256 && !!st.expected_sha256 && st.actual_sha256 === st.expected_sha256);
				var sysDone = readyToFlash || phase === 'flashing' || st.sysupgrade_tested === true;

				var steps = [
					{
						label: '澶у皬鏍￠獙',
						cls: sizeDone ? 'is-pass' : (phase === 'downloading' ? 'is-active' : '')
					},
					{
						label: 'SHA-256 鏍￠獙',
						cls: shaDone ? 'is-pass' : (phase === 'verifying' ? 'is-active' : '')
					},
					{
						label: '鍥轰欢棰勬',
						cls: sysDone ? 'is-pass' : (phase === 'verifying' && shaDone ? 'is-active' : '')
					}
				];
				refs.otaBody.appendChild(el('div', { 'class': 'ota-checks' }, steps.map(function(s) {
					return el('div', { 'class': 'ota-step' + (s.cls ? (' ' + s.cls) : '') }, [
						el('i', { 'class': 'ota-step-dot' }),
						el('span', { text: s.label })
					]);
				})));
			}

			/* Alerts / Errors / Flashing Notice */
			var errText = state.otaError || (phase === 'error' && st.error ? String(st.error) : '') || (chk && chk.error ? String(chk.error) : '');
			if (phase === 'flashing') {
				refs.otaBody.appendChild(el('div', {
					'class': 'ota-alert is-info',
					text: '姝ｅ湪鍐欏叆鍥轰欢锛岃鍕挎柇鐢垫垨鍒锋柊椤甸潰銆傝澶囧皢鍦ㄥ埛鍐欏畬鎴愬悗鑷姩閲嶅惎骞舵仮澶嶈繛鎺モ€?
				}));
			} else if (errText) {
				refs.otaBody.appendChild(el('div', { 'class': 'ota-alert', text: errText }));
			}

			/* Action Buttons */
			var actions = el('div', { 'class': 'ota-actions' });
			actions.appendChild(el('button', {
				type: 'button',
				'class': 'ota-btn ota-btn-ghost',
				disabled: phase === 'flashing',
				text: '鎵嬪姩鍒峰啓',
				onClick: function() {
					window.location.href = luciUrl('admin/system/flash');
				}
			}));

			if (!inFlight) {
				actions.appendChild(el('button', {
					type: 'button',
					'class': 'ota-btn ota-btn-secondary',
					disabled: state.otaBusy,
					text: state.otaBusy ? '澶勭悊涓€? : '閲嶆柊妫€鏌?,
					onClick: function() {
						state.otaBusy = true;
						state.otaError = '';
						renderOtaDialog();
						callOtaCheck(true, false, null).then(function(res) {
							state.otaBusy = false;
							if (res && res.ok === false)
								state.otaError = res.error || '妫€鏌ユ洿鏂板け璐?;
							return refreshUpgrade();
						}).catch(function(err) {
							state.otaBusy = false;
							state.otaError = (err && err.message) ? String(err.message) : '妫€鏌ユ洿鏂板け璐?;
							renderOtaDialog();
						});
					}
				}));
			}

			if (phase === 'downloading' || phase === 'verifying' || readyToFlash || phase === 'error') {
				actions.appendChild(el('button', {
					type: 'button',
					'class': 'ota-btn ota-btn-secondary',
					disabled: state.otaBusy || phase === 'flashing',
					text: '鍙栨秷',
					onClick: function() {

						state.otaBusy = true;
						state.otaError = '';
						renderOtaDialog();
						callOtaCancel().then(function() {
							state.otaBusy = false;
							return refreshUpgrade();
						}).catch(function(err) {
							state.otaBusy = false;
							state.otaError = (err && err.message) ? String(err.message) : '鍙栨秷澶辫触';
							renderOtaDialog();
						});
					}
				}));
			}

			if (readyToFlash) {
				actions.appendChild(el('button', {
					type: 'button',
					'class': 'ota-btn ota-btn-primary',
					disabled: state.otaBusy || guardBlocked,
					text: '绔嬪嵆鍗囩骇',
					onClick: function() {
						if (!state.otaKeepConfig) {
							if (typeof window.confirm === 'function' &&
								!window.confirm('宸插彇娑堝嬀閫変繚鐣欓厤缃紝鍗囩骇鍚庤澶囧皢鎭㈠鍑哄巶榛樿璁剧疆銆傜‘瀹氱户缁紵'))
								return;
						}

						state.otaBusy = true;
						state.otaError = '';
						renderOtaDialog();
						callOtaApply(state.otaKeepConfig).then(function(res) {
							state.otaBusy = false;
							if (!res || res.ok === false) {
								state.otaError = (res && res.error) ? String(res.error) : '鍚姩鍒峰啓澶辫触';
								renderOtaDialog();
								return;
							}
							state.otaFlashing = true;

							renderOtaDialog();
							startRebootProbe(res);
						}).catch(function(err) {
							state.otaBusy = false;
							state.otaError = (err && err.message) ? String(err.message) : '鍚姩鍒峰啓澶辫触';
							renderOtaDialog();
						});
					}
				}));
			} else if (hasUpdate && (phase === 'idle' || phase === 'confirmed' || phase === 'error')) {
				actions.appendChild(el('button', {
					type: 'button',
					'class': 'ota-btn ota-btn-primary',
					disabled: state.otaBusy || guardBlocked,
					text: '涓嬭浇骞舵牎楠?,
					onClick: function() {
						state.otaBusy = true;
						state.otaError = '';
						renderOtaDialog();
						callOtaDownload(true, state.otaSource, state.otaKeepConfig).then(function(res) {
							state.otaBusy = false;
							if (!res || res.ok === false) {
								state.otaError = (res && res.error) ? String(res.error) : '鏃犳硶寮€濮嬩笅杞?;
								renderOtaDialog();
								return;
							}

							return refreshUpgrade();
						}).catch(function(err) {
							state.otaBusy = false;
							state.otaError = (err && err.message) ? String(err.message) : '鏃犳硶寮€濮嬩笅杞?;
							renderOtaDialog();
						});
					}
				}));
			}

			refs.otaBody.appendChild(actions);
		}

		function openOtaDialog() {
			setMobileMenu(false);
			closeDialog(refs.finderDialog);
			closeDialog(refs.detailDialog);
			renderOtaDialog();
			openDialog(refs.otaDialog);
			if (!state.otaBusy && !state.otaFlashing && shouldAutoCheckOta(state.ota)) {
				state.otaAutoChecked = true;
				resolveDefault(callOtaCheck(false, true, null), null);
			}
			refreshUpgrade().catch(function() {});
		}

		/* 鈹€鈹€ Detail Modal Builders (100% Live Data, Safe DOM only) 鈹€鈹€鈹€鈹€鈹€ */

		function appendSection(parent, heading, pairs) {
			parent.appendChild(el('h3', { text: heading }));
			var dl = el('dl');
			for (var i = 0; i < pairs.length; i++) {
				dl.appendChild(el('div', {}, [
					el('dt', { text: String(pairs[i][0]) }),
					el('dd', { text: String(pairs[i][1]) })
				]));
			}
			parent.appendChild(dl);
		}

		function openDetailModal(key) {
			setMobileMenu(false);
			closeDialog(refs.finderDialog);

			var d = state.home || {};
			var dev = d.device || {};
			var cpu = d.cpu || {};
			var mem = d.memory || {};
			var therm = d.thermal || {};
			var pon = d.pon || {};
			var npu = d.npu || {};
			var wifi = d.wifi || {};
			var wan = d.wan || {};
			var clients = d.clients || {};

			clearNode(refs.detailIcon);
			clearNode(refs.detailBody);

			var title = '瀹炴椂璇︽儏';
			var ico = 'network';

			if (key === 'clients') {
				title = '缁堢璁惧';
				ico = 'clients';
				appendSection(refs.detailBody, '鍦ㄧ嚎缁堢姒傝', [
					[ '璁惧鎬绘暟', (clients.total != null ? clients.total : 0) + ' 鍙? ],
					[ '鏈夌嚎鎺ュ叆', (clients.wired != null ? clients.wired : 0) + ' 鍙? ],
					[ '鏃犵嚎鎺ュ叆', (clients.wireless != null ? clients.wireless : 0) + ' 鍙? ]
				]);

				var clist = Array.isArray(clients.list) ? clients.list : [];
				refs.detailBody.appendChild(el('h3', { text: '鍦ㄧ嚎璁惧鍒楄〃' }));
				if (!clist.length) {
					refs.detailBody.appendChild(el('p', { text: '褰撳墠鏆傛湭妫€娴嬪埌娲昏穬缁堢銆? }));
				} else {
					var listWrap = el('div', { 'class': 'client-list' });
					for (var ci = 0; ci < clist.length; ci++) {
						var c = clist[ci] || {};
						var cname = (c.hostname && String(c.hostname).trim() && c.hostname !== '*')
							? String(c.hostname)
							: (c.ip ? String(c.ip) : '鏈煡缁堢');
						var isWifi = String(c.kind || '') === 'wireless';
						listWrap.appendChild(el('div', { 'class': 'client-row' }, [
							el('div', { 'class': 'client-main' }, [
								el('div', { 'class': 'client-name', text: cname }),
								el('div', { 'class': 'client-meta', text: (c.ip || '--') + '  \u00b7  ' + (c.mac || '--') })
							]),
							el('span', {
								'class': 'client-tag' + (isWifi ? ' is-wifi' : ''),
								text: isWifi ? '鏃犵嚎' : '鏈夌嚎'
							})
						]));
					}
					refs.detailBody.appendChild(listWrap);
				}

			} else if (key === 'os') {
				title = '绯荤粺涓庡浐浠?;
				ico = 'settings';
				var otaVer = (state.ota && state.ota.current_version) || '--';
				var otaLatest = (state.ota && state.ota.latest_version) || '';
				var otaHasUp = state.ota && state.ota.update_available === true;
				var ovFree = dev.overlay_free_kb != null ? (Number(dev.overlay_free_kb) / 1024).toFixed(1) + ' MiB' : '--';
				var ovTotal = dev.overlay_total_kb != null ? (Number(dev.overlay_total_kb) / 1024).toFixed(1) + ' MiB' : '--';

				appendSection(refs.detailBody, dev.model ? String(dev.model) : '璁惧淇℃伅', [
					[ '绯荤粺鐗堟湰', 'FerroOS ' + String(otaVer).replace(/^v/i, '') + ' \u00b7 ' + (dev.os || 'iStoreOS 25.12') ],
					[ '杩愯鏃堕棿', fmtUptime(dev.uptime_sec) ],
					[ '鍐呮牳鐗堟湰', dev.kernel ? ('Linux ' + String(dev.kernel)) : '--' ],
					[ '鍙敤瀛樺偍绌洪棿', ovFree + ' / ' + ovTotal ],
					[ '鍥轰欢鏇存柊鐘舵€?, otaHasUp && otaLatest ? ('鍙崌绾ц嚦 v' + String(otaLatest).replace(/^v/i, '')) : '宸叉槸鏈€鏂扮増鏈? ]
				]);

			} else if (key === 'pon') {
				title = fmtPonModeLabel(pon.mode);
				ico = 'pon';
				appendSection(refs.detailBody, '鍏夎矾涓庢敞鍐岀姸鎬?, [
					[ '娉ㄥ唽鐘舵€?, pon.state ? (String(pon.state) + (pon.service_ready ? ' 鍦ㄧ嚎' : '')) : '鏈敞鍐? ],
					[ '鎺ユ敹鍏夊姛鐜?, pon.rx_dbm != null ? (fmtSigned(pon.rx_dbm, 2) + ' dBm') : '--' ],
					[ '鍙戝皠鍏夊姛鐜?, pon.tx_dbm != null ? (fmtSigned(pon.tx_dbm, 2) + ' dBm') : '--' ],
					[ '鍋忕疆鐢垫祦', pon.bias_ma != null ? (Number(pon.bias_ma).toFixed(1) + ' mA') : '--' ],
					[ '鍏夋ā鍧楁俯搴?, therm.optical_c != null ? (Number(therm.optical_c).toFixed(1) + ' 掳C') : '--' ],
					[ '鍏夋ā鍧楀瀷鍙?, pon.vendor ? String(pon.vendor) : '--' ],
					[ 'OLT 鍘傚晢', pon.olt_vendor ? String(pon.olt_vendor) : '--' ],
					[ 'ONU ID / EqD', (pon.onu_id || '--') + ' / ' + (pon.eqd != null ? String(pon.eqd) : '--') ],
					[ '璁よ瘉鐘舵€?, pon.loid_auth_status != null ? (Number(pon.loid_auth_status) === 1 ? '璁よ瘉閫氳繃' : ('鐘舵€?' + pon.loid_auth_status)) : '--' ],
					[ '骞垮煙缃戞帴鍙?, wan.ifname ? String(wan.ifname) : '--' ]
				]);
			} else if (key === 'accel') {
				title = '纭欢鍔犻€?;
				ico = 'bolt';
				var zcamLabel = npu.zcam_used != null
					? (npu.zcam_capacity != null && Number(npu.zcam_capacity) > 0
						? (String(npu.zcam_used) + ' / ' + String(npu.zcam_capacity))
						: String(npu.zcam_used))
					: '--';
				var accelPairs = [
					[ '纭欢鍔犻€熻繛鎺ュ崰姣?, npu.hw_flow_pct != null ? (Number(npu.hw_flow_pct).toFixed(1) + '%') : '--' ],
					[ '纭欢鍔犻€熻繛鎺?, npu.conntrack_hw != null ? npu.conntrack_hw : '--' ],
					[ '杞欢鍔犻€熻繛鎺?, npu.conntrack_sw != null ? npu.conntrack_sw : '--' ],
					[ '鍏ㄩ儴杩炴帴', npu.conntrack_total != null ? npu.conntrack_total : '--' ],
					[ '纭欢娴佽〃鍗犵敤', zcamLabel ],
					[ '纭欢娴佽〃鍔犻€?, npu.hw_offload_enabled === true ? '宸插紑鍚? : '鏈紑鍚? ],
					[ 'NAT 杞彂妯″紡', Number(npu.fullcone) === 2 ? 'FullCone v2' : (Number(npu.fullcone) >= 1 ? 'FullCone NAT' : '鏍囧噯 NAT') ],
					[ '2.5G 妗ユ帴閾捐矾', npu.zx279201_ready === true ? ((npu.zx279201_speed_mbps || 2500) + ' Mbps 灏辩华') : (npu.zx279201_ready === false ? '鏈氨缁? : '--') ],
					[ '鏃犵嚎纭欢鍗歌浇', wifi.woe_enabled === true ? '宸叉縺娲? : '鏈縺娲? ]
				];
				if (typeof npu.mcast_offload === 'boolean') {
					accelPairs.push([
						'鍘熺敓缁勬挱鍗歌浇',
						npu.mcast_offload
							? ('宸插紑鍚? + (npu.mcast_active_groups != null ? (' 路 ' + npu.mcast_active_groups + ' 涓椿璺冪粍') : ''))
							: '鏈紑鍚?
					]);
				}
				appendSection(refs.detailBody, '纭欢杞彂寮曟搸', accelPairs);
			} else if (key === 'gateway') {
				title = dev.model ? String(dev.model) : '缃戝叧姒傝';
				ico = 'onu';
				appendSection(refs.detailBody, '缃戝叧杞彂姒傝', [
					[ '璁惧鍨嬪彿', dev.model ? String(dev.model) : '--' ],
					[ '绯荤粺鐗堟湰', dev.os ? String(dev.os) : 'iStoreOS 25.12' ],
					[ '鍦ㄧ嚎缁堢鎬绘暟', (clients.total != null ? clients.total : 0) + ' 鍙? ],
					[ '鏈夌嚎缁堢', (clients.wired != null ? clients.wired : 0) + ' 鍙? ],
					[ '鏃犵嚎缁堢', (clients.wireless != null ? clients.wireless : 0) + ' 鍙? ],
					[ '骞垮煙缃戠姸鎬?, wan.up ? ((wan.ifname || 'WAN') + ' 宸茶繛鎺?) : '鏈繛鎺? ]
				]);
			} else if (key === 'wifi') {
				title = 'Wi-Fi 7 鏃犵嚎';
				ico = 'wifi';
				appendSection(refs.detailBody, '鏃犵嚎灏勯鐘舵€?, [
					[ '鏃犵嚎鍦ㄧ嚎缁堢', (clients.wireless != null ? clients.wireless : (wifi.stas != null ? wifi.stas : 0)) + ' 鍙? ],
					[ '鏃犵嚎纭欢鍗歌浇', wifi.woe_enabled === true ? '宸叉縺娲? : '鏈縺娲? ],
					[ '宸ヤ綔妯″紡', fmtWifiMode(wifi) ],
					[ '5 GHz 灏勯', wifi.ap5_up === true ? '杩愯涓? : (wifi.ap5_up === false ? '鏈惎鐢? : '--') ],
					[ '2.4 GHz 灏勯', wifi.ap24_up === true ? '杩愯涓? : (wifi.ap24_up === false ? '鏈惎鐢? : '--') ],
					[ '5 GHz 娓╁害', therm.wifi5_c != null ? (Number(therm.wifi5_c).toFixed(1) + ' 掳C') : '--' ],
					[ '2.4 GHz 娓╁害', therm.wifi24_c != null ? (Number(therm.wifi24_c).toFixed(1) + ' 掳C') : '--' ]
				]);
			} else if (key === 'chain') {
				title = '鍏ㄥ厜閾捐矾璇︽儏';
				ico = 'network';
				appendSection(refs.detailBody, '鎺ュ叆涓庡姞閫熼摼璺?, [
					[ '鎺ュ叆鍒跺紡', fmtPonModeLabel(pon.mode) ],
					[ '娉ㄥ唽鐘舵€?, pon.state ? String(pon.state) : '--' ],
					[ '鎺ユ敹鍏夊姛鐜?, pon.rx_dbm != null ? (fmtSigned(pon.rx_dbm, 2) + ' dBm') : '--' ],
					[ '纭欢鍔犻€熻繛鎺ュ崰姣?, npu.hw_flow_pct != null ? (Number(npu.hw_flow_pct).toFixed(1) + '%') : '--' ],
					[ '閾捐矾寤惰繜', (wan.rtt_ms != null && isFinite(Number(wan.rtt_ms)) && Number(wan.rtt_ms) > 0) ? (Number(wan.rtt_ms).toFixed(1) + ' ms') : '--' ]
				]);
				appendSection(refs.detailBody, '鏈湴灞€鍩熺綉鍑哄彛', [
					[ '鍦ㄧ嚎缁堢鎬绘暟', (clients.total != null ? clients.total : 0) + ' 鍙? ],
					[ '鏈夌嚎缁堢', (clients.wired != null ? clients.wired : 0) + ' 鍙? ],
					[ '鏃犵嚎缁堢', (clients.wireless != null ? clients.wireless : 0) + ' 鍙? ],
					[ '鏃犵嚎纭欢鍗歌浇', wifi.woe_enabled === true ? '宸叉縺娲? : '鏈縺娲? ]
				]);
			} else if (key === 'snapshot') {
				title = '鏁版嵁蹇収';
				ico = 'clock';
				var tsText = state.lastPollTs ? new Date(state.lastPollTs).toLocaleTimeString() : '--';
				appendSection(refs.detailBody, '瀹炴椂閲囨牱淇℃伅', [
					[ '璁惧鍨嬪彿', dev.model ? String(dev.model) : '--' ],
					[ '杩炴帴鐘舵€?, state.homeOk ? '瀹炴椂鍦ㄧ嚎閲囬泦' : ('寮傚父锛? + state.homeErr) ],
					[ '鏈€杩戞洿鏂?, tsText ],
					[ '鍒锋柊棰戠巼', '姣?2 绉? ],
					[ '骞垮煙缃戞帴鍙?, wan.ifname ? String(wan.ifname) : '--' ]
				]);
			} else if (key === 'hardware') {
				title = '纭欢鐘舵€?;
				ico = 'cpu';
				var minMhz = cpu.min_khz ? Math.round(Number(cpu.min_khz) / 1000) : null;
				var maxMhz = cpu.max_khz ? Math.round(Number(cpu.max_khz) / 1000) : null;
				var c0Mhz = cpu.cpu0_khz ? Math.round(Number(cpu.cpu0_khz) / 1000) : null;
				var c1Mhz = cpu.cpu1_khz ? Math.round(Number(cpu.cpu1_khz) / 1000) : c0Mhz;

				appendSection(refs.detailBody, '澶勭悊鍣ㄤ笌璋冨害', [
					[ '璋冮€熺瓥鐣?, cpu.governor ? String(cpu.governor) : '--' ],
					[ '棰戠巼鑼冨洿', (minMhz != null && maxMhz != null) ? (minMhz + ' 鈥?' + maxMhz + ' MHz') : '--' ],
					[ 'CPU 0 棰戠巼 / 璐熻浇', (c0Mhz != null ? c0Mhz + ' MHz' : '--') + ' / ' + (cpu.cpu0_pct != null ? cpu.cpu0_pct + '%' : '--') ],
					[ 'CPU 1 棰戠巼 / 璐熻浇', (c1Mhz != null ? c1Mhz + ' MHz' : '--') + ' / ' + (cpu.cpu1_pct != null ? cpu.cpu1_pct + '%' : '--') ],
					[ '杞腑鏂?/ 纭腑鏂?, (cpu.sirq_pct != null ? cpu.sirq_pct + '%' : '--') + ' / ' + (cpu.irq_pct != null ? cpu.irq_pct + '%' : '--') ],
					[ '鐢ㄦ埛鎬?/ 鍐呮牳鎬?, (cpu.usr_pct != null ? cpu.usr_pct + '%' : '--') + ' / ' + (cpu.sys_pct != null ? cpu.sys_pct + '%' : '--') ],
					[ '骞冲潎璐熻浇 (1 / 5 / 15m)', (cpu.load1 || '--') + ' / ' + (cpu.load5 || '--') + ' / ' + (cpu.load15 || '--') ]
				]);
			} else if (key === 'memory') {
				title = '鍐呭瓨鐘舵€?;
				ico = 'cpu';
				var mib = function(kb) { return kb != null ? (Math.round(Number(kb) / 1024) + ' MiB') : '--'; };
				appendSection(refs.detailBody, '鐗╃悊鍐呭瓨鍒嗛厤', [
					[ '鐗╃悊鍐呭瓨鎬婚噺', mib(mem.total_kb) ],
					[ '宸茬敤鍐呭瓨', mib(mem.used_kb) + (mem.used_pct != null ? (' 路 ' + mem.used_pct + '%') : '') ],
					[ '鍙敤鍐呭瓨', mib(mem.avail_kb) ],
					[ '绌洪棽鍐呭瓨', mib(mem.free_kb) ],
					[ '缂撳啿鍖?/ 缂撳瓨', mib(mem.buffers_kb) + ' / ' + mib(mem.cached_kb) ],
					[ '鍐呮牳 Slab', mib(mem.slab_kb) ],
					[ '浜ゆ崲绌洪棿宸茬敤 / 鎬婚噺', mib(mem.zram_used_kb) + ' / ' + mib(mem.zram_total_kb) ],
					[ '鍘嬬缉鍓嶆暟鎹?, mem.zram_original_bytes == null ? '--' : fmtBytes(mem.zram_original_bytes) ],
					[ '鍘嬬缉瀹為檯鍗犵敤', mem.zram_physical_bytes == null ? '--' : fmtBytes(mem.zram_physical_bytes) ],
					[ '鑺傜渷鐗╃悊鍐呭瓨', mem.zram_saved_bytes == null ? '--' : fmtBytes(mem.zram_saved_bytes) ]
				]);
			} else if (key === 'temp') {
				title = '璁惧娓╁害';
				ico = 'activity';
				var tc = function(v) { return v != null && isFinite(Number(v)) ? (Number(v).toFixed(1) + ' 掳C') : '--'; };
				appendSection(refs.detailBody, '瀹炴椂娓╁害璇绘暟', [
					[ 'SoC 涓绘帶', tc(therm.soc_c) ],
					[ '5 GHz 灏勯', tc(therm.wifi5_c) ],
					[ '2.4 GHz 灏勯', tc(therm.wifi24_c) ],
					[ '鍏夋ā鍧?, tc(therm.optical_c) ]
				]);
			} else if (key === 'ports') {
				title = '鐗╃悊鎺ュ彛';
				ico = 'jack';
				var plist = getNormalizedPorts(d);
				var netPairs = [];
				for (var pi = 0; pi < plist.length; pi++) {
					if (plist[pi].kind !== 'usb')
						netPairs.push([ plist[pi].label, plist[pi].sub ]);
				}
				appendSection(refs.detailBody, '缃戠粶鎺ュ彛鐘舵€?, netPairs);
				var usbItem = plist[plist.length - 1];
				appendSection(refs.detailBody, '澶栭儴瀛樺偍鎺ュ彛', [
					[ 'USB 3.0', usbItem.up ? ((usbItem.device || '宸叉寕杞?) + (usbItem.mountpoint ? (' 路 ' + usbItem.mountpoint) : '')) : '鏈帴鍏? ]
				]);
			} else if (key.indexOf('port') === 0) {
				var pidx = Number(key.slice(4));
				var pAll = getNormalizedPorts(d);
				var pObj = pAll[pidx] || pAll[0];
				title = pObj.label;
				ico = pObj.kind === 'usb' ? 'folder' : 'jack';
				if (pObj.kind === 'usb') {
					appendSection(refs.detailBody, 'USB 瀛樺偍鐘舵€?, [
						[ '鎺ュ彛', 'USB 3.0' ],
						[ '鎸傝浇鐘舵€?, pObj.up ? '宸叉寕杞? : '鏈帴鍏? ],
						[ '璁惧鍒嗗尯', pObj.device || '--' ],
						[ '鎸傝浇璺緞', pObj.mountpoint || '--' ]
					]);
				} else {
					var pMuted = pObj.comboMuted === true || (pObj.kind === 'sfp' && !pObj.up && pObj.sub === '澶嶇敤涓?);
					var pInserted = pObj.kind === 'sfp' && !pObj.up && pObj.sub === '宸叉彃鍏?;
					appendSection(refs.detailBody, '鐗╃悊鎺ュ彛璇︽儏', [
						[ '鎺ュ彛鍚嶇О', pObj.label ],
						[ '鎺ュ彛瑙勬牸', pObj.cap || '--' ],
						[ '杩炴帴鐘舵€?, pObj.up ? '宸茶繛鎺? : (pMuted ? '澶嶇敤涓? : (pInserted ? '宸叉彃鍏? : '鏈繛鎺?)) ],
						[ '鍗忓晢閫熺巼', pObj.up ? pObj.sub : '--' ],
						[ '鍙屽伐妯″紡', pObj.duplex ? (pObj.duplex === 'full' ? '鍏ㄥ弻宸? : String(pObj.duplex)) : '--' ],
						[ '瀹炴椂涓嬭 / 涓婅', fmtSpeedBps(pObj.rx_bps) + ' / ' + fmtSpeedBps(pObj.tx_bps) ],
						[ '绱涓嬭 / 涓婅', fmtBytes(pObj.rx_bytes) + ' / ' + fmtBytes(pObj.tx_bytes) ]
					]);
				}
			} else if (key.indexOf('app') === 0) {
				var aidx = Number(key.slice(3));
				var appObj = state.appsList[aidx];
				title = appObj ? appObj.name : '娲昏穬搴旂敤';
				ico = 'stats';
				if (appObj) {
					appendSection(refs.detailBody, '瀹炴椂搴旂敤娲诲姩', [
						[ '搴旂敤鍚嶇О', appObj.name ],
						[ '娲昏穬缁堢', appObj.devs.length ? appObj.devs.join('銆?) : appObj.devLabel ],
						[ '绱璇嗗埆娴侀噺', fmtBytes(appObj.bytes) ],
						[ '浼氳瘽鍛戒腑娆℃暟', String(appObj.hits) ]
					]);
				} else {
					refs.detailBody.appendChild(el('p', { text: '璇ュ簲鐢ㄥ綋鍓嶆殏鏃犳椿璺冩暟鎹€? }));
				}
			}

			refs.detailTitle.textContent = title;
			refs.detailIcon.appendChild(makeIcon(ico));
			openDialog(refs.detailDialog);
			refs.detailDialog.scrollTop = 0;
		}

		/* 鈹€鈹€ Navigation & Command Finder (Cmd/Ctrl + K) 鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€ */

		function navigateToKey(key) {
			setMobileMenu(false);
			closeDialog(refs.finderDialog);
			if (key === 'home') {
				closeDialog(refs.detailDialog);
				closeDialog(refs.otaDialog);
				if (typeof window.scrollTo === 'function')
					window.scrollTo(0, 0);
				return;
			}
			var meta = ROUTE_META[key];
			if (meta) {
				if (meta.ota) {
					openOtaDialog();
					return;
				}
				if (meta.modal) {
					openDetailModal(key);
					return;
				}
				if (meta.route) {
					window.location.href = luciUrl(meta.route);
					return;
				}
			}
			openDetailModal(key);
		}

		function buildFinderEntries() {
			var entries = [];
			var seenUrls = Object.create(null);
			var rKeys = Object.keys(ROUTE_META);
			for (var i = 0; i < rKeys.length; i++) {
				var rk = rKeys[i];
				var m = ROUTE_META[rk];
				if (m.route)
					seenUrls[luciUrl(m.route)] = true;
				entries.push({
					key: rk,
					title: m.title,
					icon: m.icon,
					searchText: (m.title + ' ' + (m.words || '')).toLowerCase(),
					isNav: true
				});
			}
			var dynMenu = (typeof window !== 'undefined' && Array.isArray(window.__zwrtMenuItems)) ? window.__zwrtMenuItems : [];
			for (var mi = 0; mi < dynMenu.length; mi++) {
				var dm = dynMenu[mi];
				if (!dm || !dm.url || !dm.title || seenUrls[dm.url] || dm.path === 'admin/zwrt-home')
					continue;
				seenUrls[dm.url] = true;
				entries.push({
					key: dm.path || ('menu-' + mi),
					title: dm.group ? (dm.title + ' 路 ' + dm.group) : dm.title,
					icon: ICON_SPEC[dm.icon] ? dm.icon : 'grid',
					url: dm.url,
					searchText: String(dm.searchText || dm.title).toLowerCase(),
					isNav: false
				});
			}
			for (var j = 0; j < DETAIL_FINDER_KEYS.length; j++) {
				var dk = DETAIL_FINDER_KEYS[j];
				entries.push({
					key: dk.key,
					title: dk.title,
					icon: dk.icon,
					searchText: (dk.title + ' ' + dk.words).toLowerCase(),
					isNav: false
				});
			}
			for (var a = 0; a < state.appsList.length; a++) {
				var ap = state.appsList[a];
				entries.push({
					key: 'app' + a,
					title: ap.name + ' 路 ' + ap.devLabel,
					icon: 'stats',
					searchText: (ap.name + ' ' + ap.devs.join(' ')).toLowerCase(),
					isNav: false
				});
			}
			return entries;
		}

		function renderFinderHits() {
			var q = String(refs.queryInput.value || '').toLowerCase().replace(/[\s-]/g, '');
			var all = buildFinderEntries();
			var matched = all.filter(function(item) {
				return item.searchText.replace(/[\s-]/g, '').indexOf(q) >= 0;
			});
			state.finderKeys = matched;
			state.finderSelected = 0;
			clearNode(refs.hits);

			if (!matched.length) {
				refs.hits.appendChild(el('p', { text: '娌℃湁鎵惧埌鍖归厤椤? }));
				return;
			}
			for (var i = 0; i < matched.length; i++) {
				(function(item, idx) {
					var btn = el('button', {
						type: 'button',
						'class': 'row' + (idx === 0 ? ' selected' : ''),
						onClick: function() {
							if (item.url) {
								closeDialog(refs.finderDialog);
								window.location.href = item.url;
							} else if (item.isNav) {
								navigateToKey(item.key);
							} else {
								openDetailModal(item.key);
							}
						}
					}, [
						makeIcon(item.icon),
						item.title,
						el('small', { text: idx === 0 ? '\u21b5' : '' })
					]);
					refs.hits.appendChild(btn);
				})(matched[i], i);
			}
			refs.hits.scrollTop = 0;
		}

		function openFinder() {
			setMobileMenu(false);
			closeDialog(refs.detailDialog);
			closeDialog(refs.otaDialog);
			refs.queryInput.value = '';
			renderFinderHits();
			openDialog(refs.finderDialog);
			refs.queryInput.focus();
		}

		/* 鈹€鈹€ Mobile Drawer, Range Menu, Theme & Fullscreen 鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€ */

		function setMobileMenu(on) {
			if (embeddedShell)
				return;
			if (typeof document !== 'undefined' && document.body)
				document.body.classList.toggle('menu-open', !!on);
			refs.menuBtn.setAttribute('aria-expanded', String(!!on));
			if ('inert' in refs.mainEl)
				refs.mainEl.inert = !!on;
			if (on)
				refs.navClose.focus();
			else if (refs.sidebar && refs.sidebar.contains(document.activeElement) && window.innerWidth <= 1160)
				refs.menuBtn.focus();
		}

		function setPeriodMenu(open) {
			refs.optionsMenu.hidden = !open;
			refs.periodBtn.setAttribute('aria-expanded', String(!!open));
		}

		function setBtnIcon(btn, iconName, label) {
			btn.title = label;
			btn.setAttribute('aria-label', label);
			clearNode(btn);
			btn.appendChild(makeIcon(iconName));
		}

		/* 鈹€鈹€ Wire Event Listeners 鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€ */

		refs.menuBtn.addEventListener('click', function() { setMobileMenu(true); });
		refs.veil.addEventListener('click', function() { setMobileMenu(false); });
		refs.navClose.addEventListener('click', function() { setMobileMenu(false); });
		refs.otaPill.addEventListener('click', openOtaDialog);
		refs.searchBtn.addEventListener('click', openFinder);
		refs.queryInput.addEventListener('input', renderFinderHits);

		refs.periodBtn.addEventListener('click', function() {
			setPeriodMenu(refs.optionsMenu.hidden);
		});
		refs.rangeOptionBtns.forEach(function(optBtn) {
			optBtn.addEventListener('click', function() {
				var sec = Number(optBtn.getAttribute('data-count')) || 60;
				state.rangeSec = sec;
				refs.rangeOptionBtns.forEach(function(b) {
					b.setAttribute('aria-pressed', String(b === optBtn));
				});
				refs.periodLabel.textContent = optBtn.textContent;
				refs.probe.hidden = true;
				renderTrafficChart();
				setPeriodMenu(false);
				refs.periodBtn.focus();
			});
		});

		function inspectPointer(ev) {
			var r = refs.fig.getBoundingClientRect();
			if (!r.width)
				return;
			var slots = getRangeSlots(state.rangeSec);
			var frac = Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width));
			showProbeAtSlot(Math.round(frac * (slots - 1)));
		}
		refs.fig.addEventListener('pointermove', inspectPointer);
		refs.fig.addEventListener('pointerdown', inspectPointer);
		refs.fig.addEventListener('pointerleave', function() { refs.probe.hidden = true; });
		refs.fig.addEventListener('blur', function() { refs.probe.hidden = true; });
		refs.fig.addEventListener('keydown', function(ev) {
			if (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight') {
				ev.preventDefault();
				var slots = getRangeSlots(state.rangeSec);
				var cur = refs.probe.hidden ? (slots - 1) : state.probeIdx;
				showProbeAtSlot(cur + (ev.key === 'ArrowLeft' ? -1 : 1));
			}
		});

		refs.fullBtn.addEventListener('click', function() {
			if (document.fullscreenElement) {
				if (document.exitFullscreen)
					document.exitFullscreen().catch(function() {});
			} else if (document.documentElement && document.documentElement.requestFullscreen) {
				document.documentElement.requestFullscreen().catch(function() {
					refs.fullBtn.classList.add('hide');
				});
			}
		});

		/* Delegated Click Handler on Root */
		root.addEventListener('click', function(ev) {
			var navTarget = ev.target.closest('[data-nav]');
			if (navTarget) {
				navigateToKey(navTarget.getAttribute('data-nav'));
				return;
			}
			var detailTarget = ev.target.closest('[data-detail]');
			if (detailTarget) {
				openDetailModal(detailTarget.getAttribute('data-detail'));
				return;
			}
			var dismissTarget = ev.target.closest('[data-dismiss]');
			if (dismissTarget) {
				var dlg = dismissTarget.closest('dialog');
				if (dlg && !(dlg === refs.otaDialog && state.otaFlashing))
					closeDialog(dlg);
				return;
			}
			if (!ev.target.closest('.range'))
				setPeriodMenu(false);
		});

		[ refs.detailDialog, refs.finderDialog, refs.otaDialog ].forEach(function(dlg) {
			dlg.addEventListener('click', function(ev) {
				if (ev.target !== dlg)
					return;
				if (dlg === refs.otaDialog && state.otaFlashing)
					return;
				var r = dlg.getBoundingClientRect();
				if (ev.clientX < r.left || ev.clientX > r.right || ev.clientY < r.top || ev.clientY > r.bottom)
					closeDialog(dlg);
			});
		});

		/* Global Keyboard, Resize, Visibility, Fullscreen, Cleanup */
		function onResize() {
			if (window.innerWidth > 1160)
				setMobileMenu(false);
		}

		function onFullscreenChange() {
			var full = !!document.fullscreenElement;
			setBtnIcon(refs.fullBtn, full ? 'minimize' : 'maximize', full ? '閫€鍑哄叏灞? : '鍏ㄥ睆');
		}

		function onKeyDown(ev) {
			if ((ev.metaKey || ev.ctrlKey) && String(ev.key || '').toLowerCase() === 'k') {
				ev.preventDefault();
				if (refs.finderDialog.open)
					closeDialog(refs.finderDialog);
				else
					openFinder();
				return;
			}
			if (ev.key === 'Escape') {
				if (refs.finderDialog.open) {
					ev.preventDefault();
					closeDialog(refs.finderDialog);
					return;
				}
				if (refs.detailDialog.open) {
					ev.preventDefault();
					closeDialog(refs.detailDialog);
					return;
				}
				if (refs.otaDialog.open && !state.otaFlashing) {
					ev.preventDefault();
					closeDialog(refs.otaDialog);
					return;
				}
				setMobileMenu(false);
				setPeriodMenu(false);
				refs.probe.hidden = true;
			}
			if (!refs.finderDialog.open || ev.isComposing)
				return;
			var hitBtns = refs.hits.querySelectorAll('button');
			if (!hitBtns.length)
				return;
			if (ev.key === 'Enter' && ev.target === refs.queryInput) {
				ev.preventDefault();
				hitBtns[state.finderSelected].click();
			} else if (ev.key === 'ArrowUp' || ev.key === 'ArrowDown') {
				ev.preventDefault();
				state.finderSelected = (state.finderSelected + (ev.key === 'ArrowUp' ? -1 : 1) + hitBtns.length) % hitBtns.length;
				for (var i = 0; i < hitBtns.length; i++) {
					hitBtns[i].classList.toggle('selected', i === state.finderSelected);
					if (hitBtns[i].lastElementChild)
						hitBtns[i].lastElementChild.textContent = i === state.finderSelected ? '\u21b5' : '';
				}
				if (typeof hitBtns[state.finderSelected].scrollIntoView === 'function')
					hitBtns[state.finderSelected].scrollIntoView({ block: 'nearest' });
			}
		}

		function pollHomeOnce() {
			if (state.disposed || state.otaFlashing)
				return Promise.resolve();
			if (typeof document !== 'undefined' && document.hidden)
				return Promise.resolve();
			return callPonHome().then(function(res) {
				if (!state.disposed && !state.otaFlashing)
					applyHomeData(res);
			}).catch(function(err) {
				if (!state.disposed)
					applyHomeData({ ok: false, error: (err && err.message) ? String(err.message) : 'RPC 閫氫俊寮傚父' });
			});
		}

		function onVisibilityChange() {
			if (typeof document !== 'undefined' && !document.hidden && !state.disposed && !state.otaFlashing) {
				pollHomeOnce();
			}
		}

		function cleanup() {
			state.disposed = true;

			if (state.otaFlashTimer) {
				clearTimeout(state.otaFlashTimer);
				state.otaFlashTimer = null;
			}
			if (typeof window !== 'undefined') {
				if (window.__zwrtOpenFinder === openFinder)
					delete window.__zwrtOpenFinder;
				if (window.__zwrtOpenOta === openOtaDialog)
					delete window.__zwrtOpenOta;
				window.removeEventListener('resize', onResize);
				window.removeEventListener('pagehide', cleanup);
				window.removeEventListener('beforeunload', cleanup);
			}
			if (typeof document !== 'undefined') {
				document.removeEventListener('keydown', onKeyDown);
				document.removeEventListener('visibilitychange', onVisibilityChange);
				document.removeEventListener('fullscreenchange', onFullscreenChange);
				if (document.body) {
					document.body.classList.remove('zwrt-home-active');
					document.body.classList.remove('zwrt-home-embedded');
					document.body.classList.remove('menu-open');
				}
				if (document.documentElement) {
					document.documentElement.classList.remove('zwrt-home-active');
					document.documentElement.classList.remove('zwrt-home-embedded');
				}
			}
		}

		if (typeof window !== 'undefined') {
			window.__zwrtOpenOta = openOtaDialog;
			if (embeddedShell)
				window.__zwrtOpenFinder = openFinder;
			window.addEventListener('resize', onResize);
			window.addEventListener('pagehide', cleanup);
			window.addEventListener('beforeunload', cleanup);
		}
		if (typeof document !== 'undefined') {
			document.addEventListener('keydown', onKeyDown);
			document.addEventListener('visibilitychange', onVisibilityChange);
			document.addEventListener('fullscreenchange', onFullscreenChange);
		}

		/* 鈹€鈹€ Hydrate Initial Data & Start Live Pollers 鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€鈹€ */

		renderTrafficChart();
		renderPorts({});

		if (initHome)
			applyHomeData(initHome);
		else
			pollHomeOnce();

		if (typeof window !== 'undefined' && window.location && window.location.hash === '#ota') {
			try {
				if (window.history && typeof window.history.replaceState === 'function')
					window.history.replaceState(null, '', (window.location.pathname || '') + (window.location.search || ''));
			} catch (e) {}
			setTimeout(function() {
				if (!state.disposed)
					openOtaDialog();
			}, 0);
		}

		if (typeof poll !== 'undefined' && typeof poll.add === 'function')
			poll.add(pollHomeOnce, 2);

		self._zwrtCleanup = cleanup;
		return root;
	},

	handleSave: null,
	handleSaveApply: null,
	handleReset: null
});
