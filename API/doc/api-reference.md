# API Reference

All examples use `$API` as the base URL, for example `http://localhost:8000`
locally or `https://<your-app>.up.railway.app` on Railway, and `$TOKEN` as a bearer
token obtained from [`POST /token`](#post-token).

The same information is also available live at `$API/docs` (Swagger UI),
`$API/redoc`, and as a machine-readable schema at `$API/openapi.json`.

## Authentication and scopes

The API uses the **OAuth2 password flow** with JWT bearer tokens.

1. Send the username, password and the **scopes you want** to `POST /token`.
2. Send the returned token in every request header:
   `Authorization: Bearer <access_token>`.

Things to keep in mind:

- **A token contains only the scopes requested at login.** Every scope you
  request must be one the user is allowed to have. If you request no scopes, the token
  works only on endpoints that need no scope (`/user/me/`, `/user/scopes/`,
  `/runs/heartbeats/count`, `/runs/heartbeats/date`). These endpoints still require a valid bearer token.
  An admin who logs in without `scope=admin` gets `401 Not enough permissions`
  from `/user/create`.
- **Tokens expire 30 minutes after they are issued.** After that, log in again.
- **Disabled users can't obtain tokens.** Their tokens are also rejected.

| Scope | Grants |
|---|---|
| `read` | `GET /runs/list`, `GET /runs/owner`, `GET /runs/heartbeats`, and all `GET /stats/…` endpoints |
| `write` | `GET /runs/new`, `POST /upload` |
| `admin` | `POST /user/create` |

## Data types

### Heartbeat

| Field | Type | Rules |
|---|---|---|
| `device_timestamp` | ISO 8601 datetime string | Time on the recording device, e.g. `"2026-01-01T00:00:00"` |
| `bpm` | integer | 20 – 250 |
| `state` | string | One of `Estresado`, `Sensible`, `Relajado`, `Latente` |
| `seq` | integer | Sequence number, unique within a run. It's the deduplication key |

### User (response)

```json
{ "username": "uploader1", "disabled": false, "allowed_scopes": ["read", "write"] }
```

### StatsSummary

```json
{ "total": 2, "avg_bpm": 100.0, "min_bpm": 80, "max_bpm": 120 }
```

Each field is `0` when the run has no heartbeats.

### Error format

Errors use FastAPI's standard body: `{"detail": "<message>"}`. Body and query
validation failures return `422` with `detail` as a list of field errors.

---

## Endpoints

### `POST /token`

Log in and get a bearer token. **No authentication required.**

The request is form-encoded (`application/x-www-form-urlencoded`), not JSON:

| Field | Required | Description |
|---|---|---|
| `username` | yes | |
| `password` | yes | |
| `scope` | no | Space-separated scopes to put in the token, e.g. `read write` |

```bash
curl -X POST "$API/token" -d "username=uploader1&password=s3cret&scope=read write"
```

**200** response:

```json
{ "access_token": "eyJhbGciOi...", "token_type": "bearer" }
```

| Status | `detail` | Cause |
|---|---|---|
| 400 | `Incorrect username or password` | Unknown user or wrong password |
| 400 | `Inactive user` | The user is disabled |
| 400 | `User not allowed the following requested scopes …` | You requested a scope the user doesn't have |

### `GET /user/me/`

Returns the user who owns the token. **Scope:** none.

```bash
curl "$API/user/me/" -H "Authorization: Bearer $TOKEN"
```

```json
{ "username": "uploader1", "disabled": false, "allowed_scopes": ["read", "write"] }
```

### `GET /user/scopes/`

Lists the scopes the user is **allowed** to have. This isn't the list of scopes in
the current token. **Scope:** none.

```json
[{ "username": "uploader1", "scopes": ["read", "write"] }]
```

### `POST /user/create`

Creates a user. **Scope:** `admin`.

JSON body:

| Field | Type | Required | Description |
|---|---|---|---|
| `username` | string | yes | Must be unique |
| `password` | string | yes | Plain text. The server stores only its Argon2 hash |
| `allowed_scopes` | list of strings | no (default `[]`) | Any of `read`, `write`, `admin` |
| `disabled` | boolean | no (default `false`) | A disabled user can't log in |

```bash
curl -X POST "$API/user/create" \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"username":"uploader1","password":"s3cret","allowed_scopes":["read","write"]}'
```

**200** response: `{"created": "ok"}`

| Status | Cause |
|---|---|
| 401 `Not enough permissions` | The token doesn't contain the `admin` scope |
| 409 `Username … is already in use` | The username is taken |
| 500 | `allowed_scopes` contains an unknown scope name. See [Known limitations](#known-limitations) |

### `GET /status/`

Health check. **No authentication required.** Railway uses it as its healthcheck.

```json
{ "status": "ok" }
```

### `GET /runs/new`

Reserves a new run for the calling user and returns its id. **Scope:** `write`.

```json
{ "run_id": 1 }
```

### `GET /runs/owner`

Returns the username that owns a run. **Scope:** `read`.

| Query param | Default | Rules |
|---|---|---|
| `run_id` | `current` | An integer ≥ 1, or `current` for the most recently reserved run of any user |

```json
{ "owner": "uploader1" }
```

Returns `404` if the run does not exist. The `current` run is global, not limited
to the calling user.

### `GET /runs/list`

Lists all runs and their owners. **Scope:** `read`.

```json
{
  "runs": [
    [1, "admin"],
    [2, "uploader1"]
  ]
}
```

Each item in `runs` is `[run_id, username]`. The response contains an empty list
when no runs exist. The API does not guarantee a particular ordering.

### `POST /runs/upload?run_id={run_id}`

Uploads a batch of heartbeats to a run that the calling user owns. **Scope:** `write`.

- Query parameter `run_id`: integer, at least 1, reserved earlier with `GET /runs/new`.
- Body: a JSON **array** of [Heartbeat](#heartbeat) objects.

```bash
curl -X POST "$API/runs/upload?run_id=1" \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '[{"device_timestamp":"2026-01-01T00:00:00","bpm":80,"state":"Relajado","seq":0},
       {"device_timestamp":"2026-01-01T00:00:01","bpm":120,"state":"Estresado","seq":1}]'
```

**200** response:

```json
{ "inserted": [0, 1], "received": 2 }
```

- `received` is the number of heartbeats in the request.
- `inserted` lists the `seq` numbers from this request that are now stored for the
  run. This includes rows already stored by an earlier attempt, so clients can use it
  to confirm which items are safe to drop from their local buffer.

Uploads are **idempotent**. A heartbeat whose `seq` already exists in the run
is silently ignored and never duplicated, so a client can retry after a timeout.

| Status | Cause |
|---|---|
| 404 | `run_id` hasn't been reserved |
| 403 | The run belongs to another user. Even an admin can't upload to someone else's run |
| 422 | A heartbeat fails validation, e.g. `bpm` out of range or an unknown `state` |

### `GET /runs/heartbeats`

Reads the stored heartbeats of a run, ordered by `seq`. **Scope:** `read`.

| Query param | Default | Rules |
|---|---|---|
| `run_id` | `current` | An integer ≥ 1, or `current` for the most recently reserved run of **any** user |
| `limit` | `500` | 1 – 500 |
| `offset` | `0` | ≥ 0 |

```json
{
  "run_id": 1,
  "items": [{ "device_timestamp": "2026-01-01T00:00:00", "bpm": 80, "state": "Relajado", "seq": 0 }]
}
```

To read more than 500 heartbeats, page through them with `offset`.

### `GET /runs/heartbeats/date`

Reads the heartbeats of a run recorded between two dates, both included, ordered by
`seq`. The website's live chart uses it. **Scope:** none. Any active user may call it.

| Query param | Default | Rules |
|---|---|---|
| `start_date` | required | ISO 8601 datetime **in UTC**, e.g. `2026-01-01T00:00:00Z` |
| `end_date` | `now` | ISO 8601 datetime in UTC, or `now` for the server's current time |
| `run_id` | `current` | Same as in `/runs/heartbeats` |
| `limit` | `500` | 1 – 500 |
| `offset` | `0` | ≥ 0 |

The response has the same shape as `/runs/heartbeats`.

- **Send the dates in UTC.** They are compared as text with the stored ones, so a
  date with another offset (`+01:00`) selects the wrong heartbeats.
- **The returned `device_timestamp` is UTC but carries no offset**
  (`2026-01-01T00:00:00`). Don't read it as local time.

### `GET /runs/heartbeats/count`

Counts the stored heartbeats of a run. **Scope:** none. Any active user may call it.

Query param `run_id` works as in `/runs/heartbeats`, including the default `current`.

```json
{ "id": 1, "entries": 2 }
```

### `GET /stats/summary?run_id={run_id}`

Returns the overall statistics of a run as a [StatsSummary](#statssummary).
**Scope:** `read`. The `run_id` parameter is required.

### `GET /stats/summary/states?run_id={run_id}`

Returns the overall statistics plus a breakdown per state. The list always contains
all four states: states with data come first, ordered by count, and states with no
data come last as zero entries. `percentage` is the share of the run's heartbeats in
that state. **Scope:** `read`.

```json
{
  "total": 2, "avg_bpm": 100.0, "min_bpm": 80, "max_bpm": 120,
  "state_stats": [
    { "state": "Estresado", "total": 1, "percentage": 50.0, "avg_bpm": 120.0, "min_bpm": 120, "max_bpm": 120 },
    { "state": "Relajado",  "total": 1, "percentage": 50.0, "avg_bpm": 80.0,  "min_bpm": 80,  "max_bpm": 80 },
    { "state": "Sensible",  "total": 0, "percentage": 0.0,  "avg_bpm": 0.0,   "min_bpm": 0,   "max_bpm": 0 },
    { "state": "Latente",   "total": 0, "percentage": 0.0,  "avg_bpm": 0.0,   "min_bpm": 0,   "max_bpm": 0 }
  ]
}
```

### `GET /stats/summary/time?run_id={run_id}`

Returns duration statistics and the sessions detected in a run. **Scope:** `read`.
The required `run_id` is an integer ≥ 1. A session continues while the gap
between consecutive heartbeats is at most 60 seconds; a longer gap starts a new
session. Durations are in seconds.

```json
{
  "run_id": 1,
  "avg_duration": 60.0,
  "max_duration": 120.0,
  "min_duration": 0.0,
  "sessions": [
    {
      "first_hearbeat": {
        "device_timestamp": "2026-01-01T00:00:00",
        "bpm": 80,
        "state": "Relajado",
        "seq": 0
      },
      "last_heartbeat": {
        "device_timestamp": "2026-01-01T00:02:00",
        "bpm": 82,
        "state": "Relajado",
        "seq": 2
      },
      "total_heartbeats": 3,
      "duration": 120.0
    },
    {
      "first_hearbeat": {
        "device_timestamp": "2026-01-01T00:10:00",
        "bpm": 76,
        "state": "Relajado",
        "seq": 3
      },
      "last_heartbeat": null,
      "total_heartbeats": 1,
      "duration": 0.0
    }
  ]
}
```

`avg_duration`, `min_duration`, and `max_duration` summarize the durations of
the detected sessions. A session's duration is the difference between its first
and last heartbeat timestamps. A session with one heartbeat has a duration of
`0.0` and no `last_heartbeat`. If the run has no heartbeats, `sessions` is empty
and all duration statistics are `0.0`. The response uses the field name
`first_hearbeat` as defined by the current API model.

---

## Known limitations

- **No user management beyond creation.** There are no endpoints to list, disable,
  delete or change the password of a user. The
  [administrator manual](admin-manual.md#8-maintenance-tasks-without-an-endpoint)
  explains how to do these directly in the database.
- **An unknown scope name in `/user/create` returns 500** instead of 422. Only use
  `read`, `write` and `admin`.
- **Reading isn't restricted to your own runs.** Any user with `read` can read any run.
- **The `current` run is the newest run overall,** not the newest run of the caller.
  This applies to `/runs/owner`, `/runs/heartbeats`, and
  `/runs/heartbeats/count`.
