import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const projectRoot = process.cwd();
const requiredConfigFiles = ["app-config.json", "app-config.local.json"];
const LOCAL_HOSTNAMES = new Set(["localhost", "127.0.0.1", "[::1]"]);

function reportFailure(message) {
  process.stderr.write(`${message}\n`);
  process.exitCode = 1;
}

function resolveConfigFileName(environment) {
  if (typeof environment.APP_CONFIG_ENV === "string") {
    if (
      environment.APP_CONFIG_ENV !== "local" &&
      environment.APP_CONFIG_ENV !== "production"
    ) {
      reportFailure(
        `APP_CONFIG_ENVの値が不正です: ${environment.APP_CONFIG_ENV}（local または production を指定してください）`,
      );
      return null;
    }
    return environment.APP_CONFIG_ENV === "production"
      ? "app-config.json"
      : "app-config.local.json";
  }

  return environment.NODE_ENV === "production"
    ? "app-config.json"
    : "app-config.local.json";
}

function validateSelectedConfig(fileName) {
  const filePath = resolve(projectRoot, fileName);
  let parsed;

  try {
    parsed = JSON.parse(readFileSync(filePath, "utf8"));
  } catch (error) {
    reportFailure(
      `${fileName}をJSONとして読めません: ${error instanceof Error ? error.message : String(error)}`,
    );
    return;
  }

  const appUrl = parsed?.appUrl;
  if (typeof appUrl !== "string" || appUrl.trim().length === 0) {
    reportFailure(
      `${fileName} の appUrl を絶対URLで指定してください（例: https://example.jp）`,
    );
    return;
  }

  let url;
  try {
    url = new URL(appUrl);
  } catch {
    reportFailure(
      `${fileName} の appUrl を絶対URLで指定してください: ${appUrl}`,
    );
    return;
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    reportFailure(
      `${fileName} の appUrl は http または https の絶対URLで指定してください: ${appUrl}`,
    );
    return;
  }

  if (url.protocol === "http:" && !LOCAL_HOSTNAMES.has(url.hostname)) {
    reportFailure(
      `${fileName} の appUrl は https で指定してください: ${appUrl}`,
    );
  }
}

const missingConfigFiles = requiredConfigFiles.filter(
  (fileName) => !existsSync(resolve(projectRoot, fileName)),
);

if (missingConfigFiles.length > 0) {
  reportFailure(
    `公開アプリ設定が見つかりません: ${missingConfigFiles.join(", ")}\n` +
      "app-config.json.example から app-config.json と app-config.local.json を作成してください。",
  );
} else {
  const selectedFileName = resolveConfigFileName(process.env);
  if (selectedFileName !== null) {
    validateSelectedConfig(selectedFileName);
  }

  if (process.exitCode !== 1) {
    process.stdout.write(
      "app-config.json and app-config.local.json exist; keeping the deployment-specific configuration.\n",
    );
  }
}
