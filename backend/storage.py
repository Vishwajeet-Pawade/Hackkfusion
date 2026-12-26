"""
Media storage helper for citizen & officer grievance evidence photos.

- Strips EXIF metadata (GPS tags, camera model, timestamps) via Pillow when
  requested or for sensitive/identity-hiding cases.
- Uploads binary image data to AWS S3 (boto3) when S3_BUCKET is configured,
  storing ONLY the object URL in the database.
- Enforces the 6 MB decoded payload limit and falls back cleanly in local dev
  when S3_BUCKET is unset.
"""

from __future__ import annotations

import base64
import io
import os
import uuid
from typing import Optional, Tuple

from fastapi import HTTPException

try:
    import boto3
except ImportError:
    boto3 = None

try:
    from PIL import Image
except ImportError:
    Image = None

MAX_PHOTO_BYTES = 6 * 1024 * 1024


def is_s3_configured() -> bool:
    bucket = (os.getenv("S3_BUCKET") or "").strip()
    return bool(bucket and not bucket.startswith("your_"))


def decode_photo_payload(photo_value: str) -> Tuple[bytes, str, str]:
    """Decodes a data URI or base64 image string into (bytes, content_type, ext)."""
    raw = (photo_value or "").strip()
    mime_type = "image/jpeg"
    ext = "jpg"
    b64_part = raw

    if raw.startswith("data:") and "," in raw:
        header, b64_part = raw.split(",", 1)
        mime_seg = header[5:].split(";", 1)[0].strip().lower()
        if mime_seg:
            mime_type = mime_seg
            sub = mime_seg.split("/")[-1]
            ext = "jpg" if sub == "jpeg" else (sub if sub in ("png", "webp", "gif") else "bin")

    try:
        decoded = base64.b64decode(b64_part, validate=False)
    except Exception:
        decoded = raw.encode("utf-8")

    if len(decoded) > MAX_PHOTO_BYTES:
        raise HTTPException(status_code=400, detail="Photo size exceeds maximum limit of 6 MB")
    return decoded, mime_type, ext


def strip_exif_bytes(image_bytes: bytes, mime_type: str = "image/jpeg") -> Tuple[bytes, str, str]:
    """
    Re-encodes image pixel data without EXIF/GPS/text metadata chunks.
    Falls back cleanly if the payload is not a decodable raster image.
    """
    if Image is None:
        return image_bytes, mime_type, ("png" if "png" in mime_type else "jpg")

    try:
        with Image.open(io.BytesIO(image_bytes)) as img:
            fmt = (img.format or "").upper()
            out = io.BytesIO()
            if fmt == "PNG" or "png" in mime_type.lower():
                clean_img = img.convert("RGBA" if img.mode in ("RGBA", "LA", "P") else "RGB")
                clean_img.save(out, format="PNG")
                return out.getvalue(), "image/png", "png"
            if fmt == "WEBP" or "webp" in mime_type.lower():
                clean_img = img.convert("RGB")
                clean_img.save(out, format="WEBP", quality=90)
                return out.getvalue(), "image/webp", "webp"

            clean_img = img.convert("RGB")
            clean_img.save(out, format="JPEG", quality=90)
            return out.getvalue(), "image/jpeg", "jpg"
    except Exception:
        ext = "png" if "png" in mime_type.lower() else "jpg"
        return image_bytes, mime_type, ext


def _build_s3_client():
    if boto3 is None:
        raise RuntimeError("boto3 is required when S3_BUCKET is configured.")
    region = (os.getenv("AWS_REGION") or "ap-south-1").strip() or "ap-south-1"
    endpoint = (os.getenv("S3_ENDPOINT_URL") or "").strip() or None
    return boto3.client("s3", region_name=region, endpoint_url=endpoint)


def _format_s3_url(bucket: str, key: str) -> str:
    custom_base = (os.getenv("S3_PUBLIC_BASE_URL") or "").strip().rstrip("/")
    if custom_base:
        return f"{custom_base}/{key}"
    endpoint = (os.getenv("S3_ENDPOINT_URL") or "").strip().rstrip("/")
    if endpoint:
        return f"{endpoint}/{bucket}/{key}"
    region = (os.getenv("AWS_REGION") or "ap-south-1").strip() or "ap-south-1"
    return f"https://{bucket}.s3.{region}.amazonaws.com/{key}"


def store_photo_url(
    photo_value: Optional[str],
    grievance_id: str,
    sensitive: bool = False,
    strip_exif: bool = False,
    scope: str = "evidence",
) -> Optional[str]:
    """
    Processes an uploaded photo payload:
    - Validates size <= 6 MB.
    - Strips EXIF when `sensitive=True` or `strip_exif=True`.
    - When S3_BUCKET is configured, uploads to S3 via boto3 and returns ONLY the S3 URL.
    - Otherwise returns a sanitized data URI (or passes through existing http(s) URLs).
    """
    if not photo_value:
        return None
    raw = str(photo_value).strip()
    if not raw:
        return None
    if raw.lower().startswith(("http://", "https://")):
        return raw

    raw_bytes, mime_type, ext = decode_photo_payload(raw)
    if sensitive or strip_exif:
        raw_bytes, mime_type, ext = strip_exif_bytes(raw_bytes, mime_type=mime_type)

    if is_s3_configured():
        bucket = os.getenv("S3_BUCKET", "").strip()
        prefix = (os.getenv("S3_PREFIX") or "grievances/photos").strip().strip("/")
        safe_gid = "".join(ch for ch in (grievance_id or "UNKNOWN") if ch.isalnum() or ch in ("-", "_"))
        key = f"{prefix}/{safe_gid}/{scope}_{uuid.uuid4().hex[:12]}.{ext}"
        client = _build_s3_client()
        client.put_object(
            Bucket=bucket,
            Key=key,
            Body=raw_bytes,
            ContentType=mime_type,
            ServerSideEncryption="AES256",
        )
        return _format_s3_url(bucket, key)

    encoded = base64.b64encode(raw_bytes).decode("ascii")
    return f"data:{mime_type};base64,{encoded}"
