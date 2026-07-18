import api from "./client";

export const copilotApi = {
  ask: (question, meetingId = null) =>
    api.post("/copilot/ask", { question, meeting_id: meetingId }).then((r) => r.data),
};
