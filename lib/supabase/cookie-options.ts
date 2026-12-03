export function authCookieOptions({ protocol, hostname }: Pick<URL, "protocol" | "hostname">) {
  const loopback = hostname === "localhost" || hostname === "127.0.0.1" || hostname === "[::1]";
  return { secure: protocol !== "http:" || !loopback };
}
