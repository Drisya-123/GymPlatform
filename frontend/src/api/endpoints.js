import api, { asList } from "./client";

const data = (r) => r.data;
const list = (r) => asList(r.data);

export const authApi = {
  login: (email, password) => api.post("/auth/login/", { email, password }).then(data),
  me: () => api.get("/auth/me/").then(data),
  logout: (refresh) => api.post("/auth/logout/", { refresh }),
  users: (params) => api.get("/auth/users/", { params }).then(list),
};

export const membersApi = {
  list: (params) => api.get("/members/", { params }).then(list),
  create: (payload) => api.post("/members/", payload).then(data),
  update: (id, payload) => api.patch(`/members/${id}/`, payload).then(data),
  remove: (id) => api.delete(`/members/${id}/`),
};

export const trainersApi = {
  list: (params) => api.get("/trainers/", { params }).then(list),
  create: (payload) => api.post("/trainers/", payload).then(data),
  update: (id, payload) => api.patch(`/trainers/${id}/`, payload).then(data),
  remove: (id) => api.delete(`/trainers/${id}/`),
};

export const permissionsApi = {
  get: () => api.get("/auth/permissions/").then(data),
  set: (role, key, enabled) => api.patch("/auth/permissions/", { role, key, enabled }).then(data),
};

export const plansApi = {
  list: (params) => api.get("/memberships/plans/", { params }).then(list),
  create: (payload) => api.post("/memberships/plans/", payload).then(data),
  update: (id, payload) => api.patch(`/memberships/plans/${id}/`, payload).then(data),
  remove: (id) => api.delete(`/memberships/plans/${id}/`),
};

export const subscriptionsApi = {
  list: (params) => api.get("/memberships/subscriptions/", { params }).then(list),
  create: (payload) => api.post("/memberships/subscriptions/", payload).then(data),
  cancel: (id) => api.post(`/memberships/subscriptions/${id}/cancel/`).then(data),
  sendReminder: (id) => api.post(`/memberships/subscriptions/${id}/send-reminder/`).then(data),
  mine: () => api.get("/memberships/subscriptions/mine/").then(data),
  expiringSoon: (days = 7) => api.get("/memberships/expiring-soon/", { params: { days } }).then(list),
};

export const classesApi = {
  list: (params) => api.get("/classes/", { params }).then(list),
  create: (payload) => api.post("/classes/", payload).then(data),
  update: (id, payload) => api.patch(`/classes/${id}/`, payload).then(data),
  book: (id) => api.post(`/classes/${id}/book/`).then(data),
  cancelBooking: (id) => api.post(`/classes/${id}/cancel-booking/`).then(data),
  attendees: (id) => api.get(`/classes/${id}/bookings/`).then(data),
  myBookings: () => api.get("/classes/my-bookings/").then(data),
};

export const attendanceApi = {
  list: (params) => api.get("/attendance/", { params }).then(list),
  checkIn: (payload = {}) => api.post("/attendance/check-in/", payload).then(data),
};

export const programsApi = {
  workout: (memberId) => api.get(`/programs/workouts/${memberId}/`).then(data),
  saveWorkout: (memberId, payload) => api.put(`/programs/workouts/${memberId}/`, payload).then(data),
  diet: (memberId) => api.get(`/programs/diets/${memberId}/`).then(data),
  saveDiet: (memberId, payload) => api.put(`/programs/diets/${memberId}/`, payload).then(data),
  mine: () => api.get("/programs/my/").then(data),
};

export const dashboardApi = { stats: () => api.get("/dashboard/stats/").then(data) };
