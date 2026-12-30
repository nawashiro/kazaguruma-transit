/**
 * MCPツールの入出力契約。エージェントが読む項目名と形をここで固定する。
 * 内部の型をそのまま公開せず、ツールの出力はこのスキーマで検証する。
 */
import { z } from "zod";

export const coordinatesSchema = z.object({
  lat: z.number().describe("緯度"),
  lng: z.number().describe("経度"),
});

export const osmElementSchema = z.object({
  type: z.enum(["node", "way", "relation"]).describe("OSM要素の種別"),
  id: z.number().int().positive().describe("OSM要素のID"),
});

export const placeInputSchema = z.object({
  name: z
    .string()
    .optional()
    .describe("場所名または住所。地点索引から最上位の候補に解決します。"),
  facilityId: z
    .string()
    .optional()
    .describe("場所カタログの施設ID（urn:uuid形式）。"),
  osmElement: osmElementSchema.optional().describe("OpenStreetMapの要素"),
  coordinates: coordinatesSchema.optional().describe("緯度経度"),
});

export const toiletSchema = z.object({
  element: z.object({
    type: z.enum(["node", "way"]),
    id: z.number().int(),
  }),
  lat: z.number(),
  lng: z.number(),
  name: z.string().nullable(),
  distanceMeters: z.number(),
  wheelchair: z.enum(["yes", "limited", "no"]).nullable(),
  accessCustomers: z.boolean(),
  fee: z.boolean(),
  hasSteps: z.boolean(),
  hasSteepSlope: z.boolean(),
});

export const routeLegSchema = z.object({
  fromStop: z.string(),
  toStop: z.string(),
  routeName: z.string(),
  routeShortName: z.string(),
  routeLongName: z.string(),
  departureTime: z.string().optional(),
  arrivalTime: z.string().optional(),
});

export const journeySchema = z.object({
  departureTime: z.string().optional(),
  arrivalTime: z.string().optional(),
  durationMinutes: z.number().optional(),
  transfers: z.number().int(),
  legs: z.array(routeLegSchema),
});

export const walkInfoSchema = z.object({
  meters: z.number().optional().describe("徒歩距離（メートル）"),
  hasSteps: z.boolean().optional().describe("階段を通るか"),
  hasSteepSlope: z.boolean().optional().describe("勾配8%超の坂を通るか"),
  warning: z.string().optional().describe("徒歩距離に対する警告の語"),
});

export const directWalkSchema = z.object({
  meters: z.number().optional(),
  hasSteps: z.boolean().optional(),
  hasSteepSlope: z.boolean().optional(),
  suggestion: z
    .object({ walkMinutes: z.number(), walkMeters: z.number() })
    .optional()
    .describe("徒歩で直接向かう提案。バスの所要時間との差が大きいときだけ入る。"),
});

export const destinationWheelchairSchema = z.object({
  name: z.string(),
  facilityId: z.string().optional().describe("場所カタログの施設ID。施設から引けたときだけ入る。"),
  state: z.string().describe("全面・一部・非対応・情報なしのいずれか"),
  description: z.string(),
  referenceUrl: z.string().describe("車いす情報を編集できるページのURL"),
});

export const placeOutputSchema = z.object({
  label: z.string(),
  address: z.string().optional(),
});

export const evaluationStatsSchema = z.object({
  positive: z.number(),
  negative: z.number(),
  total: z.number(),
  score: z.number(),
});

export const stopAdviceItemSchema = z.object({
  stop: z.string().describe("停留所名"),
  content: z.string().describe("アドバイスの本文"),
  evaluationStats: evaluationStatsSchema,
  url: z.string().describe("停留所の意見交換を開くURL"),
});

export const stopAdviceSchema = z.object({
  url: z.string().describe("意見交換の一覧を開くURL"),
  fetchedAt: z.string().nullable().describe("取得時刻。取得できなかったときはnull"),
  relays: z.array(z.string()).describe("取得元のリレー"),
  complete: z.boolean().describe("全体を取得できたか。falseは部分取得または取得失敗"),
  reason: z.string().optional().describe("部分取得または取得失敗の理由"),
  advice: z.array(stopAdviceItemSchema).describe("停留所ごとに評価の高い承認済みのアドバイス1件"),
});

export const routeOutputSchema = z.object({
  url: z.string().describe("同じ条件でウェブ版の経路検索結果を開くURL"),
  time: z.object({
    requested: z.string().describe("検索日時（Asia/TokyoのYYYY-MM-DDTHH:mm）"),
    timeZone: z.literal("Asia/Tokyo"),
    isDeparture: z.boolean(),
    prioritizeSpeed: z.boolean(),
  }),
  origin: placeOutputSchema,
  destination: placeOutputSchema,
  hasRoute: z.boolean(),
  type: z.enum(["direct", "transfer", "none"]),
  transfers: z.number().int(),
  message: z.string().optional(),
  blockedBy: z
    .object({
      field: z.enum(["origin", "destination"]),
      meters: z.number(),
      limitMeters: z.number(),
    })
    .optional()
    .describe("徒歩上限を超えて経路を検索できなかった地点と距離"),
  journeys: z.array(journeySchema),
  walking: z.object({
    origin: walkInfoSchema,
    destination: walkInfoSchema,
    direct: directWalkSchema.optional(),
  }),
  toilets: z.array(
    z.object({
      name: z.string(),
      toilets: z.array(toiletSchema),
    }),
  ),
  destinationWheelchair: destinationWheelchairSchema.optional(),
  stopAdvice: stopAdviceSchema.optional().describe(
    "経路上の停留所のコミュニティによるアドバイス。経路がないときは含まれない。",
  ),
});

export type RouteOutput = z.infer<typeof routeOutputSchema>;
