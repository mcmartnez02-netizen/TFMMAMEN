"""Reading heartbeats by date range: what the website's live chart relies on."""

import sqlite3

import pytest


def beat(seq: int, when: str) -> dict:
    return {"device_timestamp": when, "bpm": 80 + seq, "state": "Relajado", "seq": seq}


@pytest.fixture
def dated_run(client, writer):
    """Four beats one second apart, in the format the app uploads (UTC, ms, Z)."""
    run_id = client.get("/runs/new", headers=writer).json()["run_id"]
    response = client.post(
        f"/runs/upload?run_id={run_id}",
        headers=writer,
        json=[beat(i, f"2026-01-01T10:00:0{i}.250Z") for i in range(4)],
    )
    assert response.status_code == 200, response.text
    return run_id


def read(client, headers, **params):
    response = client.get("/runs/heartbeats/date", headers=headers, params=params)
    assert response.status_code == 200, response.text
    return response.json()


def seqs(body: dict) -> list[int]:
    return [hb["seq"] for hb in body["items"]]


def test_returns_only_beats_inside_the_range(client, reader, dated_run):
    body = read(
        client,
        reader,
        run_id=dated_run,
        start_date="2026-01-01T10:00:01.000Z",
        end_date="2026-01-01T10:00:02.250Z",
    )
    assert body["run_id"] == dated_run
    assert seqs(body) == [1, 2]


def test_end_defaults_to_now_and_run_to_current(client, reader, dated_run):
    body = read(client, reader, start_date="2026-01-01T10:00:02.000Z")
    assert body["run_id"] == dated_run
    assert seqs(body) == [2, 3]


def test_timestamps_come_back_in_utc_without_offset(client, reader, dated_run):
    """The website adds the missing Z itself; a change here would shift its clock."""
    body = read(client, reader, start_date="2026-01-01T10:00:03.000Z")
    assert body["items"][0]["device_timestamp"] == "2026-01-01T10:00:03.250000"


def test_pagination(client, reader, dated_run):
    body = read(client, reader, start_date="2026-01-01T00:00:00Z", limit=2, offset=1)
    assert seqs(body) == [1, 2]


def test_empty_range_is_an_empty_batch(client, reader, dated_run):
    assert seqs(read(client, reader, start_date="2026-01-02T00:00:00Z")) == []


def test_date_query_uses_the_index(client, db_path):
    """Every visitor polls this query: it must not scan the whole run."""
    conn = sqlite3.connect(db_path)
    plan = conn.execute(
        """EXPLAIN QUERY PLAN SELECT seq FROM heartbeats
           WHERE run_id = 1 AND device_timestamp >= 'a' AND device_timestamp <= 'b'
           ORDER BY seq"""
    ).fetchall()
    conn.close()
    assert any("idx_heartbeats_run_date" in row[3] for row in plan)
