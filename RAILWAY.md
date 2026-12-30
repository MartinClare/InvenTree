# Railway Deployment (InvenTree fork)

This fork adds:

- **Simplified Chinese (简体中文) as the default language** (`INVENTREE_LANGUAGE=zh-hans`)
- **项目里程碑 dashboard** (nav tab `项目里程碑`, route `/web/plugin/milestones/programme`) —
  visual project programme tracking with milestones (target vs. actual dates and a
  simple ETA), an **InvenTree data overview** (parts, stock, production, purchasing,
  sales, companies — each card opens the corresponding module), and a
  bill-of-components (BOM) list per programme. Components can be selected directly
  from the InvenTree **零件 (Parts)** table (linked part + live stock level and
  shortage warning) or added from a built-in robot component catalogue (silicone
  skin, servo motors, AI board, heating module, battery, voice module, ...), with
  quantity +/- controls and removal.
- **Parts catalogue panel**: Part and Part Category detail pages include a
  「从部件库添加」 panel with the same preset component catalogue; clicking a preset
  creates a real InvenTree Part under the 「机器人部件」 category hierarchy.
- **Default robot sub-categories**: a 「机器人部件」 root part category with 11 default
  sub-categories (表皮/外观, 结构/骨架, 驱动/电机, 控制/电子, 传感器, 电源/电池,
  语音/音频, 加热/温控, 灯光, 包装, 其他) is created automatically when the
  dashboard/overview is loaded or a programme is created. **No default parts are
  created and new programme BOMs start empty** — users add parts themselves (from
  the 零件 page preset panel or the BOM "Select from Parts Table" / preset catalogue)
  and adjust quantities with + / − or remove items.
- A **combined server + worker startup script** (`contrib/container/railway-start.sh`)
  so both processes share one persistent volume on Railway. The `production` stage
  is the final stage of `contrib/container/Dockerfile`, so Railway builds the
  production image by default.

## Railway service configuration

| Setting | Value |
| --- | --- |
| Builder | Dockerfile |
| Dockerfile path | `contrib/container/Dockerfile` (target: `production`) |
| Start command | `bash ./railway-start.sh` |
| Healthcheck path | `/api/system/health/` |
| Healthcheck timeout | `300` seconds |
| Volume mount path | `/home/inventree/data` |

The startup script runs `invoke update --skip-backup` (database migrations +
static/plugin asset collection), starts gunicorn, waits for the health endpoint
and then launches the background worker.

## Environment variables

| Variable | Value |
| --- | --- |
| `INVENTREE_SITE_URL` | Public URL, e.g. `https://<railway-domain>` |
| `INVENTREE_ALLOWED_HOSTS` | `localhost,127.0.0.1,healthcheck.railway.app` (so Railway's internal healthcheck is allowed; the site URL host is added automatically) |
| `PORT` | `8000` (tells Railway which port its healthcheck should probe) |
| `INVENTREE_WEB_ADDR` | `0.0.0.0` |
| `INVENTREE_WEB_PORT` | `8000` |
| `INVENTREE_DB_ENGINE` | `postgresql` |
| `INVENTREE_DB_NAME` | `${{Postgres.PGDATABASE}}` |
| `INVENTREE_DB_USER` | `${{Postgres.PGUSER}}` |
| `INVENTREE_DB_PASSWORD` | `${{Postgres.PGPASSWORD}}` |
| `INVENTREE_DB_HOST` | `${{Postgres.PGHOST}}` |
| `INVENTREE_DB_PORT` | `${{Postgres.PGPORT}}` |
| `INVENTREE_LANGUAGE` | `zh-hans` |
| `INVENTREE_TIMEZONE` | `Asia/Shanghai` |
| `INVENTREE_USE_X_FORWARDED_HOST` | `True` |
| `INVENTREE_USE_X_FORWARDED_PORT` | `True` |
| `INVENTREE_USE_X_FORWARDED_PROTO` | `True` |
| `INVENTREE_AUTO_UPDATE` | `True` |
| `INVENTREE_PLUGINS_ENABLED` | `True` |
| `INVENTREE_PLUGINS_MANDATORY` | `milestones` |
| `INVENTREE_GLOBAL_SETTINGS` | `{"ENABLE_PLUGINS_INTERFACE": true}` |
| `INVENTREE_GUNICORN_WORKERS` | `2` |
| `INVENTREE_BACKGROUND_WORKERS` | `2` |
| `INVENTREE_ADMIN_USER` | Initial admin username (first start only) |
| `INVENTREE_ADMIN_EMAIL` | Initial admin email (first start only) |
| `INVENTREE_ADMIN_PASSWORD` | Initial admin password (first start only) |

> Remove the `INVENTREE_ADMIN_*` variables after the first successful start and
> change the admin password in the UI.

## Translation

The frontend locale resolution (`src/frontend/src/contexts/LanguageContext.tsx`)
maps Django language codes such as `zh-hans` to the `zh_Hans` translation
catalog, and fills in the remaining Simplified Chinese backend/frontend strings.
Users can still switch language individually from the language selector.
