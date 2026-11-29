import {
  parseWalkNetwork,
  serializeWalkNetwork,
  WALK_NETWORK_VERSION,
  type WalkNetworkArtifact,
  type WalkNetworkEnvelope,
} from "../../src/lib/transit/walk-network";
import type { WalkEdge, WalkNode } from "./osm-walk-extract";

export const WALK_NETWORK_SOURCE = {
  name: "OpenStreetMap",
  url: "https://www.openstreetmap.org/copyright",
  license: "ODbL-1.0",
  licenseUrl: "https://opendatacommons.org/licenses/odbl/1-0/",
  extractUri: "https://osm.download.movisda.io/admin/JP-13-latest.osm.pbf",
} as const;

export interface WalkNetworkContents {
  nodes: WalkNode[];
  edges: WalkEdge[];
  steps: WalkEdge[];
  /** 勾配8%超の坂を含むエッジ。 */
  steep: WalkEdge[];
}

/** 座標は約11センチの精度で十分なため、10^6倍した整数に丸める。 */
function toMicroDegrees(degrees: number): number {
  return Math.round(degrees * 1e6);
}

export function buildWalkNetworkArtifact(
  contents: WalkNetworkContents,
  envelope: Omit<WalkNetworkEnvelope, "version">,
): WalkNetworkArtifact {
  const nodes = [...contents.nodes]
    .map((entry): [number, number, number] => [
      entry.id,
      toMicroDegrees(entry.lat),
      toMicroDegrees(entry.lng),
    ])
    .sort((first, second) => first[0] - second[0]);
  const toRow = (edge: WalkEdge): [number, number] => [
    Math.min(edge.a, edge.b),
    Math.max(edge.a, edge.b),
  ];
  const byId = (first: [number, number], second: [number, number]) =>
    first[0] - second[0] || first[1] - second[1];
  const edges = [...contents.edges].map(toRow).sort(byId);
  const steps = [...contents.steps].map(toRow).sort(byId);
  const steep = [...contents.steep].map(toRow).sort(byId);
  return {
    version: WALK_NETWORK_VERSION,
    generatedAt: envelope.generatedAt,
    osmExtractAt: envelope.osmExtractAt,
    inputsDigest: envelope.inputsDigest,
    nodes,
    edges,
    steps,
    steep,
  };
}

/**
 * 内容が同じなら書き換えない。生成のたびに書き直すと、変わっていない道まで
 * 差分として現れ、レビューで本当の変更を見分けられなくなる。
 */
/**
 * 内容のダイジェスト。封筒は除く。生成日時や抽出日時が変わっただけで
 * 「変更あり」と報告しないため。
 */
export function walkNetworkDigest(artifact: WalkNetworkArtifact): string {
  return `${artifact.nodes.length}:${artifact.edges.length}:${artifact.steps.length}:${artifact.steep.length}:${serializeWalkNetwork(
    {
      ...artifact,
      generatedAt: "",
      osmExtractAt: "",
      inputsDigest: "",
    },
  ).length}`;
}

export interface WriteWalkNetworkOptions {
  artifact: WalkNetworkArtifact;
  readExisting: () => Promise<string | null>;
  write: (contents: string) => Promise<void>;
  report: (message: string) => void;
}

export async function writeWalkNetworkIfChanged(
  options: WriteWalkNetworkOptions,
): Promise<boolean> {
  const existing = await options.readExisting();
  if (existing !== null) {
    try {
      const previous = parseWalkNetwork(JSON.parse(existing) as unknown);
      if (walkNetworkDigest(previous) === walkNetworkDigest(options.artifact)) {
        options.report("徒歩ネットワークに変更はありません");
        return false;
      }
    } catch {
      options.report("既存の徒歩ネットワークを読めないため、書き換えます");
    }
  }
  await options.write(serializeWalkNetwork(options.artifact));
  options.report("徒歩ネットワークを書き出しました");
  return true;
}
