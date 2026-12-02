/**
 * The chart as shown for the reader's settings: picks one house system and
 * one node convention from the full /api/chart result and assigns houses.
 * Dependency-free, so it runs in the browser (instant switching) and on the
 * server (the summary prompt).
 */
import type { ChartSettings, ChartView, HouseSystem, NatalChart, NodeType } from "@/types";
import { houseOf } from "./angles";

export const DEFAULT_SETTINGS: ChartSettings = { houseSystem: "placidus", nodeType: "true" };

export const HOUSE_SYSTEM_IDS: HouseSystem[] = [
  "placidus", "koch", "whole-sign", "equal", "porphyry", "regiomontanus",
];
export const NODE_TYPES: NodeType[] = ["true", "mean"];

/** Reads settings from untrusted input, falling back to the defaults. */
export function parseChartSettings(input: unknown): ChartSettings {
  const { houseSystem, nodeType } = (typeof input === "object" && input !== null ? input : {}) as Record<
    string,
    unknown
  >;
  return {
    houseSystem: HOUSE_SYSTEM_IDS.includes(houseSystem as HouseSystem)
      ? (houseSystem as HouseSystem)
      : DEFAULT_SETTINGS.houseSystem,
    nodeType: NODE_TYPES.includes(nodeType as NodeType) ? (nodeType as NodeType) : DEFAULT_SETTINGS.nodeType,
  };
}

export function chartView(chart: NatalChart, settings: ChartSettings): ChartView {
  const houses = chart.houses?.[settings.houseSystem];
  const house = (longitude: number) => (houses ? { house: houseOf(longitude, houses.cusps) } : {});
  const nodes = chart.nodes[settings.nodeType];
  return {
    ...settings,
    planets: chart.planets.map((planet) => ({ ...planet, ...house(planet.longitude) })),
    aspects: chart.aspects,
    nodes: {
      north: { node: "North Node", longitude: nodes.north, ...house(nodes.north) },
      south: { node: "South Node", longitude: nodes.south, ...house(nodes.south) },
      contacts: nodes.contacts,
    },
    angles: chart.angles,
    houses,
    birthTimeKnown: chart.birthTimeKnown,
  };
}
