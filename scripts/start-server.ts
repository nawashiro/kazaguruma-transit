import { spawn } from "node:child_process";
import type { EventEmitter } from "node:events";
import { stat } from "node:fs/promises";
import { join } from "node:path";

import {
  ARTIFACT_MAX_AGE_DAYS,
  resolveStatePaths,
} from "./lib/artifact-state";

const DAY_MS = 24 * 60 * 60 * 1000;
const OSM_PBF_FILE_NAME = "JP-13-latest.osm.pbf";

export const MAX_TIMER_DELAY_MS = 2_147_483_647;
export const DEFAULT_RETRY_INTERVAL_MS = 60 * 60 * 1000;

export interface ManagedChild {
  kill(signal?: NodeJS.Signals): boolean;
  once(
    event: "exit",
    listener: (code: number | null, signal: NodeJS.Signals | null) => void,
  ): unknown;
  once(event: "error", listener: (error: Error) => void): unknown;
}

export type SpawnChild = (
  command: string,
  args: string[],
  options: { cwd: string; env: NodeJS.ProcessEnv; stdio: "inherit" },
) => ManagedChild;

export interface TimerApi {
  setTimeout(callback: () => void, ms: number): unknown;
  clearTimeout(handle: unknown): void;
}

export interface Command {
  command: string;
  args: string[];
}

export interface StartServerOptions {
  projectRoot?: string;
  env?: Record<string, string | undefined>;
  now?: () => Date;
  report?: (message: string) => void;
  retryIntervalMs?: number;
  prepareCommand?: Command;
  nextCommand?: Command;
  spawn?: SpawnChild;
  timers?: TimerApi;
  signalSource?: EventEmitter;
}

type ExitInfo = {
  code: number | null;
  signal: NodeJS.Signals | null;
};

type SignalWait = Promise<{ kind: "signal"; signal: NodeJS.Signals }>;
type NextExitWait = Promise<{ kind: "next-exit"; exit: ExitInfo }>;
type PrepareOutcome =
  | { kind: "exit"; exit: ExitInfo }
  | { kind: "signal"; signal: NodeJS.Signals }
  | { kind: "next-exit"; exit: ExitInfo };
type WaitOutcome =
  | { kind: "timer" }
  | { kind: "next-exit"; exit: ExitInfo }
  | { kind: "signal"; signal: NodeJS.Signals };

const defaultTimers: TimerApi = {
  setTimeout: (callback, ms) => setTimeout(callback, ms),
  clearTimeout: (handle) => clearTimeout(handle as NodeJS.Timeout),
};

const defaultSpawn: SpawnChild = (command, args, options) =>
  spawn(command, args, {
    cwd: options.cwd,
    env: options.env,
    stdio: options.stdio,
  }) as unknown as ManagedChild;

/** 取得から30日を超えて最初のミリ秒までの残り時間。 */
export function msUntilRefresh(
  fetchedAtMs: number | null,
  nowMs: number,
): number {
  if (fetchedAtMs === null) {
    return 0;
  }
  return fetchedAtMs + ARTIFACT_MAX_AGE_DAYS * DAY_MS + 1 - nowMs;
}

export function cappedTimerDelay(delayMs: number): number {
  return Math.max(0, Math.min(delayMs, MAX_TIMER_DELAY_MS));
}

function waitForExit(child: ManagedChild): Promise<ExitInfo> {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (info: ExitInfo) => {
      if (settled) {
        return;
      }
      settled = true;
      resolve(info);
    };
    child.once("exit", (code, signal) => finish({ code, signal }));
    child.once("error", () => finish({ code: 1, signal: null }));
  });
}

async function runPrepareStep(
  spawnPrepare: () => ManagedChild,
  signalWait: SignalWait,
  nextExitWait: NextExitWait | null,
): Promise<PrepareOutcome> {
  const child = spawnPrepare();
  const exitPromise = waitForExit(child);
  const participants: Array<Promise<PrepareOutcome>> = [
    exitPromise.then((exit) => ({ kind: "exit" as const, exit })),
    signalWait,
  ];
  if (nextExitWait !== null) {
    participants.push(nextExitWait);
  }
  const outcome = await Promise.race(participants);
  if (outcome.kind !== "exit") {
    child.kill("SIGTERM");
    await exitPromise;
  }
  return outcome;
}

async function waitForStep(
  delayMs: number,
  nextExitWait: NextExitWait,
  signalWait: SignalWait,
  timers: TimerApi,
): Promise<WaitOutcome> {
  let handle: unknown;
  const timerPromise = new Promise<WaitOutcome>((resolve) => {
    handle = timers.setTimeout(
      () => resolve({ kind: "timer" }),
      cappedTimerDelay(delayMs),
    );
  });
  const outcome = await Promise.race([
    timerPromise,
    nextExitWait,
    signalWait,
  ]);
  timers.clearTimeout(handle);
  return outcome;
}

