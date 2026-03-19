from fastapi import APIRouter, HTTPException
from src.lib.season import get_season

router = APIRouter()


@router.get("/schedule/years")
def get_years():
    """Available years with F1 data."""
    current = get_season()
    return list(range(2018, current + 1))


@router.get("/schedule/races")
def get_race_names():
    """All unique circuit/event names across all years."""
    from src.f1_data import get_all_unique_race_names
    try:
        return get_all_unique_race_names()
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/schedule")
def get_schedule(year: int):
    """Race calendar for a given year."""
    from src.f1_data import get_race_weekends_by_year
    try:
        return get_race_weekends_by_year(year)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/schedule/by-place")
def get_schedule_by_place(place: str):
    """Historical race weekends at a circuit by name."""
    from src.f1_data import get_race_weekends_by_place
    try:
        return get_race_weekends_by_place(place)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
