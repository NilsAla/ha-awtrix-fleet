"""Icon Library, Pillow 8x8 GIF converter, LaMetric catalog import, and SHA-256 clock sync."""

from __future__ import annotations

import base64
import hashlib
import io
import logging
from pathlib import Path
import re
from typing import TYPE_CHECKING, Any

from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.helpers.dispatcher import async_dispatcher_send
from PIL import Image, ImageSequence

from .api.http_client import AwtrixApiError
from .const import LAMETRIC_ICONS_API, SIGNAL_ICONS_UPDATED

if TYPE_CHECKING:
    from .coordinator import FleetManager

_LOGGER = logging.getLogger(__name__)
_ICON_ID_RE = re.compile(r"[^A-Za-z0-9_-]+")


def sanitize_icon_id(raw: str) -> str:
    cleaned = _ICON_ID_RE.sub("_", raw.strip()).strip("_")[:60]
    if not cleaned:
        raise ValueError("Invalid icon ID")
    return cleaned


def convert_image_to_8x8_gif(raw_bytes: bytes) -> tuple[bytes, bool]:
    """Convert an arbitrary GIF/PNG/JPEG into an AWTRIX-NG-compatible 8x8 GIF.

    Preserves animation frames and frame durations for animated GIFs.
    Returns (gif_bytes, is_animated).
    """
    with Image.open(io.BytesIO(raw_bytes)) as img:
        frames: list[Image.Image] = []
        durations: list[int] = []
        is_animated = bool(getattr(img, "is_animated", False)) and getattr(img, "n_frames", 1) > 1

        if is_animated:
            for frame in ImageSequence.Iterator(img):
                rgba = frame.convert("RGBA")
                bg = Image.new("RGBA", rgba.size, (0, 0, 0, 255))
                bg.alpha_composite(rgba)
                resized = bg.convert("RGB").resize((8, 8), Image.Resampling.NEAREST)
                frames.append(resized.convert("P", palette=Image.Palette.ADAPTIVE, colors=64))
                durations.append(int(frame.info.get("duration", 100) or 100))
        else:
            rgba = img.convert("RGBA")
            bg = Image.new("RGBA", rgba.size, (0, 0, 0, 255))
            bg.alpha_composite(rgba)
            resized = bg.convert("RGB").resize((8, 8), Image.Resampling.NEAREST)
            frames.append(resized.convert("P", palette=Image.Palette.ADAPTIVE, colors=64))
            durations.append(100)

        out = io.BytesIO()
        if len(frames) > 1:
            frames[0].save(
                out,
                format="GIF",
                save_all=True,
                append_images=frames[1:],
                duration=durations,
                loop=0,
                disposal=2,
            )
            return out.getvalue(), True

        frames[0].save(out, format="GIF")
        return out.getvalue(), False


