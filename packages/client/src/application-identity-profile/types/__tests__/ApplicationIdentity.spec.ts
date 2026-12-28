import { describe, it, expect } from "vite-plus/test";
import * as v from "valibot";
import { applicationIdentitySchema } from "../ApplicationIdentity.js";

describe(`applicationIdentitySchema`, () => {
  const identity = {
    userId: `1234567890123456789`,
    providerType: `STEAM`,
    providerIssuedUserId: `76561198000000000`
  };

  it(`keeps the Discord user ID an identity belongs to`, () => {
    // Get Application Identities by External ID starts from the external key, so `userId` is the only way back to the Discord user, and Delete Application Identity needs it in its path.
    expect(v.parse(applicationIdentitySchema, identity)).toEqual(identity);
  });

  it(`rejects an identity without a Discord user ID`, () => {
    // Discord's structure lists `user_id` as always present, so `ApplicationIdentity.userId` is typed as a string rather than `string | undefined`; a payload without it must fail validation instead of yielding a value that breaks that type.
    const { userId: _userId, ...withoutUserId } = identity;

    expect(v.safeParse(applicationIdentitySchema, withoutUserId).success).toBe(
      false
    );
  });
});
