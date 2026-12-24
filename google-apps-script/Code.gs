/**
 * PRIME BET - envia jogos e odds para o site (POST /api/odds/ingest), que grava no Neon.
 * Configurações do projeto > Propriedades do script:
 *   SITE_URL      = https://seu-site.vercel.app
 *   ODDS_API_KEY  = a mesma chave cadastrada na Vercel
 * Depois execute, nesta ordem: testarConexao, atualizarPreJogo, instalarGatilhos.
 */
const MARGEM = 0.08;
const APOSTA_AO_VIVO = true; // false = mostra o placar ao vivo, mas suspende as apostas
const LOTE = 25;

const ESPORTES = {
  'futebol': ['Futebol', '⚽'], 'basquete': ['Basquete', '🏀'], 'tenis': ['Tênis', '🎾'],
  'futebol-americano': ['Futebol Americano', '🏈'], 'mma': ['MMA', '🥊']
};

// [esporte, país, liga, slug ESPN]
const FEEDS = [
  ...[['Brasileirão Série A','1'],['Brasileirão Série B','2'],['Brasileirão Série C','3'],['Brasileirão Série D','4'],
      ['Copa do Brasil','copa_do_brasil'],['Supercopa do Brasil','supercopa'],['Copa do Nordeste','copa_nordeste'],['Copa Verde','copa_verde']]
    .map(([n, s]) => ['futebol', 'Brasil', n, 'soccer/bra.' + s]),
  ...('Paulista:paulista,Carioca:carioca,Mineiro:mineiro,Capixaba:capixaba,Gaúcho:gaucho,Paranaense:paranaense,Catarinense:catarinense,' +
      'Baiano:baiano,Pernambucano:pernambucano,Cearense:cearense,Alagoano:alagoano,Potiguar:potiguar,Paraibano:paraibano,Maranhense:maranhense,' +
      'Sergipano:sergipano,Piauiense:piauiense,Goiano:goiano,Mato-Grossense:matogrossense,Sul-Mato-Grossense:sul_matogrossense,' +
      'Brasiliense:brasiliense,Paraense:paraense,Amazonense:amazonense,Acreano:acreano,Rondoniense:rondoniense,Roraimense:roraimense,' +
      'Amapaense:amapaense,Tocantinense:tocantinense').split(',').map(x => x.split(':'))
    .map(([n, s]) => ['futebol', 'Brasil', 'Campeonato ' + n, 'soccer/bra.camp.' + s]),
  ...('América do Sul|Copa Libertadores|conmebol.libertadores;América do Sul|Copa Sul-Americana|conmebol.sudamericana;' +
      'Europa|UEFA Champions League|uefa.champions;Europa|UEFA Europa League|uefa.europa;Europa|UEFA Conference League|uefa.europa.conference;' +
      'Mundo|Mundial de Clubes FIFA|fifa.cwc;Mundo|Amistosos Internacionais|fifa.friendly;Inglaterra|Premier League|eng.1;Inglaterra|Championship|eng.2;' +
      'Inglaterra|FA Cup|eng.fa;Inglaterra|National League|eng.5;Espanha|La Liga|esp.1;Espanha|Copa del Rey|esp.copa_del_rey;Itália|Serie A|ita.1;' +
      'Itália|Coppa Italia|ita.coppa_italia;Alemanha|Bundesliga|ger.1;França|Ligue 1|fra.1;Portugal|Primeira Liga|por.1;Holanda|Eredivisie|ned.1;' +
      'Arábia Saudita|Saudi Pro League|sau.1;Austrália|A-League|aus.1;Bélgica|Jupiler Pro League|bel.1;Escócia|Scottish Premiership|sco.1;' +
      'Japão|J1 League|jpn.1;Marrocos|Botola Pro|mar.1;Egito|Egyptian Premier League|egy.1;Costa Rica|Primera División|crc.1;Israel|Ligat HaAl|isr.1;' +
      'Chipre|Cyprus First Division|cyp.1;Emirados Árabes|UAE Pro League|uae.1;Irlanda do Norte|NIFL Premiership|nir.1;País de Gales|Cymru Premier|wal.1;' +
      'Bahrein|Bahrain Premier League|bhr.1;Jordânia|Jordan League|jor.1;Iraque|Iraq Stars League|irq.1;Irã|Persian Gulf Pro League|irn.1;' +
      'Bangladesh|Bangladesh Premier League|ban.1').split(';').map(x => x.split('|'))
    .map(([p, n, s]) => ['futebol', p, n, 'soccer/' + s]),
  ['basquete', 'EUA', 'NBA', 'basketball/nba'],
  ['basquete', 'EUA', 'NCAA Basketball', 'basketball/mens-college-basketball'],
  ['futebol-americano', 'EUA', 'NFL', 'football/nfl'],
  ['mma', 'Mundo', 'UFC / MMA', 'mma/ufc'],
  ['tenis', 'Mundo', 'ATP Tênis', 'tennis/atp'],
  ['tenis', 'Mundo', 'WTA Tênis', 'tennis/wta']
];

