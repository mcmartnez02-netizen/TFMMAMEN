"""CORS -- the website calls the API from another origin."""

ALLOWED = "http://localhost:5173"


def preflight(client, origin):
    return client.options(
        "/stats/summary",
        headers={
            "Origin": origin,
            "Access-Control-Request-Method": "GET",
            "Access-Control-Request-Headers": "authorization",
        },
    )


def test_preflight_from_the_dev_site_is_allowed(client):
    r = preflight(client, ALLOWED)
    assert r.status_code == 200
    assert r.headers["access-control-allow-origin"] == ALLOWED
    assert "authorization" in r.headers["access-control-allow-headers"].lower()


def test_unknown_origin_gets_no_cors_headers(client):
    r = preflight(client, "https://evil.example")
    assert "access-control-allow-origin" not in r.headers


def test_simple_request_carries_the_allow_origin_header(client):
    r = client.get("/status/", headers={"Origin": ALLOWED})
    assert r.status_code == 200
    assert r.headers["access-control-allow-origin"] == ALLOWED
