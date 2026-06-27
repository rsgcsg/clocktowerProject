const requiredRuntimeVariables = [
  "DATABASE_URL",
  "DISCORD_APPLICATION_ID",
  "DISCORD_CLIENT_ID",
  "DISCORD_CLIENT_SECRET",
  "DISCORD_PUBLIC_KEY",
  "DISCORD_BOT_TOKEN",
  "DISCORD_ACTIVITY_URL",
  "SESSION_SECRET"
];

const requiredActivityVariables = ["VITE_DISCORD_CLIENT_ID", "VITE_API_BASE_URL"];

const apiBaseUrl = process.env.RAILWAY_API_URL || process.env.PUBLIC_BASE_URL || process.env.VITE_API_BASE_URL;
const activityUrl = process.env.RAILWAY_ACTIVITY_URL || process.env.DISCORD_ACTIVITY_URL;
const missingRuntime = requiredRuntimeVariables.filter((key) => !process.env[key]);
const missingActivity = requiredActivityVariables.filter((key) => !process.env[key]);

console.log("Clocktower Railway smoke check");
console.log(`API URL: ${apiBaseUrl || "(not configured)"}`);
console.log(`Activity URL: ${activityUrl || "(not configured)"}`);

if (missingRuntime.length) {
  console.log(`Missing runtime variables: ${missingRuntime.join(", ")}`);
}

if (missingActivity.length) {
  console.log(`Missing activity variables: ${missingActivity.join(", ")}`);
}

let failed = false;

if (apiBaseUrl) {
  failed = !(await checkJson(`${trimTrailingSlash(apiBaseUrl)}/health`, "API health")) || failed;
}

if (activityUrl) {
  failed = !(await checkHtml(activityUrl, "Activity page")) || failed;
}

if (missingRuntime.length || missingActivity.length) {
  failed = true;
}

if (failed) {
  process.exitCode = 1;
} else {
  console.log("Railway smoke check passed.");
}

async function checkJson(url, label) {
  try {
    const response = await fetch(url);
    const body = await response.json();
    const ok = response.ok && body && body.ok === true;
    console.log(`${label}: ${ok ? "ok" : `failed (${response.status})`}`);
    return ok;
  } catch (error) {
    console.log(`${label}: failed (${error instanceof Error ? error.message : String(error)})`);
    return false;
  }
}

async function checkHtml(url, label) {
  try {
    const response = await fetch(url);
    const body = await response.text();
    const ok = response.ok && body.includes("Storyteller OS");
    console.log(`${label}: ${ok ? "ok" : `failed (${response.status})`}`);
    return ok;
  } catch (error) {
    console.log(`${label}: failed (${error instanceof Error ? error.message : String(error)})`);
    return false;
  }
}

function trimTrailingSlash(value) {
  return value.replace(/\/+$/, "");
}
