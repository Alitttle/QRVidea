FROM node:24-bookworm-slim@sha256:6042915a8b58012e6699f998ed96bca43ec9d8582447bdb68bc2445d0fafeb79
# Bootstrap HTTPS package downloads with Node's bundled public CA roots.
RUN node -e "require('fs').writeFileSync('/tmp/node-ca.crt', require('tls').rootCertificates.join('\\n'))" \
  && sed -i 's|http://deb.debian.org|https://deb.debian.org|g' /etc/apt/sources.list.d/debian.sources \
  && apt-get -o Acquire::Retries=5 -o Acquire::https::CaInfo=/tmp/node-ca.crt update \
  && apt-get -o Acquire::Retries=5 -o Acquire::https::CaInfo=/tmp/node-ca.crt install -y --no-install-recommends ca-certificates \
  && rm -f /tmp/node-ca.crt \
  && rm -rf /var/lib/apt/lists/*
