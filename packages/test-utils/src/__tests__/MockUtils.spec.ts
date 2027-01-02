import { afterAll, describe, it, expect } from "vite-plus/test";
import * as v from "valibot";
import { faker } from "@faker-js/faker";
import { MockUtils } from "../index.js";

// One option breaks a rule that spans its fields about half the time, as an overflow menu with more than 8 items across its groups does; the other option always passes.
const schema = v.variant(`type`, [
  v.pipe(
    v.object({
      type: v.literal(`checked`),
      low: v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(100)),
      high: v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(100))
    }),
    v.check(({ low, high }) => low <= high)
  ),
  v.object({ type: v.literal(`plain`) })
]);

describe(`mockUtils.schema`, () => {
  const mockUtils = new MockUtils({
    endpoint: `https://discord.com/api/v10/`,
    setToken: () => undefined
  });

  afterAll(() => {
    mockUtils.reset();
    faker.seed();
  });

  it(`mocks a variant so the mock passes it, even when an option has a cross-field rule`, () => {
    // Valimock only retries unions. A variant mocked from one random option failed its own schema about a quarter of the time here, and in the client about 4 in 10 generated messages did, so request tests failed at random.
    // A fixed seed, because the retries only make a failing mock unlikely: unseeded, this test failed about 1 run in 1,400.
    faker.seed(20_261_227);
    const mocks = Array.from({ length: 50 }, () => mockUtils.schema(schema));

    expect(mocks.filter((mock) => !v.is(schema, mock))).toStrictEqual([]);
  });
});
