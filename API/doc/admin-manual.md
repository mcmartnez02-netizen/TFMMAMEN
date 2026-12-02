# Administrator Manual

This manual explains, step by step, how to:

1. [Start the server](#2-start-the-server)
2. [Log in as the administrator](#3-log-in-as-the-administrator)
3. [Authenticate as any user](#4-authenticate-as-any-user)
4. [Create new users](#5-create-new-users)

It ends with [troubleshooting](#7-troubleshooting) and
[maintenance tasks that have no endpoint](#8-maintenance-tasks-without-an-endpoint).

There are two ways to do each task, and the steps cover both:

- **Swagger UI**: a web page served by the API at `/docs`. Nothing to install.
- **curl**: a terminal command, useful for scripts. On Windows PowerShell, type
  `curl.exe` instead of `curl`.

In the examples, replace `$API` with the server address: `http://localhost:8000`
locally, or `https://<name>.up.railway.app` on Railway.

---

## 1. Key concepts

**Users and scopes.** Every user has a username, a password and a set of
*allowed scopes*:

| Scope | Lets the user… | Typical holder |
|---|---|---|
| `write` | reserve runs (`/runs/new`) and upload heartbeats (`/upload`) | Recording devices or apps, e.g. DataUploader |
| `read` | list runs and owners, read heartbeats and statistics | Dashboards, the exhibition app, analysts |
| `admin` | create users | Administrators only |

**Tokens.** Clients don't send the password with every request. They log in once
at `/token` and get a **token**, which is valid for **30 minutes**. The token
contains only the scopes **requested at login**, and only scopes the user is allowed
to have. This is the most common source of confusion: an administrator who logs in
without asking for the `admin` scope can't create users with that token.

**The `admin` account.** It's created automatically the first time the server
starts. It has all three scopes, and its password is the one whose hash was put in
the `db_adminPsswrd` secret (see [configuration](configuration.md#settings)).

---

## 2. Start the server

### Locally

1. Open a terminal in the `API/` folder.
2. Make sure the two secrets exist, either as files
   (`secrets/app_secretkey` and `secrets/db_adminPsswrd`) or as environment
   variables (`MY_APP__SECRETKEY` and `MY_DB__ADMINPSSWRD`). To create them the
   first time, follow [Generating the values](configuration.md#generating-the-values).
3. Install the dependencies (only needed the first time, or after an update):
   ```bash
   uv sync
   ```
4. Start the server:
   ```bash
   uv run fastapi dev
   ```
   To make the server reachable from other machines on the network, run instead:
   ```bash
   uv run uvicorn api:app --host 0.0.0.0 --port 8000
   ```
5. Check that it responds:
   ```bash
   curl http://localhost:8000/status/
   ```
   The expected answer is `{"status":"ok"}`.

To stop the server, press `Ctrl+C` in its terminal.

### On Railway

The server starts by itself on every deploy. To check that it's running:

1. Open the service in the Railway dashboard. The latest deployment should show
   **Active**.
2. Open `https://<name>.up.railway.app/status/` in a browser. The expected
   answer is `{"status":"ok"}`.

If the deployment failed, open its **Deploy Logs**. The most common cause is a
missing `MY_APP__SECRETKEY` or `MY_DB__ADMINPSSWRD` variable, which shows up as
`Field required` errors for `app` or `db`.

---

## 3. Log in as the administrator

### With Swagger UI

1. Open `$API/docs` in a browser.
2. Click **Authorize** (the padlock button at the top right).
3. Fill in the **OAuth2PasswordBearer** form:
   - **username**: `admin`
   - **password**: the admin password
   - **Scopes**: tick **admin**, **read** and **write**
   - Leave **client_id** and **client_secret** empty.
4. Click **Authorize**, then **Close**.

Swagger UI now sends the token with every request you try from the page. To check
it, expand **GET /user/me/**, click **Try it out**, then **Execute**. The response
should show `"username": "admin"`.

After 30 minutes the token expires and requests return `401`. Click
**Authorize → Logout**, then log in again.

### With curl

1. Request a token, asking for the `admin` scope:
   ```bash
   curl -X POST "$API/token" \
     -d "username=admin" -d "password=<admin password>" -d "scope=admin read write"
   ```
2. The answer looks like this:
   ```json
   {"access_token":"eyJhbGciOiJIUzI1NiIs...","token_type":"bearer"}
   ```
   Copy the `access_token` value into a variable:
   ```bash
   TOKEN="eyJhbGciOiJIUzI1NiIs..."
   ```
3. Check the token:
   ```bash
   curl "$API/user/me/" -H "Authorization: Bearer $TOKEN"
   ```
   The answer should be
   `{"username":"admin","disabled":false,"allowed_scopes":["admin","read","write"]}`.

---

## 4. Authenticate as any user

The API has **no impersonation feature**. Even an admin token can't act on behalf
of another user. To act as a user, for example to test a device account or to upload
to one of that user's runs, **log in with that user's own username and password**.
As the administrator you set every password when you create the user (step 5), so
you have these credentials.

If you no longer know a user's password, reset it first; see
[Change a user's password](#change-a-users-password).

### Steps

1. **Find which scopes the user has.** Their scopes are fixed when the account is
   created. If you don't remember them, log in without scopes (step 2 without
   `scope`) and call `/user/scopes/`:
   ```bash
   curl "$API/user/scopes/" -H "Authorization: Bearer $TOKEN"
   ```
   The answer looks like `[{"username":"uploader1","scopes":["read","write"]}]`.
2. **Log in as the user, requesting only scopes they have:**
   - **Swagger UI:** if you're logged in as someone else, click
     **Authorize → Logout** first. Then enter the user's username and password,
     tick only the scopes they have, and click **Authorize**.
   - **curl:**
     ```bash
     curl -X POST "$API/token" \
       -d "username=uploader1" -d "password=s3cret" -d "scope=read write"
     ```
     Save the returned `access_token` as before, e.g. in `USER_TOKEN`.
3. **Confirm who you are:**
   ```bash
   curl "$API/user/me/" -H "Authorization: Bearer $USER_TOKEN"
   ```
4. **Act as the user.** For example, to reserve a run and upload two heartbeats:
   ```bash
   curl "$API/runs/new" -H "Authorization: Bearer $USER_TOKEN"
   # → {"run_id":1}

   curl -X POST "$API/upload?run_id=1" \
     -H "Authorization: Bearer $USER_TOKEN" -H "Content-Type: application/json" \
     -d '[{"device_timestamp":"2026-01-01T00:00:00","bpm":80,"state":"Relajado","seq":0},
          {"device_timestamp":"2026-01-01T00:00:01","bpm":120,"state":"Estresado","seq":1}]'
   # → {"inserted":[0,1],"received":2}
   ```

To inspect runs and their owners, use the `read` scope:

```bash
curl "$API/runs/list" -H "Authorization: Bearer $USER_TOKEN"
# → {"runs":[[1,"uploader1"]]}

curl "$API/runs/owner?run_id=1" -H "Authorization: Bearer $USER_TOKEN"
# → {"owner":"uploader1"}
```

### What can go wrong

| Answer | Meaning | Fix |
|---|---|---|
| `400 Incorrect username or password` | Wrong credentials | Check the spelling, or [reset the password](#change-a-users-password) |
| `400 User not allowed the following requested scopes …` | You asked for a scope the user doesn't have | Request only the scopes listed by `/user/scopes/` |
| `400 Inactive user` | The account is disabled | [Re-enable it](#disable-or-re-enable-a-user) |
| `401 Not enough permissions` | The token lacks the scope this endpoint needs | Log in again and request that scope |
| `403 … does not belong to the user …` | You tried to upload to another user's run | Log in as the run's owner, or reserve a new run with `/runs/new` |

---

## 5. Create new users

You need a token for `admin` **that contains the `admin` scope** (step 3).

### 5.1 Choose the user's details

| Field | Notes |
|---|---|
| `username` | Must be unique. Use a name that identifies the device or person, e.g. `uploader-lab1` |
| `password` | Choose a strong one, and keep it: you'll need it to configure the client and to [authenticate as the user](#4-authenticate-as-any-user) |
| `allowed_scopes` | Grant the least the user needs. See the table below |
| `disabled` | Optional, default `false`. Set it to `true` to create an account that can't log in yet |

| User role | `allowed_scopes` |
|---|---|
| Recording device or uploader app | `["write"]`. Add `"read"` if it also shows statistics |
| Dashboard or viewer | `["read"]` |
| Another administrator | `["admin", "read", "write"]` |

Use only the scope names `read`, `write` and `admin`, in lowercase. Any other
value makes the server answer `500 Internal Server Error`.

### 5.2a Create the user with Swagger UI

1. In `$API/docs`, log in as `admin` with the **admin** scope ticked (step 3).
2. Expand **POST /user/create** and click **Try it out**.
3. Replace the example body with the new user's details:
   ```json
   {
     "username": "uploader1",
     "password": "s3cret",
     "allowed_scopes": ["read", "write"],
     "disabled": false
   }
   ```
4. Click **Execute**.
5. Check the **Server response**:
   - **200** with `{"created": "ok"}`: the user exists.
   - **409**: the username is taken. Choose another one.
   - **401 Not enough permissions**: your token lacks `admin`. Log out, then log in
     again with the **admin** scope ticked.

### 5.2b Create the user with curl

```bash
curl -X POST "$API/user/create" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"username":"uploader1","password":"s3cret","allowed_scopes":["read","write"]}'
```

The expected answer is `{"created":"ok"}`. The possible errors are the same as in 5.2a.

### 5.3 Check the new account

Log in as the new user, as described in [section 4](#4-authenticate-as-any-user):

```bash
curl -X POST "$API/token" -d "username=uploader1" -d "password=s3cret" -d "scope=read write"
```

A token in the answer means the account works.

### 5.4 Hand over the credentials

Give the username and password to the person, or put them in the client app's
configuration (e.g. DataUploader), using a private channel. The server
stores only a hash of the password, so it can't be recovered later, only reset.

---

## 6. Quick reference

```bash
API=https://<name>.up.railway.app      # or http://localhost:8000

# Admin token
TOKEN=$(curl -s -X POST "$API/token" -d "username=admin" -d "password=<pw>" -d "scope=admin read write" \
        | python3 -c 'import sys, json; print(json.load(sys.stdin)["access_token"])')

# Create a user
curl -X POST "$API/user/create" -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
     -d '{"username":"<name>","password":"<pw>","allowed_scopes":["write"]}'

# Token for any user
curl -X POST "$API/token" -d "username=<name>" -d "password=<pw>" -d "scope=write"
```

---

## 7. Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| Server doesn't start: `Field required` for `app` or `db` | Secrets missing | Create `secrets/…` files or set `MY_APP__SECRETKEY` and `MY_DB__ADMINPSSWRD` |
| `admin` can't log in on a fresh install | The secret holds the plain password instead of its hash, or the hash of a different password | Put the output of the hash command in the secret. Then [reset the admin password](#change-a-users-password), because `admin` already exists |
| Changed `db_adminPsswrd`, but the old admin password still works | The hash is only used when `admin` is first created | [Change the password in the database](#change-a-users-password) |
| Everything returns `401` after a while | The token expired (30 minutes) | Log in again |
| Users disappear after each Railway deploy | No volume, or `DB_PATH` doesn't point into it | Attach a volume at `/data` and set `DB_PATH=/data/default.db` |
| `500` when creating a user | Unknown scope name | Use only `read`, `write`, `admin` |

---

## 8. Maintenance tasks without an endpoint

The API can't list, disable, delete or re-password users. Do these directly on
the database file, **from the `API/` folder**, with the commands below. They use
Python's built-in `sqlite3` module, so no extra tools are needed.

- **Locally**, the database is `database/default.db`, or the path in `DB_PATH`.
- **On Railway**, open a shell in the running service with the Railway CLI
  (`railway ssh`) and run the same commands there. `DB_PATH` is already set to the
  file on the volume.

Each snippet reads the database path the same way the server does.

### List users

```bash
uv run python -c "
import sqlite3, db_functions as db
c = sqlite3.connect(db.DEFAULT_DB)
for u, d in c.execute('SELECT username, disabled FROM users'):
    s = [r[0] for r in c.execute('SELECT scope FROM user_scopes WHERE username=?', (u,))]
    print(u, 'DISABLED' if d else 'active', s)
"
```

### Change a user's password

Replace `USERNAME` and `NEW_PASSWORD`:

```bash
uv run python -c "
import sqlite3, db_functions as db
from security import get_password_hash
c = sqlite3.connect(db.DEFAULT_DB)
with c:
    n = c.execute('UPDATE users SET hashed_password=? WHERE username=?',
                  (get_password_hash('NEW_PASSWORD').get_secret_value(), 'USERNAME')).rowcount
print('updated' if n else 'no such user')
"
```

This also works for `admin`.

### Disable or re-enable a user

A disabled user can't get new tokens, and their current tokens stop working.
Use `1` to disable and `0` to re-enable:

```bash
uv run python -c "
import sqlite3, db_functions as db
c = sqlite3.connect(db.DEFAULT_DB)
with c: c.execute('UPDATE users SET disabled=1 WHERE username=?', ('USERNAME',))
"
```

### Delete a user

**This can't be undone.** It also deletes all the runs and heartbeats owned by the
user. Make a copy of the database file first.

```bash
uv run python -c "
import sqlite3, db_functions as db
c = sqlite3.connect(db.DEFAULT_DB)
c.execute('PRAGMA foreign_keys=ON')
with c: c.execute('DELETE FROM users WHERE username=?', ('USERNAME',))
"
```