function instalarGatilhos() {
  ScriptApp.getProjectTriggers().forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('atualizarAoVivo').timeBased().everyMinutes(1).create();
  ScriptApp.newTrigger('atualizarPreJogo').timeBased().everyMinutes(30).create();
}

function testarConexao() {
  const c = config();
  const h = UrlFetchApp.fetch(c.url + '/api/health', { muteHttpExceptions: true });
  Logger.log('Site e Neon: ' + h.getResponseCode() + ' ' + h.getContentText().slice(0, 200));
  enviar([]);
  Logger.log('Chave e rota de ingestão: OK');
}

function atualizarPreJogo() { comTrava(() => sincronizar(FEEDS)); }

// consulta só as ligas com jogo começando ou em andamento, para não estourar a cota
function atualizarAoVivo() {
  comTrava(() => {
    const agenda = JSON.parse(PropertiesService.getScriptProperties().getProperty('AGENDA') || '{}');
    const agora = Date.now() / 60000;
    const ativos = FEEDS.filter(f => (agenda[f[3]] || []).some(m => m <= agora + 5 && m >= agora - 480));
    if (ativos.length) sincronizar(ativos);
  });
}

function comTrava(fn) {
  const trava = LockService.getScriptLock();
  if (!trava.tryLock(5000)) return;
  try { fn(); } finally { trava.releaseLock(); }
}

function config() {
  const p = PropertiesService.getScriptProperties();
  const url = (p.getProperty('SITE_URL') || '').replace(/\/+$/, '');
  const key = p.getProperty('ODDS_API_KEY');
  if (!url || !key) throw new Error('Cadastre SITE_URL e ODDS_API_KEY nas Propriedades do script.');
  return { url, key };
}

function enviar(events) {
  const c = config();
  const r = UrlFetchApp.fetch(c.url + '/api/odds/ingest', {
    method: 'post', contentType: 'application/json', headers: { 'x-api-key': c.key },
    payload: JSON.stringify({ events }), muteHttpExceptions: true
  });
  const texto = r.getContentText();
  if (r.getResponseCode() !== 200) throw new Error('Ingestão ' + r.getResponseCode() + ': ' + texto.slice(0, 300));
  const res = JSON.parse(texto);
  if (res.errors.length) Logger.log('Erros: ' + res.errors.slice(0, 5).join(' | '));
  return res;
}

