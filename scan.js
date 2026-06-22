import fetch from 'node-fetch';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT      = path.join(__dirname, '..');
const DATA_PATH = path.join(ROOT, 'data.json');
const CFG_PATH  = path.join(ROOT, 'config.json');

const KEY = process.env.FINNHUB_KEY;
if (!KEY) { console.error('FINNHUB_KEY env var is required'); process.exit(1); }

const config     = JSON.parse(fs.readFileSync(CFG_PATH, 'utf8'));
const prevData   = fs.existsSync(DATA_PATH) ? JSON.parse(fs.readFileSync(DATA_PATH, 'utf8')) : {};
const prevResults = prevData.results || {};

const BUY_THR  = (config.buyThreshold  || 10) / 100;
const SELL_THR = (config.sellThreshold || 7)  / 100;

// ── Stock database ──────────────────────────────────────────────────────────
const DB = {
  "Information Technology": {
    "Semiconductors": ["NVDA","AMD","INTC","QCOM","TXN","AVGO","MU","AMAT","LRCX","KLAC","MRVL","ON","SWKS","MCHP","ADI","NXPI","STM","TSM","ASML","WOLF","MPWR","ENTG"],
    "Software — Infrastructure": ["MSFT","ORCL","NOW","PANW","CRWD","FTNT","OKTA","ZS","DDOG","SNOW","MDB","SPLK","ESTC","NET","FSLY"],
    "Software — Application": ["ADBE","CRM","INTU","WDAY","HUBS","VEEV","PAYC","SMAR","COUP","TYL","MANH","PCTY","APPF","JAMF"],
    "IT Services & Consulting": ["ACN","IBM","CTSH","EPAM","GLOB","INFY","WIT","LDOS","SAIC","CACI","EXLS","KFRC"],
    "Internet & E-Commerce": ["GOOGL","META","AMZN","EBAY","ETSY","W","SHOP"],
    "Hardware & Networking": ["AAPL","CSCO","HPQ","HPE","DELL","STX","WDC","NTAP","JNPR","FFIV","PSTG","NTNX"],
    "Electronic Components": ["TE","APH","GLW","FLEX","JBL","PLXS","BEL"],
  },
  "Health Care": {
    "Pharmaceuticals": ["JNJ","PFE","MRK","BMY","LLY","ABBV","AZN","GSK","NVO","SNY","TAK","PRGO","JAZZ","VTRS"],
    "Biotechnology": ["AMGN","GILD","BIIB","REGN","VRTX","MRNA","BNTX","SGEN","ALNY","BMRN","INCY","EXEL","RARE","FOLD","ARWR"],
    "Health Care Equipment": ["ABT","MDT","BSX","SYK","ISRG","ZBH","HOLX","DXCM","PODD","NVCR","SWAV","IRTC","ATRC","INSP"],
    "Health Care Supplies": ["BDX","BAX","MTD","WAT","HSIC","OMCL","NEOG"],
    "Managed Care & Insurers": ["UNH","CVS","CI","HUM","ELV","CNC","MOH"],
    "Health Care Distributors": ["MCK","CAH","ABC"],
    "Life Sciences Tools": ["TMO","DHR","A","BIO","ILMN","PKI","CRL","MEDP","IQVIA","LH","DGX","NTRA"],
    "Hospitals & Facilities": ["HCA","THC","UHS","ENSG","AMED"],
  },
  "Financials": {
    "Large Cap Banks": ["JPM","BAC","WFC","C","USB","TFC","PNC","KEY","RF","CFG","HBAN","ZION","CMA","MTB"],
    "Investment Banking": ["GS","MS","LAZ","EVR","MC","PJT","HLI"],
    "Capital Markets": ["BLK","SCHW","AMP","RJF","SF","LPLA","VIRT","MKTX"],
    "Insurance — Property": ["BRK.B","CB","TRV","AIG","ALL","PGR","HIG","WRB","MKL","RNR","AFG"],
    "Insurance — Life": ["MET","PRU","LNC","GL","FG","RGA","UNM","CNO"],
    "Consumer Finance": ["AXP","COF","DFS","SYF","OMF","ALLY","CACC","ENVA","WRLD"],
    "Payments & Fintech": ["V","MA","PYPL","FIS","FI","GPN","JKHY","FOUR","NU","SOFI","AFRM"],
    "REITs — Office": ["VNO","SLG","BXP","PDM","ESRT","PGRE"],
    "REITs — Retail": ["SPG","MAC","SKT","KIM","REG","BRX","SITE","ADC","NNN","ROIC"],
    "REITs — Industrial": ["PLD","EGP","FR","REXR","STAG","TRNO","LXP"],
    "REITs — Residential": ["EQR","AVB","ESS","MAA","CPT","UDR","INVH","AMH"],
    "REITs — Diversified": ["AMT","CCI","SBAC","O","WPC","VICI","GLPI"],
    "REITs — Healthcare": ["WELL","VTR","PEAK","OHI","LTC","NHI","CTRE"],
  },
  "Consumer Discretionary": {
    "Auto Manufacturers": ["TSLA","GM","F","RIVN","LCID","STLA","HMC","TM","NIO","LI","XPEV"],
    "Auto Parts": ["APTV","BWA","DAN","LEA","MGA","TEN","ALV","FOX","GNTX","THRM"],
    "Hotels & Resorts": ["MAR","HLT","H","IHG","RCL","CCL","NCLH","VAC","TNL"],
    "Restaurants": ["MCD","SBUX","CMG","YUM","QSR","DPZ","WING","TXRH","DINE","FAT","JACK"],
    "Specialty Retail": ["HD","LOW","TSCO","AZO","ORLY","AN","KMX","CVNA","SCI","ABG","LAD"],
    "Apparel & Footwear": ["NKE","PVH","RL","TPR","CPRI","SKX","CROX","DECK","ONON","UAA","LULU","VFC"],
    "Department Stores": ["TGT","COST","BJ","TJX","ROST","BURL","OLLI","FIVE","DG","DLTR"],
    "Leisure & Entertainment": ["DIS","LYV","PARA","NFLX","WBD","FOXA","AMC","CNK","IMAX"],
    "Gaming": ["DKNG","MGM","LVS","WYNN","CZR","PENN"],
  },
  "Communication Services": {
    "Telecom — US": ["T","VZ","TMUS","LUMN","SHEN","USM","TDS","ATUS","CABO"],
    "Media & Broadcasting": ["DIS","PARA","WBD","FOXA","NWSA","NYT","IPG","OMC"],
    "Interactive Media": ["GOOGL","META","SNAP","PINS","RBLX","MTCH","BMBL","ZM"],
    "Telecom — International": ["VOD","TEF","BCE","TU","ORAN"],
  },
  "Industrials": {
    "Aerospace & Defense": ["LMT","RTX","NOC","GD","BA","HII","TDG","HEI","KTOS","AVAV","MRCY","DRS"],
    "Airlines": ["DAL","UAL","AAL","LUV","ALK","SAVE","HA","JBLU","SKYW"],
    "Air Freight & Logistics": ["UPS","FDX","EXPD","CHRW","XPO","SAIA","ODFL","WERN","KNX","JBHT","HUBG"],
    "Machinery — Industrial": ["CAT","DE","ITW","EMR","ETN","PH","ROK","AME","ROP","GNRC","XYL","IEX","WTS"],
    "Electrical Equipment": ["GE","HON","MMM","ABB","CARR","OTIS","JCI","TRMB","FELE","HUBB","AOS"],
    "Construction & Engineering": ["PWR","MTZ","PRIM","FIX","IBP","APG","NVEE","GVA","EME","STRL"],
    "Waste Management": ["WM","RSG","CWST","SRCL"],
    "Professional Services": ["ACN","VRSK","MCO","SPGI","ICE","CME","CBRE","JLL","CSGP"],
  },
  "Consumer Staples": {
    "Food & Beverages": ["PEP","KO","MNST","KDP","STZ","BUD","SAM","FIZZ","COKE","CELH"],
    "Food Products": ["GIS","K","CPB","SJM","HRL","MKC","CAG","THS","POST","FRPT"],
    "Tobacco": ["PM","MO","BTI","LO","VGR"],
    "Household Products": ["PG","CL","CHD","ENR","SPB"],
    "Retail — Food": ["WMT","KR","SFM","GO"],
    "Distributors & Wholesale": ["SYY","PFGC","CHEF","UNFI"],
  },
  "Energy": {
    "Oil & Gas — Majors": ["XOM","CVX","COP","EOG","PXD","DVN","APA","MRO","OXY","HES","MUR"],
    "Oil & Gas — Refining": ["PSX","VLO","MPC","DK","PARR"],
    "Oil Services": ["SLB","HAL","BKR","NOV","OIS","LBRT","PTEN","PUMP","RES"],
    "Oil & Gas — Midstream": ["ET","EPD","MMP","KMI","WES","OKE","TRGP","AM"],
    "LNG & Clean Energy": ["LNG","CLNE","RUN","FSLR","ENPH","SEDG","ARRY","BE","PLUG"],
  },
  "Utilities": {
    "Electric Utilities": ["NEE","D","DUK","SO","AEP","EXC","PCG","XEL","ES","PEG","ED","ETR","FE","EIX","DTE","PPL","WEC","AEE","CMS","LNT","EVRG"],
    "Gas Utilities": ["SRE","NI","NJR","SW","UGI","SPH","NWE","OGS"],
    "Water Utilities": ["AWK","WTRG","CWT","MSEX","YORW"],
    "Multi-Utilities": ["PNW","IDA","AVA","POR"],
  },
  "Materials": {
    "Chemicals": ["LIN","APD","ECL","SHW","PPG","RPM","ALB","CC","HUN","OLN","EMN","FMC","CE","MOS","CF","NTR","SMG"],
    "Mining — Gold & Silver": ["NEM","AEM","AU","GOLD","KGC","AGI","EXK","HL","CDE","PAAS","WPM","FNV","SAND"],
    "Mining — Copper & Diversified": ["FCX","RIO","BHP","VALE","SCCO","TECK","AA","CENX"],
    "Steel & Metals": ["NUE","STLD","CLF","CMC","RS","X","MT","TS","GGB","PKX"],
    "Paper & Packaging": ["IP","PKG","SEE","SON","SLGN","GPK","CCK","OI","BERY","AMCR","ATR"],
    "Construction Materials": ["MLM","VMC","EXP","SUM","USCR","CRH"],
  },
  "Real Estate (Non-REIT)": {
    "Homebuilders": ["DHI","LEN","PHM","TOL","NVR","MDC","TMHC","LGIH","CCS","SKY","MHO"],
    "Real Estate Services": ["CBRE","JLL","CSGP","OPEN","Z","RDFN","IRM"],
  },
};

