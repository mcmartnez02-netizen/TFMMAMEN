"""Sessions of a run: /stats/summary/time."""

from datetime import datetime, timedelta


def upload(client, headers, offsets: list[float]) -> int:
    """Reserve a run and upload one beat per offset (seconds from the start)."""
    start = datetime(2026, 1, 1, 10, 0, 0)
    run_id = client.get("/runs/new", headers=headers).json()["run_id"]
    response = client.post(
        f"/runs/upload?run_id={run_id}",
        headers=headers,
        json=[
            {
                "device_timestamp": (start + timedelta(seconds=s)).isoformat() + "Z",
                "bpm": 80,
                "state": "Relajado",
                "seq": i,
            }
            for i, s in enumerate(offsets)
        ],
    )
    assert response.status_code == 200, response.text
    return run_id


def stats(client, headers, run_id: int) -> dict:
    response = client.get(f"/stats/summary/time?run_id={run_id}", headers=headers)
    assert response.status_code == 200, response.text
    return response.json()


def test_run_with_more_than_500_heartbeats(client, writer, reader):
    """It used to fail with a 500: the run was read as a single page of the API."""
    run_id = upload(client, writer, [i * 0.5 for i in range(1201)])
    body = stats(client, reader, run_id)
    assert [s["total_heartbeats"] for s in body["sessions"]] == [1201]
    assert body["sessions"][0]["last_heartbeat"]["seq"] == 1200
    assert body["max_duration"] == 600


def test_more_than_a_minute_apart_starts_another_session(client, writer, reader):
    run_id = upload(client, writer, [0, 60, 121, 131, 500])
    body = stats(client, reader, run_id)
    assert [
        (s["first_hearbeat"]["seq"], s["total_heartbeats"], s["duration"])
        for s in body["sessions"]
    ] == [(0, 2, 60), (2, 2, 10), (4, 1, 0)]
    assert body["sessions"][2]["last_heartbeat"] is None


def test_empty_run_has_no_sessions(client, writer, reader):
    run_id = client.get("/runs/new", headers=writer).json()["run_id"]
    body = stats(client, reader, run_id)
    assert body["sessions"] == []
    assert body["avg_duration"] == 0
