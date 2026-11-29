"""Minimal local HTTPS static server for Kinetix using mkcert certificates."""
import http.server
import os
import ssl

PORT = 8443
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
CERT_FILE = os.path.join(BASE_DIR, ".certs", "localhost.pem")
KEY_FILE = os.path.join(BASE_DIR, ".certs", "localhost-key.pem")


class KinetixHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=BASE_DIR, **kwargs)


def main():
    context = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
    context.load_cert_chain(certfile=CERT_FILE, keyfile=KEY_FILE)

    server = http.server.ThreadingHTTPServer(("0.0.0.0", PORT), KinetixHandler)
    server.socket = context.wrap_socket(server.socket, server_side=True)
    print(f"Kinetix HTTPS server running at https://localhost:{PORT}", flush=True)
    server.serve_forever()


if __name__ == "__main__":
    main()
