import api from "./client";

export const notificationsApi = {
  list: (unreadOnly = false) => api.get("/notifications", { params: { unread_only: unreadOnly } }).then((r) => r.data),
  markRead: (id) => api.patch(`/notifications/${id}/read`).then((r) => r.data),
  markAllRead: () => api.post("/notifications/mark-all-read"),
  checkDueDates: () => api.post("/notifications/check-due-dates").then((r) => r.data),
};
