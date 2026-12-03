import net from "node:net";
import type { SourceAccessStatus } from "@/lib/types";

export interface FetchPageResult {
  url: string;
  finalUrl: string;
  accessStatus: SourceAccessStatus;
  accessNote: string | null;
  httpStatus: number | null;
  title: string | null;
  capturedText: string | null;
}

const MAX_BYTES = 512_000;
const MAX_TEXT_CHARS = 20_000;
const TIMEOUT_MS = 8_000;

function isPrivateOrLoopbackHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (
    lower === "localhost" ||
    lower.endsWith(".localhost") ||
    lower.endsWith(".local") ||
    lower === "0.0.0.0" ||
    lower === "::1"
  ) {
    return true;
  }

  const ipVersion = net.isIP(lower);
  if (ipVersion === 4) {
    const parts = lower.split(".").map((n) => Number(n));
    if (parts[0] === 10) return true;
    if (parts[0] === 127) return true;
    if (parts[0] === 169 && parts[1] === 254) return true;
    if (parts[0] === 192 && parts[1] === 168) return true;
    if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
  }
  if (ipVersion === 6) {
    if (lower === "::1" || lower.startsWith("fc") || lower.startsWith("fd") || lower.startsWith("fe80")) {
      return true;
    }
  }
  return false;
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&mdash;/gi, "—")
    .replace(/&ndash;/gi, "–")
    .replace(/&#(\d+);/g, (_, num) => {
      const code = Number(num);
      return Number.isFinite(code) ? String.fromCharCode(code) : "";
    })
    .replace(/&#x([0-9a-fA-F]+);/gi, (_, hex) => {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCharCode(code) : "";
    });
}

export function extractPlainTextFromHtml(html: string): {
  title: string | null;
  text: string;
} {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch
    ? decodeHtmlEntities(titleMatch[1].replace(/\s+/g, " ").trim())
    : null;

  const stripped = html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<svg\b[^>]*>[\s\S]*?<\/svg>/gi, " ")
    .replace(/<\/(p|div|li|h[1-6]|tr|section|article|br)>/gi, "\n")
    .replace(/<[^>]+>/g, " ");

  const text = decodeHtmlEntities(stripped)
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n+/g, "\n")
    .trim()
    .slice(0, MAX_TEXT_CHARS);

  return { title, text };
}

export async function fetchPageContent(rawUrl: string): Promise<FetchPageResult> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return {
      url: rawUrl,
      finalUrl: rawUrl,
      accessStatus: "inaccessible",
      accessNote: "Invalid URL format.",
      httpStatus: null,
      title: null,
      capturedText: null,
    };
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return {
      url: rawUrl,
      finalUrl: rawUrl,
      accessStatus: "blocked",
      accessNote: `Unsupported URL protocol: ${parsed.protocol}`,
      httpStatus: null,
      title: null,
      capturedText: null,
    };
  }

  if (isPrivateOrLoopbackHost(parsed.hostname)) {
    return {
      url: rawUrl,
      finalUrl: rawUrl,
      accessStatus: "blocked",
      accessNote: "Blocked private or loopback host.",
      httpStatus: null,
      title: null,
      capturedText: null,
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const res = await fetch(parsed.toString(), {
      method: "GET",
      signal: controller.signal,
      redirect: "follow",
      headers: {
        "User-Agent": "ZampOutreachPrototype/1.0 (+https://localhost)",
        Accept: "text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.5",
      },
    });

    const finalUrl = res.url || parsed.toString();
    try {
      const finalParsed = new URL(finalUrl);
      if (isPrivateOrLoopbackHost(finalParsed.hostname)) {
        return {
          url: rawUrl,
          finalUrl,
          accessStatus: "blocked",
          accessNote: "Redirect pointed to a private or loopback host.",
          httpStatus: res.status,
          title: null,
          capturedText: null,
        };
      }
    } catch {
      // ignore invalid redirect parse
    }

    if (res.status === 401 || res.status === 402) {
      return {
        url: rawUrl,
        finalUrl,
        accessStatus: "paywalled",
        accessNote: `HTTP ${res.status}: Authentication or subscription required.`,
        httpStatus: res.status,
        title: null,
        capturedText: null,
      };
    }

    if (res.status === 403 || res.status === 429) {
      return {
        url: rawUrl,
        finalUrl,
        accessStatus: "blocked",
        accessNote: `HTTP ${res.status}: Source blocked automated retrieval (anti-bot or rate limit).`,
        httpStatus: res.status,
        title: null,
        capturedText: null,
      };
    }

    if (!res.ok) {
      return {
        url: rawUrl,
        finalUrl,
        accessStatus: "inaccessible",
        accessNote: `HTTP ${res.status}: Page could not be retrieved.`,
        httpStatus: res.status,
        title: null,
        capturedText: null,
      };
    }

    const contentType = res.headers.get("content-type") || "";
    if (
      !contentType.includes("text/html") &&
      !contentType.includes("text/plain") &&
      !contentType.includes("application/xhtml")
    ) {
      return {
        url: rawUrl,
        finalUrl,
        accessStatus: "inaccessible",
        accessNote: `Unsupported content type for text capture: ${contentType || "unknown"}`,
        httpStatus: res.status,
        title: null,
        capturedText: null,
      };
    }

    const reader = res.body?.getReader();
    let rawBody = "";
    if (reader) {
      const decoder = new TextDecoder();
      let received = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        received += value.byteLength;
        rawBody += decoder.decode(value, { stream: true });
        if (received >= MAX_BYTES) {
          await reader.cancel();
          break;
        }
      }
    } else {
      rawBody = (await res.text()).slice(0, MAX_BYTES);
    }

    const { title, text } = contentType.includes("text/plain")
      ? { title: null, text: rawBody.trim().slice(0, MAX_TEXT_CHARS) }
      : extractPlainTextFromHtml(rawBody);

    if (text.length < 40) {
      return {
        url: rawUrl,
        finalUrl,
        accessStatus: "inaccessible",
        accessNote: "Page returned negligible readable text (likely client-side gated).",
        httpStatus: res.status,
        title,
        capturedText: null,
      };
    }

    // Detect soft LinkedIn / auth walls
    const lowerText = text.toLowerCase();
    if (
      finalUrl.includes("linkedin.com") &&
      (lowerText.includes("sign in to view") || lowerText.includes("join linkedin"))
    ) {
      return {
        url: rawUrl,
        finalUrl,
        accessStatus: "blocked",
        accessNote: "LinkedIn auth wall prevented full text capture; snippet only.",
        httpStatus: res.status,
        title,
        capturedText: null,
      };
    }

    return {
      url: rawUrl,
      finalUrl,
      accessStatus: "captured",
      accessNote: null,
      httpStatus: res.status,
      title,
      capturedText: text,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return {
      url: rawUrl,
      finalUrl: rawUrl,
      accessStatus: "inaccessible",
      accessNote: message.includes("abort")
        ? "Timed out after 8s fetching page."
        : `Fetch error: ${message}`,
      httpStatus: null,
      title: null,
      capturedText: null,
    };
  } finally {
    clearTimeout(timer);
  }
}
