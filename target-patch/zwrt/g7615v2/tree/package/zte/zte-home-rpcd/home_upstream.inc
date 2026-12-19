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

/*
 * Active apps for the homepage.
 *
 * Heroicus builds these from its private SHM app table.  fxfall 3.0 has no
 * such SHM producer, but its native sqm-npu-ctl already exposes per-MAC OAF
 * app accounting via "mac-snap".  On each home RPC (throttled to 2 s) run that
 * read-only snapshot, aggregate by application name, and publish the small
 * /var/run/zte-home-stats.json document consumed by home_cache.inc.
 */
#define HOME_UP_MAX_APPS	64
#define HOME_UP_MAX_ROWS	14
#define HOME_UP_STATS_PATH	"/var/run/zte-home-stats.json"
#define HOME_UP_STATS_TMP	"/var/run/.zte-home-stats.tmp"

struct home_up_app_row {
	int id;
	int cat_id;
	char name[80];
	unsigned long long bytes;
	unsigned long long hits;
	unsigned long long active_sec;
	unsigned int dev_count;
	char devs[3][48];
};

static unsigned long long home_up_u64(json_object *obj, const char *key)
{
	json_object *v = NULL;

	if (!obj || !json_object_object_get_ex(obj, key, &v) || !v)
		return 0;
	if (json_object_is_type(v, json_type_int))
		return (unsigned long long)json_object_get_int64(v);
	if (json_object_is_type(v, json_type_double))
		return (unsigned long long)json_object_get_double(v);
	return 0;
}

static void home_up_dev_label(json_object *client, char *out, size_t out_sz)
{
	const char *s = home_up_str(client, "hostname", "");

	if (!s || !*s)
		s = home_up_str(client, "ip", "");
	if (!s || !*s)
		s = home_up_str(client, "mac", "");
	if (!s || !*s)
		s = "终端";
	snprintf(out, out_sz, "%.40s", s);
}

static int home_up_app_cmp(const void *pa, const void *pb)
{
	const struct home_up_app_row *a = pa, *b = pb;

	if (a->bytes != b->bytes)
		return a->bytes < b->bytes ? 1 : -1;
	if (a->hits != b->hits)
		return a->hits < b->hits ? 1 : -1;
	return strcmp(a->name, b->name);
}

static bool home_up_write_stats(char *buf, size_t len)
{
	FILE *fp = fopen(HOME_UP_STATS_TMP, "w");

	if (!fp)
		return false;
	if (fwrite(buf, 1, len, fp) != len || fclose(fp) != 0) {
		remove(HOME_UP_STATS_TMP);
		return false;
	}
	if (rename(HOME_UP_STATS_TMP, HOME_UP_STATS_PATH) != 0) {
		remove(HOME_UP_STATS_TMP);
		return false;
	}
	return true;
}

