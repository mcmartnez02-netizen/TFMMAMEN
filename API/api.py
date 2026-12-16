import os
import sqlite3
from contextlib import asynccontextmanager
from datetime import UTC, datetime
from typing import Annotated, Literal

import db_functions as db  # Local import
from api_classes import (  # Local import
    AvailableScopes,
    Heartbeat,
    HeartbeatBatch,
    StatsSummary,
    StatsSummaryState,
    StatsSummaryTime,
    Token,
    User,
    UserRequest,
)
from fastapi import Depends, FastAPI, HTTPException, Query, Security
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import OAuth2PasswordRequestForm
from security import (
    get_current_active_user,
    get_password_hash,
    get_token,
)  # Local import


@asynccontextmanager
async def lifespan(app: FastAPI):
    conn = sqlite3.connect(db.DEFAULT_DB)
    db.init_schema(conn)
    db.admin_seed(conn)
    conn.execute("PRAGMA journal_mode=WAL")
    conn.close()
    yield


app = FastAPI(lifespan=lifespan)

# Browser pages (the website) live on another origin, so they need CORS.
# CORS_ORIGINS is a comma-separated list; the default covers the web's
# local dev server (5173) and `vite preview` (4173).
DEFAULT_CORS_ORIGINS = (
    "http://localhost:5173,http://127.0.0.1:5173,"
    "http://localhost:4173,http://127.0.0.1:4173"
)
CORS_ORIGINS = [
    o.strip()
    for o in os.environ.get("CORS_ORIGINS", DEFAULT_CORS_ORIGINS).split(",")
    if o.strip()
]
app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_methods=["GET", "POST"],
    allow_headers=["Authorization", "Content-Type"],
)

###########################################
###            AUTENTICATION            ###
###########################################


@app.post("/token")
def login_for_access_token(
    form_data: Annotated[OAuth2PasswordRequestForm, Depends()],
) -> Token:
    return get_token(form_data)


###########################################
###               USERS                 ###
###########################################


@app.get("/user/me/")
async def read_users_me(
    current_user: Annotated[User, Depends(get_current_active_user)],
) -> User:
    return current_user


@app.get("/user/scopes/")
async def user(
    current_user: Annotated[User, Depends(get_current_active_user)],
):
    return [
        {
            "username": current_user.username,
            "scopes": [scope.name for scope in current_user.allowed_scopes],
        }
    ]


@app.post("/user/create")
def api_user_create(
    new_user: UserRequest,
    current_user: Annotated[
        User, Security(get_current_active_user, scopes=[AvailableScopes.admin.name])
    ],
    conn: Annotated[sqlite3.Connection, Depends(db.get_conn)],
) -> dict[str, str]:
    try:
        db.create_new_user(
            conn, new_user, get_password_hash(new_user.password.get_secret_value())
        )
    except sqlite3.IntegrityError:
        raise HTTPException(
            status_code=409,
            detail=f"Username {new_user.username} is already in use. Pick another username.",
        )

    return {"created": "ok"}


# Health Check
@app.get("/status/")
async def read_system_status():
    return {"status": "ok"}


###########################################
###               UPLOAD                ###
###########################################


# Hearbeat Upload
@app.post("/runs/upload")
def upload(
    run_id: Annotated[int, Query(ge=1)],
    hb_items: list[Heartbeat],
    current_user: Annotated[
        User, Security(get_current_active_user, scopes=[AvailableScopes.write.name])
    ],
    conn: Annotated[sqlite3.Connection, Depends(db.get_conn)],
):
    try:
        inserted = db.insert_heartbeats(conn, current_user, run_id, hb_items)
    except LookupError:
        raise HTTPException(
            status_code=404,
            detail=f"The run with id {run_id} was not reserved yet. \
            Please reserve your run id before any upload at /new",
        )
    except PermissionError:
        raise HTTPException(
            status_code=403,
            detail=f"The run with id {run_id} does not belong to the user \
                {current_user.username}. Use already reserved run_id by this \
                user or reserve a new run at /new",
        )

    return {"inserted": inserted, "received": len(hb_items)}


###########################################
###               RUNS                  ###
###########################################
# New Run
@app.get("/runs/new")
def new_run(
    current_user: Annotated[
        User, Security(get_current_active_user, scopes=[AvailableScopes.write.name])
    ],
    conn: Annotated[sqlite3.Connection, Depends(db.get_conn)],
) -> dict[str, int]:

    id = db.create_new_run(conn, current_user)
    return {"run_id": id}


