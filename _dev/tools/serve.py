"""Serve the game: python serve.py 8171 ../..   (python -m http.server drops connections when a page loads many files at once)"""
import http.server, sys, functools
class S(http.server.ThreadingHTTPServer): request_queue_size = 128; daemon_threads = True
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def end_headers(self): self.send_header('Cache-Control', 'no-store'); super().end_headers()
S(('127.0.0.1', int(sys.argv[1])), functools.partial(H, directory=sys.argv[2])).serve_forever()
