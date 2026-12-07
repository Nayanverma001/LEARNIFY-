import { setCors } from "../_utils.js";

export default async function handler(req, res) {
  setCors(res, req);
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "POST") {
    return res.status(405).json({ message: "Method not allowed" });
  }
  return res.json({ success: true, message: "Logged out" });
}
