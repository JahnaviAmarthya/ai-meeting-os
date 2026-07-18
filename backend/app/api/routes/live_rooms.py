"""
Live video calling: room creation + WebSocket signaling relay.

Rooms are ephemeral and unauthenticated-by-room-id (anyone with a valid
JWT and the room id can join) — there's no persistent "LiveRoom" DB
model on purpose. A room only turns into something durable once a
participant stops the call and uploads the mixed recording through the
existing, untouched `/meetings/upload` endpoint — at that point it
becomes a normal Meeting and goes through the normal pipeline.

This module only relays signaling messages (SDP/ICE). It never touches
audio/video itself — peer connections are negotiated and media flows
directly between browsers (WebRTC peer-to-peer).
"""
import uuid

from fastapi import APIRouter, Query, WebSocket, WebSocketDisconnect

from app.core.security import decode_token
from app.db.session import SessionLocal
from app.models.user import User
from app.services.signaling import room_manager

router = APIRouter(prefix="/live-rooms", tags=["live-rooms"])


@router.post("")
def create_room():
    """Generates a new room id. Share it (or a link containing it) with whoever
    should join — no separate invite/registration step in this MVP."""
    return {"room_id": str(uuid.uuid4())}


def _authenticate_token(token: str) -> User | None:
    payload = decode_token(token)
    if not payload or payload.get("type") != "access":
        return None
    db = SessionLocal()
    try:
        return db.get(User, uuid.UUID(payload["sub"]))
    except (ValueError, KeyError):
        return None
    finally:
        db.close()


@router.websocket("/{room_id}/ws")
async def signaling_socket(websocket: WebSocket, room_id: str, token: str = Query(...)):
    """
    Protocol: JSON messages, always `{"type": ..., ...}`.

    Client -> server: {"type": "offer"|"answer"|"ice-candidate", "to": "<peer_id>", ...payload}
    Server -> client on join: {"type": "welcome", "peer_id": "<you>", "peers": [{"peer_id", "name"}, ...]}
    Server -> client (broadcast): {"type": "peer-joined", "peer_id", "name"} / {"type": "peer-left", "peer_id"}
    Server -> client (relay): the original message, with "from" set to the sender's peer_id.

    The server never inspects offer/answer/candidate contents — it only reads "to"
    to route the message and stamps "from" so the recipient knows who sent it.
    """
    user = _authenticate_token(token)
    if user is None:
        await websocket.close(code=4401)
        return

    existing_peers = room_manager.peers_info(room_id)
    peer_id = await room_manager.join(room_id, websocket, user.full_name)

    await websocket.send_json({"type": "welcome", "peer_id": peer_id, "peers": existing_peers})
    await room_manager.broadcast(
        room_id, {"type": "peer-joined", "peer_id": peer_id, "name": user.full_name}, exclude=peer_id
    )

    try:
        while True:
            message = await websocket.receive_json()
            message["from"] = peer_id
            target = message.get("to")
            if target:
                await room_manager.send_to(room_id, target, message)
            else:
                await room_manager.broadcast(room_id, message, exclude=peer_id)
    except WebSocketDisconnect:
        pass
    finally:
        room_manager.leave(room_id, peer_id)
        await room_manager.broadcast(room_id, {"type": "peer-left", "peer_id": peer_id})
