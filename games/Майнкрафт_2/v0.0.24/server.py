import json
from urllib.parse import quote
import functools
import http.server
import os
import socket
import sys
import threading
import webbrowser
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
DEFAULT_PORT = 8000
ENTRY_FILE = "index.html"


class GameHTTPRequestHandler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        ".ogg": "audio/ogg",
        ".glb": "model/gltf-binary",
        ".gltf": "model/gltf+json",
        ".wasm": "application/wasm",
        ".js": "application/javascript; charset=utf-8",
        ".html": "text/html; charset=utf-8",
    }

    def do_GET(self):
        if self.path != "/audio.json":
            return super().do_GET()
        pools = {}
        root = BASE_DIR / "audio"
        for path in sorted(root.rglob("*")):
            if path.suffix.lower() not in {".mp3", ".ogg", ".wav", ".m4a", ".webm"}:
                continue
            if not path.is_file() or not path.resolve().is_relative_to(root.resolve()):
                continue
            key = path.parent.relative_to(BASE_DIR).as_posix()
            pools.setdefault(key, []).append(quote(path.relative_to(BASE_DIR).as_posix()))
        content = json.dumps(pools).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(content)))
        self.end_headers()
        self.wfile.write(content)

    def end_headers(self):
        # Отключаем агрессивное кэширование при разработке
        self.send_header("Cache-Control", "no-store, no-cache, must-revalidate")
        super().end_headers()

    def log_message(self, format, *args):
        # Чуть компактнее выводим запросы в консоль
        sys.stdout.write(f"[HTTP] {self.address_string()} - {format % args}\n")


def find_free_port(start_port: int = DEFAULT_PORT, max_tries: int = 20) -> int:
    for port in range(start_port, start_port + max_tries):
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
            sock.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
            try:
                sock.bind(("127.0.0.1", port))
                return port
            except OSError:
                continue
    raise RuntimeError(f"Не удалось найти свободный порт в диапазоне {start_port}..{start_port + max_tries - 1}")


def main():
    os.chdir(BASE_DIR)

    port = int(sys.argv[1]) if len(sys.argv) > 1 else find_free_port(DEFAULT_PORT)
    handler = functools.partial(GameHTTPRequestHandler, directory=str(BASE_DIR))

    server = http.server.ThreadingHTTPServer(("127.0.0.1", port), handler)
    url = f"http://localhost:{port}/{ENTRY_FILE}" if (BASE_DIR / ENTRY_FILE).exists() else f"http://localhost:{port}/"

    print(f"Mine 2 · Папка проекта: {BASE_DIR}")
    print(f"Сервер запущен: {url}")
    print("Для остановки нажми Ctrl+C")

    threading.Timer(0.6, lambda: webbrowser.open(url)).start()

    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nСервер остановлен.")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
