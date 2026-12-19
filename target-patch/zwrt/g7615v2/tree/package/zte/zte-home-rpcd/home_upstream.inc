/* SPDX-License-Identifier: GPL-2.0-only */
/*
 * Bridge for fxfall/ZWRT 3.0: the native zte-ponctl already exports the
 * driver/optical/factory telemetry as JSON.  The Heroicus homepage backend
 * normally reads a v4 SHM page; fill the small PON subset we need here.
 */
#ifndef HOME_UPSTREAM_INC
#define HOME_UPSTREAM_INC
#include <strings.h>

static bool home_up_truthy(json_object *obj)
{
	if (!obj || json_object_is_type(obj, json_type_null))
		return false;
	if (json_object_is_type(obj, json_type_boolean))
		return json_object_get_boolean(obj) != 0;
	if (json_object_is_type(obj, json_type_int))
		return json_object_get_int(obj) != 0;
	if (json_object_is_type(obj, json_type_string)) {
		const char *s = json_object_get_string(obj);
		return s && (!strcmp(s, "1") || !strcasecmp(s, "true"));
	}
	return false;
}

static double home_up_num(json_object *obj, const char *key, double fallback)
{
	json_object *v = NULL;
	const char *s;

	if (!obj || !json_object_object_get_ex(obj, key, &v) || !v || json_object_is_type(v, json_type_null))
		return fallback;
	if (json_object_is_type(v, json_type_double) || json_object_is_type(v, json_type_int))
		return json_object_get_double(v);
	if (json_object_is_type(v, json_type_string)) {
		s = json_object_get_string(v);
		return s && *s ? strtod(s, NULL) : fallback;
	}
	return fallback;
}

static const char *home_up_str(json_object *obj, const char *key, const char *fallback)
{
	json_object *v = NULL;

	if (!obj || !json_object_object_get_ex(obj, key, &v) || !v || json_object_is_type(v, json_type_null))
		return fallback;
	if (!json_object_is_type(v, json_type_string))
		return fallback;
	return json_object_get_string(v);
}

static int32_t home_up_x100(double value)
{
	return (int32_t)(value * 100.0 + (value >= 0.0 ? 0.5 : -0.5));
}

static bool rpc_fill_pon_from_upstream(struct zte_pon_shm *snap)
{
	FILE *fp;
	char *buf;
	size_t len = 0, cap = 131072;
	json_object *root = NULL, *driver = NULL, *optical = NULL, *factory = NULL;
	const char *s;
	double rx, tx, bias, temp, vcc;
	int i;

	fp = popen("/usr/sbin/zte-ponctl status-json 2>/dev/null", "r");
	if (!fp)
		return false;
	buf = malloc(cap);
	if (!buf) {
		pclose(fp);
		return false;
	}
	while (len + 1 < cap) {
		size_t n = fread(buf + len, 1, cap - 1 - len, fp);
		if (!n)
			break;
		len += n;
	}
	pclose(fp);
	buf[len] = 0;
	root = json_tokener_parse(buf);
	free(buf);
	if (!root)
		return false;
	json_object_object_get_ex(root, "driver", &driver);
	json_object_object_get_ex(root, "optical", &optical);
	json_object_object_get_ex(root, "factory", &factory);
	if (!driver) {
		json_object_put(root);
		return false;
	}

	snap->drv_present = home_up_truthy(driver) && home_up_truthy(json_object_object_get(driver, "present")) ? 1 : 0;
	if (!snap->drv_present)
		snap->drv_present = 1; /* status-json only emits a driver section when present */
	snprintf(snap->mode_str, sizeof(snap->mode_str), "%s", home_up_str(driver, "mode", ""));
	snprintf(snap->onu_state_str, sizeof(snap->onu_state_str), "%s", home_up_str(driver, "onu_state", ""));
	snap->onu_state_num = (uint8_t)home_up_num(driver, "onu_state_num", 0);
	snap->initialized = home_up_truthy(json_object_object_get(driver, "initialized")) ? 1 : 0;
	snap->service_ready = home_up_truthy(json_object_object_get(driver, "service_ready")) ? 1 : 0;
	snap->rx_los = home_up_truthy(json_object_object_get(driver, "rx_los")) ? 1 : 0;
	snap->loid_auth_status = (uint8_t)home_up_num(driver, "loid_auth_status", 0xff);
	snprintf(snap->onu_id_str, sizeof(snap->onu_id_str), "%s", home_up_str(driver, "onu_id", ""));
	snap->eqd = (uint32_t)home_up_num(driver, "eqd", 0);
	snprintf(snap->active_sn, sizeof(snap->active_sn), "%s", home_up_str(driver, "sn", ""));
	snprintf(snap->active_loid, sizeof(snap->active_loid), "%s", home_up_str(driver, "loid", ""));
	snprintf(snap->pon_netdev, sizeof(snap->pon_netdev), "pon");
	if (factory) {
		snprintf(snap->fac_vendor_id, sizeof(snap->fac_vendor_id), "%s", home_up_str(factory, "vendor_id", ""));
		snprintf(snap->fac_sn, sizeof(snap->fac_sn), "%s", home_up_str(factory, "sn", ""));
		snprintf(snap->fac_model, sizeof(snap->fac_model), "%s", home_up_str(factory, "model", ""));
	}
	if (optical) {
		rx = home_up_num(optical, "rx_power_dbm", -1000.0);
		tx = home_up_num(optical, "tx_power_dbm", -1000.0);
		bias = home_up_num(optical, "tx_bias_ma", -1.0);
		temp = home_up_num(optical, "temp_c", -1000.0);
		vcc = home_up_num(optical, "vcc_v", -1.0);
		if (rx > -999.0) {
			snap->opt_rx_dbm_x100 = home_up_x100(rx);
			for (i = 0; i < ZTE_PON_SHM_HIST_LEN; i++)
				snap->rx_dbm_ring[i] = (int16_t)snap->opt_rx_dbm_x100;
			snap->opt_valid_ddm = 1;
		}
		if (tx > -999.0) {
			snap->opt_tx_dbm_x100 = home_up_x100(tx);
			for (i = 0; i < ZTE_PON_SHM_HIST_LEN; i++)
				snap->tx_dbm_ring[i] = (int16_t)snap->opt_tx_dbm_x100;
			snap->opt_valid_ddm = 1;
		}
		if (bias >= 0.0) snap->opt_bias_ua10 = home_up_x100(bias * 1000.0);
		if (temp > -999.0) snap->opt_temp_x100 = home_up_x100(temp);
		if (vcc >= 0.0) snap->opt_vcc_mv = (int32_t)(vcc * 1000.0 + 0.5);
		snprintf(snap->opt_chip, sizeof(snap->opt_chip), "%s", home_up_str(optical, "chip", ""));
	}
	json_object_put(root);
	return true;
}
#endif
