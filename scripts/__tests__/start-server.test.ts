/** @jest-environment node */

import { spawn, type ChildProcess } from "node:child_process";
import { EventEmitter } from "node:events";
import {
  chmodSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  utimesSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

import {
  MAX_TIMER_DELAY_MS,
  cappedTimerDelay,
  msUntilRefresh,
  runServer,
  type ManagedChild,
  type SpawnChild,
  type StartServerOptions,
  type TimerApi,
} from "../start-server";

const DAY_MS = 24 * 60 * 60 * 1000;
const NOW = "2026-11-29T00:00:00.000Z";
const NOW_MS = Date.parse(NOW);

class FakeChild extends EventEmitter {
  killCalls: Array<NodeJS.Signals | undefined> = [];
  private exited = false;

  kill(signal?: NodeJS.Signals): boolean {
    this.killCalls.push(signal);
    if (!this.exited) {
      const exitSignal = signal ?? "SIGTERM";
      queueMicrotask(() => this.finish(null, exitSignal));
    }
    return true;
  }

  finish(code: number | null, signal: NodeJS.Signals | null = null): void {
    if (this.exited) {
      return;
    }
    this.exited = true;
    this.emit("exit", code, signal);
  }
}

interface TimerEntry {
  ms: number;
  callback: () => void;
  cleared: boolean;
}

class ManualTimers implements TimerApi {
  private entries: TimerEntry[] = [];

  setTimeout(callback: () => void, ms: number): unknown {
    const entry: TimerEntry = { ms, callback, cleared: false };
    this.entries.push(entry);
    return entry;
  }

  clearTimeout(handle: unknown): void {
    (handle as TimerEntry).cleared = true;
  }

  get pending(): TimerEntry[] {
    return this.entries.filter((entry) => !entry.cleared);
  }

  fireNext(): void {
    const entry = this.pending[0];
    if (entry === undefined) {
      throw new Error("待機中のタイマーがありません");
    }
    entry.cleared = true;
    entry.callback();
  }
}

function tempRoot(): string {
  return mkdtempSync(join(tmpdir(), "start-server-"));
}

function writePbf(root: string, mtime: Date): string {
  const cache = join(root, "data", "state", "cache");
  mkdirSync(cache, { recursive: true });
  const path = join(cache, "JP-13-latest.osm.pbf");
  writeFileSync(path, "fixture");
  utimesSync(path, mtime, mtime);
  return path;
}

async function until(check: () => boolean): Promise<void> {
  for (let attempt = 0; attempt < 500; attempt += 1) {
    if (check()) {
      return;
    }
    await new Promise<void>((resolveTick) => setTimeout(resolveTick, 0));
  }
  throw new Error("条件が満たされませんでした");
}

function harness(root: string) {
  const timers = new ManualTimers();
  const signals = new EventEmitter();
  const prepared: FakeChild[] = [];
  const nexts: FakeChild[] = [];
  const messages: string[] = [];
  let nowMs = NOW_MS;

  const spawn: SpawnChild = jest.fn((command) => {
    const child = new FakeChild();
    if (command === "npm") {
      prepared.push(child);
    } else {
      nexts.push(child);
    }
    return child as unknown as ManagedChild;
  });

  const options: StartServerOptions = {
    projectRoot: root,
    env: {},
    now: () => new Date(nowMs),
    report: (message) => messages.push(message),
    retryIntervalMs: 1234,
    spawn,
    timers,
    signalSource: signals,
  };

  return {
    timers,
    signals,
    prepared,
    nexts,
    messages,
    options,
    setNowMs: (value: number) => {
      nowMs = value;
    },
  };
}

describe("msUntilRefreshとcappedTimerDelay", () => {
  it("取得から30日ちょうどまでは待ち、超えた最初のミリ秒で0になる", () => {
    expect(msUntilRefresh(NOW_MS, NOW_MS + 30 * DAY_MS)).toBe(1);
    expect(msUntilRefresh(NOW_MS, NOW_MS + 30 * DAY_MS + 1)).toBe(0);
  });

  it("取得時刻が分からないときは0にする", () => {
    expect(msUntilRefresh(null, NOW_MS)).toBe(0);
  });

  it("待ち時間はsetTimeoutの上限に収める", () => {
    expect(cappedTimerDelay(30 * DAY_MS + 1)).toBe(MAX_TIMER_DELAY_MS);
    expect(cappedTimerDelay(123)).toBe(123);
    expect(cappedTimerDelay(-1)).toBe(0);
  });
});

describe("runServer", () => {
  it("初回の準備に失敗したらNextを起動せず、その終了状態で終わる", async () => {
    const root = tempRoot();
    try {
      const h = harness(root);
      const promise = runServer(h.options);
      await until(() => h.prepared.length === 1);
      h.prepared[0].finish(2);

      await expect(promise).resolves.toBe(2);
      expect(h.nexts).toHaveLength(0);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("取得から30日を超えたら稼働中のNextを残したまま準備し、成功後にNextを入れ替える", async () => {
    const root = tempRoot();
    try {
      const pbfPath = writePbf(root, new Date(NOW_MS - 31 * DAY_MS));
      const h = harness(root);
      const promise = runServer(h.options);
      await until(() => h.prepared.length === 1);
      h.prepared[0].finish(0);
      await until(() => h.nexts.length === 1);
      await until(() => h.timers.pending.length === 1);
      expect(h.timers.pending[0].ms).toBe(0);

      h.timers.fireNext();
      await until(() => h.prepared.length === 2);
      expect(h.nexts[0].killCalls).toHaveLength(0);
      utimesSync(pbfPath, new Date(NOW_MS), new Date(NOW_MS));
      h.prepared[1].finish(0);

      await until(() => h.nexts.length === 2);
      expect(h.nexts[0].killCalls).toContain("SIGTERM");
      await until(() => h.timers.pending.length === 1);
      expect(h.timers.pending[0].ms).toBe(MAX_TIMER_DELAY_MS);

      h.nexts[1].finish(0);
      await expect(promise).resolves.toBe(0);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("稼働中の準備に失敗したら古いNextを残し、再試行した成功で入れ替える", async () => {
    const root = tempRoot();
    try {
      const pbfPath = writePbf(root, new Date(NOW_MS - 31 * DAY_MS));
      const h = harness(root);
      const promise = runServer(h.options);
      await until(() => h.prepared.length === 1);
      h.prepared[0].finish(0);
      await until(() => h.nexts.length === 1);
      await until(() => h.timers.pending.length === 1);

      h.timers.fireNext();
      await until(() => h.prepared.length === 2);
      h.prepared[1].finish(1);
      await until(() => h.timers.pending.length === 1);
      expect(h.timers.pending[0].ms).toBe(1234);
      expect(h.nexts).toHaveLength(1);
      expect(h.nexts[0].killCalls).toHaveLength(0);

      h.timers.fireNext();
      await until(() => h.prepared.length === 3);
      utimesSync(pbfPath, new Date(NOW_MS), new Date(NOW_MS));
      h.prepared[2].finish(0);

      await until(() => h.nexts.length === 2);
      expect(h.nexts[0].killCalls).toContain("SIGTERM");
      h.nexts[1].finish(0);
      await expect(promise).resolves.toBe(0);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("取得から30日以内なら期限まで更新しない", async () => {
    const root = tempRoot();
    try {
      writePbf(root, new Date(NOW_MS - 10 * DAY_MS));
      const h = harness(root);
      const promise = runServer(h.options);
      await until(() => h.prepared.length === 1);
      h.prepared[0].finish(0);
      await until(() => h.nexts.length === 1);
      await until(() => h.timers.pending.length === 1);

      expect(h.timers.pending[0].ms).toBe(20 * DAY_MS + 1);
      expect(h.prepared).toHaveLength(1);
      h.nexts[0].finish(0);
      await expect(promise).resolves.toBe(0);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("待ち時間の上限で目覚めたら、現在時刻とmtimeから残り時間を計算し直す", async () => {
    const root = tempRoot();
    try {
      writePbf(root, new Date(NOW_MS - 5 * DAY_MS));
      const h = harness(root);
      const promise = runServer(h.options);
      await until(() => h.prepared.length === 1);
      h.prepared[0].finish(0);
      await until(() => h.nexts.length === 1);
      await until(() => h.timers.pending.length === 1);
      expect(h.timers.pending[0].ms).toBe(MAX_TIMER_DELAY_MS);

      h.setNowMs(NOW_MS + MAX_TIMER_DELAY_MS);
      h.timers.fireNext();
      await until(() => h.timers.pending.length === 1);
      expect(h.timers.pending[0].ms).toBe(25 * DAY_MS + 1 - MAX_TIMER_DELAY_MS);
      expect(h.prepared).toHaveLength(1);

      h.nexts[0].finish(0);
      await expect(promise).resolves.toBe(0);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it.each(["SIGTERM", "SIGINT"] as const)(
    "%sをNextへ転送し、Nextが終わったら終了する",
    async (signal) => {
      const root = tempRoot();
      try {
        writePbf(root, new Date(NOW_MS - 10 * DAY_MS));
        const h = harness(root);
        const promise = runServer(h.options);
        await until(() => h.prepared.length === 1);
        h.prepared[0].finish(0);
        await until(() => h.nexts.length === 1);
        await until(() => h.timers.pending.length === 1);

        h.signals.emit(signal);
        await until(() => h.nexts[0].killCalls.length === 1);
        expect(h.nexts[0].killCalls).toEqual([signal]);
        await expect(promise).resolves.toBe(0);
      } finally {
        rmSync(root, { recursive: true, force: true });
      }
    },
  );

  it("Nextが自分で終了したら、その終了状態で終わる", async () => {
    const root = tempRoot();
    try {
      writePbf(root, new Date(NOW_MS - 10 * DAY_MS));
      const h = harness(root);
      const promise = runServer(h.options);
      await until(() => h.prepared.length === 1);
      h.prepared[0].finish(0);
      await until(() => h.nexts.length === 1);
      await until(() => h.timers.pending.length === 1);

      h.nexts[0].finish(7);
      await expect(promise).resolves.toBe(7);
      expect(h.nexts).toHaveLength(1);
      expect(h.prepared).toHaveLength(1);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});

const FAKE_NPM = `#!/bin/sh
echo "prepare $*" >> "$FAKE_LOG"
count=1
if [ -f "$FAKE_PREPARE_COUNT" ]; then
  count=$(( $(cat "$FAKE_PREPARE_COUNT") + 1 ))
fi
echo "$count" > "$FAKE_PREPARE_COUNT"
sleep 0.2
if [ "$FAKE_UPDATE_PBF_ON" = "$count" ]; then
  touch "$FAKE_PBF"
fi
exit "\${FAKE_PREPARE_EXIT:-0}"
`;

const FAKE_NEXT = `#!/bin/sh
echo "start $$" >> "$FAKE_LOG"
if [ -n "$FAKE_NEXT_EXIT" ]; then
  exit "$FAKE_NEXT_EXIT"
fi
trap 'echo "term $$" >> "$FAKE_LOG"; exit 0' TERM INT
while true; do
  sleep 0.05
done
`;

function writeExecutable(path: string, contents: string): void {
  writeFileSync(path, contents, "utf8");
  chmodSync(path, 0o755);
}

interface CliHarness {
  root: string;
  logPath: string;
  pbfPath: string;
  env: NodeJS.ProcessEnv;
}

function cliHarness(pbfAgeDays: number): CliHarness {
  const root = mkdtempSync(join(tmpdir(), "start-server-cli-"));
  const binDir = join(root, "bin");
  const stateDir = join(root, "state");
  const logPath = join(root, "log");
  mkdirSync(binDir, { recursive: true });
  mkdirSync(join(stateDir, "cache"), { recursive: true });
  writeExecutable(join(binDir, "npm"), FAKE_NPM);
  writeExecutable(join(binDir, "next"), FAKE_NEXT);
  const pbfPath = join(stateDir, "cache", "JP-13-latest.osm.pbf");
  writeFileSync(pbfPath, "fixture");
  const mtime = new Date(Date.now() - pbfAgeDays * DAY_MS);
  utimesSync(pbfPath, mtime, mtime);
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    PATH: `${binDir}:${process.env.PATH ?? ""}`,
    DATA_STATE_DIR: stateDir,
    FAKE_LOG: logPath,
    FAKE_PBF: pbfPath,
    FAKE_PREPARE_COUNT: join(root, "prepare-count"),
  };
  return { root, logPath, pbfPath, env };
}

function launchStartServer(env: NodeJS.ProcessEnv): ChildProcess {
  return spawn(
    resolve("node_modules/.bin/tsx"),
    ["scripts/start-server.ts"],
    { cwd: process.cwd(), env, stdio: "ignore" },
  );
}

async function waitForLog(
  logPath: string,
  expected: (text: string) => boolean,
): Promise<string> {
  const deadline = Date.now() + 10000;
  while (Date.now() < deadline) {
    let text = "";
    try {
      text = readFileSync(logPath, "utf8");
    } catch {
      text = "";
    }
    if (expected(text)) {
      return text;
    }
    await new Promise<void>((resolveWait) => setTimeout(resolveWait, 20));
  }
  throw new Error("ログの条件が満たされませんでした");
}

function waitForExit(
  child: ChildProcess,
  timeoutMs = 10000,
): Promise<{ code: number | null; signal: NodeJS.Signals | null }> {
  return new Promise((resolveExit, reject) => {
    const timer = setTimeout(() => {
      reject(new Error("プロセスの終了を待てませんでした"));
    }, timeoutMs);
    child.once("exit", (code, signal) => {
      clearTimeout(timer);
      resolveExit({ code, signal });
    });
  });
}

function startedPids(text: string): number[] {
  return text
    .split("\n")
    .map((line) => /^start (\d+)$/.exec(line)?.[1])
    .filter((value): value is string => value !== undefined)
    .map((value) => Number(value));
}

async function cleanupCli(
  child: ChildProcess | null,
  h: CliHarness | null,
): Promise<void> {
  if (child !== null && child.exitCode === null) {
    child.kill("SIGKILL");
  }
  if (h !== null) {
    let text = "";
    try {
      text = readFileSync(h.logPath, "utf8");
    } catch {
      text = "";
    }
    for (const pid of startedPids(text)) {
      try {
        process.kill(pid, "SIGKILL");
      } catch {
        // 既に終了している。
      }
    }
    rmSync(h.root, { recursive: true, force: true });
  }
}

describe("start-server CLI", () => {
  it("偽のNextを起動し、SIGTERMを転送して終わる", async () => {
    const h = cliHarness(1);
    let launcher: ChildProcess | null = null;
    try {
      launcher = launchStartServer(h.env);
      await waitForLog(
        h.logPath,
        (text) => text.includes("prepare run prepare-data") && /^start /m.test(text),
      );

      launcher.kill("SIGTERM");
      const result = await waitForExit(launcher);

      expect(result).toEqual({ code: 0, signal: null });
      const log = readFileSync(h.logPath, "utf8");
      expect(log).toMatch(/^term \d+$/m);
    } finally {
      await cleanupCli(launcher, h);
    }
  });

  it("偽のNextで取得から30日超の入れ替えを行い、終了状態を引き継ぐ", async () => {
    const h = cliHarness(31);
    h.env.FAKE_UPDATE_PBF_ON = "2";
    let launcher: ChildProcess | null = null;
    try {
      launcher = launchStartServer(h.env);
      await waitForLog(h.logPath, (text) => {
        return text.split("\n").filter((line) => line.startsWith("start ")).length >= 2;
      });
      const log = readFileSync(h.logPath, "utf8");
      expect(log).toContain("prepare run prepare-data");
      expect(log).toMatch(/^term \d+$/m);

      launcher.kill("SIGTERM");
      const result = await waitForExit(launcher);
      expect(result.code).toBe(0);
    } finally {
      await cleanupCli(launcher, h);
    }
  });

  it("Nextの終了状態でラッパーを終える", async () => {
    const h = cliHarness(1);
    h.env.FAKE_NEXT_EXIT = "5";
    let launcher: ChildProcess | null = null;
    try {
      launcher = launchStartServer(h.env);
      const result = await waitForExit(launcher);

      expect(result).toEqual({ code: 5, signal: null });
      const log = readFileSync(h.logPath, "utf8");
      expect(log).toContain("prepare run prepare-data");
      expect(log.split("\n").filter((line) => line.startsWith("start "))).toHaveLength(1);
    } finally {
      await cleanupCli(launcher, h);
    }
  });

  it("初回の準備に失敗したらNextを起動せず、その終了状態で終わる", async () => {
    const h = cliHarness(1);
    h.env.FAKE_PREPARE_EXIT = "4";
    let launcher: ChildProcess | null = null;
    try {
      launcher = launchStartServer(h.env);
      const result = await waitForExit(launcher);

      expect(result).toEqual({ code: 4, signal: null });
      const log = readFileSync(h.logPath, "utf8");
      expect(log).not.toMatch(/^start /m);
    } finally {
      await cleanupCli(launcher, h);
    }
  });
});
