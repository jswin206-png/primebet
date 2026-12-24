const TZ = "America/Sao_Paulo";

export const brl = (n: number) =>
  n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export const odd = (n: number) => n.toFixed(2);

const MONTHS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

export function fmtTime(iso: string) {
  return new Date(iso).toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: TZ,
  });
}

export function fmtDay(iso: string) {
  const d = new Date(iso);
  const parts = new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "numeric",
    timeZone: TZ,
  }).formatToParts(d);
  const day = parts.find((p) => p.type === "day")?.value ?? "";
  const month = Number(parts.find((p) => p.type === "month")?.value ?? 1);
  return `${day}/${MONTHS[month - 1]}`;
}

export function fmtDateTime(iso: string) {
  return `${fmtDay(iso)} ${fmtTime(iso)}`;
}

export function fmtFull(iso: string) {
  return new Date(iso).toLocaleString("pt-BR", { timeZone: TZ });
}

const dayFormat = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" });
export function gameDay(iso: string) {
  const value = dayFormat.format(new Date(iso));
  const now = Date.now();
  if (value === dayFormat.format(now)) return "today";
  if (value === dayFormat.format(now + 86400_000)) return "tomorrow";
  return "later";
}
export function matchDate(iso: string) {
  const day = gameDay(iso);
  return day === "today" ? "Hoje" : day === "tomorrow" ? "Amanhã" : fmtDay(iso);
}
