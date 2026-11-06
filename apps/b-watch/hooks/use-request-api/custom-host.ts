export const X_KINGSWAY_PROXY_ORIGINAL_HOST = "x-kingsway-proxy-original-host";

export function isLocalDevHost(host?: string) {
  const h = String(host || "")
    .split(",")[0]
    .trim()
    .split(":")[0]
    .trim()
    .toLowerCase();
  return (
    h === "localhost" ||
    h === "127.0.0.1" ||
    h === "0.0.0.0" ||
    h === "::1" ||
    h === "[::1]"
  );
}
