# Configuration and Deployment

## Requirements

- Python 3.11 or newer. The version is pinned in `.python-version`.
- [uv](https://docs.astral.sh/uv/). Dependencies are declared in `pyproject.toml`
  and locked in `uv.lock`.

Run every command in this document from the `API/` folder.

## Settings

`settings.py` needs two values. The server refuses to start if either one is
missing.

| Value | Secret file | Environment variable | Content |
|---|---|---|---|
| JWT signing key | `secrets/app_secretkey` | `MY_APP__SECRETKEY` | A long random string |
| Initial admin password | `secrets/db_adminPsswrd` | `MY_DB__ADMINPSSWRD` | The Argon2 **hash** of the admin password, not the password itself |

When both a secret file and an environment variable are set, the environment
variable wins. The `secrets/` folder is gitignored, so never commit it. A
`directory "…/secrets" does not exist` warning at startup is harmless when you use
environment variables.

Optional:

| Environment variable | Default | Meaning |
|---|---|---|
| `DB_PATH` | `API/database/default.db` | Where the SQLite file lives. The folder is created if it doesn't exist |
| `CORS_ORIGINS` | `http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173,http://127.0.0.1:4173` | Comma-separated origins whose browser pages may call the API: the website's local dev server and `vite preview` by default. In production, set it to the website's own origin, for example `https://wishuwerehere.example` |

### Generating the values

```bash
# JWT signing key
openssl rand -hex 32

# Hash of the admin password (replace the password)
uv run python -c "from pwdlib import PasswordHash; print(PasswordHash.recommended().hash('MyAdminPassword'))"
```

`python security.py` also prints a hash, but it can only run after the settings
already exist. On a fresh setup, use the command above.

To store them as files:

```bash
mkdir -p secrets
openssl rand -hex 32 > secrets/app_secretkey
uv run python -c "from pwdlib import PasswordHash; print(PasswordHash.recommended().hash('MyAdminPassword'))" > secrets/db_adminPsswrd
```

### How the admin account is created

On every startup the server creates any missing tables. If no user named `admin`
exists, it also creates one with all three scopes (`admin`, `read`, `write`), using
the configured hash as its password.

The hash is **only used when `admin` is created for the first time**. Changing the
secret afterwards doesn't change the password of an existing admin. To change it,
see [Changing a user's password](admin-manual.md#change-a-users-password).

## Running locally

```bash
uv sync                      # install dependencies, dev tools included
uv run fastapi dev           # development server with auto-reload on http://127.0.0.1:8000
```

`fastapi dev` finds the app through `[tool.fastapi] entrypoint = "api:app"` in
`pyproject.toml`. To serve the API to other machines on the network:

```bash
uv run uvicorn api:app --host 0.0.0.0 --port 8000
```

Then open <http://localhost:8000/docs>.
For endpoint paths, scopes, and request/response examples, see the
[API reference](api-reference.md).

## Tests

```bash
uv run pytest
```

The tests never touch `database/default.db`. Each test redirects
`db_functions.DEFAULT_DB` to a temporary file (see `tests/conftest.py`).

## Deploying to Railway

The `API/` folder is deployed as its own service. `railway.json` sets the builder
(Railpack), the start command (`uvicorn api:app --host 0.0.0.0 --port $PORT`) and
the healthcheck (`/status/`).

1. Push the repository to GitHub. In Railway, choose **New Project → Deploy from
   GitHub repo** and select the repository.
2. Under **Service → Settings → Source → Root Directory**, enter `/API`.
3. Under **Settings → Config-as-code → Railway config file**, enter `/API/railway.json`.
   This path doesn't follow the root directory, so it must be absolute.
4. Under **Variables**, add:
   - `MY_APP__SECRETKEY`: the output of `openssl rand -hex 32`.
   - `MY_DB__ADMINPSSWRD`: the admin password hash.
   - `DB_PATH`: `/data/default.db`.
5. **Attach a Volume** to the service with mount path `/data`. Without it, the
   database is wiped on every redeploy.
6. Keep the service at **one replica**. Only one process can safely use the
   SQLite file on a volume.
7. Under **Settings → Networking**, click **Generate Domain**. The API is then
   reachable at `https://<name>.up.railway.app`, and its docs at
   `https://<name>.up.railway.app/docs`.

After deploying, check the following:

```bash
curl https://<name>.up.railway.app/status/          # {"status":"ok"}
```

Then log in as `admin` (see the [administrator manual](admin-manual.md)). Redeploy
once and confirm your users are still there, which proves the volume persists.
