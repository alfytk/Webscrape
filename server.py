"""
WebScrape Pro — local proxy backend (server.py)

Runs on http://localhost:5000
Endpoint: GET /proxy?url=<encoded-url>

Security measures:
  - Only http/https URLs accepted
  - SSRF protection: private/loopback/reserved IPs are blocked
  - Response headers sanitised before forwarding
  - 20 s timeout on outbound requests
  - CORS restricted to localhost origins only
"""

import ipaddress
import socket
from urllib.parse import urlparse

import requests
from flask import Flask, Response, jsonify, request
from flask_cors import CORS

app = Flask(__name__)

# Allow only the local dev server origins
CORS(app, origins=[
    "http://localhost:8080",
    "http://127.0.0.1:8080",
    "http://localhost:5500",   # VS Code Live Server
    "http://127.0.0.1:5500",
    "null",                    # file:// origin
])

# Headers that must not be forwarded (would break streaming / encoding)
_STRIP_HEADERS = {
    "content-encoding",
    "transfer-encoding",
    "connection",
    "keep-alive",
    "content-length",   # flask will set the correct length
}

# Realistic browser User-Agent to avoid trivial bot-detection
_USER_AGENT = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
    "AppleWebKit/537.36 (KHTML, like Gecko) "
    "Chrome/124.0.0.0 Safari/537.36"
)


def _is_safe_url(url: str):
    """Return (True, None) if the URL is safe to fetch, else (False, reason)."""
    try:
        parsed = urlparse(url)
    except Exception as exc:
        return False, f"URL parse error: {exc}"

    if parsed.scheme not in ("http", "https"):
        return False, "Only http and https URLs are supported."

    host = parsed.hostname
    if not host:
        return False, "URL has no host."

    # Resolve hostname → IP and block private/internal addresses (SSRF protection)
    try:
        ip_str = socket.gethostbyname(host)
        addr = ipaddress.ip_address(ip_str)
    except OSError:
        return False, f"Could not resolve host: {host}"

    if addr.is_loopback:
        return False, "Loopback addresses are not allowed."
    if addr.is_private:
        return False, "Private/internal addresses are not allowed."
    if addr.is_reserved or addr.is_link_local or addr.is_multicast:
        return False, "Reserved/link-local/multicast addresses are not allowed."

    return True, None


@app.route("/proxy")
def proxy():
    url = request.args.get("url", "").strip()

    if not url:
        return jsonify(error="Missing 'url' query parameter."), 400

    safe, reason = _is_safe_url(url)
    if not safe:
        return jsonify(error=reason), 400

    try:
        resp = requests.get(
            url,
            headers={
                "User-Agent":      _USER_AGENT,
                "Accept":          "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
                "Accept-Language": "en-US,en;q=0.9",
                "Accept-Encoding": "gzip, deflate",
                "Upgrade-Insecure-Requests": "1",
            },
            timeout=20,
            allow_redirects=True,
        )
    except requests.Timeout:
        return jsonify(error="Target URL did not respond within 20 s."), 504
    except requests.ConnectionError as exc:
        return jsonify(error=f"Connection error: {exc}"), 502
    except requests.RequestException as exc:
        return jsonify(error=str(exc)), 502

    # Sanitise response headers before forwarding
    fwd_headers = {
        k: v for k, v in resp.headers.items()
        if k.lower() not in _STRIP_HEADERS
    }

    return Response(resp.content, status=resp.status_code, headers=fwd_headers)


@app.route("/health")
def health():
    return jsonify(status="ok"), 200


if __name__ == "__main__":
    print("=" * 52)
    print("  WebScrape Pro — local proxy running on :5000")
    print("  Keep this terminal open while using the tool.")
    print("=" * 52)
    app.run(port=5000, debug=False)