export async function runServer(
  options: StartServerOptions = {},
): Promise<number> {
  const projectRoot = options.projectRoot ?? process.cwd();
  const stateEnv = options.env ?? process.env;
  const childEnv: NodeJS.ProcessEnv = { ...process.env, ...stateEnv };
  const now = options.now ?? (() => new Date());
  const report =
    options.report ??
    ((message: string) => process.stderr.write(`${message}\n`));
  const retryIntervalMs =
    options.retryIntervalMs ?? DEFAULT_RETRY_INTERVAL_MS;
  const spawnChild = options.spawn ?? defaultSpawn;
  const timers = options.timers ?? defaultTimers;
  const signalSource = options.signalSource ?? process;
  const prepareCommand = options.prepareCommand ?? {
    command: "npm",
    args: ["run", "prepare-data"],
  };
  const nextCommand = options.nextCommand ?? {
    command: "next",
    args: ["start"],
  };
  const paths = resolveStatePaths({ cwd: projectRoot, env: stateEnv });
  const pbfPath = join(paths.cache, OSM_PBF_FILE_NAME);

  const spawnCommand = (command: Command) =>
    spawnChild(command.command, command.args, {
      cwd: projectRoot,
      env: childEnv,
      stdio: "inherit",
    });

  let resolveSignal: (value: {
    kind: "signal";
    signal: NodeJS.Signals;
  }) => void = () => undefined;
  const signalWait = new Promise<{ kind: "signal"; signal: NodeJS.Signals }>(
    (resolve) => {
      resolveSignal = resolve;
    },
  );
  const onSigterm = () => resolveSignal({ kind: "signal", signal: "SIGTERM" });
  const onSigint = () => resolveSignal({ kind: "signal", signal: "SIGINT" });
  signalSource.on("SIGTERM", onSigterm);
  signalSource.on("SIGINT", onSigint);

  const readFetchedAtMs = async (): Promise<number | null> => {
    try {
      const info = await stat(pbfPath);
      return info.mtimeMs;
    } catch {
      return null;
    }
  };

  const run = async (): Promise<number> => {
    const initial = await runPrepareStep(
      () => spawnCommand(prepareCommand),
      signalWait,
      null,
    );
    if (initial.kind === "signal") {
      return 0;
    }
    if (initial.kind === "next-exit") {
      return initial.exit.code ?? 1;
    }
    if (initial.exit.code !== 0) {
      report(
        `OSM抽出と生成物の準備に失敗しました（終了状態 ${initial.exit.code ?? initial.exit.signal ?? "不明"}）`,
      );
      return initial.exit.code ?? 1;
    }

    let currentNext = spawnCommand(nextCommand);
    let nextExitPromise = waitForExit(currentNext);
    let retryAfterMs: number | null = null;

    while (true) {
      const remainingMs = msUntilRefresh(
        await readFetchedAtMs(),
        now().getTime(),
      );
      const delayMs = retryAfterMs ?? (remainingMs <= 0 ? 0 : remainingMs);
      const nextExitWait = nextExitPromise.then((exit) => ({
        kind: "next-exit" as const,
        exit,
      }));
      const outcome = await waitForStep(
        delayMs,
        nextExitWait,
        signalWait,
        timers,
      );
      if (outcome.kind === "signal") {
        currentNext.kill(outcome.signal);
        const exit = await nextExitPromise;
        return exit.code ?? 0;
      }
      if (outcome.kind === "next-exit") {
        return outcome.exit.code ?? 1;
      }
      retryAfterMs = null;

      const due = msUntilRefresh(await readFetchedAtMs(), now().getTime()) <= 0;
      if (!due) {
        continue;
      }

      report("OSM抽出の取得時期を迎えました。生成物を準備しています");
      const nextExitDuringPrepare = nextExitPromise.then((exit) => ({
        kind: "next-exit" as const,
        exit,
      }));
      const prepared = await runPrepareStep(
        () => spawnCommand(prepareCommand),
        signalWait,
        nextExitDuringPrepare,
      );
      if (prepared.kind === "signal") {
        currentNext.kill(prepared.signal);
        const exit = await nextExitPromise;
        return exit.code ?? 0;
      }
      if (prepared.kind === "next-exit") {
        return prepared.exit.code ?? 1;
      }
      if (prepared.exit.code !== 0) {
        report(
          `生成物の準備に失敗しました（終了状態 ${prepared.exit.code ?? prepared.exit.signal ?? "不明"}）。配信を続けて再試行します`,
        );
        retryAfterMs = retryIntervalMs;
        continue;
      }

      report("生成物を更新しました。サーバを入れ替えます");
      currentNext.kill("SIGTERM");
      const stopOutcome = await Promise.race([
        nextExitPromise.then((exit) => ({ kind: "exit" as const, exit })),
        signalWait,
      ]);
      if (stopOutcome.kind === "signal") {
        currentNext.kill(stopOutcome.signal);
        const exit = await nextExitPromise;
        return exit.code ?? 0;
      }

      currentNext = spawnCommand(nextCommand);
      nextExitPromise = waitForExit(currentNext);
      if (
        msUntilRefresh(await readFetchedAtMs(), now().getTime()) <= 0
      ) {
        retryAfterMs = retryIntervalMs;
      }
    }
  };

  try {
    return await run();
  } finally {
    signalSource.removeListener("SIGTERM", onSigterm);
    signalSource.removeListener("SIGINT", onSigint);
  }
}

function isDirectCliInvocation(): boolean {
  const entrypoint = process.argv[1];
  return (
    typeof entrypoint === "string" &&
    entrypoint.endsWith("start-server.ts")
  );
}

async function runCli(): Promise<void> {
  try {
    const code = await runServer();
    process.exitCode = code;
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    process.stderr.write(`${detail}\n`);
    process.exitCode = 1;
  }
}

if (isDirectCliInvocation()) {
  void runCli();
}
