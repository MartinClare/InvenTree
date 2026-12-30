#!/bin/bash

# Combined InvenTree web server + background worker startup script
# (used for Railway deployments)
#
# Railway volumes can only be attached to a single service, and both the web
# server and the background worker need access to the same data directory
# (media files, plugins, backups). This script runs both processes inside the
# same container.

set -e

cd /home/inventree

# Ensure database migrations are applied and static files (including plugin
# assets) are collected. Retry until the database service is reachable.
for attempt in $(seq 1 60); do
    if invoke migrate && invoke static; then
        break
    fi
    if [ "$attempt" = "60" ]; then
        echo "ERROR: InvenTree database/static setup failed after 60 attempts"
        exit 1
    fi
    echo "WARNING: Setup failed (attempt $attempt/60) - retrying in 10 seconds..."
    sleep 10
done

start_gunicorn() {
    gunicorn -c ./gunicorn.conf.py InvenTree.wsgi \
        -b "${INVENTREE_WEB_ADDR:-0.0.0.0}:${INVENTREE_WEB_PORT:-8000}" \
        --chdir "${INVENTREE_BACKEND_DIR}/InvenTree" &
    GUNICORN_PID=$!

    # Wait for the web server to become healthy
    for attempt in $(seq 1 90); do
        if curl -fsS "http://localhost:${INVENTREE_WEB_PORT:-8000}/api/system/health/" >/dev/null 2>&1; then
            break
        fi
        if ! kill -0 "$GUNICORN_PID" 2>/dev/null; then
            wait "$GUNICORN_PID"
            exit 1
        fi
        sleep 2
    done
}

# First pass: initialise the plugin registry / plugin configuration on fresh databases
start_gunicorn

# Collect plugin static files now that the plugin registry and database are
# fully initialised (on a brand-new database the registry is only ready after
# the web server has started once)
python3 src/backend/InvenTree/manage.py collectplugins || true

# Restart gunicorn so WhiteNoise re-scans STATIC_ROOT and serves the newly
# collected plugin assets
kill "$GUNICORN_PID" 2>/dev/null || true
wait "$GUNICORN_PID" 2>/dev/null || true

start_gunicorn

# Start the background worker, restarting it if it exits unexpectedly
(
    while true; do
        echo "INFO: Starting InvenTree background worker"
        invoke worker || true
        echo "WARNING: Background worker exited - restarting in 5 seconds"
        sleep 5
    done
) &

# Wait for the web server process
wait "$GUNICORN_PID"
