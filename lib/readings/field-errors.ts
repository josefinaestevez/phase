/** The birth form's rejected field and why, shared by the readings pages and "Edit person". */
import type { BirthDateRangeError } from "@/lib/birth-date";
import type { BirthPlaceError, TransitInputField } from "@/types";

export interface FieldErrors {
  invalidField: TransitInputField | null;
  birthDateError?: BirthDateRangeError;
  birthPlaceError?: BirthPlaceError;
}

export const NO_FIELD_ERRORS: FieldErrors = { invalidField: null };

/** What's left of the errors after the reader changes `field`. */
export function afterEdit(errors: FieldErrors, field: TransitInputField): FieldErrors {
  // "Future" depends on the birthplace's today, so a new place can settle the date too.
  const changedDate = field === "birthDate" || (field === "birthPlace" && errors.birthDateError === "future");
  // A missing timezone only matters with a birth time, so changing the time can settle the place too.
  const changedPlace = field === "birthPlace" || (field === "birthTime" && errors.birthPlaceError !== undefined);
  const settled =
    errors.invalidField === field ||
    (changedDate && errors.invalidField === "birthDate") ||
    (changedPlace && errors.invalidField === "birthPlace");
  return {
    invalidField: settled ? null : errors.invalidField,
    birthDateError: changedDate ? undefined : errors.birthDateError,
    birthPlaceError: changedPlace ? undefined : errors.birthPlaceError,
  };
}
