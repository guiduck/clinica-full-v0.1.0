import { z } from "zod";

const r2ConfigSchema = z.object({
  endpoint: z.string().url().refine((value) => {
    const url = new URL(value);
    return url.protocol === "https:" && url.pathname === "/" &&
      !url.search && !url.hash && !url.username && !url.password &&
      url.hostname.endsWith(".r2.cloudflarestorage.com");
  }),
  bucket: z.string().regex(/^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$/),
  prefix: z.string().regex(/^[a-zA-Z0-9_-]+$/),
  accessKeyId: z.string().min(1),
  secretAccessKey: z.string().min(1),
});

export function getR2Config(env: Readonly<Record<string, string | undefined>> = process.env) {
  const result = r2ConfigSchema.safeParse({
    endpoint: env.R2_ENDPOINT?.trim(),
    bucket: env.R2_BUCKET?.trim(),
    prefix: env.R2_PREFIX?.trim() || "clinica-full",
    accessKeyId: env.R2_ACCESS_KEY_ID?.trim(),
    secretAccessKey: env.R2_SECRET_ACCESS_KEY?.trim(),
  });
  return result.success ? result.data : null;
}
