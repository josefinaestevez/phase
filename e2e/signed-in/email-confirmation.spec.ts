import { randomUUID } from "node:crypto";
import { LANGUAGE_COOKIE } from "../../lib/language";
import { expect, linkInEmailTo, test, userByEmail } from "./fixtures";

// An email and password account needs a confirmed email before it can sign in (#189). The local stack has
// "Confirm email" on, like the hosted project, and its emails land in Mailpit.

test("a new email account opens private pages only once its email is confirmed", async ({ page, admin }) => {
  const email = `new-reader-${randomUUID()}@phase.test`;
  const password = `pw-${randomUUID()}`;
  try {
    await page.goto("/journal");
    await expect(page).toHaveURL(`/sign-in?next=${encodeURIComponent("/journal")}`);
    const main = page.getByRole("main");
    await main.getByRole("button", { name: "Sign up", exact: true }).click();
    await main.getByRole("textbox", { name: "Email address" }).fill(email);
    await main.getByPlaceholder("Password", { exact: true }).fill(password);
    await main.getByRole("button", { name: "Create an account", exact: true }).click();
    await expect(main.getByRole("status")).toContainText("Check your inbox for a confirmation link.");

    // The account exists, unconfirmed, and nobody is signed in.
    const created = await userByEmail(admin, email);
    expect(created, "account created").toBeTruthy();
    expect(created!.email_confirmed_at ?? null).toBeNull();

    // Signing in before confirming says so, and offers the email again.
    await main.getByRole("button", { name: "Sign in with this email" }).click();
    await expect(main.getByRole("textbox", { name: "Email address" })).toHaveValue(email);
    await main.getByPlaceholder("Password", { exact: true }).fill(password);
    await main.locator("form").getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(main.getByRole("alert")).toHaveText("Please confirm your email first: open the link we sent you.");
    await expect(page).toHaveURL(`/sign-in?next=${encodeURIComponent("/journal")}`);

    // max_frequency in supabase/config.jsonc allows another confirmation email after a second.
    await page.waitForTimeout(1_100);
    await main.getByRole("button", { name: "Send the email again" }).click();
    await expect(main.getByRole("status")).toHaveText(/we’ve sent the link again/);

    // The newest link (the one sent again) confirms the email, signs the reader in and returns to the journal, in
    // this browser (PKCE).
    const link = await linkInEmailTo(email, /confirm/i, { count: 2 });
    await page.goto(link);
    await expect(page).toHaveURL("/journal");
    await expect(page.getByRole("heading", { level: 1, name: "My journal" })).toBeVisible();
    expect((await userByEmail(admin, email))?.email_confirmed_at, "email confirmed").toBeTruthy();
  } finally {
    const user = await userByEmail(admin, email);
    if (user) await admin.auth.admin.deleteUser(user.id);
  }
});

test("signing in before confirming says so in Spanish, and typing another email hides the resend button", async ({
  page,
  admin,
}) => {
  const email = `unconfirmed-${randomUUID()}@phase.test`;
  const password = `pw-${randomUUID()}`;
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: false });
  if (error) throw error;
  try {
    await page.context().addCookies([{ name: LANGUAGE_COOKIE, value: "es", url: test.info().project.use.baseURL! }]);
    await page.goto(`/sign-in?next=${encodeURIComponent("/my-data")}`);
    const main = page.getByRole("main");
    await main.getByRole("textbox", { name: "Correo electrónico" }).fill(email);
    await main.getByPlaceholder("Contraseña", { exact: true }).fill(password);
    await main.locator("form").getByRole("button", { name: "Iniciar sesión", exact: true }).click();

    await expect(main.getByRole("alert")).toHaveText(
      "Primero confirma tu correo: abre el enlace que te hemos enviado."
    );
    await main.getByRole("button", { name: "Enviar el correo de nuevo" }).click();
    await expect(main.getByRole("status")).toHaveText(
      "Si este correo está pendiente de confirmar, te hemos enviado el enlace de nuevo. Puede tardar unos minutos, así que revisa también la carpeta de spam."
    );
    await linkInEmailTo(email, /confirm/i);
    expect((await userByEmail(admin, email))?.email_confirmed_at ?? null, "still unconfirmed").toBeNull();

    // Only for the address it was asked for.
    await main.getByRole("textbox", { name: "Correo electrónico" }).fill("someone-else@phase.test");
    await expect(main.getByRole("button", { name: "Enviar el correo de nuevo" })).toHaveCount(0);
  } finally {
    await admin.auth.admin.deleteUser(data.user!.id);
  }
});
