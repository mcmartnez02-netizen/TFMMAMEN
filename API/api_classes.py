"""
Classes used by the API
"""

from datetime import datetime
from enum import Enum

from pydantic import BaseModel, Field, SecretStr, field_validator


class AvailableScopes(Enum):
    admin = "admin"
    read = "read"
    write = "write"


class HB_State(Enum):
    ESTRESADO = "Estresado"
    SENSIBLE = "Sensible"
    RELAJADO = "Relajado"
    LATENTE = "Latente"


class Heartbeat(BaseModel):
    device_timestamp: datetime
    bpm: int = Field(ge=20, le=250)
    state: HB_State
    seq: int

    @field_validator("state", mode="before")
    @classmethod
    def convert_state(cls, v):
        if isinstance(v, str):
            return HB_State(v)
        return v

    def __iter__(self):
        yield from [
            (k, v) if not type(v) is HB_State else (k, v.name)
            for (k, v) in self.__dict__.items()
            if not k.startswith("_")
        ]
        extra = self.__pydantic_extra__
        if extra:
            yield from extra.items()


class HeartbeatBatch(BaseModel):
    run_id: int
    items: list[Heartbeat] = Field(min_length=0, max_length=500)


class Token(BaseModel):
    access_token: str
    token_type: str


class TokenData(BaseModel):
    username: str | None = None
    scopes: list[str] = []


class User(BaseModel):
    username: str
    disabled: bool = False
    allowed_scopes: list[AvailableScopes] = []

    @field_validator("allowed_scopes", mode="before")
    @classmethod
    def convert_scopes(cls, v):
        if isinstance(v, list):
            return [
                AvailableScopes[item] if isinstance(item, str) else item for item in v
            ]
        return v


class UserRequest(User):
    password: SecretStr


class UserInDB(User):
    hashed_password: SecretStr


class StatsSummary(BaseModel):
    total: int = Field(ge=0, default=0)
    avg_bpm: float = Field(ge=0.0, le=250, default=0.0)
    min_bpm: int = Field(ge=0, le=250, default=0)
    max_bpm: int = Field(ge=0, le=250, default=0)


class StatsState(StatsSummary):
    state: HB_State
    percentage: float = Field(ge=0.0, le=100.0, default=0.0)
    
class Session(BaseModel):
    """
    We define a session as the continuous flow of heartbeats with less than a one-minute difference between consecutive heartbeats.
    """
    first_hearbeat: Heartbeat
    last_heartbeat: Heartbeat | None = None # If None session only has one heartbeat
    total_heartbeats: int = Field(ge=0, default=0)
    duration: float = Field(ge=0.0, default=0.0)  # Duration in seconds
    
class StatsSummaryTime(BaseModel):
    run_id: int
    avg_duration: float = Field(ge=0.0, default=0.0)  # Average duration in seconds
    max_duration: float = Field(ge=0.0, default=0.0)  # Maximum duration in seconds
    min_duration: float = Field(ge=0.0, default=0.0)  # Minimum duration in seconds
    sessions: list[Session] = Field(min_length=0, default=[])


class StatsSummaryState(StatsSummary):
    state_stats: list[StatsState]
