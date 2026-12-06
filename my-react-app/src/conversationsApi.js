const API_URL = "http://localhost:8000"; // must match the URL used in api.js

async function request(path, options) {
  const res = await fetch(`${API_URL}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  if (!res.ok) throw new Error("Request failed");
  return res.json();
}

export const conversationsApi = {
  list: (userId) => request(`/api/users/${userId}/conversations`),
  get: (userId, id) => request(`/api/users/${userId}/conversations/${id}`),
  create: (userId, body) =>
    request(`/api/users/${userId}/conversations`, { method: "POST", body: JSON.stringify(body) }),
  save: (userId, id, body) =>
    request(`/api/users/${userId}/conversations/${id}`, { method: "PUT", body: JSON.stringify(body) }),
  remove: (userId, id) =>
    request(`/api/users/${userId}/conversations/${id}`, { method: "DELETE" }),
};