function sincronizar(feeds) {
  const dia = n => Utilities.formatDate(new Date(Date.now() + n * 86400000), 'America/New_York', 'yyyyMMdd');
  const periodo = dia(-1) + '-' + dia(3);
  const cache = CacheService.getScriptCache();
  const props = PropertiesService.getScriptProperties();
  const agenda = JSON.parse(props.getProperty('AGENDA') || '{}');
  const eventos = [];

  for (let i = 0; i < feeds.length; i += 20) {
    const grupo = feeds.slice(i, i + 20);
    const respostas = UrlFetchApp.fetchAll(grupo.map(f => ({
      url: 'https://site.api.espn.com/apis/site/v2/sports/' + f[3] + '/scoreboard?limit=300&dates=' + periodo,
      muteHttpExceptions: true
    })));
    respostas.forEach((r, j) => {
      const feed = grupo[j];
      if (r.getResponseCode() !== 200) { Logger.log('ESPN ' + r.getResponseCode() + ': ' + feed[3]); return; }
      const inicios = {};
      (JSON.parse(r.getContentText()).events || []).forEach(ev => {
        const jogos = (ev.competitions || []).concat(...(ev.groupings || []).map(g => g.competitions || []));
        jogos.forEach(jogo => {
          try {
            const e = converter(feed, ev, jogo);
            if (!e) return;
            const encerrado = e.status === 'finished' || e.status === 'cancelled';
            if (encerrado && cache.get(e.externalId)) return;
            if (!encerrado) inicios[Math.floor(new Date(e.startsAt).getTime() / 60000)] = true;
            eventos.push(e);
          } catch (erro) { Logger.log(feed[3] + ' ' + jogo.id + ': ' + erro); }
        });
      });
      agenda[feed[3]] = Object.keys(inicios).map(Number);
      if (!agenda[feed[3]].length) delete agenda[feed[3]];
    });
  }
  props.setProperty('AGENDA', JSON.stringify(agenda));

  // ao vivo e encerrados primeiro
  const ordem = { live: 0, finished: 1, cancelled: 1, scheduled: 2 };
  eventos.sort((a, b) => ordem[a.status] - ordem[b.status]);
  for (let i = 0; i < eventos.length; i += LOTE) {
    const lote = eventos.slice(i, i + LOTE);
    const res = enviar(lote);
    if (!res.errors.length) lote.forEach(e => {
      if (e.status === 'finished' || e.status === 'cancelled') cache.put(e.externalId, '1', 21600);
    });
  }
  Logger.log(eventos.length + ' jogos enviados.');
}

function converter(feed, ev, jogo) {
  const [esporte, pais, liga] = feed;
  const lados = jogo.competitors || [];
  const casa = lados.find(c => c.homeAway === 'home') || lados[0];
  const fora = lados.find(c => c !== casa);
  if (!casa || !fora) return null;
  const nome = c => (c.team && (c.team.shortDisplayName || c.team.name)) ||
    (c.athlete && c.athlete.displayName) || (c.roster && c.roster.displayName);
  if (!nome(casa) || !nome(fora) || nome(casa) === 'TBD' || nome(fora) === 'TBD') return null;

  const st = jogo.status || ev.status;
  const tipo = st.type;
  let status = 'scheduled';
  if (/CANCEL|POSTPONE|ABANDON|FORFEIT/.test(tipo.name)) status = 'cancelled';
  else if (tipo.state === 'in') status = 'live';
  else if (tipo.state === 'post') {
    if (!tipo.completed) return null;
    status = 'finished';
  }

  const pontos = c => esporte === 'tenis'
    ? (c.linescores || []).filter(s => s.winner).length
    : parseInt(c.score || '0', 10) || 0;
  const c = pontos(casa), f = pontos(fora);
  const minuto = parseInt(st.displayClock || '0', 10) || (tipo.name === 'STATUS_HALFTIME' ? 45 : 0);

  const e = {
    externalId: 'espn_' + (jogo.id || ev.id),
    sport: esporte, sportName: ESPORTES[esporte][0], sportIcon: ESPORTES[esporte][1],
    league: liga, country: pais,
    home: nome(casa), away: nome(fora),
    startsAt: new Date(jogo.date || ev.date).toISOString(),
    status, homeScore: c, awayScore: f,
    clock: status === 'live' ? (tipo.shortDetail || st.displayClock || '') : null,
    minute: status === 'live' ? Math.min(minuto, 130) : 0
  };
  if (status === 'cancelled') return e;
  // prorrogação/pênaltis: o 1X2 vale só 90 min, então a liquidação fica manual
  if (status === 'finished' && esporte === 'futebol' && /AET|PEN/.test(tipo.name)) return e;
  e.markets = esporte === 'futebol'
    ? mercadosFutebol(e)
    : mercadoVencedor(e, casa.winner === true, fora.winner === true);
  return e;
}

