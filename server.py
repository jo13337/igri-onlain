from core import app, os, uid, root, data
import catalog, editor, community, hub, desk, library, network

from migrations import migrate

migrate()


def public_app(environ, start_response):
    environ["site.public"] = True
    environ["wsgi.url_scheme"] = "https"
    return app(environ, start_response)


if __name__ == "__main__":
    from waitress import create_server
    from waitress import wasyncore
    from host import lock, active

    with lock("worker"):
        if not active("supervisor"):
            (root / ".stop").unlink(missing_ok=True)
        sockets = {}
        srv = create_server(
            app,
            map=sockets,
            host=os.getenv("HOST", "127.0.0.1"),
            port=int(os.getenv("PORT", "8080")),
            max_request_body_size=67108864,
        )

        public = None
        if os.getenv("PUBLIC_PORT"):
            public = create_server(
                public_app,
                map=sockets,
                host="127.0.0.1",
                port=int(os.environ["PUBLIC_PORT"]),
                max_request_body_size=12582912,
            )
        try:
            while sockets and not (root / ".stop").exists():
                wasyncore.loop(timeout=0.35, map=sockets, count=1)
        finally:
            srv.task_dispatcher.shutdown(cancel_pending=False, timeout=20)
            if public:
                public.task_dispatcher.shutdown(cancel_pending=False, timeout=20)
            wasyncore.close_all(sockets)
