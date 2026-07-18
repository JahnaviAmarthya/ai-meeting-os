"""
In-memory signaling room registry for live video calls. This app never
handles media itself — it only relays small JSON signaling messages
(SDP offers/answers, ICE candidates) between peers in the same room so
their browsers can negotiate a direct WebRTC connection.

Single-process, in-memory by design for this MVP: rooms live only as
long as this process runs and don't survive a restart or scale past
one backend instance. For multi-instance deployment, swap this for a
Redis pub/sub-backed implementation behind the same interface —
everything calling into `room_manager` only depends on the methods
below, not on the storage being in-process.
"""
import uuid

from fastapi import WebSocket


class RoomManager:
    def __init__(self):
        self.rooms: dict[str, dict[str, dict]] = {}  # room_id -> peer_id -> {"ws": WebSocket, "name": str}

    async def join(self, room_id: str, websocket: WebSocket, name: str) -> str:
        await websocket.accept()
        peer_id = str(uuid.uuid4())
        self.rooms.setdefault(room_id, {})[peer_id] = {"ws": websocket, "name": name}
        return peer_id

    def leave(self, room_id: str, peer_id: str) -> None:
        room = self.rooms.get(room_id)
        if not room:
            return
        room.pop(peer_id, None)
        if not room:
            self.rooms.pop(room_id, None)

    def peers_info(self, room_id: str) -> list[dict]:
        return [{"peer_id": pid, "name": info["name"]} for pid, info in self.rooms.get(room_id, {}).items()]

    async def send_to(self, room_id: str, peer_id: str, message: dict) -> bool:
        info = self.rooms.get(room_id, {}).get(peer_id)
        if info is None:
            return False
        await info["ws"].send_json(message)
        return True

    async def broadcast(self, room_id: str, message: dict, exclude: str | None = None) -> None:
        for pid, info in list(self.rooms.get(room_id, {}).items()):
            if pid == exclude:
                continue
            await info["ws"].send_json(message)


room_manager = RoomManager()