// ── Build stock list from selected industries ───────────────────────────────
const stocks = [];
const seen   = new Set();
Object.entries(DB).forEach(([sector, industries]) => {
  Object.entries(industries).forEach(([industry, syms]) => {
    if (config.industries.includes(industry)) {
      syms.forEach(s => {
        if (!seen.has(s)) { seen.add(s); stocks.push({ s, n: s, sector, industry }); }
      });
    }
  });
});

// ── State ───────────────────────────────────────────────────────────────────
const results = {};

const sleep = ms => new Promise(r => setTimeout(r, ms));

// ── Core signal logic (mirrors fetchStock in index.html) ───────────────────
async function fetchStock(item) {
  const sym = item.s;
  try {
    const [qRes, mRes] = await Promise.all([
      fetch(`https://finnhub.io/api/v1/quote?symbol=${sym}&token=${KEY}`),
      fetch(`https://finnhub.io/api/v1/stock/metric?symbol=${sym}&metric=all&token=${KEY}`)
    ]);
    const q = await qRes.json(), m = await mRes.json();
    if (!q.c || q.c <= 0) return;

    const price  = q.c;
    const high52 = m.metric?.['52WeekHigh'] || null;
    const low52  = m.metric?.['52WeekLow']  || null;
    const prev   = prevResults[sym] || {};

    const rollingHigh  = prev.rollingHigh || high52 || price;
    const dropFromHigh = (rollingHigh - price) / rollingHigh;

    let signal         = 'watch';
    let buyPrice       = prev.buyPrice       || null;
    let buyTriggeredAt = prev.buyTriggeredAt || null;
    let tradeCount     = prev.tradeCount     || 0;

    if (dropFromHigh >= BUY_THR) {
      signal = 'buy';
      if (!buyPrice) {
        buyPrice       = price;
        buyTriggeredAt = new Date().toISOString();
      }
    }

    if (signal === 'buy' && buyPrice) {
      const gainPct = (price - buyPrice) / buyPrice;
      if (gainPct >= SELL_THR) {
        tradeCount++;
        signal         = 'sell';
        buyPrice       = null;
        buyTriggeredAt = null;
      }
    }

    if (signal !== 'buy') { buyPrice = null; buyTriggeredAt = null; }
    const newRollingHigh = (!buyPrice && price > rollingHigh) ? price : rollingHigh;

    results[sym] = {
      ...prev,
      symbol: sym, name: item.n || sym, sector: item.sector, industry: item.industry,
      price, change: q.d, changePct: q.dp, high52, low52,
      rollingHigh: newRollingHigh,
      dropFromHigh,
      signal, buyPrice, buyTriggeredAt, tradeCount,
      updated: new Date().toISOString(),
    };

    results[sym].strikeData = computeStrikePrices(results[sym]);
    results[sym].score      = calcScore(results[sym]);
  } catch (e) {
    console.error(`fetchStock ${sym}:`, e.message);
  }
}

