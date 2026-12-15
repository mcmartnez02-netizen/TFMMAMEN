"""Headless simulation of AplicacionExposicion, to test the API and the website.

Replays the same heart-rate CSVs through the same state machine and uploader as
the real app. Only the camera is replaced: presence toggles at random intervals.

    python main.py
    python main.py --min-seconds 40 --max-seconds 65 --seed 1

The API url and the default interval are in pyproject.toml, the credentials in
.env. Stop with Ctrl+C: the pending heartbeats are uploaded before exiting.
"""

import argparse
import logging
import signal
import sys
from pathlib import Path

import dotenv
import tomllib
from PySide6.QtCore import (
    QCoreApplication,
    QMetaObject,
    QObject,
    Qt,
    QThread,
    QTimer,
    Signal,
    Slot,
)

# Local imports
from presence_simulator import PresenceSimulator
from wearable import (
    DataUploader,
    HeartRateSimulator,
    HR_State,
    MonitorController,
    load_bpm_samples,
)

BASE_DIR = Path(__file__).parent
DATA_DIR = BASE_DIR / "data"
CONFIG_FILE = BASE_DIR / "pyproject.toml"

logger = logging.getLogger("simulador")


class SimulationUploader(DataUploader):
    """DataUploader that reports whether a run could be reserved.

    The original keeps uploading to run_id 0 when the API is down or the login
    fails, which the API always rejects.
    """

    run_reserved = Signal(int)
    start_failed = Signal()

    @Slot()
    def start_object(self) -> None:
        try:
            super().start_object()
        except Exception as e:  # noqa: BLE001
            logger.debug("Uploader start failed: %r", e)

        if self.run_id >= 1:
            self.run_reserved.emit(self.run_id)
        else:
            self.start_failed.emit()


class Simulation(QObject):
    """Lives in the main thread: starts the simulation once there is a run."""

    def __init__(
        self,
        heart: HeartRateSimulator,
        controller: MonitorController,
        presence: PresenceSimulator,
        api_url: str,
        parent: QObject | None = None,
    ) -> None:
        super().__init__(parent)
        self._heart = heart
        self._controller = controller
        self._presence = presence
        self._api_url = api_url
        self._state = controller.simulatorState
        controller.stateChanged.connect(self._on_state_changed)

    @Slot(int)
    def start(self, run_id: int) -> None:
        logger.info("Uploading to %s with run_id %d", self._api_url, run_id)
        logger.info("Initial state: %s", self._state)
        self._heart.start()
        self._presence.start()

    @Slot()
    def abort(self) -> None:
        logger.error(
            "Could not reserve a run at %s. Check that the API is running and "
            "the credentials in .env are valid.",
            self._api_url,
        )
        QCoreApplication.exit(1)

    @Slot()
    def _on_state_changed(self) -> None:
        new_state = self._controller.simulatorState
        logger.info("State: %s -> %s", self._state, new_state)
        self._state = new_state


def parse_args() -> argparse.Namespace:
    with open(CONFIG_FILE, "rb") as f:
        config = tomllib.load(f)["tool"]["simulation"]

    parser = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter
    )
    parser.add_argument(
        "--min-seconds",
        type=float,
        default=config["min_seconds"],
        help="shortest wait before presence toggles (default: %(default)s)",
    )
    parser.add_argument(
        "--max-seconds",
        type=float,
        default=config["max_seconds"],
        help="longest wait before presence toggles (default: %(default)s)",
    )
    parser.add_argument("--seed", type=int, help="repeat the same presence waits")
    args = parser.parse_args()
    if not 0 < args.min_seconds <= args.max_seconds:
        parser.error("the interval needs 0 < min-seconds <= max-seconds")
    return args


def main() -> int:
    args = parse_args()
    logging.basicConfig(
        level=logging.INFO, format="%(asctime)s %(levelname)-8s %(message)s"
    )
    dotenv.load_dotenv(BASE_DIR / ".env")

    app = QCoreApplication(sys.argv)

    sources = {
        state: load_bpm_samples(DATA_DIR / f"{state.value.lower()}.csv")
        for state in HR_State
    }
    sensible_seconds = sum(rr for rr, _ in sources[HR_State.SENSIBLE]) / 1000
    if args.max_seconds <= sensible_seconds:
        logger.warning(
            "Presence never lasts the %.0f s needed to leave Sensible by itself: "
            "Relajado and Latente will not be reached",
            sensible_seconds,
        )

    heart = HeartRateSimulator(sources, state=HR_State.ESTRESADO, parent=app)
    controller = MonitorController(heart, parent=app)
    presence = PresenceSimulator(
        args.min_seconds, args.max_seconds, args.seed, parent=app
    )

    api_thread = QThread()
    uploader = SimulationUploader(CONFIG_FILE)
    uploader.moveToThread(api_thread)

    simulation = Simulation(heart, controller, presence, uploader.api_url, parent=app)

    api_thread.started.connect(uploader.start_object)
    uploader.run_reserved.connect(simulation.start)
    uploader.start_failed.connect(simulation.abort)
    presence.presence_changed.connect(controller.update_presence)
    controller.reading_ready.connect(uploader.upload)

    for sig in (signal.SIGINT, signal.SIGTERM):
        signal.signal(sig, lambda *_: app.quit())
    # Python only handles signals while running Python code, and Qt's event loop
    # may be idle in C++ while the API connection is being made.
    wake_up = QTimer(app)
    wake_up.timeout.connect(lambda: None)
    wake_up.start(200)

    api_thread.start()
    exit_code = app.exec()

    logger.info("Stopping")
    presence.stop()
    QMetaObject.invokeMethod(uploader, "stop", Qt.BlockingQueuedConnection)
    api_thread.quit()
    if not api_thread.wait(5000):
        logger.warning("The API thread did not finish in time")

    if uploader.run_id >= 1:
        logger.info(
            "Run %d: %d heartbeats generated, %d not uploaded",
            uploader.run_id,
            uploader.seq,
            len(uploader.to_upload),
        )
    return exit_code


if __name__ == "__main__":
    sys.exit(main())
