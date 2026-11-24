# Test harness only. Production SCF uses the existing Layer and has no Docker dependency.
FROM node:18.15.0-bullseye-slim AS node18
FROM qrvidea/encoder:c6d267f-encfix1
USER root
COPY --from=node18 /usr/local/bin/node /usr/local/bin/node
RUN mkdir -p /opt/bin && ln -s /usr/bin/ffmpeg /opt/bin/ffmpeg && ln -s /usr/bin/ffprobe /opt/bin/ffprobe
ENTRYPOINT ["node"]
