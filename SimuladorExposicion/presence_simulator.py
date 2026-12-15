"""Stand-in for people_detection.PresenceWorker that needs no camera."""

import logging
import random

from PySide6.QtCore import QObject, QTimer, Signal, Slot

logger = logging.getLogger(__name__)


class PresenceSimulator(QObject):
    """Toggles presence after a random wait between min_seconds and max_seconds.

    Emits the same signal as PresenceWorker, so the controller cannot tell them apart.
    """

    presence_changed = Signal(bool)

    def __init__(
        self,
        min_seconds: float,
        max_seconds: float,
        seed: int | None = None,
        parent: QObject | None = None,
    ) -> None:
        super().__init__(parent)
        if not 0 < min_seconds <= max_seconds:
            raise ValueError(
                "The presence interval needs 0 < min_seconds <= max_seconds, "
                f"got {min_seconds} and {max_seconds}"
            )
        self.min_seconds = min_seconds
        self.max_seconds = max_seconds
        self.presence_near = False

        self._random = random.Random(seed)
        self._timer = QTimer(self)
        self._timer.setSingleShot(True)
        self._timer.timeout.connect(self._toggle)

    @Slot()
    def start(self) -> None:
        self._schedule()

    @Slot()
    def stop(self) -> None:
        self._timer.stop()

    def _schedule(self) -> None:
        wait = self._random.uniform(self.min_seconds, self.max_seconds)
        logger.info(
            "Presence %s for the next %.1f s",
            "ON" if self.presence_near else "OFF",
            wait,
        )
        self._timer.start(round(wait * 1000))

    @Slot()
    def _toggle(self) -> None:
        self.presence_near = not self.presence_near
        self._schedule()
        self.presence_changed.emit(self.presence_near)
