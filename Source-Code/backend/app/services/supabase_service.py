from typing import Any

from fastapi import HTTPException, status

from app.db.supabase import get_supabase_client


class SupabaseService:
    def _client(self):
        client = get_supabase_client()
        if client is None:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Database is not configured.",
            )
        return client

    def _execute(self, operation: Any) -> list[dict[str, Any]]:
        try:
            response = operation.execute()
        except Exception as exc:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail="Database operation failed.",
            ) from exc

        if getattr(response, "data", None) is None:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail="Database returned no valid response.",
            )
        return response.data

    def list(self, table: str, limit: int = 100) -> list[dict[str, Any]]:
        return self._execute(self._client().table(table).select("*").limit(limit))

    def list_for_workshop(
        self,
        table: str,
        workshop_id: str,
        limit: int = 100,
    ) -> list[dict[str, Any]]:
        return self._execute(
            self._client()
            .table(table)
            .select("*")
            .eq("workshop_id", workshop_id)
            .limit(limit)
        )

    def get(self, table: str, record_id: str) -> dict[str, Any]:
        rows = self._execute(
            self._client().table(table).select("*").eq("id", record_id).limit(1)
        )
        if not rows:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Record not found.")
        return rows[0]

    def get_for_workshop(
        self,
        table: str,
        record_id: str,
        workshop_id: str,
    ) -> dict[str, Any]:
        rows = self._execute(
            self._client()
            .table(table)
            .select("*")
            .eq("id", record_id)
            .eq("workshop_id", workshop_id)
            .limit(1)
        )
        if not rows:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Record not found.")
        return rows[0]

    def create(self, table: str, payload: dict[str, Any]) -> dict[str, Any]:
        rows = self._execute(self._client().table(table).insert(payload))
        if not rows:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Create failed.")
        return rows[0]

    def update(self, table: str, record_id: str, payload: dict[str, Any]) -> dict[str, Any]:
        if not payload:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="No fields to update.")
        rows = self._execute(
            self._client().table(table).update(payload).eq("id", record_id).select("*")
        )
        if not rows:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Record not found.")
        return rows[0]

    def delete(self, table: str, record_id: str) -> None:
        rows = self._execute(
            self._client().table(table).delete().eq("id", record_id).select("*")
        )
        if not rows:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Record not found.")