class IconLibraryManager:
    """Manages local 8x8 icons, LaMetric catalog cache, and SHA-256 sync to clocks."""

    def __init__(self, fleet: FleetManager) -> None:
        self._fleet = fleet

    @property
    def icons_dir(self) -> Path:
        return self._fleet.storage.icons_dir

    def icon_path(self, icon_id: str) -> Path:
        return self.icons_dir / f"{sanitize_icon_id(icon_id)}.gif"

    def _read_preview_data_url_sync(self, path: Path) -> str | None:
        if not path.exists():
            return None
        raw = path.read_bytes()
        return f"data:image/gif;base64,{base64.b64encode(raw).decode('ascii')}"

    def _write_icon_file_sync(self, path: Path, data: bytes) -> None:
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)

    def _delete_icon_file_sync(self, path: Path) -> None:
        path.unlink(missing_ok=True)

    async def async_list_icons(
        self,
        *,
        search: str | None = None,
        source: str | None = None,
        limit: int = 200,
        offset: int = 0,
        include_preview: bool = True,
    ) -> dict[str, Any]:
        items, total = await self._fleet.storage.database.async_list_icons(
            search=search, source=source, limit=limit, offset=offset
        )
        if include_preview:
            for item in items:
                p = self.icon_path(item["icon_id"])
                item["data_url"] = await self._fleet.hass.async_add_executor_job(
                    self._read_preview_data_url_sync, p
                )
        return {"items": items, "total": total, "limit": limit, "offset": offset}

    async def async_save_icon_bytes(
        self,
        *,
        icon_id: str,
        raw_bytes: bytes,
        alias: str | None = None,
        source: str = "custom",
        tags: list[str] | None = None,
    ) -> dict[str, Any]:
        """Convert image bytes to 8x8 GIF, save on disk, and record SHA-256 metadata."""
        clean_id = sanitize_icon_id(icon_id)
        gif_bytes, animated = await self._fleet.hass.async_add_executor_job(
            convert_image_to_8x8_gif, raw_bytes
        )
        sha256 = hashlib.sha256(gif_bytes).hexdigest()
        target_path = self.icon_path(clean_id)
        await self._fleet.hass.async_add_executor_job(
            self._write_icon_file_sync, target_path, gif_bytes
        )
        await self._fleet.storage.database.async_upsert_icon(
            icon_id=clean_id,
            alias=alias or None,
            source=source,
            sha256=sha256,
            size_bytes=len(gif_bytes),
            animated=animated,
            tags=tags or [],
        )
        async_dispatcher_send(self._fleet.hass, SIGNAL_ICONS_UPDATED)
        return {
            "icon_id": clean_id,
            "alias": alias,
            "source": source,
            "sha256": sha256,
            "size_bytes": len(gif_bytes),
            "animated": animated,
            "tags": tags or [],
            "data_url": f"data:image/gif;base64,{base64.b64encode(gif_bytes).decode('ascii')}",
        }

    async def async_upload_base64(
        self,
        *,
        icon_id: str,
        data_base64: str,
        alias: str | None = None,
        tags: list[str] | None = None,
    ) -> dict[str, Any]:
        b64 = data_base64.split(",", 1)[1] if "," in data_base64 else data_base64
        raw = base64.b64decode(b64)
        return await self.async_save_icon_bytes(
            icon_id=icon_id, raw_bytes=raw, alias=alias, source="custom", tags=tags
        )

    async def async_delete_icon(self, icon_id: str) -> bool:
        clean_id = sanitize_icon_id(icon_id)
        await self._fleet.hass.async_add_executor_job(
            self._delete_icon_file_sync, self.icon_path(clean_id)
        )
        removed = await self._fleet.storage.database.async_delete_icon(clean_id)
        if removed:
            async_dispatcher_send(self._fleet.hass, SIGNAL_ICONS_UPDATED)
        return removed

    async def async_search_lametric(
        self,
        *,
        query: str = "",
        page: int = 0,
        page_size: int = 24,
        refresh_remote: bool = False,
    ) -> dict[str, Any]:
        """Search LaMetric catalog via SQLite cache with live API fallback/pagination."""
        offset = max(0, page) * page_size
        items, total = await self._fleet.storage.database.async_search_lametric(
            query=query, limit=page_size, offset=offset
        )
        if total == 0 or refresh_remote:
            fetched = await self._async_fetch_lametric_page(query=query, page=page, page_size=page_size)
            if fetched:
                await self._fleet.storage.database.async_cache_lametric_icons(fetched)
                items, total = await self._fleet.storage.database.async_search_lametric(
                    query=query, limit=page_size, offset=offset
                )
        return {"items": items, "total": total, "page": page, "page_size": page_size}

    async def _async_fetch_lametric_page(
        self, *, query: str = "", page: int = 0, page_size: int = 40
    ) -> list[dict[str, Any]]:
        session = async_get_clientsession(self._fleet.hass)
        params: dict[str, Any] = {"page": page, "page_size": min(100, page_size), "order": "popular"}
        if query.strip():
            params["search"] = query.strip()
        try:
            async with session.get(LAMETRIC_ICONS_API, params=params, timeout=15) as resp:
                if resp.status != 200:
                    return []
                payload = await resp.json()
        except Exception as exc:  # noqa: BLE001
            _LOGGER.debug("LaMetric catalog request failed: %s", exc)
            return []

        raw_list = payload.get("data", []) if isinstance(payload, dict) else []
        results: list[dict[str, Any]] = []
        for entry in raw_list:
            if not isinstance(entry, dict) or entry.get("id") is None:
                continue
            thumb = entry.get("thumb") if isinstance(entry.get("thumb"), dict) else {}
            results.append(
                {
                    "id": str(entry["id"]),
                    "title": str(entry.get("title") or entry["id"]),
                    "type": str(entry.get("type") or "picture"),
                    "thumb_url": str(
                        thumb.get("original")
                        or thumb.get("small")
                        or f"https://developer.lametric.com/content/apps/icon_thumbs/{entry['id']}.gif"
                    ),
                }
            )
        return results

    async def async_import_lametric(
        self,
        lametric_id: str,
        *,
        alias: str | None = None,
        tags: list[str] | None = None,
    ) -> dict[str, Any]:
        """Download a LaMetric icon by ID, convert to 8x8 GIF, and store with numeric ID."""
        clean_id = sanitize_icon_id(str(lametric_id))
        session = async_get_clientsession(self._fleet.hass)
        urls = [
            f"https://developer.lametric.com/content/apps/icon_thumbs/{clean_id}.gif",
            f"https://developer.lametric.com/content/apps/icon_thumbs/{clean_id}.png",
            f"https://developer.lametric.com/content/apps/icon_thumbs/{clean_id}",
        ]
        raw_bytes: bytes | None = None
        for url in urls:
            try:
                async with session.get(url, timeout=15) as resp:
                    if resp.status == 200:
                        data = await resp.read()
                        if data:
                            raw_bytes = data
                            break
            except Exception:  # noqa: BLE001
                continue

        if not raw_bytes:
            raise ValueError(f"Could not download LaMetric icon '{clean_id}'")

        return await self.async_save_icon_bytes(
            icon_id=clean_id,
            raw_bytes=raw_bytes,
            alias=alias or f"LaMetric {clean_id}",
            source="lametric",
            tags=tags or ["lametric"],
        )

    async def async_sync_to_clocks(
        self,
        *,
        target_uids: list[str] | None = None,
        icon_ids: list[str] | None = None,
    ) -> dict[str, Any]:
        """Sync local library icons to target clocks using filename/size diff + SHA-256 tracking."""
        all_icons, _ = await self._fleet.storage.database.async_list_icons(limit=500)
        if icon_ids:
            wanted = {sanitize_icon_id(i) for i in icon_ids}
            icons = [i for i in all_icons if i["icon_id"] in wanted]
        else:
            icons = all_icons

        uids = target_uids or sorted(self._fleet.clocks.keys())
        report: dict[str, Any] = {}

        for uid in uids:
            if uid not in self._fleet.clocks:
                continue
            client = self._fleet.get_http_client(uid, timeout=15.0)
            uploaded: list[str] = []
            skipped: list[str] = []
            errors: list[str] = []
            try:
                remote = await client.get_files(directory="/ICONS")
                remote_files: dict[str, int] = {}
                for entry in remote.get("files", []) if isinstance(remote, dict) else []:
                    if isinstance(entry, dict) and entry.get("name"):
                        remote_files[str(entry["name"])] = int(entry.get("size", -1))

                for icon in icons:
                    fname = f"{icon['icon_id']}.gif"
                    path = self.icon_path(icon["icon_id"])
                    if not path.exists():
                        continue
                    data = await self._fleet.hass.async_add_executor_job(path.read_bytes)
                    if remote_files.get(fname) == len(data):
                        skipped.append(icon["icon_id"])
                        continue
                    try:
                        await client.upload_file(data, fname, directory="/ICONS", content_type="image/gif")
                        uploaded.append(icon["icon_id"])
                    except AwtrixApiError as exc:
                        errors.append(f"{fname}: {exc}")
            except AwtrixApiError as exc:
                errors.append(str(exc))

            report[uid] = {
                "uploaded": uploaded,
                "skipped": skipped,
                "errors": errors,
            }

        return {"clocks": report, "total_icons": len(icons)}
