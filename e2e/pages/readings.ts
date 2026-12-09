import type { Page } from "@playwright/test";
import type { Language } from "@/lib/language";
import { placeQuery } from "../fixtures/providers";

const formLabels = {
  en: {
    date: "Birth date",
    time: "Birth time (optional)",
    place: "Birth place",
    option: "Paris Île-de-France, France",
    transits: "Show my transits",
    chart: "Show my birth chart",
    solarReturn: "Show my solar return",
  },
  es: {
    date: "Fecha de nacimiento",
    time: "Hora de nacimiento (opcional)",
    place: "Lugar de nacimiento",
    option: "París Isla de Francia, Francia",
    transits: "Mostrar mis tránsitos",
    chart: "Mostrar mi carta natal",
    solarReturn: "Mostrar mi revolución solar",
  },
} as const;

export class ReadingsPage {
  constructor(
    private readonly page: Page,
    private readonly language: Language
  ) {}

  get birthDate() {
    return this.page.getByRole("textbox", { name: formLabels[this.language].date, exact: true });
  }

  get birthTime() {
    return this.page.getByLabel(formLabels[this.language].time, { exact: true });
  }

  get place() {
    return this.page.getByRole("combobox", { name: formLabels[this.language].place, exact: true });
  }

  get placeOption() {
    return this.page.getByRole("option", { name: formLabels[this.language].option, exact: true });
  }

  /** Types the stubbed place query, which searches once typing pauses, leaving the list open. */
  async searchPlace() {
    await this.place.fill(placeQuery);
  }

  /** Waits until React has hydrated the form, so typed values aren't reset by hydration. */
  async waitForHydration() {
    await this.page.waitForFunction(() => {
      const input = document.getElementById("birthDate");
      return Boolean(input && Object.keys(input).some((key) => key.startsWith("__reactProps")));
    });
  }

  /** Fills the form; an empty `time` leaves the birth time out. */
  async fillBirthDetails(date = "1990-06-15", time = "14:30") {
    await this.waitForHydration();
    await this.birthDate.fill(date);
    if (time) await this.birthTime.fill(time);
    await this.searchPlace();
    await this.placeOption.click();
  }

  async submit(view: "transits" | "chart" | "solarReturn") {
    await this.page.getByRole("button", { name: formLabels[this.language][view], exact: true }).click();
  }
}
