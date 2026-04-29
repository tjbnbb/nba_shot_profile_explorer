import json
import mimetypes
import os
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

from data_provider import get_meta, payload_for


PROJECT_DIR = Path(__file__).resolve().parent
STATIC_DIR = PROJECT_DIR / "static"
DEFAULT_PORT = 8000


class ShotExplorerHandler(BaseHTTPRequestHandler):
    def log_message(self, format_string, *args):
        # Keep terminal output focused on startup and errors.
        return

    def do_GET(self):
        parsed = urlparse(self.path)

        if parsed.path == "/api/meta":
            self.send_json(get_meta())
            return

        if parsed.path == "/api/shots":
            query = parse_qs(parsed.query)
            filters = {
                "player": query.get("player", ["All"])[0],
                "team": query.get("team", ["All"])[0],
                "season": query.get("season", ["All"])[0],
            }
            self.send_json(payload_for(filters))
            return

        self.serve_static(parsed.path)

    def send_json(self, payload):
        body = json.dumps(payload).encode("utf-8")
        self.send_response(200)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def serve_static(self, request_path):
        if request_path == "/":
            request_path = "/index.html"

        clean_path = request_path.lstrip("/")
        file_path = (STATIC_DIR / clean_path).resolve()

        if STATIC_DIR not in file_path.parents and file_path != STATIC_DIR:
            self.send_error(403)
            return

        if not file_path.exists() or not file_path.is_file():
            self.send_error(404)
            return

        content_type = mimetypes.guess_type(str(file_path))[0] or "application/octet-stream"
        body = file_path.read_bytes()
        self.send_response(200)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)


def run():
    port = int(os.environ.get("PORT", DEFAULT_PORT))
    server = ThreadingHTTPServer(("127.0.0.1", port), ShotExplorerHandler)
    print(f"NBA Shot Profile Explorer is running at http://127.0.0.1:{port}")
    print("Press Ctrl+C to stop the server.")
    server.serve_forever()


if __name__ == "__main__":
    run()
