import { DEMO_MODE } from "@/lib/config";

// O ambiente de demonstração nunca libera crédito simulado em um banco remoto.
const hostname = new URL(process.env.DATABASE_URL!).hostname;
export const localDemo = DEMO_MODE && !process.env.VERCEL && ["localhost", "127.0.0.1", "[::1]"].includes(hostname);
export const demoCredit = localDemo && process.env.PIX_DEMO !== "off";
