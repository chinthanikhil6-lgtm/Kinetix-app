"""Minimal local HTTPS static server for Kinetix using mkcert certificates."""
import http.server
import os
import posixpath
import ssl
import urllib.parse

HOST = "127.0.0.1"
PORT = 8443
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
PUBLIC_DIR = os.path.realpath(os.path.join(BASE_DIR, "public"))
CERT_FILE = os.path.join(BASE_DIR, ".certs", "localhost.pem")
KEY_FILE = os.path.join(BASE_DIR, ".certs", "localhost-key.pem")


class KinetixHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=PUBLIC_DIR, **kwargs)

    def _is_forbidden_path(self):
        parsed = urllib.parse.urlsplit(self.path)
        raw_path = urllib.parse.unquote(parsed.path)
        norm_path = posixpath.normpath(raw_path)
        parts = [p for p in norm_path.split("/") if p]
        if any(p.startswith(".") or p == ".." for p in parts):
            return True
        fs_path = os.path.realpath(self.translate_path(self.path))
        try:
            return os.path.commonpath([PUBLIC_DIR, fs_path]) != PUBLIC_DIR
        except ValueError:
            return True

    def list_directory(self, path):
        self.send_error(403, "Directory listing is disabled")
        return None

    def send_head(self):
        if self._is_forbidden_path():
            self.send_error(403, "Forbidden")
            return None
        return super().send_head()

    def end_headers(self):
        self.send_header("X-Frame-Options", "DENY")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "strict-origin-when-cross-origin")
        super().end_headers()


def main():
    if not os.path.isdir(PUBLIC_DIR):
        raise FileNotFoundError(f"Public directory not found: {PUBLIC_DIR}")

    context = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
    context.minimum_version = ssl.TLSVersion.TLSv1_2
    context.load_cert_chain(certfile=CERT_FILE, keyfile=KEY_FILE)

    server = http.server.ThreadingHTTPServer((HOST, PORT), KinetixHandler)
    server.socket = context.wrap_socket(server.socket, server_side=True)
    print(f"Kinetix HTTPS server running at https://localhost:{PORT}", flush=True)
    server.serve_forever()


if __name__ == "__main__":
    main()