// ── Weekly candles → RSI, weeksDropping, volRatio ─────────────────────────
async function fetchWeekly(sym) {
  try {
    const to = Math.floor(Date.now() / 1000), from = to - 30 * 7 * 86400;
    const res = await fetch(`https://finnhub.io/api/v1/stock/candle?symbol=${sym}&resolution=W&from=${from}&to=${to}&token=${KEY}`);
    const d   = await res.json();
    if (!d || d.s !== 'ok' || !d.c || d.c.length < 3) return;

    const closes = d.c, highs = d.h || [], vols = d.v || [];
    const recentHighs         = highs.length ? highs.slice(-6) : closes.slice(-6);
    const rollingHighFromCandles = Math.max(...recentHighs);

    let weeks = 0;
    for (let i = closes.length - 1; i > 0; i--) {
      if (closes[i] < closes[i - 1]) weeks++; else break;
    }

    const rsi = calcRSI(closes, 14);
    let volRatio = null;
    if (vols.length >= 4) {
      const avgVol = vols.slice(-8, -2).reduce((a, b) => a + b, 0) / Math.max(1, vols.slice(-8, -2).length);
      const recVol = (vols[vols.length - 1] + (vols[vols.length - 2] || 0)) / 2;
      volRatio = avgVol > 0 ? recVol / avgVol : null;
    }

    if (results[sym]) {
      results[sym].rsi          = rsi;
      results[sym].weeksDropping = weeks;
      results[sym].volRatio     = volRatio;
      if (rollingHighFromCandles > (results[sym].rollingHigh || 0))
        results[sym].rollingHigh = rollingHighFromCandles;
      results[sym].score = calcScore(results[sym]);
    }
  } catch (e) {
    console.error(`fetchWeekly ${sym}:`, e.message);
  }
}

