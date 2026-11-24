ARG BASE_IMAGE
FROM ${BASE_IMAGE}
RUN rm -rf -- /data/cuplayer-mexico-server/dist
ADD ["payload-0.tar.gz", "/data/cuplayer-mexico-server/"]
LABEL org.qrvidea.release="scf-pull-20261112-r1"
