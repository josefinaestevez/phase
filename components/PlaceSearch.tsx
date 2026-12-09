"use client";

import { useState, useEffect, useRef, useId } from "react";
import { Button, Spinner, inputVariants } from "@josefinaestevez/ui";
import type { GeocodeResult } from "@/app/api/geocode/route";
import type { Language } from "@/lib/language";
import { geocodeResponseSchema } from "@/lib/schemas";
import { useLanguage } from "./LanguageProvider";

interface PlaceSearchProps {
  id?: string;
  placeholder?: string;
  invalid?: boolean;
  describedBy?: string;
  required?: boolean;
  /** A place already chosen, e.g. from a saved profile. Remount to change it. */
  initial?: GeocodeResult;
  onSelect: (result: GeocodeResult) => void;
  onClear: () => void;
}

// Places are searched for once the reader pauses typing; Search or Enter searches straight away.
const MIN_QUERY_LENGTH = 3;
const TYPING_PAUSE_MS = 350;
// Longer than the server's own limit on the place search, so its answer arrives first.
const REQUEST_TIMEOUT_MS = 10_000;
type SearchMessage = { kind: "noPlaces" | "placeFailed" } | { kind: "placeBusy"; seconds: number };

function splitDisplayName(displayName: string): { primary: string; secondary: string } {
  const idx = displayName.indexOf(",");
  if (idx === -1) return { primary: displayName, secondary: "" };
  return {
    primary: displayName.slice(0, idx).trim(),
    secondary: displayName.slice(idx + 1).trim(),
  };
}

