import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { z } from "zod";

import { appConfig } from "@/lib/config/app-config";
import {
  getDiscussionConfig,
  getDiscussionListConfig,
  getDiscussionReadStrategyConfig,
  getNostrServiceConfig,
  isDiscussionsEnabled,
} from "@/lib/config/discussion-config";
import { readBusStopModerationSnapshot } from "@/lib/discussion/bus-stop-moderation-read";
import { projectBusStopSnapshot } from "@/lib/discussion/bus-stop-projection";
import { readDiscussionManagement } from "@/lib/discussion/discussion-management-read-coordinator";
import { readDiscussionDetail } from "@/lib/discussion/discussion-detail-read-coordinator";
import { createDiscussionNdkGateway } from "@/lib/nostr/discussion-ndk-gateway";
import { createNostrService } from "@/lib/nostr/nostr-service";
import { extractDiscussionFromNaddr } from "@/lib/nostr/naddr-utils";

import { placeInputSchema, routeOutputSchema } from "./schemas";
import { runSearchRoute } from "./tools/route";
import { runReverseGeocode, runSearchPlaces } from "./tools/place-search";
import {
  runGetPlace,
  runListPlaceCategories,
  runListPlaces,
} from "./tools/place-catalog";
import {
  runGetTimetable,
  runListBusRoutes,
  runSearchStops,
} from "./tools/stops";
import { runGetLicenses } from "./tools/licenses";
import {
  createPdfToolDependencies,
  runGenerateLocationAccessPdf,
  runGenerateRoutePdf,
} from "./tools/pdf";
import { createDiscussionTools } from "./tools/discussions";

async function jsonToolOutput<T>(
  run: () => Promise<T>,
): Promise<CallToolResult> {
  const value = await run();
  return {
    content: [{ type: "text", text: JSON.stringify(value) }],
    structuredContent: value as Record<string, unknown>,
  };
}


const numericCoordinates = z.object({
  lat: z.number(),
  lng: z.number(),
});

function createDiscussionDependencies() {
  const strategy = getDiscussionReadStrategyConfig();
  const nostrConfig = getNostrServiceConfig();
  const gateway = createDiscussionNdkGateway(nostrConfig);
  const config = getDiscussionConfig();
  const list = getDiscussionListConfig();
  const relayUrls = config.relays
    .filter((relay) => relay.read)
    .map((relay) => relay.url);
  return {
    enabled: isDiscussionsEnabled(),
    appUrl: appConfig.appUrl,
    config: {
      busStopDiscussionId: config.busStopDiscussionId,
      discussionListNaddr: list.naddr ?? "",
      relays: config.relays,
    },
    readBusStopSnapshot: (stops: string[]) =>
      readBusStopModerationSnapshot(stops, {
        busStopDiscussionId: config.busStopDiscussionId,
        relays: config.relays,
        defaultTimeout: config.defaultTimeout,
      }),
    projectBusStop: ({
      primaryEvents,
      approvalEvents,
      evaluationEvents,
      busStops,
      approvalState,
    }: {
      primaryEvents: Parameters<typeof projectBusStopSnapshot>[0]["primaryEvents"];
      approvalEvents: Parameters<typeof projectBusStopSnapshot>[0]["approvalEvents"];
      evaluationEvents: Parameters<typeof projectBusStopSnapshot>[0]["evaluationEvents"];
      busStops: string[];
      approvalState: Parameters<typeof projectBusStopSnapshot>[0]["approvalState"];
    }) => projectBusStopSnapshot({
      primaryEvents,
      approvalEvents,
      evaluationEvents,
      busStops,
      approvalState,
    }),
    readEvaluations: (postIds: string[]) =>
      createNostrService(nostrConfig).getEvaluationsForPosts(postIds),
    readDiscussions: async () => {
      const info = list.naddr === null ? null : extractDiscussionFromNaddr(list.naddr);
      if (info === null) {
        return {
          state: "error" as const,
          snapshot: null,
          error: "意見交換一覧の設定がありません。",
          completionReason: null,
          relayProvenance: { successfulRelayUrlsByPhase: {} },
        };
      }
      return readDiscussionManagement({
        gateway,
        discussionId: info.discussionId,
        authorPubkey: info.authorPubkey,
        dTag: info.dTag,
        relayUrls: Array.from(new Set([...(info.relays ?? []), ...relayUrls])),
        strategy,
      });
    },
    readDiscussionsById: async ({ naddr }: { naddr: string }) => {
      const info = extractDiscussionFromNaddr(naddr);
      if (info === null) {
        return {
          state: "error" as const,
          snapshot: null,
          error: "意見交換のnaddrが正しくありません。",
          completionReason: null,
          relayProvenance: { successfulRelayUrlsByPhase: {} },
        };
      }
      return readDiscussionDetail({
        gateway,
        discussionId: info.discussionId,
        authorPubkey: info.authorPubkey,
        dTag: info.dTag,
        relayUrls: Array.from(new Set([...(info.relays ?? []), ...relayUrls])),
        strategy,
        userPubkey: null,
      });
    },
    waitCapMs: strategy.hardTimeoutMs,
  };
}

