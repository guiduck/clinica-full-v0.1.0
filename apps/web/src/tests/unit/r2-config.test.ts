import { describe, expect, it } from "vitest";
import { getR2Config } from "@/services/storage/r2-config";

const env = {
  R2_ENDPOINT: "https://a9cf0f539d37afe46de8c5d1aec58cdf.r2.cloudflarestorage.com",
  R2_BUCKET: "clients", R2_PREFIX: "clinica-full", R2_ACCESS_KEY_ID: "access", R2_SECRET_ACCESS_KEY: "secret",
};

describe("R2 configuration", () => {
  it("accepts account endpoint and bucket separately", () => {
    expect(getR2Config(env)).toMatchObject({ bucket: "clients", prefix: "clinica-full" });
  });
  it("rejects credentials missing, bucket in endpoint and unsafe prefix", () => {
    expect(getR2Config({})).toBeNull();
    expect(getR2Config({ ...env, R2_SECRET_ACCESS_KEY: "" })).toBeNull();
    expect(getR2Config({ ...env, R2_ENDPOINT: `${env.R2_ENDPOINT}/clients` })).toBeNull();
    expect(getR2Config({ ...env, R2_PREFIX: "../tratti" })).toBeNull();
  });
});
