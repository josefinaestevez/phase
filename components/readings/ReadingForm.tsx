"use client";

import { useState, type RefObject } from "react";
import { Card } from "@josefinaestevez/ui";
import BirthForm from "@/components/BirthForm";
import { personLanguage } from "@/components/ForSelf";
import { useLanguage } from "@/components/LanguageProvider";
import LoadFailed from "@/components/LoadFailed";
import { KeepDetailsFields } from "@/components/ProfileFields";
import { profileBirthData, type Profile } from "@/lib/profiles";
import { profilesCopy } from "@/lib/profiles-copy";
import { ownDetails } from "@/lib/readings/people";
import { solarReturnCopy } from "@/lib/solar-return-copy";
import type { ReadingsView } from "@/lib/readings/unsaved";
import { detailsForSelf } from "@/lib/readings/wording";
import type { BirthData } from "@/types";
import type { useBirthFormState } from "./useBirthFormState";

/** The readings pages' first screen: the birth form, with saved people for signed-in readers. */
export default function ReadingForm({
  form,
  view,
  headingRef,
  ready,
  signedIn,
  savedPeople,
  peopleFailed,
  peopleLoading,
  onRetryPeople,
  loading,
  onSubmit,
}: {
  form: ReturnType<typeof useBirthFormState>;
  view: ReadingsView | "solar-return";
  headingRef: RefObject<HTMLHeadingElement | null>;
  /** Known whether to show the form or open saved results; until then it says it's loading. */
  ready: boolean;
  signedIn: boolean;
  savedPeople: Profile[];
  peopleFailed: boolean;
  peopleLoading: boolean;
  onRetryPeople: () => void;
  loading: boolean;
  onSubmit: (data: BirthData) => void;
}) {
  const base = useLanguage();
  const [retried, setRetried] = useState(false);
  const { language } = base;
  // Worded by whose details are being entered.
  const forSelf = detailsForSelf(signedIn, form.activeProfile, form.keepIsMe);
  const { t, copy } = personLanguage(base, forSelf);

  return (
    <>
      <div className="mb-8 text-center">
        <h1
          ref={headingRef}
          tabIndex={-1}
          className="mb-2 font-serif font-light text-3xl text-arcana-parchment focus:outline-none"
        >
          {view === "chart"
            ? t.chart.title
            : view === "solar-return"
              ? solarReturnCopy[language].title(forSelf)
              : copy.title}
        </h1>
        <p className="font-sans text-arcana-mist">
          {view === "chart" ? copy.chartIntro : view === "solar-return" ? copy.solarReturnIntro : copy.intro}
        </p>
      </div>
      <Card className="p-6 sm:p-8">
        {!ready && (
          <p role="status" className="text-center text-sm text-arcana-mist">
            {profilesCopy[language].loading}
          </p>
        )}
        {/* Above the form: it changes what the form can offer. */}
        {ready && peopleFailed && (
          <div className="mb-5">
            <LoadFailed
              message={profilesCopy[language].loadFailed}
              onRetry={() => {
                headingRef.current?.focus();
                setRetried(true);
                onRetryPeople();
              }}
            />
          </div>
        )}
        {ready && retried && peopleLoading && (
          <p role="status" className="mb-5 text-sm text-arcana-mist">
            {profilesCopy[language].loading}
          </p>
        )}
        {ready && (
          <BirthForm
            // Changes only when the reader picks someone, so typed input is never replaced.
            key={form.profileId}
            initial={form.initial ?? (form.activeProfile ? profileBirthData(form.activeProfile) : undefined)}
            submitLabel={
              view === "chart" ? copy.showChart : view === "solar-return" ? copy.showSolarReturn : copy.showTransits
            }
            onSubmit={onSubmit}
            isLoading={form.checking || loading}
            invalidField={form.invalidField}
            birthDateError={form.birthDateError}
            birthPlaceError={form.birthPlaceError}
            checkFailed={form.checkFailed}
            onEdit={form.edit}
            onInvalid={form.reject}
          >
            {/* Who the details are for, and whether to keep them: last, as the least essential. */}
            {signedIn && (
              <KeepDetailsFields
                self={ownDetails(savedPeople)}
                others={savedPeople.filter((p) => !p.is_self)}
                selected={form.activeProfile}
                onSelect={form.pick}
                defaultIsMe={form.canBeMe}
                value={form.keepChoice}
                onChange={form.setKeepChoice}
              />
            )}
          </BirthForm>
        )}
      </Card>
    </>
  );
}
