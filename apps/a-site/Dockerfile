FROM node:24-bookworm-slim AS assets
WORKDIR /site/app
COPY app/partners/package*.json partners/
RUN cd partners && npm ci
COPY app/ ./
RUN node faq/build.mjs --client-only
RUN cd custom-page && npm ci && npm run build

FROM python:3.12-slim
WORKDIR /site/app
COPY app/requirements.txt ./
# The original offline package supplied qrcode in vendor/, which Git excludes.
RUN pip install --no-cache-dir -r requirements.txt qrcode==8.2
COPY app/ ./
COPY assets/ /site/assets/
COPY --from=assets /site/app/welcome.html ./welcome.html
COPY --from=assets /site/app/faq/index.html ./faq/index.html
COPY --from=assets /site/app/faq/dist/ ./faq/dist/
COPY --from=assets /site/app/custom-page/dist/ ./custom-page/dist/
ENV PYTHONUNBUFFERED=1 QRVEO_BIND_HOST=0.0.0.0 QRVEO_PORT=8765 QRVEO_DATA_DIR=/data
RUN useradd --uid 10001 --create-home videa && mkdir /data && chown videa:videa /data
USER videa
EXPOSE 8765
CMD ["python", "server.py"]
