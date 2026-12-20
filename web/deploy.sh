#!/usr/bin/env bash
set -Eeuo pipefail

cd "$(dirname "$0")/.."
name=json-editor
tag=${1:-$(date -u +%Y%m%d%H%M%S)}
image="$name:$tag"
exec 9>"/tmp/$name-deploy.lock"
flock -n 9 || { echo "Deployment already running" >&2; exit 1; }

docker build --pull=false -f web/Dockerfile -t "$image" \
    --label "org.opencontainers.image.revision=$tag" .
previous=$(docker inspect --type container -f '{{.Image}}' "$name" 2>/dev/null || true)
start() {
    docker run -d --name "$name" --restart unless-stopped \
        --add-host=host.docker.internal:host-gateway \
        -p 127.0.0.1:8091:8080 --read-only --tmpfs /tmp \
        --tmpfs /var/cache/nginx:uid=101,gid=101 --cap-drop ALL \
        --security-opt no-new-privileges "$1"
}
healthy() {
    for ((i=0; i<30; i++)); do
        if [[ "$(docker inspect -f '{{.State.Health.Status}}' "$name")" == healthy ]] &&
            docker exec "$name" curl -fsS --max-time 2 http://127.0.0.1:8080/ >/dev/null; then
            return 0
        fi
        sleep 1
    done
    return 1
}

if [[ -n "$previous" ]]; then docker rm -f "$name"; fi
if start "$image" && healthy; then
    docker tag "$image" "$name:latest"
    echo "Deployed $image"
else
    docker logs --tail 30 "$name" >&2 || true
    docker rm -f "$name" || true
    if [[ -n "$previous" ]]; then
        start "$previous"
        healthy
        echo "Restored previous image: $previous" >&2
    fi
    exit 1
fi
