import api from "./client";

export const meetingsApi = {
  list: (params = {}) => api.get("/meetings", { params }).then((r) => r.data),
  get: (id) => api.get(`/meetings/${id}`).then((r) => r.data),
  update: (id, payload) => api.patch(`/meetings/${id}`, payload).then((r) => r.data),
  remove: (id) => api.delete(`/meetings/${id}`),
  retry: (id) => api.post(`/meetings/${id}/retry`).then((r) => r.data),
  updateActionItem: (meetingId, actionItemId, payload) =>
    api.patch(`/meetings/${meetingId}/action-items/${actionItemId}`, payload).then((r) => r.data),
  upload: (file, { title, category }, onProgress) => {
    const formData = new FormData();
    formData.append("file", file);
    return api
      .post(`/meetings/upload?title=${encodeURIComponent(title)}&category=${category}`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
        onUploadProgress: (evt) => {
          if (onProgress && evt.total) onProgress(Math.round((evt.loaded / evt.total) * 100));
        },
      })
      .then((r) => r.data);
  },
};