# Get the name of the owner of a run. This is used to check if the current user is allowed to upload heartbeats for this run.
@app.get("/runs/owner")
def run_owner(
    current_user: Annotated[
        User, Security(get_current_active_user, scopes=[AvailableScopes.read.name])
    ],
    conn: Annotated[sqlite3.Connection, Depends(db.get_conn)],
    run_id: Annotated[int, Query(ge=1)] | Literal["current"] = "current",
) -> dict[str, str]:

    if run_id == "current":
        run_id = db.get_current_run_id(conn)

    owner = db.get_run_owner(conn, run_id)
    if owner is None:
        raise HTTPException(
            status_code=404,
            detail=f"The run with id {run_id} was not reserved yet. \
            Please reserve your run id before any upload at /new",
        )
    return {"owner": owner}


# Get the name of the owner of a run. This is used to check if the current user is allowed to upload heartbeats for this run.
@app.get("/runs/list")
def list_runs(
    current_user: Annotated[
        User, Security(get_current_active_user, scopes=[AvailableScopes.read.name])
    ],
    conn: Annotated[sqlite3.Connection, Depends(db.get_conn)],
) -> dict[str, list[tuple[int, str]]]:
    runs = db.get_runs(conn)
    return {"runs": runs}


###########################################
###           READ HEARTBEATS           ###
###########################################
# Query runs: for statistics
@app.get("/runs/heartbeats")
def heartbeats(
    current_user: Annotated[
        User, Security(get_current_active_user, scopes=[AvailableScopes.read.name])
    ],
    conn: Annotated[sqlite3.Connection, Depends(db.get_conn)],
    run_id: Annotated[int, Query(ge=1)] | Literal["current"] = "current",
    limit: Annotated[int, Query(ge=1, le=500)] = 500,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> HeartbeatBatch:

    if run_id == "current":
        run_id = db.get_current_run_id(conn)

    batch: db.HeartbeatBatch = db.get_heartbeats(conn, run_id, limit, offset)
    return batch


@app.get("/runs/heartbeats/count")
def heartbeats_count(
    current_user: Annotated[User, Depends(get_current_active_user)],
    conn: Annotated[sqlite3.Connection, Depends(db.get_conn)],
    run_id: Annotated[int, Query(ge=1)] | Literal["current"] = "current",
) -> dict[str, int]:

    if run_id == "current":
        run_id = db.get_current_run_id(conn)

    n_entries = db.count_hearbeats(conn, run_id)
    return {"id": run_id, "entries": n_entries}


@app.get("/runs/heartbeats/date")
def heartbeats_date(
    current_user: Annotated[User, Depends(get_current_active_user)],
    conn: Annotated[sqlite3.Connection, Depends(db.get_conn)],
    start_date: Annotated[datetime, Query()],
    end_date: Annotated[datetime, Query()] | Literal["now"] | None = "now",
    run_id: Annotated[int, Query(ge=1)] | Literal["current"] = "current",
    limit: Annotated[int, Query(ge=1, le=500)] = 500,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> HeartbeatBatch:
    if run_id == "current":
        run_id = db.get_current_run_id(conn)

    if end_date is None or end_date == "now":
        end_date = datetime.now(UTC)

    return db.get_heartbeats_by_dates(conn, run_id, start_date, end_date, limit, offset)


###########################################
###                STATS                ###
###########################################


@app.get("/stats/summary")
def stat_summary(
    current_user: Annotated[
        User, Security(get_current_active_user, scopes=[AvailableScopes.read.name])
    ],
    run_id: Annotated[int, Query(ge=1)],
    conn: Annotated[sqlite3.Connection, Depends(db.get_conn)],
) -> StatsSummary:

    summary = db.stats_summary(conn, run_id)

    return summary


@app.get("/stats/summary/states")
def stats_states(
    current_user: Annotated[
        User, Security(get_current_active_user, scopes=[AvailableScopes.read.name])
    ],
    conn: Annotated[sqlite3.Connection, Depends(db.get_conn)],
    run_id: Annotated[int, Query(ge=1)],
) -> StatsSummaryState:

    summary = db.stats_by_state(conn, run_id)

    return summary


@app.get("/stats/summary/time")
def stats_time(
    current_user: Annotated[
        User, Security(get_current_active_user, scopes=[AvailableScopes.read.name])
    ],
    conn: Annotated[sqlite3.Connection, Depends(db.get_conn)],
    run_id: Annotated[int, Query(ge=1)],
) -> StatsSummaryTime:

    summary = db.stats_by_time(conn, run_id)

    return summary
