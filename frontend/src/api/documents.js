import api from "./client";

export const documentsApi = {
  list: (meetingId) => api.get(`/meetings/${meetingId}/documents`).then((r) => r.data),
  generate: (meetingId, docType) =>
    api.post(`/meetings/${meetingId}/documents`, { doc_type: docType }).then((r) => r.data),
  get: (meetingId, documentId) =>
    api.get(`/meetings/${meetingId}/documents/${documentId}`).then((r) => r.data),
  export: (meetingId, exportType) =>
    api.post(`/meetings/${meetingId}/documents/export`, { export_type: exportType }).then((r) => r.data),
  download: async (meetingId, documentId, suggestedName) => {
    const res = await api.get(`/meetings/${meetingId}/documents/${documentId}/download`, { responseType: "blob" });
    const disposition = res.headers["content-disposition"] || "";
    const match = disposition.match(/filename="(.+)"/);
    const filename = match ? match[1] : suggestedName || "document";

    const url = window.URL.createObjectURL(res.data);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  },
};
