from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parents[2]
WEB_ROOT = PROJECT_ROOT / "web"


class GameHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(WEB_ROOT), **kwargs)

    def translate_path(self, path):
        if path == "/":
            path = "/index.html"
        return super().translate_path(path)

    def log_message(self, format, *args):
        pass


def create_server(host="127.0.0.1", port=8000):
    return ThreadingHTTPServer((host, port), GameHandler)


def main():
    server = create_server(host="0.0.0.0", port=8000)
    print("Tetris server running at http://localhost:8000")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nStopping server...")
    finally:
        server.server_close()