static void home_up_refresh_stats(void)
{
	static uint64_t last_ms;
	struct timespec ts;
	uint64_t now_ms;
	FILE *fp;
	char *raw = NULL;
	size_t cap = 65536, len = 0;
	json_object *root = NULL, *clients = NULL;
	struct home_up_app_row *rows = NULL;
	unsigned int row_count = 0, total_clients = 0;
	size_t i, j;

	if (clock_gettime(CLOCK_MONOTONIC, &ts) != 0)
		return;
	now_ms = (uint64_t)ts.tv_sec * 1000ULL + (uint64_t)(ts.tv_nsec / 1000000L);
	if (last_ms && now_ms >= last_ms && now_ms - last_ms < 1800ULL && access(HOME_UP_STATS_PATH, R_OK) == 0)
		return;
	last_ms = now_ms;

	fp = popen("/usr/sbin/sqm-npu-ctl mac-snap 2>/dev/null", "r");
	if (!fp)
		return;
	raw = malloc(cap);
	if (!raw) {
		pclose(fp);
		return;
	}
	for (;;) {
		size_t n;

		if (len + 1 >= cap) {
			char *nb;

			if (cap >= 2U * 1024U * 1024U)
				break;
			cap *= 2;
			nb = realloc(raw, cap);
			if (!nb)
				break;
			raw = nb;
		}
		n = fread(raw + len, 1, cap - 1 - len, fp);
		if (!n)
			break;
		len += n;
	}
	pclose(fp);
	raw[len] = 0;
	root = json_tokener_parse(raw);
	free(raw);
	raw = NULL;
	if (!root || !json_object_is_type(root, json_type_object))
		goto out;
	json_object_object_get_ex(root, "clients", &clients);
	if (!clients || !json_object_is_type(clients, json_type_array))
		goto out;

	rows = calloc(HOME_UP_MAX_APPS, sizeof(*rows));
	if (!rows)
		goto out;
	total_clients = (unsigned int)json_object_array_length(clients);
	for (i = 0; i < json_object_array_length(clients); i++) {
		json_object *client = json_object_array_get_idx(clients, i);
		json_object *apps = NULL;
		char dev[48];

		if (!client || !json_object_is_type(client, json_type_object))
			continue;
		if (!json_object_object_get_ex(client, "apps", &apps) || !apps ||
		    !json_object_is_type(apps, json_type_array))
			continue;
		home_up_dev_label(client, dev, sizeof(dev));
		for (j = 0; j < json_object_array_length(apps); j++) {
			json_object *ap = json_object_array_get_idx(apps, j);
			const char *name = home_up_str(ap, "app_name", "");
			unsigned long long bytes, hits, sec;
			int id;
			struct home_up_app_row *row = NULL;
			unsigned int k;

			if (!ap || !json_object_is_type(ap, json_type_object) || !name || !*name)
				continue;
			id = (int)home_up_u64(ap, "app_id");
			bytes = home_up_u64(ap, "bytes");
			hits = home_up_u64(ap, "hits");
			sec = home_up_u64(ap, "active_sec");
			if (id == 0 || (bytes == 0ULL && hits == 0ULL))
				continue;
			for (k = 0; k < row_count; k++) {
				if (!strcmp(rows[k].name, name)) {
					row = &rows[k];
					break;
				}
			}
			if (!row) {
				if (row_count >= HOME_UP_MAX_APPS)
					continue;
				row = &rows[row_count++];
				memset(row, 0, sizeof(*row));
				snprintf(row->name, sizeof(row->name), "%.70s", name);
				row->id = id;
				row->cat_id = (int)home_up_u64(ap, "cat_id");
			} else if (row->id == 0 || id >= 5000) {
				row->id = id;
				row->cat_id = (int)home_up_u64(ap, "cat_id");
			}
			row->bytes += bytes;
			row->hits += hits;
			row->active_sec += sec;
			row->dev_count++;
			for (k = 0; k < 3; k++) {
				if ((k == 0 || row->devs[k - 1][0]) && !row->devs[k][0]) {
					snprintf(row->devs[k], sizeof(row->devs[k]), "%s", dev);
					break;
				}
				if (!strcmp(row->devs[k], dev))
					break;
			}
		}
	}
	if (row_count > 1)
		qsort(rows, row_count, sizeof(*rows), home_up_app_cmp);

	{
		unsigned int take = row_count > HOME_UP_MAX_ROWS ? HOME_UP_MAX_ROWS : row_count;

		while (take <= row_count) {
			json_object *doc = json_object_new_object();
			json_object *apps = json_object_new_object();
			json_object *arr = json_object_new_array();
			unsigned int r;
			const char *str;

			json_object_object_add(doc, "schema", json_object_new_int(1));
			json_object_object_add(doc, "sample_mono_ms", json_object_new_int64((int64_t)now_ms));
			json_object_object_add(apps, "available", json_object_new_boolean(1));
			json_object_object_add(apps, "total_apps", json_object_new_int((int)row_count));
			json_object_object_add(apps, "clients", json_object_new_int((int)total_clients));
			for (r = 0; r < take; r++) {
				struct home_up_app_row *row = &rows[r];
				json_object *item = json_object_new_object();
				json_object *devs = json_object_new_array();
				unsigned int k;

				json_object_object_add(item, "id", json_object_new_int(row->id));
				json_object_object_add(item, "cat_id", json_object_new_int(row->cat_id));
				json_object_object_add(item, "name", json_object_new_string(row->name));
				json_object_object_add(item, "bytes", json_object_new_int64((int64_t)row->bytes));
				json_object_object_add(item, "hits", json_object_new_int64((int64_t)row->hits));
				json_object_object_add(item, "active_sec", json_object_new_int64((int64_t)row->active_sec));
				json_object_object_add(item, "dev_count", json_object_new_int((int)row->dev_count));
				for (k = 0; k < 3 && row->devs[k][0]; k++)
					json_object_array_add(devs, json_object_new_string(row->devs[k]));
				json_object_object_add(item, "devs", devs);
				json_object_array_add(arr, item);
			}
			json_object_object_add(apps, "apps", arr);
			json_object_object_add(doc, "apps", apps);
			str = json_object_to_json_string_ext(doc, JSON_C_TO_STRING_PLAIN);
			if (str && strlen(str) <= 16000U) {
				home_up_write_stats((char *)str, strlen(str));
				json_object_put(doc);
				break;
			}
			json_object_put(doc);
			if (!take)
				break;
			take--;
		}
	}

out:
	if (rows)
		free(rows);
	if (root)
		json_object_put(root);
}

#endif
