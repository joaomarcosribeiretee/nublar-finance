import { expect, test } from "@playwright/test";

// Signs in once with the QA account and saves the session for the other projects.
test("sign in with the QA account", async ({ page }) => {
  const email = process.env.QA_EMAIL;
  const password = process.env.QA_PASSWORD;
  test.skip(!email || !password, "QA_EMAIL / QA_PASSWORD not set");

  await page.goto("/");
  await page.getByLabel("Email").fill(email!);
  await page.getByLabel("Senha", { exact: true }).fill(password!);
  await page.getByRole("button", { name: "Entrar", exact: true }).last().click();

  await expect(page.getByText(/Sobrou este mês|Faltou este mês|Um começo simples/)).toBeVisible();
  await page.context().storageState({ path: ".auth/user.json" });
});