// ── Analyst targets + recommendation consensus ─────────────────────────────
async function fetchAnalyst(sym) {
  try {
    const [tRes, rRes] = await Promise.all([
      fetch(`https://finnhub.io/api/v1/stock/price-target?symbol=${sym}&token=${KEY}`),
      fetch(`https://finnhub.io/api/v1/stock/recommendation?symbol=${sym}&token=${KEY}`)
    ]);
    const t = await tRes.json(), recs = await rRes.json();
    if (!results[sym]) return;

    results[sym].targetMean = t.targetMean || null;
    results[sym].targetHigh = t.targetHigh || null;
    results[sym].targetLow  = t.targetLow  || null;

    const latest = Array.isArray(recs) && recs[0];
    if (latest) {
      const sb = latest.strongBuy || 0, b = latest.buy || 0, h = latest.hold || 0,
            s  = latest.sell || 0,     ss = latest.strongSell || 0;
      const total = sb + b + h + s + ss;
      let rec = 'hold';
      if (total > 0) {
        const sc = (sb * 2 + b * 1 + h * 0 + s * -1 + ss * -2) / total;
        rec = sc > 1 ? 'strongBuy' : sc > 0.3 ? 'buy' : sc > -0.3 ? 'hold' : sc > -1 ? 'sell' : 'strongSell';
      }
      results[sym].analystRec   = rec;
      results[sym].analystCount = total;
    }
    results[sym].score = calcScore(results[sym]);
  } catch (e) {
    console.error(`fetchAnalyst ${sym}:`, e.message);
  }
}

