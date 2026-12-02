import { describe, expect, it } from "vitest";
import type { BirthData } from "@/types";
import { computeNatalChart } from "./chart";
import { chartView, DEFAULT_SETTINGS, parseChartSettings } from "./view";

const berlin: BirthData = {
  birthDate: "1990-03-25",
  birthTime: "03:30",
  birthPlace: "Berlin",
  lat: 52.52,
  lon: 13.405,
  timezone: "Europe/Berlin",
};

describe("parseChartSettings", () => {
  it("defaults to Placidus and the true node", () => {
    expect(parseChartSettings(undefined)).toEqual({ houseSystem: "placidus", nodeType: "true" });
    expect(DEFAULT_SETTINGS).toEqual({ houseSystem: "placidus", nodeType: "true" });
  });

  it("accepts known values and defaults missing ones", () => {
    expect(parseChartSettings({ houseSystem: "koch", nodeType: "mean" })).toEqual({
      houseSystem: "koch",
      nodeType: "mean",
    });
    expect(parseChartSettings({ nodeType: "mean" })).toEqual({ houseSystem: "placidus", nodeType: "mean" });
  });

  it("rejects values that are present but not allowed", () => {
    expect(parseChartSettings({ houseSystem: "campanus" })).toBeNull();
    expect(parseChartSettings({ nodeType: 3 })).toBeNull();
    expect(parseChartSettings({ houseSystem: "" })).toBeNull();
  });
});

describe("chartView", () => {
  const chart = computeNatalChart(berlin);

  it("assigns houses from the selected system", () => {
    const placidus = chartView(chart, { houseSystem: "placidus", nodeType: "true" });
    const wholeSign = chartView(chart, { houseSystem: "whole-sign", nodeType: "true" });
    expect(placidus.houses?.system).toBe("placidus");
    // Berlin 1990: Mercury at 10°10' Aries is in the 2nd Placidus house (cusp 3 at 10°56')
    // but the 4th whole-sign house (Capricorn rising).
    expect(placidus.planets.find((p) => p.planet === "Mercury")?.house).toBe(2);
    expect(wholeSign.planets.find((p) => p.planet === "Mercury")?.house).toBe(4);
  });

  it("switches the node convention", () => {
    const trueView = chartView(chart, { houseSystem: "placidus", nodeType: "true" });
    const meanView = chartView(chart, { houseSystem: "placidus", nodeType: "mean" });
    expect(trueView.nodes.north.longitude).toBe(chart.nodes.true.north);
    expect(meanView.nodes.north.longitude).toBe(chart.nodes.mean.north);
    expect(meanView.nodes.south.house).toBeGreaterThanOrEqual(1);
  });

  it("has no houses without a birth time", () => {
    const view = chartView(computeNatalChart({ ...berlin, birthTime: undefined }), DEFAULT_SETTINGS);
    expect(view.houses).toBeUndefined();
    expect(view.planets.every((p) => p.house === undefined)).toBe(true);
    expect(view.nodes.north.house).toBeUndefined();
  });
});
