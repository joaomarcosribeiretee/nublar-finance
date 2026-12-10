import { expect, test } from "@playwright/test";

// Wakes the API on Render's free tier before any user flow runs.
test("API is awake and the database answers", async ({ request }) => {
  const api = process.env.QA_API_URL ?? "https://nublar-finance.onrender.com";
  const response = await request.get(`${api}/health`, { timeout: 110_000 });
  expect(response.ok()).toBe(true);
  expect(await response.json()).toMatchObject({ status: "ok", database: "up" });
});
