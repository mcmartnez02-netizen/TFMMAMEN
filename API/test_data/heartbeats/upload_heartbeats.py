#!/usr/bin/env python3
"""Reserve an API run and upload the adjacent synthetic heartbeat CSV."""

import argparse
import csv
import getpass
import json
import os
from datetime import datetime
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen


VALID_STATES = {"Estresado", "Sensible", "Relajado", "Latente"}
CSV_PATH = Path(__file__).with_name("heartbeats.csv")


def api_request(
    url: str,
    *,
    method: str = "GET",
    token: str | None = None,
    form: dict[str, str] | None = None,
    payload: object | None = None,
) -> dict:
    headers = {"Accept": "application/json"}
    body = None

    if form is not None:
        body = urlencode(form).encode("utf-8")
        headers["Content-Type"] = "application/x-www-form-urlencoded"
    elif payload is not None:
        body = json.dumps(payload).encode("utf-8")
        headers["Content-Type"] = "application/json"

    if token:
        headers["Authorization"] = f"Bearer {token}"

    request = Request(url, data=body, headers=headers, method=method)
    try:
        with urlopen(request, timeout=20) as response:
            response_body = response.read().decode("utf-8")
    except HTTPError as exc:
        details = exc.read().decode("utf-8", errors="replace")
        raise RuntimeError(
            f"{method} {url} failed with HTTP {exc.code}: {details}"
        ) from exc
    except URLError as exc:
        raise RuntimeError(f"Could not reach {url}: {exc.reason}") from exc

    try:
        return json.loads(response_body)
    except json.JSONDecodeError as exc:
        raise RuntimeError(f"{method} {url} returned invalid JSON") from exc


def read_heartbeats(path: Path) -> list[dict[str, object]]:
    heartbeats: list[dict[str, object]] = []
    with path.open(newline="", encoding="utf-8") as csv_file:
        reader = csv.DictReader(csv_file)
        expected_columns = {"device_timestamp", "bpm", "state", "seq"}
        if reader.fieldnames is None or not expected_columns.issubset(reader.fieldnames):
            raise ValueError(
                "CSV must contain device_timestamp, bpm, state, and seq columns"
            )

        for line_number, row in enumerate(reader, start=2):
            try:
                timestamp = row["device_timestamp"].strip()
                datetime.fromisoformat(timestamp)
                state = row["state"].strip()
                if state not in VALID_STATES:
                    raise ValueError(f"unknown state {state!r}")
                bpm = int(row["bpm"])
                seq = int(row["seq"])
                if not 20 <= bpm <= 250:
                    raise ValueError(f"bpm {bpm} is outside the API's 20-250 range")
            except (AttributeError, TypeError, ValueError) as exc:
                raise ValueError(f"Invalid CSV row {line_number}: {exc}") from exc

            heartbeats.append(
                {
                    "device_timestamp": timestamp,
                    "bpm": bpm,
                    "state": state,
                    "seq": seq,
                }
            )

    if not heartbeats:
        raise ValueError(f"No heartbeat rows found in {path}")
    return heartbeats


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--base-url",
        default=os.getenv("API_BASE_URL", "http://127.0.0.1:8000"),
        help="API root URL (default: http://127.0.0.1:8000)",
    )
    parser.add_argument(
        "--username",
        default=os.getenv("API_USERNAME", "bot"),
        help="API username (default: bot)",
    )
    parser.add_argument(
        "--run_id",
        default=None,
        help="Optional run_id to use instead of creating a new run",
    )
    
    args = parser.parse_args()
    password = os.getenv("API_PASSWORD") or getpass.getpass("API password: ")

    base_url = args.base_url.rstrip("/")
    heartbeats = read_heartbeats(CSV_PATH)
    token_response = api_request(
        f"{base_url}/token",
        method="POST",
        form={"username": args.username, "password": password, "scope": "write"},
    )
    token = token_response["access_token"]
    
    run_id = args.run_id
            
    if run_id is None:
        run_response = api_request(f"{base_url}/runs/new", token=token)
        run_id = run_response["run_id"]
    else:
        try:
            run_id = int(run_id)
        except ValueError:
            raise ValueError(f"Invalid run_id {run_id!r}, must be an integer")       
        
    

    uploaded = 0
    for offset in range(0, len(heartbeats), 500):
        batch = heartbeats[offset : offset + 500]
        result = api_request(
            f"{base_url}/runs/upload?run_id={run_id}",
            method="POST",
            token=token,
            payload=batch,
        )
        uploaded += result["received"]

    print(f"In run_id {run_id} and uploaded {uploaded} heartbeats.")


if __name__ == "__main__":
    main()
