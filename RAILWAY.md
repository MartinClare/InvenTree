# Railway Deployment (InvenTree fork)

This fork adds:

- **Simplified Chinese (简体中文) as the default language** (`INVENTREE_LANGUAGE=zh-hans`)
- **Programme / Milestone dashboard** (`/web/plugin/milestones/programme`) — visual
  project programme tracking with milestones (target vs. actual dates and a simple
  ETA) and a bill-of-components (BOM) list per programme. Components can be added
  from a built-in robot component catalogue (silicone skin, servo motors, AI board,
  heating module, battery, voice module, ...) or as custom items, with quantity
  +/- controls and removal.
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
| `INVENTREE_ALLOWED_HOSTS` | `localhost,127.0.0.1` (so Railway's internal healthcheck is allowed; the site URL host is added automatically) |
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
