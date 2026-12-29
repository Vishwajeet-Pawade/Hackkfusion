"""Tests for E4: photo evidence verification (reused, missing metadata, matched)."""

import base64
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from models import Base
from photo_evidence import verify_and_record_photo


def _make_db():
    engine = create_engine("sqlite:///:memory:")
    Base.metadata.create_all(bind=engine)
    return sessionmaker(bind=engine)()


def _b64(data: bytes) -> str:
    return base64.b64encode(data).decode("ascii")


def test_matched_photo_with_consistent_metadata():
    db = _make_db()
    res = verify_and_record_photo(
        db,
        grievance_id="GRV-E4-001",
        image_b64=_b64(b"unique-repair-photo-bytes-1"),
        exif_lat=19.1383,
        exif_lon=77.3210,
        exif_time="2026-12-30T10:00:00",
        expected_lat=19.1385,
        expected_lon=77.3211,
        submitted_at="2026-12-29T10:00:00",
    )
    assert res["verdict"] == "MATCHED"
    assert res["needs_human_review"] is False


def test_reused_photo_flagged_suspicious():
    db = _make_db()
    img = _b64(b"same-photo-bytes-reused-everywhere")
    verify_and_record_photo(db, "GRV-E4-A", img, exif_lat=19.13, exif_lon=77.32, exif_time="2026-12-30T10:00:00", expected_lat=19.13, expected_lon=77.32, submitted_at="2026-12-29T10:00:00")
    res = verify_and_record_photo(db, "GRV-E4-B", img, exif_lat=19.13, exif_lon=77.32, exif_time="2026-12-30T11:00:00", expected_lat=19.13, expected_lon=77.32, submitted_at="2026-12-29T10:00:00")
    assert res["verdict"] == "SUSPICIOUS"
    assert res["needs_human_review"] is True
    assert any("REUSED_PHOTO" in r for r in res["reasons"])


def test_missing_metadata_is_uncertain_not_cheating():
    db = _make_db()
    res = verify_and_record_photo(db, "GRV-E4-C", _b64(b"no-exif-photo-bytes"))
    assert res["verdict"] == "UNCERTAIN"
    assert res["needs_human_review"] is True
    assert any("not proof of cheating" in r for r in res["reasons"])
