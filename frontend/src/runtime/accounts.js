import { apiUrl } from "../services/apiUrl.js";

export async function accountApi(body) {
  const response = await fetch(apiUrl(), {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const result = await response.json();
  if (!response.ok || !result.ok) {
    throw new Error(result.error || `Lỗi API (${response.status})`);
  }
  return result.data;
}
export async function loadAccounts() {
  const response = await fetch(apiUrl("?action=users"), { credentials: "include" });
  const result = await response.json();
  if (!response.ok || !result.ok) {
    throw new Error(result.error || `Lỗi API (${response.status})`);
  }
  return result.data;
}
