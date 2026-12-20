FROM nginx@sha256:ca871a86d45a3ec6864dc45f014b11fe626145569ef0e74deaffc95a3b15b430

COPY web/nginx.conf /etc/nginx/nginx.conf
COPY editor.html /srv/editor/
COPY css/json-core.css css/editor.css /srv/editor/css/
COPY js/formatter.js js/convert.js js/ip.js js/ui.js js/filter.js js/editor.js /srv/editor/js/
COPY img/json48.png /srv/editor/img/

USER nginx
EXPOSE 8080
HEALTHCHECK --interval=10s --timeout=3s --start-period=5s --start-interval=1s --retries=3 \
    CMD curl -fsS http://127.0.0.1:8080/health || exit 1
ENTRYPOINT ["nginx", "-g", "daemon off;"]
