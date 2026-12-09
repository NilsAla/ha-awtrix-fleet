"""Async HTTP API client for AWTRIX NG clocks."""

from __future__ import annotations

import io
import json
from typing import Any
import zipfile

import aiohttp

from ..models import ClockConfig


class AwtrixApiError(Exception):
    """Base error raised for AWTRIX NG HTTP API failures."""

    def __init__(
        self,
        message: str,
        *,
        status: int | None = None,
        code: str | None = None,
        field: str | None = None,
    ) -> None:
        super().__init__(message)
        self.status = status
        self.code = code
        self.field = field


class AwtrixAuthError(AwtrixApiError):
    """Raised on HTTP 401 Unauthorized."""


class AwtrixConnectionError(AwtrixApiError):
    """Raised when the clock cannot be reached."""


def build_backup_zip(
    *,
    system_data: dict[str, Any] | None = None,
    settings_data: dict[str, Any] | None = None,
    apploop_data: dict[str, Any] | None = None,
) -> bytes:
    """Build an uncompressed AWTRIX NG backup ZIP (manifest.json first) for POST /api/v1/restore."""
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, mode="w", compression=zipfile.ZIP_STORED) as zf:
        manifest = {"app": "awtrix-ng", "backupFormat": 1}
        zf.writestr("manifest.json", json.dumps(manifest))
        if system_data is not None:
            zf.writestr("config/system.json", json.dumps(system_data))
        if settings_data is not None:
            zf.writestr("config/settings.json", json.dumps(settings_data))
        if apploop_data is not None:
            zf.writestr("apploop.json", json.dumps(apploop_data))
    return buf.getvalue()