// ── Score (mirrors calcScore in index.html) ────────────────────────────────
function calcScore(r) {
  if (r.signal === 'watch') return 0;
  let s = 0;
  if (r.dropFromHigh  != null) s += Math.min(r.dropFromHigh / 0.30 * 30, 30);
  if (r.weeksDropping != null) s += Math.min(r.weeksDropping / 10 * 20, 20);
  if (r.rsi           != null) s += Math.max(0, (50 - r.rsi) / 30 * 25);
  if (r.volRatio      != null) s += Math.min(Math.max(0, (r.volRatio - 1) / 1.0 * 15), 15);
  if (r.targetMean && r.price) {
    const up = (r.targetMean - r.price) / r.price;
    s += Math.min(Math.max(0, up / 0.20 * 10), 10);
  }
  return Math.round(Math.min(s, 100));
}

// ── RSI ────────────────────────────────────────────────────────────────────
function calcRSI(closes, period = 14) {
  if (closes.length < period + 1) return null;
  let gains = 0, losses = 0;
  for (let i = closes.length - period; i < closes.length; i++) {
    const d = closes[i] - closes[i - 1];
    d > 0 ? gains += d : losses += Math.abs(d);
  }
  const ag = gains / period, al = losses / period;
  if (al === 0) return 100;
  return Math.round(100 - 100 / (1 + ag / al));
}

