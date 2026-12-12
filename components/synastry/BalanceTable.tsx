"use client";

import { Fragment } from "react";
import GlossaryLink from "@/components/GlossaryLink";
import { usePersonLanguage } from "@/components/ForSelf";
import { balanceCopy } from "@/lib/balance-copy";
import {
  complementaryElements,
  dominant,
  ELEMENTS,
  missing,
  MODALITIES,
  type Balance,
  type Element,
  type Modality,
} from "@/lib/natal/balance";

/**
 * Each person's element and modality balance side by side, with the two together, and a few composed
 * lines on what stands out (#199). The counts come from lib/natal/balance.ts.
 */
export default function BalanceTable({
  names: [nameA, nameB],
  balance,
}: {
  names: [string, string];
  balance: { a: Balance; b: Balance; together: Balance };
}) {
  const { language, locale } = usePersonLanguage();
  const t = balanceCopy[language];
  const columns = [
    { label: nameA, balance: balance.a },
    { label: nameB, balance: balance.b },
    { label: t.together, balance: balance.together },
  ];
  const rows = (
    heading: string,
    term: "elements" | "modalities",
    keys: readonly (Element | Modality)[],
    label: (key: Element | Modality) => string,
    count: (balance: Balance, key: Element | Modality) => number
  ) => (
    <Fragment>
      <tr>
        <th scope="rowgroup" colSpan={4} className="pt-3 text-left text-xs font-medium text-arcana-muted">
          <GlossaryLink term={term} inline>
            {heading}
          </GlossaryLink>
        </th>
      </tr>
      {keys.map((key) => (
        <tr key={key}>
          <th scope="row" className="py-1 pr-3 text-left font-normal text-arcana-mist">
            {label(key)}
          </th>
          {columns.map(({ label: column, balance }) => {
            const value = count(balance, key);
            return (
              <td key={column} className="py-1 pr-3 align-middle">
                <span className="flex items-center gap-2">
                  <span className="w-5 text-right tabular-nums text-arcana-parchment/90">
                    {value.toLocaleString(locale)}
                  </span>
                  <span aria-hidden className="h-1.5 w-16 rounded-full bg-arcana-accent/10">
                    <span
                      className="block h-full rounded-full bg-arcana-accent/60"
                      style={{ width: `${balance.total ? (value / balance.total) * 100 : 0}%` }}
                    />
                  </span>
                </span>
              </td>
            );
          })}
        </tr>
      ))}
    </Fragment>
  );

  const together = balance.together;
  const lines = [
    t.togetherDominant(
      dominant(together.elements, ELEMENTS).map((element) => t.elements[element]),
      dominant(together.modalities, MODALITIES).map((modality) => t.modalities[modality])
    ),
    ...complementaryElements(balance.a, balance.b).map(({ element, plenty }) =>
      plenty === "a" ? t.plenty(nameA, element, nameB) : t.plenty(nameB, element, nameA)
    ),
    ...(
      [
        [nameA, balance.a],
        [nameB, balance.b],
      ] as const
    ).flatMap(([name, own]) => {
      const none = missing(own.elements, ELEMENTS);
      return none.length ? [t.nothingIn(name, none)] : [];
    }),
  ];

  return (
    <div className="space-y-3">
      <div className="overflow-x-auto">
        <table className="font-sans text-sm">
          <caption className="sr-only">{t.title}</caption>
          <thead>
            <tr>
              <td />
              {columns.map(({ label }) => (
                <th key={label} scope="col" className="pb-1 pr-3 text-left text-xs font-medium text-arcana-parchment">
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows(
              t.elementsHeading,
              "elements",
              ELEMENTS,
              (key) => t.elements[key as Element],
              (b, key) => b.elements[key as Element]
            )}
            {rows(
              t.modalitiesHeading,
              "modalities",
              MODALITIES,
              (key) => t.modalities[key as Modality],
              (b, key) => b.modalities[key as Modality]
            )}
          </tbody>
        </table>
      </div>
      <ul className="space-y-1 font-sans text-sm text-arcana-parchment/90">
        {lines.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      <p className="font-sans text-xs leading-relaxed text-arcana-muted">{t.note}</p>
    </div>
  );
}
