import { discord } from "./DiscordSession.js";
import { DiscordAPIError } from "./DiscordAPIError.js";
import { toCamelKeys } from "../utils/toCamelKeys.js";
import { toSnakeKeys } from "../utils/toSnakeKeys.js";
import {
  shouldSerializeAsMultipart,
  toMultipartBody
} from "../validations/fileUpload.js";

export type RequestBody = object | null | undefined;

/**
 * The HTTP methods Discord's REST API uses, and the only ones the typed helpers
 * in `methods.ts` emit. A subset of the full HTTP method list: there is no
 * endpoint this client calls with `HEAD`, `OPTIONS`, or `TRACE`.
 */
export type RequestMethod = `GET` | `POST` | `PUT` | `PATCH` | `DELETE`;

/**
 * Per-call request options forwarded by the typed method helpers
 * (`get`/`post`/`put`/`patch`/`remove`) into the request layer.
 *
 * Endpoints surface these via the `Fetcher` type so the call site is
 * type-checked against the endpoint's declared capabilities.
 */
export interface RequestOptions {
  /**
   * Skip the `Authorization` header for this request. Used by webhook
   * and interaction endpoints whose path tokens act as authorization.
   * When set, `discord.getSession()` is NOT consulted, so the session
   * is allowed to be unset.
   */
  anonymous?: boolean;
  /**
   * Audit-log reason. Forwarded to Discord as the `X-Audit-Log-Reason`
   * header. The value is URL-encoded by the request layer so non-ASCII
   * characters survive transit.
   */
  reason?: string;
}

export const request = async <T>(
  resource: URL,
  method: RequestMethod = `GET`,
  body?: RequestBody,
  options?: RequestOptions
): Promise<T> => {
  // Non-anonymous requests need *some* auth: either an active per-request
  // token or a session token. Anonymous endpoints (webhook/interaction tokens
  // in the URL) need neither. Fail early with a clear message if none is set.
  if (!options?.anonymous && !discord.hasAuth) {
    discord.getSession(); // throws the canonical "Auth Token must be set" error
  }

  /**
   * Serialize the body. The `multipart()` schema wrapper stamps a
   * sentinel on the parsed body when {@link FileUpload}s are present,
   * which switches serialization from JSON to `multipart/form-data`.
   */
  const serializeBody = (): string | FormData | null | undefined => {
    if (!body) return body;
    try {
      if (shouldSerializeAsMultipart(body)) {
        return toMultipartBody(body, toSnakeKeys);
      }
      return JSON.stringify(toSnakeKeys(body));
    } catch (cause) {
      console.error(`Received malformed request body:\n\n`, { body });
      throw new Error(`Failed to serialize request body!`, { cause });
    }
  };

  // Queue the request through the rate limiter
  const res = await discord.queueRequest(
    resource,
    method,
    serializeBody(),
    options
  );

  if (!res.ok) {
    // Not every error body is Discord's JSON (a Cloudflare page, an empty
    // body). A parse failure must not replace the error that says what failed.
    const errorBody: unknown = await res.json().catch(() => undefined);
    throw new DiscordAPIError(resource, res, errorBody);
  }

  // Return `void` on `204 No Content` responses
  if (res.status === 204) {
    // @ts-expect-error
    return;
  }

  return toCamelKeys(await res.json());
};
