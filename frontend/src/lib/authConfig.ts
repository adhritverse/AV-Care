export interface AuthConfigStatus {
  isConfigured: boolean;
  publishableKey: string;
  apiBaseUrl: string;
  missingKeys: string[];
}

const PLACEHOLDER_PREFIXES = ["your_", "replace_", "example", "demo"];

function isValidPublishableKey(value: string | undefined): value is string {
  if (!value) return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  const lower = trimmed.toLowerCase();
  if (PLACEHOLDER_PREFIXES.some((prefix) => lower.startsWith(prefix))) {
    return false;
  }
  return trimmed.startsWith("pk_test_") || trimmed.startsWith("pk_live_");
}

export function getAuthConfigStatus(): AuthConfigStatus {
  const publishableKey = (process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY || "").trim();
  const apiBaseUrl = (
    process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000/api/v1"
  )
    .trim()
    .replace(/\/+$/, "");

  const missingKeys: string[] = [];
  if (!isValidPublishableKey(publishableKey)) {
    missingKeys.push("NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY");
  }

  return {
    isConfigured: missingKeys.length === 0,
    publishableKey,
    apiBaseUrl,
    missingKeys,
  };
}
