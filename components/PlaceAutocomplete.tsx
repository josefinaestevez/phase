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
  onSelect,
  onClear,
}: PlaceAutocompleteProps) {
  const [inputValue, setInputValue] = useState("");
  const [suggestions, setSuggestions] = useState<GeocodeResult[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [isConfirmed, setIsConfirmed] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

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

  const borderClass = isConfirmed
    ? "border-arcana-gold/60 focus:border-arcana-gold focus:ring-arcana-gold/30"
    : "border-arcana-gold/20 focus:border-arcana-gold/60 focus:ring-arcana-gold/20";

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
          className={`w-full rounded-lg border bg-arcana-ink px-4 py-3 pr-10 font-sans text-arcana-parchment placeholder-arcana-mist/30 focus:outline-none focus:ring-1 ${borderClass}`}
          role="combobox"
          aria-expanded={isOpen}
          aria-autocomplete="list"
          aria-haspopup="listbox"
        />

        <div className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm">
          {isLoading && (
            <span className="block h-4 w-4 rounded-full border border-arcana-gold/20 border-t-arcana-gold animate-spin" />
          )}
          {!isLoading && isConfirmed && (
            <span className="text-arcana-gold/70">✓</span>
          )}
        </div>
      </div>

      {isOpen && suggestions.length > 0 && (
        <ul
          role="listbox"
          className="absolute z-20 mt-1 w-full overflow-hidden rounded-lg border border-arcana-gold/20 bg-arcana-ink shadow-xl"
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
                  index === activeIndex ? "bg-arcana-gold/10" : "hover:bg-arcana-gold/5"
                } ${index > 0 ? "border-t border-arcana-gold/10" : ""}`}
              >
                <span className="block font-sans text-sm text-arcana-parchment">{primary}</span>
                {secondary && (
                  <span className="block font-sans text-xs text-arcana-mist/50 truncate">{secondary}</span>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
