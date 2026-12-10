import { expect, test } from "@playwright/test";

const signedIn = Boolean(process.env.QA_EMAIL && process.env.QA_PASSWORD);

test.describe("visitante", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("abre a tela de entrar", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByText("Bom ter você aqui.")).toBeVisible();
    await expect(page.getByLabel("Email")).toBeVisible();
  });

  test("senha errada mostra erro claro", async ({ page }) => {
    await page.goto("/");
    await page.getByLabel("Email").fill("ninguem@exemplo.com");
    await page.getByLabel("Senha", { exact: true }).fill("senha-errada-123");
    await page.getByRole("button", { name: "Entrar", exact: true }).last().click();
    await expect(page.getByRole("alert")).toContainText(/incorretos|Falha ao entrar|Muitas tentativas/);
  });
});

test.describe("usuário logado", () => {
  test.skip(!signedIn, "sem conta de QA configurada");

  test("Início mostra o resultado do mês", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByText(/Sobrou este mês|Faltou este mês|Um começo simples/)).toBeVisible();
  });
});

// SPEC RNF6: works from 375px up, no horizontal page scroll.
test("sem rolagem horizontal", async ({ page }) => {
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});
