from fastapi import APIRouter
from pydantic import BaseModel
from typing import Optional

from src.lib.settings import get_settings

router = APIRouter()


class SettingsUpdate(BaseModel):
    cache_location: Optional[str] = None
    computed_data_location: Optional[str] = None


@router.get("/settings")
def read_settings():
    s = get_settings()
    return {
        "cache_location": s.cache_location,
        "computed_data_location": s.computed_data_location,
    }


@router.put("/settings")
def update_settings(body: SettingsUpdate):
    s = get_settings()
    if body.cache_location is not None:
        s.cache_location = body.cache_location
    if body.computed_data_location is not None:
        s.computed_data_location = body.computed_data_location
    s.save()
    return {
        "ok": True,
        "settings": {
            "cache_location": s.cache_location,
            "computed_data_location": s.computed_data_location,
        },
    }
