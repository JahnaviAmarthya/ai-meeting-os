import api from "./client";

const API_BASE = api.defaults.baseURL;

export const liveRoomsApi = {
  createRoom: () => api.post("/live-rooms").then((r) => r.data),

  /** Builds the authenticated signaling WebSocket URL for a room. The JWT goes
   * as a query param since browsers can't set custom headers on a WebSocket
   * handshake. */
  socketUrl: (roomId) => {
    const httpUrl = new URL(`${API_BASE}/live-rooms/${roomId}/ws`);
    httpUrl.protocol = httpUrl.protocol === "https:" ? "wss:" : "ws:";
    httpUrl.searchParams.set("token", localStorage.getItem("access_token") || "");
    return httpUrl.toString();
  },
};
