import api from "./client";

export const authApi = {
  register: (payload) => api.post("/auth/register", payload).then((r) => r.data),
  login: (payload) => api.post("/auth/login", payload).then((r) => r.data),
  me: () => api.get("/auth/me").then((r) => r.data),
  updateMe: (payload) => api.patch("/auth/me", payload).then((r) => r.data),
  requestPasswordReset: (email) => api.post("/auth/password-reset/request", { email }).then((r) => r.data),
  confirmPasswordReset: (token, new_password) =>
    api.post("/auth/password-reset/confirm", { token, new_password }).then((r) => r.data),
  googleLoginUrl: () => `${api.defaults.baseURL}/auth/google/login`,
};
