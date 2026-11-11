import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd(), process.env.NODE_ENV !== "production");
void import("./message-worker").catch(() => { console.error("Não foi possível iniciar o worker. Confira ambiente e serviços locais."); process.exitCode = 1; });