let sharedDiscussionTools: ReturnType<typeof createDiscussionTools> | null = null;

function getDiscussionTools(): ReturnType<typeof createDiscussionTools> {
  if (sharedDiscussionTools === null) {
    sharedDiscussionTools = createDiscussionTools(createDiscussionDependencies());
  }
  return sharedDiscussionTools;
}

export function registerMcpTools(server: McpServer): void {
  const discussionTools = getDiscussionTools();
  const pdfDeps = {
    ...createPdfToolDependencies(),
    memoData: (stops: string[]) => discussionTools.getBusStopMemo(stops),
  };

  server.registerTool(
    "search_route",
    {
      description:
        "千代田区地域福祉交通「風ぐるま」の経路を検索する。出発地と目的地は場所名・施設ID・OSM要素・座標のいずれか一つで指定する。timeは日本時間のYYYY-MM-DDTHH:mmまたはオフセット付きISO 8601で、省略時は現在時刻。isDepartureはtrueで出発時刻・falseで到着時刻（省略時true）。prioritizeSpeedはtrueで早さ優先・falseでなるべく歩かない（省略時false）。経路があるときは、経路上の停留所（乗車・乗換・降車）のコミュニティによるアドバイスをstopAdviceとして含める。",
      inputSchema: {
        origin: placeInputSchema.describe("出発地"),
        destination: placeInputSchema.describe("目的地"),
        time: z
          .string()
          .optional()
          .describe(
            "検索日時。日本時間のYYYY-MM-DDTHH:mmまたはオフセット付きISO 8601。省略時は現在時刻。",
          ),
        isDeparture: z
          .boolean()
          .optional()
          .describe("trueで出発時刻、falseで到着時刻。省略時はtrue。"),
        prioritizeSpeed: z
          .boolean()
          .optional()
          .describe(
            "trueで早さ優先、falseでなるべく歩かず時間がかかってもよい。省略時はfalse。",
          ),
      },
      outputSchema: routeOutputSchema,
    },
    async (args) =>
      jsonToolOutput(() =>
        runSearchRoute(args, {
          getBusStopAdvice: (adviceArgs) =>
            discussionTools.getBusStopAdvice(adviceArgs),
        }),
      ),
  );

  server.registerTool(
    "search_places",
    {
      description:
        "施設名や住所の文字列から地点の候補を探す。名前、住所、座標、種別、車いす情報、最寄り停留所までの徒歩距離、OSM要素を返す。",
      inputSchema: {
        q: z.string().describe("検索する施設名または住所"),
      },
    },
    async (args) => jsonToolOutput(() => runSearchPlaces(args)),
  );

  server.registerTool(
    "reverse_geocode",
    {
      description:
        "緯度経度から千代田区内の住所と最寄り停留所までの徒歩距離を求める。",
      inputSchema: {
        lat: z.number().describe("緯度"),
        lng: z.number().describe("経度"),
      },
    },
    async (args) => jsonToolOutput(() => runReverseGeocode(args)),
  );

  server.registerTool(
    "list_place_categories",
    {
      description: "場所カタログのカテゴリ一覧を、場所の件数とカテゴリページのURL付きで返す。",
      inputSchema: {},
    },
    async () => jsonToolOutput(() => runListPlaceCategories()),
  );

  server.registerTool(
    "list_places",
    {
      description:
        "場所カタログのカテゴリ内の場所を一覧する。nearを指定すると距離の近い順に並べ、距離を付ける。",
      inputSchema: {
        categoryId: z.string().describe("カテゴリID（list_place_categoriesで得る）"),
        near: numericCoordinates.optional().describe("距離を測る基準の座標"),
      },
    },
    async (args) => jsonToolOutput(() => runListPlaces(args)),
  );

  server.registerTool(
    "get_place",
    {
      description:
        "場所の詳細を返す。車いす情報、営業時間と営業状態、最寄り停留所までの徒歩経路の距離と階段・坂、近くのトイレ、関連ページ、画像、OSM編集リンクを含む。",
      inputSchema: {
        id: z.string().describe("場所の施設ID（urn:uuid形式）"),
      },
    },
    async (args) => jsonToolOutput(() => runGetPlace(args)),
  );

  server.registerTool(
    "list_bus_routes",
    {
      description: "風ぐるまの路線と、路線ごとの停留所名の一覧を返す。",
      inputSchema: {},
    },
    async () => jsonToolOutput(() => runListBusRoutes()),
  );

  server.registerTool(
    "search_stops",
    {
      description:
        "停留所を名前または周辺の緯度経度から探す。nearを指定すると半径内の停留所を距離付きで返す。",
      inputSchema: {
        name: z.string().optional().describe("停留所名の一部"),
        near: numericCoordinates.optional().describe("周辺を探す中心の座標"),
        radiusKm: z
          .number()
          .positive()
          .optional()
          .describe("nearからの半径（キロメートル）。省略時は1。"),
      },
    },
    async (args) => jsonToolOutput(() => runSearchStops(args)),
  );

  server.registerTool(
    "get_timetable",
    {
      description:
        "停留所の時刻表を返す。timeで指定した日時の運行日の便を時刻順に最大30件返す。timeは日本時間のYYYY-MM-DDTHH:mmまたはオフセット付きISO 8601で、省略時は現在時刻。",
      inputSchema: {
        stopId: z.string().describe("停留所ID（search_stopsで得る）"),
        time: z
          .string()
          .optional()
          .describe("日時（Asia/TokyoのYYYY-MM-DDTHH:mmまたはオフセット付きISO 8601）。"),
      },
    },
    async (args) => jsonToolOutput(() => runGetTimetable(args)),
  );

  server.registerTool(
    "get_bus_stop_advice",
    {
      description:
        "好きな停留所のコミュニティによるアドバイス（Nostrの読み取り専用）を返す。経路検索の結果にも経路上の停留所のアドバイスが含まれるので、このツールは経路に含まれない停留所を個別に調べるときに使う。結果には取得時刻、取得元リレー、全体取得か部分取得かを含む。",
      inputSchema: {
        stops: z.array(z.string()).describe("停留所名の一覧"),
      },
    },
    async (args) => jsonToolOutput(() => discussionTools.getBusStopAdvice(args)),
  );

  server.registerTool(
    "list_discussions",
    {
      description:
        "意見交換の一覧（Nostrの読み取り専用）を返す。結果には取得時刻、取得元リレー、全体取得か部分取得かを含む。",
      inputSchema: {},
    },
    async () => jsonToolOutput(() => discussionTools.listDiscussions()),
  );

  server.registerTool(
    "get_discussion",
    {
      description:
        "意見交換のスレッド（Nostrの読み取り専用）を、承認済みの投稿と評価と共に返す。",
      inputSchema: {
        naddr: z.string().describe("意見交換のnaddr"),
      },
    },
    async (args) => jsonToolOutput(() => discussionTools.getDiscussion(args)),
  );

  server.registerTool(
    "generate_route_pdf",
    {
      description:
        "経路の紙面PDFを生成し、要約とapplication/pdfの埋め込みリソースで返す。検索条件はsearch_routeと同じ。withMapをfalseにすると地図を省いた紙面になる。",
      inputSchema: {
        origin: placeInputSchema.describe("出発地"),
        destination: placeInputSchema.describe("目的地"),
        time: z
          .string()
          .optional()
          .describe("検索日時（Asia/TokyoのYYYY-MM-DDTHH:mmまたはオフセット付きISO 8601）。"),
        isDeparture: z.boolean().optional().describe("trueで出発時刻、falseで到着時刻。"),
        prioritizeSpeed: z
          .boolean()
          .optional()
          .describe("trueで早さ優先、falseでなるべく歩かない。"),
        withMap: z
          .boolean()
          .optional()
          .describe("地図を含めるか。省略時はtrue。falseで地図なしの紙面。"),
      },
    },
    async (args) => {
      const output = await runGenerateRoutePdf(pdfDeps, args);
      return { content: output.content };
    },
  );

  server.registerTool(
    "generate_location_access_pdf",
    {
      description:
        "場所のアクセス紙面PDFを生成し、要約とapplication/pdfの埋め込みリソースで返す。最寄り停留所からの徒歩経路と地図を載せる。",
      inputSchema: {
        id: z.string().describe("場所の施設ID（urn:uuid形式）"),
      },
    },
    async (args) => {
      const output = await runGenerateLocationAccessPdf(pdfDeps, args);
      return { content: output.content };
    },
  );

  server.registerTool(
    "get_licenses",
    {
      description:
        "使用しているソフトウェア、オープンデータ、依存のライセンス情報を返す。",
      inputSchema: {},
    },
    async () => jsonToolOutput(() => runGetLicenses()),
  );
}