function odd(p) {
  return Math.max(1.01, Math.floor(100 / (Math.max(p, 0.001) * (1 + MARGEM))) / 100);
}

// monta um mercado; sels = [chave, nome, probabilidade, venceu]
function mercado(e, key, name, group, sels) {
  const fim = e.status === 'finished';
  const decidido = sels.some(s => s[2] > 0.97);
  return {
    key, name, group,
    suspended: fim || decidido || (e.status === 'live' && !APOSTA_AO_VIVO),
    selections: sels.map(([k, n, p, venceu]) => {
      const s = { key: k, name: n, odds: odd(p) };
      if (fim) s.result = venceu ? 'won' : 'lost';
      return s;
    })
  };
}

// Poisson: gols que ainda faltam somados ao placar atual
function mercadosFutebol(e) {
  const vivo = e.status === 'live';
  const fim = e.status === 'finished';
  const c = e.homeScore, f = e.awayScore;
  const resta = fim ? 0 : vivo ? Math.max(94 - e.minute, 2) / 94 : 1;
  const gc = vivo || fim ? c : 0, gf = vivo || fim ? f : 0;
  const poisson = (l, k) => { let p = Math.exp(-l); for (let i = 1; i <= k; i++) p *= l / i; return p; };
  const placares = [];
  for (let i = 0; i <= 10; i++) for (let j = 0; j <= 10; j++) {
    const p = fim ? (i === 0 && j === 0 ? 1 : 0) : poisson(1.45 * resta, i) * poisson(1.15 * resta, j);
    placares.push([gc + i, gf + j, p]);
  }
  const prob = cond => placares.reduce((a, [h, v, p]) => a + (cond(h, v) ? p : 0), 0);
  const casa = prob((h, v) => h > v), empate = prob((h, v) => h === v), visita = prob((h, v) => h < v);
  const ambas = prob((h, v) => h > 0 && v > 0);

  return [
    mercado(e, 'ft_1x2', 'Resultado Final', 'main', [
      ['home', e.home, casa, c > f], ['draw', 'Empate', empate, c === f], ['away', e.away, visita, c < f]]),
    mercado(e, 'double_chance', 'Dupla Chance', 'main', [
      ['1x', e.home + ' ou Empate', casa + empate, c >= f], ['12', e.home + ' ou ' + e.away, casa + visita, c !== f],
      ['x2', 'Empate ou ' + e.away, empate + visita, c <= f]]),
    mercado(e, 'btts', 'Ambas Marcam', 'goals', [
      ['yes', 'Sim', ambas, c > 0 && f > 0], ['no', 'Não', 1 - ambas, !(c > 0 && f > 0)]]),
    ...[1.5, 2.5, 3.5].map(l => {
      const mais = prob((h, v) => h + v > l);
      return mercado(e, 'total_goals_' + l, 'Total de Gols ' + l, 'goals', [
        ['over', 'Mais de ' + l, mais, c + f > l], ['under', 'Menos de ' + l, 1 - mais, c + f < l]]);
    })
  ];
}

function mercadoVencedor(e, venceuCasa, venceuFora) {
  // empate ou sem vencedor definido: não envia resultado (liquidação manual)
  if (e.status === 'finished' && venceuCasa === venceuFora) return [];
  const peso = { 'basquete': 0.1, 'futebol-americano': 0.13, 'tenis': 1.2, 'mma': 0 }[e.sport];
  const base = e.sport === 'mma' || e.sport === 'tenis' ? 0 : 0.15;
  const dif = e.status === 'live' ? e.homeScore - e.awayScore : 0;
  const p = Math.min(0.96, Math.max(0.04, 1 / (1 + Math.exp(-(base + dif * peso)))));
  const m = mercado(e, 'moneyline', 'Vencedor', 'main', [
    ['home', e.home, p, venceuCasa], ['away', e.away, 1 - p, venceuFora]]);
  if (e.sport === 'mma' && e.status === 'live') m.suspended = true;
  return [m];
}
