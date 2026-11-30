import client from "./client";

export async function sendChatMessage(payload) {
  const { data } = await client.post("/chat/", payload);
  return data;
}
