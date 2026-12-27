"""
Media storage helper for citizen & officer grievance evidence (images + PDFs).

- Validates real file magic bytes (PNG, JPEG, WEBP, GIF, PDF) rather than
  relying on data URI extensions or MIME headers alone.
- Enforces the 6 MB decoded payload limit.
- Strips EXIF metadata (GPS tags, camera model, timestamps) on raster images
  via Pillow when requested or for sensitive/identity-hiding cases.
- Uploads binary media to AWS S3 (boto3) when S3_BUCKET is configured, storing
  ONLY the object URL in the database; falls back cleanly to data URIs in local dev.
"""

from __future__ import annotations

import base64
import binascii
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

MAX_MEDIA_BYTES = 6 * 1024 * 1024
MAX_PHOTO_BYTES = MAX_MEDIA_BYTES

_IMAGE_MIME_TYPES = {"image/png", "image/jpeg", "image/webp", "image/gif"}
_ALLOWED_MIME_TYPES = _IMAGE_MIME_TYPES | {"application/pdf"}


def is_s3_configured() -> bool:
    bucket = (os.getenv("S3_BUCKET") or "").strip()
    return bool(bucket and not bucket.startswith("your_"))


def detect_media_type(raw_bytes: bytes) -> Optional[Tuple[str, str]]:
    """
    Sniffs real binary magic bytes to determine (mime_type, ext).
    Returns None if the bytes do not match an allowed image or PDF format.
    """
    if not raw_bytes:
        return None
    if raw_bytes.lstrip().startswith(b"%PDF-"):
        return "application/pdf", "pdf"
    if raw_bytes.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png", "png"
    if raw_bytes.startswith(b"\xff\xd8\xff"):
        return "image/jpeg", "jpg"
    if raw_bytes.startswith((b"GIF87a", b"GIF89a")):
        return "image/gif", "gif"
    if len(raw_bytes) >= 12 and raw_bytes[:4] == b"RIFF" and raw_bytes[8:12] == b"WEBP":
        return "image/webp", "webp"
    return None


def decode_media_payload(media_value: str) -> Tuple[bytes, str, str]:
    """
    Decodes a data URI or base64 image/PDF string into (bytes, real_mime_type, real_ext),
    enforcing the <6 MB size limit and real magic-byte file-type validation.
    """
    raw = (media_value or "").strip()
    declared_mime = ""
    b64_part = raw

    if raw.startswith("data:") and "," in raw:
        header, b64_part = raw.split(",", 1)
        declared_mime = header[5:].split(";", 1)[0].strip().lower()
        if declared_mime and declared_mime not in _ALLOWED_MIME_TYPES:
            raise HTTPException(
                status_code=400,
                detail="Only PNG, JPEG, WEBP, GIF images or PDF attachments are supported.",
            )

    try:
        decoded = base64.b64decode(b64_part, validate=True)
    except (binascii.Error, ValueError):
        try:
            decoded = base64.b64decode(b64_part, validate=False)
        except Exception:
            raise HTTPException(status_code=400, detail="Invalid base64 media attachment payload.")

    if len(decoded) >= MAX_MEDIA_BYTES:
        raise HTTPException(status_code=400, detail="Attachment size must be strictly less than 6 MB")

    detected = detect_media_type(decoded)
    if detected is None:
        raise HTTPException(
            status_code=400,
            detail="Unsupported or disguised file type. Only valid PNG, JPEG, WEBP, GIF images or PDF files are accepted.",
        )

    real_mime, real_ext = detected
    if declared_mime:
        if declared_mime == "application/pdf" and real_mime != "application/pdf":
            raise HTTPException(
                status_code=400,
                detail="File content does not match declared PDF type.",
            )
        if declared_mime.startswith("image/") and real_mime not in _IMAGE_MIME_TYPES:
            raise HTTPException(
                status_code=400,
                detail="File content does not match declared image type.",
            )

    return decoded, real_mime, real_ext


def decode_photo_payload(photo_value: str) -> Tuple[bytes, str, str]:
    """Backwards-compatible alias for decode_media_payload."""
    return decode_media_payload(photo_value)


def strip_exif_bytes(image_bytes: bytes, mime_type: str = "image/jpeg") -> Tuple[bytes, str, str]:
    """
    Re-encodes image pixel data without EXIF/GPS/text metadata chunks.
    PDFs are returned unchanged (metadata stripping applies to raster images only).
    """
    if mime_type == "application/pdf" or (image_bytes and image_bytes.lstrip().startswith(b"%PDF-")):
        return image_bytes, "application/pdf", "pdf"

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
            if fmt == "GIF" or "gif" in mime_type.lower():
                clean_img = img.convert("RGBA" if img.mode in ("RGBA", "LA", "P") else "RGB")
                clean_img.save(out, format="GIF")
                return out.getvalue(), "image/gif", "gif"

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


def store_media_url(
    media_value: Optional[str],
    grievance_id: str,
    sensitive: bool = False,
    strip_exif: bool = False,
    scope: str = "evidence",
) -> Optional[str]:
    """
    Processes an uploaded image or PDF attachment:
    - Validates real magic bytes (PNG, JPEG, WEBP, GIF, PDF) and size (< 6 MB).
    - Strips EXIF on raster images when `sensitive=True` or `strip_exif=True`.
    - When S3_BUCKET is configured, uploads to S3 via boto3 and returns ONLY the S3 URL.
    - Otherwise returns a sanitized data URI (or passes through existing http(s) URLs).
    """
    if not media_value:
        return None
    raw = str(media_value).strip()
    if not raw:
        return None
    if raw.lower().startswith(("http://", "https://")):
        return raw

    raw_bytes, mime_type, ext = decode_media_payload(raw)
    if (sensitive or strip_exif) and mime_type != "application/pdf":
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


def store_photo_url(
    photo_value: Optional[str],
    grievance_id: str,
    sensitive: bool = False,
    strip_exif: bool = False,
    scope: str = "evidence",
) -> Optional[str]:
    """Backwards-compatible alias for store_media_url."""
    return store_media_url(
        media_value=photo_value,
        grievance_id=grievance_id,
        sensitive=sensitive,
        strip_exif=strip_exif,
        scope=scope,
    )