// ── Strike price engine (mirrors computeStrikePrices in index.html) ────────
function computeStrikePrices(r) {
  const H = r.high52, L = r.low52, P = r.price;
  if (!H || !L || !P || H <= L) return null;

  const range  = H - L;
  const fib236 = H - range * 0.236;
  const fib382 = H - range * 0.382;
  const fib500 = H - range * 0.500;
  const fib618 = H - range * 0.618;

  const candidates = [
    { price: fib618, label: '61.8% Fibonacci retracement', weight: 3 },
    { price: fib500, label: '50% Fibonacci retracement',   weight: 2 },
    { price: fib382, label: '38.2% Fibonacci retracement', weight: 1 },
  ];

  if (r.ma200 && r.ma200 < P) candidates.push({ price: r.ma200, label: '200-day MA support', weight: 3 });
  if (r.ma50  && r.ma50  < P) candidates.push({ price: r.ma50,  label: '50-day MA support',  weight: 2 });

  const scored = candidates
    .filter(c => c.price > 0 && c.price < P)
    .map(c => {
      let score = c.weight;
      [fib618, fib500, fib382].forEach(f => { if (Math.abs(c.price - f) / f < 0.02) score += 2; });
      if (r.rsi && r.rsi < 35 && Math.abs(c.price - P) / P < 0.05) score += 2;
      return { ...c, score };
    })
    .sort((a, b) => b.score - a.score);

  let strikePrice = scored.length > 0 ? scored[0].price : P * 0.90;
  const floor = L * 1.03;
  if (strikePrice < floor) strikePrice = floor;

  let sellTarget;
  if (r.targetMean && r.targetMean > P * 1.05) {
    sellTarget = r.targetMean;
  } else {
    const resistances = [fib236, fib382, fib500].filter(f => f > P);
    sellTarget = resistances.length > 0 ? resistances[0] : P + (P - strikePrice) * 2;
  }

  const stopLoss = r.atr ? Math.max(strikePrice - r.atr * 1.5, L * 1.01) : strikePrice * 0.93;
  const risk     = strikePrice - stopLoss;
  const reward   = sellTarget - strikePrice;
  const rr       = risk > 0 ? (reward / risk).toFixed(1) : '—';

  return {
    strikePrice, sellTarget, stopLoss,
    buyRationale: scored[0]?.label || '10% pullback',
    rr,
    gainFromCurrent: ((sellTarget - P) / P * 100).toFixed(1),
    fib236, fib382, fib500, fib618,
    buyPrice: strikePrice,
  };
}

// ── Main scan ───────────────────────────────────────────────────────────────
async function run() {
  const start = Date.now();
  console.log(`[${new Date().toISOString()}] Starting scan — ${stocks.length} stocks across ${config.industries.length} industries`);

  // Phase 1: quote + metric for all stocks (chunks of 4, 300ms apart)
  const CHUNK = 4;
  for (let i = 0; i < stocks.length; i += CHUNK) {
    await Promise.all(stocks.slice(i, i + CHUNK).map(fetchStock));
    process.stdout.write(`\r  Phase 1: ${Math.min(i + CHUNK, stocks.length)}/${stocks.length}`);
    if (i + CHUNK < stocks.length) await sleep(300);
  }
  console.log();

  // Phase 2: weekly + analyst for buy/sell signals
  const actionable = Object.values(results).filter(r => r.signal === 'buy' || r.signal === 'sell');
  console.log(`  Phase 2: deep-fetch for ${actionable.length} buy/sell signals`);
  for (const r of actionable) {
    await Promise.all([fetchWeekly(r.symbol), fetchAnalyst(r.symbol)]);
    if (results[r.symbol]) results[r.symbol].strikeData = computeStrikePrices(results[r.symbol]);
    await sleep(250);
  }

  // Phase 3: analyst enrichment for remaining stocks
  const needsAnalyst = stocks.filter(s => results[s.s] && results[s.s].analystRec == null);
  console.log(`  Phase 3: analyst ratings for ${needsAnalyst.length} watch stocks`);
  for (let i = 0; i < needsAnalyst.length; i += CHUNK) {
    await Promise.all(needsAnalyst.slice(i, i + CHUNK).map(s => fetchAnalyst(s.s)));
    if (i + CHUNK < needsAnalyst.length) await sleep(350);
  }

  // Write output
  const output = {
    results,
    scannedAt:   new Date().toISOString(),
    stockCount:  Object.keys(results).length,
    industries:  config.industries,
    elapsedSec:  ((Date.now() - start) / 1000).toFixed(1),
  };
  fs.writeFileSync(DATA_PATH, JSON.stringify(output, null, 2));

  const buys  = Object.values(results).filter(r => r.signal === 'buy').length;
  const sells = Object.values(results).filter(r => r.signal === 'sell').length;
  console.log(`\n✓ Done in ${output.elapsedSec}s — ${output.stockCount} stocks | ${buys} buys | ${sells} sells`);
  console.log(`  data.json written → ${DATA_PATH}`);
}

run().catch(e => { console.error(e); process.exit(1); });
