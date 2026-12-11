import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, expectUnchanged, test } from "./fixtures";
import { AccountMenu } from "../pages/account";
import { LANGUAGE_COOKIE } from "../../lib/language";

/** Signs in with the sign-in page's own form (not the header's window). */
async function signInOnPage(
  page: Page,
  { email, password }: { email: string; password: string },
  labels = { email: "Email address", password: "Password", signIn: "Sign in" }
) {
  const main = page.getByRole("main");
  await main.getByRole("textbox", { name: labels.email }).fill(email);
  await main.getByPlaceholder(labels.password, { exact: true }).fill(password);
  await main.locator("form").getByRole("button", { name: labels.signIn, exact: true }).click();
}

test("a signed-out visitor of a private page signs in on the sign-in page and comes back to it", async ({
  page,
  db,
  account,
}) => {
  await db.addProfile({ name: "Ada", is_self: true, birth_date: "1990-06-15" });

  await page.goto("/my-data?from=email");
  await expect(page).toHaveURL(`/sign-in?next=${encodeURIComponent("/my-data?from=email")}`);
  await expect(page.getByRole("heading", { level: 1, name: "Welcome back" })).toBeVisible();
  const axe = await new AxeBuilder({ page }).exclude("nextjs-portal").analyze();
  expect(axe.violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);

  await signInOnPage(page, account);
  await expect(page).toHaveURL("/my-data?from=email");
  await expect(page.getByText("Ada (you)", { exact: true })).toBeVisible();
  await expectUnchanged(() => db.profiles().then((rows) => rows.length), 1);
});

test("a guest's journal link on the home page leads through sign-in to the journal", async ({ page, db, account }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Open my journal", exact: true }).click();
  await expect(page).toHaveURL(`/sign-in?next=${encodeURIComponent("/journal")}`);

  await signInOnPage(page, account);
  await expect(page).toHaveURL("/journal");
  await expect(page.getByRole("heading", { level: 1, name: "My journal" })).toBeVisible();
  await expectUnchanged(() => db.readings(), []);
});

test("a Spanish guest's journal link on the home page keeps Spanish through sign-in", async ({ page, db, account }) => {
  await page.goto("/es");
  await page.getByRole("link", { name: "Abrir mi diario", exact: true }).click();
  await expect(page).toHaveURL(`/sign-in?next=${encodeURIComponent("/journal")}`);
  await expect(page.getByRole("heading", { level: 1, name: "Qué bueno verte de nuevo" })).toBeVisible();

  await signInOnPage(page, account, { email: "Correo electrónico", password: "Contraseña", signIn: "Iniciar sesión" });
  await expect(page).toHaveURL("/journal");
  await expect(page.getByRole("heading", { level: 1, name: "Mi diario" })).toBeVisible();
  await expectUnchanged(() => db.readings(), []);
});

test("the redirect and the sign-in page keep the reader's Spanish", async ({ page, db, account }) => {
  await page.context().addCookies([{ name: LANGUAGE_COOKIE, value: "es", url: test.info().project.use.baseURL! }]);

  await page.goto("/es/journal");
  await expect(page).toHaveURL(`/sign-in?next=${encodeURIComponent("/journal")}`);
  await expect(page.getByRole("heading", { level: 1, name: "Qué bueno verte de nuevo" })).toBeVisible();

  await signInOnPage(page, account, { email: "Correo electrónico", password: "Contraseña", signIn: "Iniciar sesión" });
  await expect(page).toHaveURL("/journal");
  await expect(page.getByRole("heading", { level: 1, name: "Mi diario" })).toBeVisible();
  await expectUnchanged(() => db.readings(), []);
});

test("a signed-in reader skips the sign-in page, and only goes to pages on the site", async ({ page, db, account }) => {
  await page.goto("/");
  await new AccountMenu(page).signIn(account);

  await page.goto(`/sign-in?next=${encodeURIComponent("/my-data")}`);
  await expect(page).toHaveURL("/my-data");

  await page.goto(`/sign-in?next=${encodeURIComponent("//evil.example")}`);
  await expect(page).toHaveURL("/");
  await expectUnchanged(() => db.profiles(), []);
});

test("signing out on a private page leads to the sign-in page when it is opened again", async ({
  page,
  db,
  account,
}) => {
  await page.goto("/");
  const menu = new AccountMenu(page);
  await menu.signIn(account);
  await menu.choose("My journal");
  await expect(page).toHaveURL("/journal");
  await menu.choose("Sign out");
  await expect(page).toHaveURL("/");

  await page.goto("/journal");
  await expect(page).toHaveURL(`/sign-in?next=${encodeURIComponent("/journal")}`);
  await expectUnchanged(() => db.readings(), []);
});
