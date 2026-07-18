import api from "./client";

export const searchApi = {
  search: (q, category = null, limit = 10) =>
    api.get("/search", { params: { q, category: category || undefined, limit } }).then((r) => r.data),
};
