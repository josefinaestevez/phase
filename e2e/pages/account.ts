import { expect, type Page } from "@playwright/test";
import { placeQuery } from "../fixtures/providers";

/** English labels of the signed-in controls (lib/auth-copy.ts, lib/profiles-copy.ts, lib/journal-copy.ts). */
export const labels = {
  account: "Account",
  signIn: "Sign in",
  signOut: "Sign out",
  whoseResults: "Whose results",
  show: "Show",
  changeDetails: "Change details",
  someoneElse: "Someone else…",
  mine: "Mine",
  someoneElses: "Someone else’s",
  keep: "Keep these birth details for next time",
  updateMine: "Update my saved details",
  update: (name: string) => `Update ${name}’s saved details`,
  detailsSaved: "Details saved.",
  saveReading: "Save reading",
  readingSaved: "Reading saved.",
  leaveTransits: "Save today’s transits first?",
  leaveChart: "Save these birth details first?",
  leaveSolarReturn: "Save this solar return first?",
  cancel: "Cancel",
  dontSave: "Don’t save",
  saveDetails: "Save details",
} as const;

/** The sign-in window and account menu in the header. */
export class AccountMenu {
  constructor(private readonly page: Page) {}

  get signInButton() {
    // The only "Sign in" button until the sign-in window opens.
    return this.page.getByRole("button", { name: labels.signIn, exact: true });
  }

  get menuButton() {
    return this.page.getByRole("button", { name: labels.account, exact: true });
  }

  /** Signs in with email and password from the page that's open; waits until the header shows Account. */
  async signIn({ email, password }: { email: string; password: string }) {
    await this.signInButton.click();
    const dialog = this.page.getByRole("dialog");
    await dialog.getByRole("textbox", { name: "Email address" }).fill(email);
    await dialog.getByPlaceholder("Password", { exact: true }).fill(password);
    await dialog.locator("form").getByRole("button", { name: labels.signIn, exact: true }).click();
    await expect(dialog).toBeHidden();
    await expect(this.menuButton).toBeVisible();
  }

  /** Opens the account menu and chooses an item: a link (My journal, My data) or Sign out. */
  async choose(item: "My journal" | "My data" | "Sign out") {
    await this.menuButton.click();
    const role = item === "Sign out" ? "button" : "link";
    await this.page.getByRole(role, { name: item, exact: true }).click();
  }
}

/** The readings form and results header for a signed-in reader (English). */
export class SignedInReadings {
  constructor(private readonly page: Page) {}

  get birthDate() {
    return this.page.getByRole("textbox", { name: "Birth date", exact: true });
  }

  get birthTime() {
    return this.page.getByLabel("Birth time (optional)", { exact: true });
  }

  get name() {
    return this.page.getByRole("textbox", { name: /^Name/ });
  }

  get person() {
    return this.page.getByRole("combobox", { name: labels.whoseResults, exact: true });
  }

  get showPerson() {
    return this.page.getByRole("button", { name: labels.show, exact: true });
  }

  get changeDetails() {
    return this.page.getByRole("button", { name: labels.changeDetails, exact: true });
  }

  /** The form's picker of saved people, once the reader's own details are saved. */
  get formPerson() {
    return this.page.getByRole("combobox", { name: "Whose birth details?", exact: true });
  }

  /** The birth details summary in the results bar, e.g. "June 15, 1990 · 2:30 PM · Paris…". */
  get resultsDetails() {
    return this.page.getByRole("main").locator("time").first();
  }

  /** The selected option of the results' person switcher. */
  async shownPerson() {
    return this.person.locator("option:checked").textContent();
  }

  /** Waits until React has hydrated the form, so typed values aren't reset by hydration. */
  async waitForHydration() {
    await this.page.waitForFunction(() => {
      const input = document.getElementById("birthDate");
      return Boolean(input && Object.keys(input).some((key) => key.startsWith("__reactProps")));
    });
  }

  async fillBirthDetails(date: string, time = "14:30") {
    await this.waitForHydration();
    await this.birthDate.fill(date);
    await this.birthTime.fill(time);
    await this.page.getByRole("combobox", { name: "Birth place", exact: true }).fill(placeQuery);
    await this.page.getByRole("option", { name: "Paris Île-de-France, France", exact: true }).click();
  }

  /** Submits the form; the label says "my" only for the reader's own details. */
  async submit(view: "transits" | "chart") {
    const name = view === "transits" ? /^Show (my )?transits$/ : /^Show (my )?birth chart$/;
    await this.page.getByRole("button", { name }).click();
  }

  /** Picks someone in the results bar and presses Show. */
  async switchTo(label: string) {
    await this.person.selectOption({ label });
    await this.showPerson.click();
  }

  leaveDialog(view: "transits" | "chart" | "solar-return") {
    const names = {
      transits: labels.leaveTransits,
      chart: labels.leaveChart,
      "solar-return": labels.leaveSolarReturn,
    };
    return this.page.getByRole("dialog", { name: names[view] });
  }
}

/** A date (YYYY-MM-DD) as the results bar shows it in en-US. */
export function longDate(isoDate: string) {
  const [year, month, day] = isoDate.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
}