export default function PlaceSearch({
  id,
  placeholder,
  invalid,
  describedBy,
  required,
  initial,
  onSelect,
  onClear,
}: PlaceSearchProps) {
  const { copy, language, locale } = useLanguage();
  const [inputValue, setInputValue] = useState(initial?.displayName ?? "");
  const [suggestions, setSuggestions] = useState<GeocodeResult[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [open, setIsOpen] = useState(false);
  const [searchLanguage, setSearchLanguage] = useState<Language>();
  const [activeIndex, setActiveIndex] = useState(-1);
  const [isConfirmed, setIsConfirmed] = useState(Boolean(initial));
  const [message, setMessage] = useState<SearchMessage | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const searchRef = useRef<AbortController | null>(null);
  const listboxId = useId();
  const optionId = (index: number) => `${listboxId}-option-${index}`;

  const query = inputValue.trim();
  const isOpen = open && searchLanguage === language;
  const isSearching = isLoading && searchLanguage === language;
  const canSearch = query.length >= MIN_QUERY_LENGTH && !isSearching && !isConfirmed;

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Search once the reader pauses typing. `search` is read through a ref, so a pending timer runs
  // the latest one; only a changed query, language or choice restarts the wait.
  const pauseRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  const searchNow = useRef<() => Promise<void>>(async () => {});
  useEffect(() => {
    searchNow.current = search;
  });
  useEffect(() => {
    if (query.length < MIN_QUERY_LENGTH || isConfirmed) return;
    pauseRef.current = setTimeout(() => void searchNow.current(), TYPING_PAUSE_MS);
    return () => clearTimeout(pauseRef.current);
  }, [query, language, isConfirmed]);

  async function search() {
    clearTimeout(pauseRef.current);
    if (!canSearch) return;
    searchRef.current?.abort();
    const controller = new AbortController();
    searchRef.current = controller;
    // Aborted by a newer search or edit (through `controller`) or by the timeout, which still fails
    // this search. Not AbortSignal.any, which older iOS Safari lacks.
    const request = new AbortController();
    controller.signal.addEventListener("abort", () => request.abort());
    const timeout = setTimeout(() => request.abort(), REQUEST_TIMEOUT_MS);
    setSearchLanguage(language);
    setIsLoading(true);
    setSuggestions([]);
    setIsOpen(false);
    setMessage(null);
    try {
      const params = new URLSearchParams({ q: query, language });
      const res = await fetch(`/api/geocode?${params}`, {
        signal: request.signal,
      });
      if (controller.signal.aborted) return;
      if (!res.ok) {
        setSuggestions([]);
        setIsOpen(false);
        setMessage(
          res.status === 429
            ? { kind: "placeBusy", seconds: Number(res.headers.get("Retry-After")) }
            : { kind: "placeFailed" }
        );
        return;
      }

      const results = geocodeResponseSchema.parse(await res.json());
      if (controller.signal.aborted) return;
      setSuggestions(results);
      setIsOpen(results.length > 0);
      setActiveIndex(results.length > 0 ? 0 : -1);
      if (results.length === 0) setMessage({ kind: "noPlaces" });
    } catch {
      if (controller.signal.aborted) return;
      setSuggestions([]);
      setIsOpen(false);
      setMessage({ kind: "placeFailed" });
    } finally {
      clearTimeout(timeout);
      if (!controller.signal.aborted) setIsLoading(false);
    }
  }

  function handleInputChange(value: string) {
    searchRef.current?.abort();
    setIsLoading(false);
    setInputValue(value);
    setSuggestions([]);
    setIsOpen(false);
    setMessage(null);
    if (isConfirmed) {
      setIsConfirmed(false);
      onClear();
    }
  }

  /** Closes the list without a choice; refocusing the field reopens it with nothing highlighted. */
  function closeList() {
    setIsOpen(false);
    setActiveIndex(-1);
  }

  function handleSelect(result: GeocodeResult) {
    setInputValue(result.displayName);
    setIsConfirmed(true);
    setIsOpen(false);
    setSuggestions([]);
    onSelect(result);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter") {
      if (isConfirmed && !isOpen) return;
      e.preventDefault();
      if (isOpen && activeIndex >= 0) handleSelect(suggestions[activeIndex]);
      // Reopened with nothing highlighted: these are the results for this query already, so
      // highlight the first one instead of searching again (the geocoder is rate-limited).
      else if (isOpen) setActiveIndex(0);
      // Closed with Escape (or Tab) on this query's results, in this language: show them again
      // with the first highlighted rather than searching again.
      else if (suggestions.length > 0 && searchLanguage === language) {
        setIsOpen(true);
        setActiveIndex(0);
      } else search();
      return;
    }
    // Combobox pattern: ArrowDown on a closed field shows this query's results again, first one highlighted.
    if (!isOpen && e.key === "ArrowDown" && suggestions.length > 0 && searchLanguage === language) {
      e.preventDefault();
      setIsOpen(true);
      setActiveIndex(0);
      return;
    }
    if (!isOpen) return;
    if (e.key === "Tab") {
      // Tabbing on (to Search or past it) leaves the list behind; a choice needs Enter or a click.
      closeList();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((i) => Math.min(i + 1, suggestions.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((i) => Math.max(i - 1, 0));
    }
  }

  const statusText =
    message?.kind === "placeBusy" && Number.isFinite(message.seconds) && message.seconds > 0
      ? copy.placeRetryAfter(
          message.seconds.toLocaleString(locale, { style: "unit", unit: "second", unitDisplay: "long" })
        )
      : message && copy[message.kind];

  return (
    <div
      ref={containerRef}
      className="relative"
      // Close the list when focus leaves the search altogether (Shift+Tab, or a click elsewhere).
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) closeList();
      }}
      // Escape in the field or on Search closes only the list, not a dialog the search is in.
      onKeyDown={(event) => {
        if (event.key !== "Escape" || !isOpen) return;
        event.preventDefault();
        event.stopPropagation();
        closeList();
      }}
    >
      <div className="flex gap-2">
        <div className="relative min-w-0 flex-1">
          <input
            ref={inputRef}
            id={id}
            type="text"
            autoComplete="off"
            value={inputValue}
            onChange={(e) => handleInputChange(e.target.value)}
            onKeyDown={handleKeyDown}
            onFocus={() => suggestions.length > 0 && setIsOpen(true)}
            placeholder={placeholder ?? copy.placePlaceholder}
            // aria-required, not required: the form checks that a place was chosen (not just
            // typed) and shows its own translated error instead of the browser's.
            aria-required={required || undefined}
            className={inputVariants({ className: isConfirmed ? "pr-10 border-arcana-accent" : "pr-10" })}
            role="combobox"
            aria-expanded={isOpen}
            aria-controls={listboxId}
            aria-autocomplete="list"
            aria-invalid={invalid || undefined}
            aria-describedby={describedBy}
            aria-activedescendant={isOpen && activeIndex >= 0 ? optionId(activeIndex) : undefined}
          />

          <div className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm">
            {isSearching && <Spinner size={16} aria-hidden="true" className="text-arcana-accent" />}
            {!isSearching && isConfirmed && <span className="text-arcana-accent">✓</span>}
          </div>
        </div>

        <Button
          variant="ghost"
          // Search is disabled while it runs: if it has focus, that would drop focus to the page
          // (or, in a dialog, let Escape close it), so focus moves to the field, where the results
          // are browsed. Otherwise (e.g. a tap that doesn't focus the button) focus is left alone,
          // so touch devices don't pop up the keyboard.
          onClick={(event) => {
            if (document.activeElement === event.currentTarget) inputRef.current?.focus();
            void search();
          }}
          disabled={!canSearch}
          className="px-4"
        >
          {copy.search}
        </Button>
      </div>

      <p role="status" className={isSearching ? "sr-only" : "empty:hidden mt-1.5 font-sans text-xs text-arcana-muted"}>
        {isSearching ? copy.searching : searchLanguage === language && statusText}
      </p>

      <ul
        id={listboxId}
        role="listbox"
        aria-label={copy.matchingPlaces}
        hidden={!isOpen}
        // Keeps focus in the field when the list's padding, borders or scrollbar are pressed,
        // so the blur handler above doesn't close it.
        onMouseDown={(event) => event.preventDefault()}
        className="absolute z-20 mt-1 w-full overflow-hidden rounded-lg border border-arcana-accent/20 bg-arcana-ink shadow-xl"
      >
        {suggestions.map((result, index) => {
          const { primary, secondary } = splitDisplayName(result.displayName);
          return (
            <li
              key={result.placeId}
              id={optionId(index)}
              role="option"
              aria-selected={index === activeIndex}
              onMouseDown={() => handleSelect(result)}
              onMouseEnter={() => setActiveIndex(index)}
              className={`cursor-pointer px-4 py-3 ${
                index === activeIndex ? "bg-arcana-accent/10" : "hover:bg-arcana-accent/5"
              } ${index > 0 ? "border-t border-arcana-accent/10" : ""}`}
            >
              <span className="block font-sans text-sm text-arcana-parchment">{primary}</span>
              {secondary && <span className="block font-sans text-xs text-arcana-muted truncate">{secondary}</span>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
