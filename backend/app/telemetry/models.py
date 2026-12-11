from typing import Annotated, Literal
from uuid import UUID

from pydantic import AwareDatetime, Field, StrictBool, model_validator

from ..access.identity import Input


class Coordinates(Input):
    fix: StrictBool
    lat: Annotated[float, Field(strict=True, ge=-90, le=90)] | None = None
    lng: Annotated[float, Field(strict=True, ge=-180, le=180)] | None = None
    speed_kmh: Annotated[float, Field(strict=True, ge=0, allow_inf_nan=False)] | None = None
    course_deg: Annotated[float, Field(strict=True, ge=0, lt=360)] | None = None

    @model_validator(mode="after")
    def valid_fix(self):
        if self.fix != (self.lat is not None) or self.fix != (self.lng is not None):
            raise ValueError("Send both coordinates with a valid fix and neither without a fix")
        return self


class GPSMessage(Input):
    schema_version: Literal[1]
    type: Literal["gps.fix"]
    device_id: Annotated[str, Field(min_length=1, max_length=80)]
    message_id: UUID
    captured_at: AwareDatetime
    gps: Coordinates


class PhoneLocation(Input):
    message_id: UUID
    captured_at: AwareDatetime
    lat: Annotated[float, Field(strict=True, ge=-90, le=90)]
    lng: Annotated[float, Field(strict=True, ge=-180, le=180)]
