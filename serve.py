import http.server
import socketserver
import threading

class NoCacheHandler(http.server.SimpleHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store, no-cache, must-revalidate')
        self.send_header('Pragma', 'no-cache')
        super().end_headers()

class ThreadingServer(socketserver.ThreadingMixIn, socketserver.TCPServer):
    allow_reuse_address = True
    daemon_threads = True
    request_queue_size = 128

if __name__ == '__main__':
    with ThreadingServer(('127.0.0.1', 8000), NoCacheHandler) as httpd:
        print('servindo 127.0.0.1:8000 em', threading.current_thread().name, flush=True)
        httpd.serve_forever()