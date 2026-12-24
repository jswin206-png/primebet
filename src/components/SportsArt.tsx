import {
  IconBallAmericanFootball, IconBallBaseball, IconBallBasketball, IconBallFootball,
  IconBallTennis, IconBallVolleyball, IconDeviceGamepad2, IconLayoutGrid, IconPingPong,
  IconPlayHandball, IconSoccerField, IconTrophy, IconWorld,
} from "@tabler/icons-react";

const icons: Record<string, typeof IconTrophy> = {
  all: IconLayoutGrid, futebol: IconBallFootball, basquete: IconBallBasketball,
  tenis: IconBallTennis, volei: IconBallVolleyball, "futebol-americano": IconBallAmericanFootball,
  beisebol: IconBallBaseball, esports: IconDeviceGamepad2, "tenis-de-mesa": IconPingPong,
  futsal: IconSoccerField, handebol: IconPlayHandball,
};

export function SportIcon({ id, size = 20 }: { id: string; size?: number }) {
  if (id === "mma" || id === "hoquei-no-gelo") {
    return <svg width={size} height={size} viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" fill="none" aria-hidden="true">
      {id === "mma" ? <path d="M6 16.5C4.5 14.8 3 13.2 3 10.7V7a5 5 0 0 1 5-5h5c3 0 5 2 5 5v3.8m-10 1 1-1.8c.9-1.6 3.8-1.5 4.5.2l.8 1.5c.7-2.5 1-5 3-5s3.6 1.5 3.6 3.7c0 3.2-2 5.2-3.7 6.6M6 17h11v4H6zm7 2h1m-6-7-.8 2"/> : <path d="m8.5 3 9 16.5c.7 1.3 2 1.9 3.1 1.4l1.2-1c.8-.7.4-2.4-.6-2.6l-4.8-.2M16 3 7 19.5c-.7 1.3-2 1.9-3.1 1.4l-1.2-1c-.8-.7-.4-2.4.6-2.6l4.8-.2M11 20h2m-4-15 1.6-.8m3.3 0 1.6.8"/>}
    </svg>;
  }
  const Icon = icons[id] ?? IconTrophy;
  return <Icon size={size} stroke={1.75} aria-hidden />;
}

const flags: Record<string, string> = {
  Brasil: "br", Inglaterra: "gb-eng", Espanha: "es", Itália: "it", Alemanha: "de", Portugal: "pt",
  Europa: "eu", EUA: "us", "EUA/Canadá": "us", Canadá: "ca",
};
export function Flag({ country }: { country: string | null }) {
  const flag = country && flags[country];
  if (!flag) return <IconWorld size={20} className="league-world" aria-hidden />;
  // eslint-disable-next-line @next/next/no-img-element
  return <img alt="" className="flag" width="20" height="20" src={`/flags/${flag}.webp`} />;
}

const football: Record<string, number> = {
  Flamengo: 819, Palmeiras: 2029, Botafogo: 6086, Fluminense: 3445, Corinthians: 874, "São Paulo": 2026,
  Cruzeiro: 2022, "Atlético-MG": 7632, Grêmio: 6273, Internacional: 1936, Bahia: 9967, Fortaleza: 6272,
  Santos: 2674, Sport: 7635, Ceará: 9969, Goiás: 3395, "Vila Nova": 9973, Novorizontino: 18127, Avaí: 9966, "Ponte Preta": 3459,
  "River Plate": 16, "Boca Juniors": 5, Peñarol: 2683, Estudiantes: 8, "LDU Quito": 4816, "Atlético Nacional": 5264, "Colo-Colo": 2688, Olimpia: 2675,
  "Manchester City": 382, Liverpool: 364, Arsenal: 359, Chelsea: 363, Tottenham: 367, Newcastle: 361, "Manchester United": 360, "Aston Villa": 362,
  "Real Madrid": 86, Barcelona: 83, "Atlético de Madrid": 1068, Sevilla: 243, "Real Sociedad": 89, Villarreal: 102, "Athletic Bilbao": 93, Valencia: 94,
  "Inter de Milão": 110, Milan: 103, Juventus: 111, Napoli: 114, Roma: 104, Lazio: 112, Atalanta: 105, Fiorentina: 109,
  "Bayern de Munique": 132, "Borussia Dortmund": 124, "Bayer Leverkusen": 131, "RB Leipzig": 11420, Stuttgart: 134, "Eintracht Frankfurt": 125,
  Benfica: 1929, Porto: 437, "Sporting CP": 2250, Braga: 2994, "Vitória de Guimarães": 5309, Famalicão: 12698,
};
const basketball: Record<string, string> = {
  "Los Angeles Lakers": "lal", "Boston Celtics": "bos", "Golden State Warriors": "gs", "Milwaukee Bucks": "mil",
  "Philadelphia 76ers": "phi", "Denver Nuggets": "den", "Miami Heat": "mia", "New York Knicks": "ny",
};
export function TeamMark({ name, sport }: { name: string; sport: string }) {
  const crest = sport === "futebol" ? football[name] : sport === "basquete" ? basketball[name] ?? football[name] : undefined;
  if (!crest) return <span className="team-symbol"><SportIcon id={sport} size={17}/></span>;
  // eslint-disable-next-line @next/next/no-img-element
  return <img className="team-mark" src={`/teams/${crest}.webp`} width="19" height="19" loading="lazy" alt="" />;
}
