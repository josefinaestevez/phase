"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import type { GeocodeResult } from "@/app/api/geocode/route";

interface PlaceAutocompleteProps {
  id?: string;
  placeholder?: string;
  className?: string;
  onSelect: (result: GeocodeResult) => void;
  onClear: () => void;
}

/** Split a Nominatim display_name into a primary label and secondary detail. */
function splitDisplayName(displayName: string): { primary: string; secondary: string } {
  const idx = displayName.indexOf(",");
  if (idx === -1) return { primary: displayName, secondary: "" };
  return {
    primary: displayName.slice(0, idx).trim(),
    secondary: displayName.slice(idx + 1).trim(),
  };
}

export default function PlaceAutocomplete({
  id,
  placeholder = "e.g. New York, NY",
  className,
  onSelect,
  onClear,
}: PlaceAutocompleteProps) {
  const [inputValue, setInputValue] = useState("");
  const [suggestions, setSuggestions] = useState<GeocodeResult[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [isConfirmed, setIsConfirmed] = useState(false); // true when user picked from dropdown

  const containerRef = useRef<HTMLDivElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const fetchSuggestions = useCallback(async (query: string) => {
    if (query.length < 2) {
      setSuggestions([]);
      setIsOpen(false);
      return;
    }
    setIsLoading(true);
    try {
      const res = await fetch(`/api/geocode?q=${encodeURIComponent(query)}`);
      const data: GeocodeResult[] = await res.json();
      setSuggestions(data);
      setIsOpen(data.length > 0);
      setActiveIndex(-1);
    } catch {
      setSuggestions([]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  function handleInputChange(value: string) {
    setInputValue(value);
    setIsConfirmed(false);
    onClear();

    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => fetchSuggestions(value), 300);
  }

  function handleSelect(result: GeocodeResult) {
    setInputValue(result.displayName);
    setIsConfirmed(true);
    setIsOpen(false);
    setSuggestions([]);
    onSelect(result);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (!isOpen || suggestions.length === 0) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((i) => Math.min(i + 1, suggestions.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter" && activeIndex >= 0) {
      e.preventDefault();
      handleSelect(suggestions[activeIndex]);
    } else if (e.key === "Escape") {
      setIsOpen(false);
    }
  }

  const baseInputClass =
    "w-full rounded-lg border bg-slate-900 px-4 py-3 text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-1 pr-10";

  const borderClass = isConfirmed
    ? "border-emerald-600 focus:border-emerald-500 focus:ring-emerald-500"
    : "border-slate-700 focus:border-amber-400 focus:ring-amber-400";

  return (
    <div ref={containerRef} className="relative">
      <div className="relative">
        <input
          id={id}
          type="text"
          autoComplete="off"
          value={inputValue}
          onChange={(e) => handleInputChange(e.target.value)}
          onKeyDown={handleKeyDown}
          onFocus={() => suggestions.length > 0 && setIsOpen(true)}
          placeholder={placeholder}
          className={`${baseInputClass} ${borderClass} ${className ?? ""}`}
          role="combobox"
          aria-expanded={isOpen}
          aria-autocomplete="list"
          aria-haspopup="listbox"
        />

        {/* Status icon on the right */}
        <div className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm">
          {isLoading && (
            <span className="block h-4 w-4 rounded-full border border-slate-600 border-t-amber-400 animate-spin" />
          )}
          {!isLoading && isConfirmed && (
            <span className="text-emerald-500">✓</span>
          )}
        </div>
      </div>

      {/* Suggestions dropdown */}
      {isOpen && suggestions.length > 0 && (
        <ul
          role="listbox"
          className="absolute z-20 mt-1 w-full overflow-hidden rounded-lg border border-slate-700 bg-slate-900 shadow-xl"
        >
          {suggestions.map((result, index) => {
            const { primary, secondary } = splitDisplayName(result.displayName);
            return (
              <li
                key={`${result.lat}-${result.lon}`}
                role="option"
                aria-selected={index === activeIndex}
                onMouseDown={() => handleSelect(result)}
                onMouseEnter={() => setActiveIndex(index)}
                className={`cursor-pointer px-4 py-3 ${
                  index === activeIndex ? "bg-slate-800" : "hover:bg-slate-800/60"
                } ${index > 0 ? "border-t border-slate-800" : ""}`}
              >
                <span className="block text-sm text-slate-100">{primary}</span>
                {secondary && (
                  <span className="block text-xs text-slate-500 truncate">{secondary}</span>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