class AwtrixHttpClient:
    """Async aiohttp client for a single AWTRIX NG clock."""

    def __init__(
        self,
        session: aiohttp.ClientSession,
        host: str,
        port: int = 80,
        *,
        auth_user: str = "",
        auth_pass: str = "",
        timeout: float = 10.0,
    ) -> None:
        self._session = session
        self.host = host
        self.port = port
        self._auth_user = auth_user
        self._auth_pass = auth_pass
        self._timeout = aiohttp.ClientTimeout(total=timeout)

    @classmethod
    def from_clock_config(
        cls,
        session: aiohttp.ClientSession,
        config: ClockConfig,
        timeout: float = 10.0,
    ) -> AwtrixHttpClient:
        """Create a client from a ClockConfig."""
        return cls(
            session=session,
            host=config.host,
            port=config.port,
            auth_user=config.auth_user if config.auth_enabled else "",
            auth_pass=config.auth_pass if config.auth_enabled else "",
            timeout=timeout,
        )

    @property
    def base_url(self) -> str:
        if self.port == 80:
            return f"http://{self.host}"
        return f"http://{self.host}:{self.port}"

    def _auth(self) -> aiohttp.BasicAuth | None:
        if self._auth_user:
            return aiohttp.BasicAuth(self._auth_user, self._auth_pass)
        return None

    async def _request_json(
        self,
        method: str,
        path: str,
        *,
        json_body: dict[str, Any] | None = None,
        timeout: aiohttp.ClientTimeout | None = None,
    ) -> Any:
        url = f"{self.base_url}{path}"
        headers = {"Accept": "application/json"}
        if json_body is not None:
            headers["Content-Type"] = "application/json"

        try:
            async with self._session.request(
                method,
                url,
                json=json_body,
                headers=headers,
                auth=self._auth(),
                timeout=timeout or self._timeout,
            ) as resp:
                raw = await resp.read()
                text = raw.decode("utf-8", errors="replace")
                if resp.status == 401:
                    raise AwtrixAuthError("Authentication required", status=401, code="unauthorized")
                if resp.status >= 400:
                    code = None
                    field = None
                    msg = f"HTTP {resp.status} for {method} {path}"
                    try:
                        err_json = json.loads(text)
                        err_obj = err_json.get("error", err_json) if isinstance(err_json, dict) else {}
                        if isinstance(err_obj, dict):
                            code = err_obj.get("code")
                            field = err_obj.get("field")
                            msg = err_obj.get("message") or msg
                    except json.JSONDecodeError:
                        pass
                    raise AwtrixApiError(msg, status=resp.status, code=code, field=field)
                if not text.strip():
                    return {}
                try:
                    return json.loads(text)
                except json.JSONDecodeError as exc:
                    raise AwtrixApiError(
                        f"Invalid JSON from {path}: {exc}", status=resp.status
                    ) from exc
        except (aiohttp.ClientError, TimeoutError) as exc:
            raise AwtrixConnectionError(f"Cannot reach {self.base_url}{path}: {exc}") from exc

    async def get_device(self) -> dict[str, Any]:
        return await self._request_json("GET", "/api/v1/device")

    async def get_version(self) -> dict[str, Any]:
        return await self._request_json("GET", "/api/v1/version")

    async def get_settings(self) -> dict[str, Any]:
        return await self._request_json("GET", "/api/v1/settings")

    async def get_system(self, *, include_secrets: bool = False) -> dict[str, Any]:
        path = "/api/v1/system?secrets=1" if include_secrets else "/api/v1/system"
        return await self._request_json("GET", path)

    async def get_capabilities(self) -> dict[str, Any]:
        return await self._request_json("GET", "/api/v1/capabilities")

    async def get_apps(self) -> list[dict[str, Any]]:
        data = await self._request_json("GET", "/api/v1/apps")
        if isinstance(data, list):
            return data
        if isinstance(data, dict) and isinstance(data.get("apps"), list):
            return data["apps"]
        return []

    async def get_logs(self, *, after: int = 0) -> dict[str, Any]:
        return await self._request_json("GET", f"/api/v1/logs?after={int(after)}")

    async def get_files(self, *, directory: str = "/ICONS") -> dict[str, Any]:
        return await self._request_json("GET", f"/api/v1/files?dir={directory}")

    async def get_screen(self) -> dict[str, Any]:
        return await self._request_json("GET", "/api/v1/display/screen")

    async def put_system(self, payload: dict[str, Any]) -> dict[str, Any]:
        """Partial update of system configuration. Omitted secrets remain unchanged on clock."""
        return await self._request_json("PUT", "/api/v1/system", json_body=payload)

    async def patch_settings(self, payload: dict[str, Any]) -> dict[str, Any]:
        return await self._request_json("PATCH", "/api/v1/settings", json_body=payload)

    async def post_reboot(self) -> dict[str, Any]:
        return await self._request_json("POST", "/api/v1/device/reboot")

    async def post_notification(self, payload: dict[str, Any]) -> dict[str, Any]:
        return await self._request_json("POST", "/api/v1/notifications", json_body=payload)

    async def delete_notification(self, name: str = "active") -> dict[str, Any]:
        return await self._request_json("DELETE", f"/api/v1/notifications/{name}")

    async def put_apps_order(
        self,
        *,
        order: list[str] | None = None,
        disabled: list[str] | None = None,
    ) -> dict[str, Any]:
        """Update app rotation order and disabled list (disabled is always required by NG)."""
        body: dict[str, Any] = {"disabled": list(disabled or [])}
        if order is not None:
            body["order"] = list(order)
        return await self._request_json("PUT", "/api/v1/apps/order", json_body=body)

    async def put_app_enabled(self, app_name: str, enabled: bool) -> dict[str, Any]:
        return await self._request_json(
            "PUT",
            f"/api/v1/apps/{app_name}/enabled",
            json_body={"enabled": bool(enabled)},
        )

    async def put_indicator(self, indicator_id: int, payload: dict[str, Any]) -> dict[str, Any]:
        return await self._request_json("PUT", f"/api/v1/indicators/{indicator_id}", json_body=payload)

    async def delete_indicator(self, indicator_id: int) -> dict[str, Any]:
        return await self._request_json("DELETE", f"/api/v1/indicators/{indicator_id}")

    async def upload_file(
        self,
        file_bytes: bytes,
        filename: str,
        *,
        directory: str = "/ICONS",
        content_type: str = "image/gif",
        timeout: float = 30.0,
    ) -> dict[str, Any]:
        """Upload an asset file via POST /api/v1/files?dir=<directory>."""
        url = f"{self.base_url}/api/v1/files?dir={directory}"
        form = aiohttp.FormData()
        form.add_field("file", file_bytes, filename=filename, content_type=content_type)
        try:
            async with self._session.post(
                url,
                data=form,
                auth=self._auth(),
                timeout=aiohttp.ClientTimeout(total=timeout),
            ) as resp:
                raw = await resp.read()
                text = raw.decode("utf-8", errors="replace")
                if resp.status == 401:
                    raise AwtrixAuthError("Authentication required", status=401, code="unauthorized")
                if resp.status >= 400:
                    raise AwtrixApiError(
                        f"File upload failed (HTTP {resp.status}): {text[:240]}",
                        status=resp.status,
                    )
                return json.loads(text) if text.strip() else {"ok": True}
        except (aiohttp.ClientError, TimeoutError) as exc:
            raise AwtrixConnectionError(f"File upload failed for {self.base_url}: {exc}") from exc

    async def delete_file(self, path: str) -> dict[str, Any]:
        """Delete an asset file via DELETE /api/v1/files?path=<path>."""
        return await self._request_json("DELETE", f"/api/v1/files?path={path}")

    async def upload_firmware(
        self,
        firmware_bytes: bytes,
        filename: str,
        *,
        timeout: float = 180.0,
    ) -> dict[str, Any]:
        """Upload firmware image via POST /update with multipart field name 'firmware'."""
        url = f"{self.base_url}/update"
        form = aiohttp.FormData()
        form.add_field(
            "firmware",
            firmware_bytes,
            filename=filename,
            content_type="application/octet-stream",
        )
        try:
            async with self._session.post(
                url,
                data=form,
                auth=self._auth(),
                timeout=aiohttp.ClientTimeout(total=timeout),
            ) as resp:
                raw = await resp.read()
                text = raw.decode("utf-8", errors="replace")
                if resp.status == 401:
                    raise AwtrixAuthError("Authentication required", status=401, code="unauthorized")
                if resp.status >= 400:
                    code = None
                    msg = f"Firmware upload failed (HTTP {resp.status})"
                    try:
                        err_json = json.loads(text)
                        err_obj = err_json.get("error", err_json) if isinstance(err_json, dict) else {}
                        if isinstance(err_obj, dict):
                            code = err_obj.get("code")
                            msg = err_obj.get("message") or msg
                    except json.JSONDecodeError:
                        pass
                    raise AwtrixApiError(msg, status=resp.status, code=code)
                try:
                    return json.loads(text) if text.strip() else {"ok": True}
                except json.JSONDecodeError:
                    return {"ok": True}
        except (aiohttp.ClientError, TimeoutError) as exc:
            raise AwtrixConnectionError(f"Firmware upload failed for {self.base_url}: {exc}") from exc

    async def post_restore(self, zip_bytes: bytes, *, timeout: float = 60.0) -> dict[str, Any]:
        """Upload an uncompressed NG backup ZIP to POST /api/v1/restore."""
        url = f"{self.base_url}/api/v1/restore"
        form = aiohttp.FormData()
        form.add_field(
            "file",
            zip_bytes,
            filename="backup.zip",
            content_type="application/zip",
        )
        try:
            async with self._session.post(
                url,
                data=form,
                auth=self._auth(),
                timeout=aiohttp.ClientTimeout(total=timeout),
            ) as resp:
                raw = await resp.read()
                text = raw.decode("utf-8", errors="replace")
                if resp.status == 401:
                    raise AwtrixAuthError("Authentication required", status=401, code="unauthorized")
                if resp.status >= 400:
                    raise AwtrixApiError(f"Restore failed (HTTP {resp.status}): {text[:300]}", status=resp.status)
                return json.loads(text) if text.strip() else {"ok": True}
        except (aiohttp.ClientError, TimeoutError) as exc:
            raise AwtrixConnectionError(f"Restore upload failed for {self.base_url}: {exc}") from exc
