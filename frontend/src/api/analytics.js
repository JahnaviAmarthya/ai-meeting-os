import api from "./client";

export const analyticsApi = {
  summary: () => api.get("/analytics/summary").then((r) => r.data),
  trend: (weeks = 8) => api.get("/analytics/trend", { params: { weeks } }).then((r) => r.data),
  topics: (topN = 8) => api.get("/analytics/topics", { params: { top_n: topN } }).then((r) => r.data),
  categories: () => api.get("/analytics/categories").then((r) => r.data),
};
