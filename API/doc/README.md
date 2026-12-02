# Heartbeat API — Documentation

A FastAPI service that stores heart-rate readings ("heartbeats") captured during
recording sessions ("runs") and serves them back together with statistics.
Data lives in a single SQLite database; access is controlled with OAuth2
password-flow tokens (JWT) and per-user scopes.

## Contents

| Document | For whom | What it covers |
|---|---|---|
| [Administrator manual](admin-manual.md) | Administrators | Step by step: start the server, log in, authenticate as any user, create users |
| [API reference](api-reference.md) | Client developers | Every endpoint, its scopes, parameters, request and response bodies, errors |
| [Configuration and deployment](configuration.md) | Whoever runs the server | Secrets, environment variables, running locally, tests, Railway deployment |

## At a glance

- **Interactive docs:** once the server is running, open `/docs` (Swagger UI) or
  `/redoc`. Swagger UI lets you log in and try every endpoint from the browser.
- **Scopes:** `read` (list runs and owners, query heartbeats and stats),
  `write` (reserve runs and upload heartbeats), `admin` (create users).
- **Typical client flow:**
  1. `POST /token` with username, password and the scopes needed → bearer token (valid 30 min).
  2. `GET /runs/new` → reserve a `run_id`.
  3. `POST /upload?run_id=…` → send heartbeats in batches (safe to retry).
  4. `GET /runs/list` or `/runs/owner?run_id=…` → find runs and their owners.
  5. `GET /stats/summary?run_id=…`, `/stats/summary/states?run_id=…` or
     `/stats/summary/time?run_id=…` → read the results.

## Source layout

| File | Role |
|---|---|
| `api.py` | FastAPI app and all routes |
| `api_classes.py` | Pydantic models (`Heartbeat`, `Session`, `User`, `Token`, stats models) and enums (`AvailableScopes`, `HB_State`) |
| `db_functions.py` | SQLite connection, schema creation, admin seeding, all queries |
| `security.py` | Password hashing (Argon2 via `pwdlib`), JWT creation and validation, scope checks |
| `settings.py` | Loads secrets from `secrets/` files or `MY_…` environment variables |
| `railway.json` | Railway build and start configuration |
| `tests/` | Pytest suite; runs against a temporary database |
