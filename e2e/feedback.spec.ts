import { localizedHref } from "@/lib/localized-href";
import { expect, test } from "./fixtures/providers";

const API = "/api/feedback";

for (const example of [
  {
    language: "en",
    locale: "en-US",
    title: "Feedback",
    footer: "Feedback",
    type: "What kind of feedback?",
    idea: "Idea",
    message: "Your message",
    email: "Your email (optional)",
    submit: "Send feedback",
    thanks: "Thank you",
    back: "Back to Phase",
    error: /feedback wasn’t sent/,
  },
  {
    language: "es",
    locale: "es-AR",
    title: "Comentarios",
    footer: "Comentarios",
    type: "¿Qué tipo de comentario?",
    idea: "Idea",
    message: "Tu mensaje",
    email: "Tu correo (opcional)",
    submit: "Enviar comentarios",
    thanks: "Gracias",
    back: "Volver a Phase",
    error: /no se han enviado tus comentarios/,
  },
] as const) {
  test.describe(`Feedback (${example.language})`, () => {
    test.use({ locale: example.locale });

    test("is reached from the footer and sends the type, message and email", async ({ page }) => {
      const bodies: unknown[] = [];
      // Never reaches the route, so no email is sent and Resend is never called.
      await page.route(
        (url) => url.pathname === API,
        async (route) => {
          bodies.push(route.request().postDataJSON());
          await route.fulfill({ json: { ok: true } });
        }
      );

      await page.goto("/");
      await page.getByRole("contentinfo").getByRole("link", { name: example.footer, exact: true }).click();
      await expect(page).toHaveURL(/\/feedback$/);
      await expect(page).toHaveTitle(`${example.title} · Phase`);
      await expect(page.getByRole("heading", { level: 1, name: example.title, exact: true })).toBeVisible();

      const submit = page.getByRole("button", { name: example.submit, exact: true });
      await expect(submit).toBeDisabled();
      for (const control of [
        page.getByRole("radio", { name: example.idea, exact: true }).locator(".."),
        page.getByLabel(example.message, { exact: true }),
        page.getByLabel(example.email, { exact: true }),
        submit,
      ]) {
        expect((await control.boundingBox())?.height).toBeGreaterThanOrEqual(44);
      }

      await expect(async () => {
        await page.getByLabel(example.message, { exact: true }).fill("It would help to see the Moon phase.");
        await expect(submit).toBeEnabled({ timeout: 1_000 });
      }).toPass();
      await page.getByText(example.idea, { exact: true }).click();
      await expect(page.getByRole("radio", { name: example.idea, exact: true })).toBeChecked();
      await page.getByLabel(example.email, { exact: true }).fill("reader@example.com");
      await submit.click();

      await expect(page.getByRole("heading", { level: 1, name: example.thanks, exact: true })).toBeFocused();
      expect(bodies).toEqual([
        { type: "idea", message: "It would help to see the Moon phase.", email: "reader@example.com" },
      ]);
      await page.getByRole("link", { name: example.back, exact: true }).click();
      await expect(page).toHaveURL(localizedHref("/", example.language));
    });

    test("shows an alert and keeps the message when sending fails", async ({ page }) => {
      await page.route(
        (url) => url.pathname === API,
        (route) => route.fulfill({ status: 503, json: { error: "Feedback not configured" } })
      );
      await page.goto("/feedback");
      const message = page.getByLabel(example.message, { exact: true });
      await expect(async () => {
        await message.fill("Please keep this text.");
        await expect(page.getByRole("button", { name: example.submit, exact: true })).toBeEnabled({ timeout: 1_000 });
      }).toPass();
      await page.getByRole("button", { name: example.submit, exact: true }).click();

      await expect(page.locator("main").getByRole("alert")).toHaveText(example.error);
      await expect(message).toHaveValue("Please keep this text.");
    });
  });
}
