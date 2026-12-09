// Skylines (Shwedagon in Yangon, Wat Arun in Bangkok) and simplified WGS84 outlines of Myanmar,
// Thailand and Norway for the Act IV lens.

export interface StageBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

// =========================================================================
// True WGS84 [lon, lat] Country Outlines for Act IV Synthesis Loupe
// =========================================================================

/** Myanmar (92.3°E..101.2°E, 9.98°N..28.5°N) — shares exact eastern border vertices with Thailand */
export const MMR_OUTLINE: ReadonlyArray<readonly [number, number]> = [
  [97.55, 28.50], // Northern Kachin Himalayan apex
  [98.18, 28.12],
  [98.68, 27.45],
  [98.62, 26.15],
  [98.78, 25.25],
  [97.82, 24.05], // Muse salient
  [98.82, 23.92],
  [99.55, 23.12],
  [99.22, 22.18],
  [100.08, 21.48],
  [101.14, 21.54], // Mekong Laos border
  [100.55, 20.82],
  // --- Shared Myanmar-Thailand border (North -> South: Mae Sai to Kawthaung) ---
  [100.10, 20.45], // Golden Triangle (Mae Sai / Tachileik)
  [99.78, 20.08],
  [99.05, 19.86],
  [98.08, 19.50],
  [97.68, 18.62],
  [97.36, 18.08], // Salween border
  [98.16, 17.28],
  [98.52, 16.70], // Myawaddy / Mae Sot
  [98.56, 15.82],
  [98.36, 15.26], // Three Pagodas Pass
  [99.08, 14.36],
  [99.06, 13.56],
  [99.46, 12.58],
  [99.58, 11.84], // Prachuap narrow isthmus
  [98.96, 10.76],
  [98.55, 9.98],  // Kawthaung / Kra Isthmus mouth
  // --- Andaman Sea, Gulf of Martaban, Irrawaddy Delta & Rakhine Coast ---
  [98.34, 10.95],
  [98.58, 12.44], // Myeik
  [98.14, 13.75], // Dawei
  [97.76, 15.15], // Ye
  [97.58, 16.46], // Mawlamyine
  [96.88, 16.96], // Sittaung mouth / Gulf of Martaban
  [96.26, 16.48], // South of Yangon (16.84°N, 96.17°E)
  [95.62, 15.84], // Ayeyarwady Delta east
  [94.78, 15.74], // Ayeyarwady Delta west
  [94.24, 16.02], // Cape Negrais
  [94.46, 17.48], // Gwa
  [94.28, 18.46], // Thandwe
  [93.54, 19.42], // Ramree / Kyaukpyu
  [92.88, 20.15], // Sittwe
  [92.32, 20.86], // Naf River
  // --- Western Chin, Naga & Patkai Mountain Border ---
  [92.62, 21.35],
  [92.66, 22.06],
  [93.22, 22.42],
  [93.36, 23.32],
  [93.92, 23.86],
  [94.36, 24.42],
  [94.78, 25.18],
  [95.18, 26.08],
  [96.16, 27.16],
  [96.86, 27.86],
  [97.55, 28.50],
];

/** Thailand (97.36°E..105.62°E, 5.65°N..20.45°N) — interlocks seamlessly with Myanmar */
export const THA_OUTLINE: ReadonlyArray<readonly [number, number]> = [
  [100.10, 20.45], // Golden Triangle
  [100.54, 20.14],
  [100.50, 19.48],
  [101.24, 19.34], // Nan
  [101.06, 18.24],
  [101.56, 17.76], // Loei
  [102.16, 18.04],
  [102.76, 17.90], // Nong Khai / Mekong
  [103.42, 18.34], // Bueng Kan
  [104.22, 18.04],
  [104.80, 17.38], // Nakhon Phanom
  [104.76, 16.54], // Mukdahan
  [105.48, 15.60],
  [105.62, 15.18], // Ubon Ratchathani
  [105.18, 14.40],
  // --- Cambodia Dangrek & Cardamom Border ---
  [104.34, 14.42],
  [103.24, 14.28],
  [102.60, 14.12],
  [102.54, 13.60], // Aranyaprathet
  [102.40, 12.80],
  [102.88, 11.74], // Trat
  // --- Eastern & Upper Gulf of Thailand Coast ---
  [102.14, 12.56], // Chanthaburi
  [101.24, 12.66], // Rayong / Sattahip
  [100.90, 13.16], // Chonburi
  [100.58, 13.52], // Chao Phraya estuary just south of Bangkok (13.76°N, 100.50°E)
  [100.06, 13.42], // Samut Songkhram
  [100.00, 12.78], // Phetchaburi / Hua Hin
  [99.82, 11.82],  // Prachuap Khiri Khan
  // --- Malay Peninsula Gulf Coast ---
  [99.30, 10.50],  // Chumphon
  [99.28, 9.24],   // Bandon Bay (Surat Thani)
  [100.02, 8.44],  // Nakhon Si Thammarat
  [100.58, 7.20],  // Songkhla
  [101.30, 6.88],  // Pattani
  [102.08, 6.22],  // Narathiwat
  // --- Malaysia Border ---
  [101.68, 5.84],
  [101.10, 5.65],  // Betong southernmost apex
  [100.78, 6.36],
  [100.08, 6.46],  // Satun
  // --- Andaman Sea West Coast ---
  [99.58, 7.26],   // Trang
  [98.88, 8.06],   // Krabi
  [98.30, 7.96],   // Phuket
  [98.26, 8.86],   // Khao Lak
  [98.55, 9.98],   // Ranong / Kra Isthmus mouth
  // --- Shared Border North back to Golden Triangle ---
  [98.96, 10.76],
  [99.58, 11.84],
  [99.46, 12.58],
  [99.06, 13.56],
  [99.08, 14.36],
  [98.36, 15.26],
  [98.56, 15.82],
  [98.52, 16.70],
  [98.16, 17.28],
  [97.36, 18.08],
  [97.68, 18.62],
  [98.08, 19.50],
  [99.05, 19.86],
  [99.78, 20.08],
  [100.10, 20.45],
];

/** Mainland Norway (4.75°E..31.10°E, 58.00°N..71.17°N) including Trondheimsfjorden indentation */
export const NOR_MAINLAND: ReadonlyArray<readonly [number, number]> = [
  [11.40, 59.10], // Svinesund
  [10.72, 59.91], // Oslofjord head (Oslo)
  [10.24, 59.14], // Sandefjord
  [9.60, 58.85],  // Kragerø
  [8.78, 58.45],  // Arendal
  [8.00, 58.15],  // Kristiansand
  [7.05, 58.00],  // Lindesnes (southern cape)
  [5.73, 58.97],  // Stavanger
  [5.28, 59.42],  // Haugesund
  [5.32, 60.39],  // Bergen
  [4.75, 61.05],  // Sognefjord mouth
  [5.05, 61.90],  // Måløy
  [5.12, 62.18],  // Stadt peninsula
  [6.15, 62.47],  // Ålesund
  [7.73, 63.11],  // Kristiansund
  [9.55, 63.64],  // Trondheimsfjorden mouth (Agdenes)
  [10.39, 63.43], // Trondheim (inner south shore!)
  [11.46, 64.01], // Steinkjer (inner fjord head)
  [10.05, 63.84], // Fosen peninsula
  [11.50, 64.46], // Namsos
  [12.25, 65.48], // Brønnøysund
  [12.65, 66.02], // Sandnessjøen
  [14.38, 67.28], // Bodø
  [15.65, 67.95], // Hamarøy
  [17.42, 68.44], // Narvik / Ofotfjorden
  [16.55, 68.80], // Harstad
  [17.95, 69.30], // Senja
  [18.96, 69.65], // Tromsø
  [20.90, 70.05], // Kvænangen
  [22.25, 70.26], // Altafjord
  [23.68, 70.66], // Hammerfest
  [25.78, 71.17], // Nordkapp (North Cape)
  [27.70, 71.08], // Nordkinn
  [29.75, 70.65], // Båtsfjord
  [31.10, 70.37], // Vardø (easternmost cape)
  [28.95, 70.15], // Varangerfjord head
  [30.05, 69.73], // Kirkenes
  // --- Russia, Finland & Sweden Land Borders ---
  [29.05, 69.05], // Pasvik tripoint
  [28.25, 69.95],
  [27.95, 70.08], // Tana River
  [26.10, 69.90],
  [25.60, 69.10],
  [24.80, 68.62], // Kautokeino southern loop
  [22.35, 68.80],
  [20.55, 69.06], // Treriksrøysa (NO-SE-FI tripoint)
  [18.15, 68.38], // Riksgränsen
  [16.35, 67.20],
  [15.15, 66.30],
  [14.10, 65.10],
  [13.95, 64.35],
  [12.12, 63.32], // Storlien (Sweden border east of Trondheim)
  [12.25, 62.30], // Femunden
  [12.60, 60.90],
  [11.85, 59.85],
  [11.40, 59.10],
];

/** Lofoten & Vesterålen Archipelago */
export const NOR_LOFOTEN: ReadonlyArray<readonly [number, number]> = [
  [12.95, 67.88],
  [13.60, 68.18],
  [14.55, 68.32],
  [15.65, 69.15],
  [15.75, 68.55],
  [14.20, 68.08],
  [12.95, 67.88],
];

// =========================================================================
// Act I Upper Horizon: Yangon Shwedagon Pagoda (Zedi) & Burmese Temple Skyline
// =========================================================================

function traceBurmeseZedi(
  ctx: CanvasRenderingContext2D,
  cx: number,
  baseY: number,
  h: number
): void {
  // Traditional 22:33:55 proportion (Terraced Plinth : Parabolic Bell Dome : Moulded Spire + Hti)
  const wPlinth = h * 0.68;
  const hPlinth = h * 0.22;
  const yBellBase = baseY - hPlinth;
  const wBellBase = h * 0.42;
  const yBellTop = baseY - h * 0.54;
  const wNeck = h * 0.14;
  const ySpireTip = baseY - h * 0.94;
  const yHtiTip = baseY - h;

  ctx.beginPath();
  // Left stepped paccaya terraces (3 tiers)
  ctx.moveTo(cx - wPlinth * 0.5, baseY);
  ctx.lineTo(cx - wPlinth * 0.5, baseY - hPlinth * 0.34);
  ctx.lineTo(cx - wPlinth * 0.40, baseY - hPlinth * 0.34);
  ctx.lineTo(cx - wPlinth * 0.40, baseY - hPlinth * 0.68);
  ctx.lineTo(cx - wPlinth * 0.31, baseY - hPlinth * 0.68);
  ctx.lineTo(cx - wBellBase * 0.5, yBellBase);

  // Smooth curvilinear Burmese bell dome (hkaung-laung) -> ring mouldings -> banana-bud spire
  ctx.bezierCurveTo(
    cx - wBellBase * 0.50,
    yBellBase - h * 0.16,
    cx - wNeck * 1.35,
    yBellTop + h * 0.08,
    cx - wNeck * 0.55,
    yBellTop
  );
  ctx.bezierCurveTo(
    cx - wNeck * 0.38,
    yBellTop - h * 0.14,
    cx - h * 0.018,
    ySpireTip + h * 0.10,
    cx,
    yHtiTip
  );

  // Right symmetric descent
  ctx.bezierCurveTo(
    cx + h * 0.018,
    ySpireTip + h * 0.10,
    cx + wNeck * 0.38,
    yBellTop - h * 0.14,
    cx + wNeck * 0.55,
    yBellTop
  );
  ctx.bezierCurveTo(
    cx + wNeck * 1.35,
    yBellTop + h * 0.08,
    cx + wBellBase * 0.50,
    yBellBase - h * 0.16,
    cx + wBellBase * 0.5,
    yBellBase
  );

  // Right stepped paccaya terraces
  ctx.lineTo(cx + wPlinth * 0.31, baseY - hPlinth * 0.68);
  ctx.lineTo(cx + wPlinth * 0.40, baseY - hPlinth * 0.68);
  ctx.lineTo(cx + wPlinth * 0.40, baseY - hPlinth * 0.34);
  ctx.lineTo(cx + wPlinth * 0.5, baseY - hPlinth * 0.34);
  ctx.lineTo(cx + wPlinth * 0.5, baseY);
  ctx.closePath();
}

export function drawYangonPagodaHorizon(
  ctx: CanvasRenderingContext2D,
  S: StageBox,
  alpha: number,
  insideLens: boolean,
  isMobile: boolean
): void {
  ctx.save();
  const yHorizon = S.top + S.height * (isMobile ? 0.43 : 0.445);
  const mainH = isMobile
    ? Math.round(Math.min(170, Math.max(86, S.width * 0.2)))
    : Math.round(Math.min(260, Math.max(162, S.height * 0.36)));

  // 1. Seamless Morning Sun-Halo & Metro Navy Printmaking Shwedagon Skyline on #FFDC00 Metro Yellow!
  // Offset main Shwedagon Zedi to the right of the duck's head on both mobile & desktop so its hti spire frames rather than pokes the duck.
  const rightX = S.left + S.width * (isMobile ? 0.79 : 0.835);
  const midClusterX = S.left + S.width * (isMobile ? 0.59 : 0.655);

  const hazeCx = rightX - mainH * 0.10;
  const hazeCy = yHorizon - mainH * 0.34;
  // Keep the haze disc inside the stage so it fades to zero before the top bar and the stage bottom.
  const hazeR = Math.min(
    Math.max(S.width * 0.48, mainH * 2.8),
    hazeCy - S.top,
    S.top + S.height - hazeCy
  );
  const mistGrad = ctx.createRadialGradient(hazeCx, hazeCy, mainH * 0.08, hazeCx, hazeCy, hazeR);
  mistGrad.addColorStop(0, `rgba(255, 252, 224, ${(0.52 * alpha).toFixed(3)})`);
  mistGrad.addColorStop(0.45, `rgba(255, 246, 184, ${(0.26 * alpha).toFixed(3)})`);
  mistGrad.addColorStop(1, 'rgba(255, 220, 0, 0)');
  ctx.fillStyle = mistGrad;
  // Fill the whole gradient disc so the mist fades out instead of stopping at a box edge.
  ctx.fillRect(hazeCx - hazeR, hazeCy - hazeR, hazeR * 2, hazeR * 2);

  // Subtle Singuttara foreground shadow-plane wash beneath the right pagoda skyline (grounds the Navy Rubber Duck on #FFDC00!)
  const groundR = Math.min(S.width * 0.34, Math.max(80, (S.top + S.height - yHorizon) * 0.85), S.top + S.height - yHorizon);
  if (groundR > 20) {
    const groundGrad = ctx.createRadialGradient(rightX, yHorizon, mainH * 0.08, rightX, yHorizon, groundR);
    groundGrad.addColorStop(0, `rgba(0, 32, 91, ${(0.065 * alpha).toFixed(3)})`);
    groundGrad.addColorStop(0.55, `rgba(0, 32, 91, ${(0.028 * alpha).toFixed(3)})`);
    groundGrad.addColorStop(1, 'rgba(0, 32, 91, 0)');
    ctx.fillStyle = groundGrad;
    ctx.fillRect(rightX - groundR, yHorizon, groundR * 2, groundR);
  }

  // Singuttara Hill & Kandawgyi horizon datum rule in crisp Metro Navy ink
  const ruleX0 = S.left + S.width * (isMobile ? 0.46 : 0.5);
  const ruleX1 = S.left + S.width - (isMobile ? 14 : 36);
  const ruleGrad = ctx.createLinearGradient(ruleX0, yHorizon, ruleX1, yHorizon);
  ruleGrad.addColorStop(0, 'rgba(0, 32, 91, 0)');
  ruleGrad.addColorStop(0.22, `rgba(0, 32, 91, ${(0.26 * alpha).toFixed(3)})`);
  ruleGrad.addColorStop(1, `rgba(0, 32, 91, ${(0.16 * alpha).toFixed(3)})`);
  ctx.strokeStyle = ruleGrad;
  ctx.lineWidth = 0.95;
  ctx.beginPath();
  ctx.moveTo(ruleX0, yHorizon);
  ctx.lineTo(ruleX1, yHorizon);
  ctx.stroke();

  const stupas = [
    { x: rightX, h: mainH, primary: true },
    { x: rightX - mainH * 0.54, h: mainH * 0.46, primary: false },
    { x: rightX + mainH * 0.47, h: mainH * 0.40, primary: false },
    { x: midClusterX, h: mainH * 0.34, primary: false },
    { x: midClusterX + mainH * 0.25, h: mainH * 0.22, primary: false },
  ];

  for (const st of stupas) {
    traceBurmeseZedi(ctx, st.x, yHorizon, st.h);
    if (insideLens) {
      ctx.fillStyle = `rgba(0, 32, 91, ${(0.11 * alpha).toFixed(3)})`;
      ctx.fill();
      ctx.strokeStyle = `rgba(0, 32, 91, ${(0.58 * alpha).toFixed(3)})`;
      ctx.lineWidth = 1.0;
      ctx.stroke();

      // Delicate hti umbrella crossbar & vertical elevation axis inside lens
      ctx.beginPath();
      ctx.moveTo(st.x, yHorizon);
      ctx.lineTo(st.x, yHorizon - st.h * 1.04);
      ctx.moveTo(st.x - st.h * 0.055, yHorizon - st.h * 0.96);
      ctx.lineTo(st.x + st.h * 0.055, yHorizon - st.h * 0.96);
      ctx.stroke();
    } else {
      ctx.fillStyle = st.primary
        ? `rgba(0, 32, 91, ${(0.16 * alpha).toFixed(3)})`
        : `rgba(0, 32, 91, ${(0.10 * alpha).toFixed(3)})`;
      ctx.fill();

      // Delicate hti finial needle in Metro Red / Navy
      ctx.strokeStyle = st.primary
        ? `rgba(186, 12, 47, ${(0.52 * alpha).toFixed(3)})`
        : `rgba(0, 32, 91, ${(0.30 * alpha).toFixed(3)})`;
      ctx.lineWidth = 0.95;
      ctx.beginPath();
      ctx.moveTo(st.x, yHorizon - st.h * 0.93);
      ctx.lineTo(st.x, yHorizon - st.h * 1.03);
      ctx.moveTo(st.x - st.h * 0.045, yHorizon - st.h * 0.97);
      ctx.lineTo(st.x + st.h * 0.045, yHorizon - st.h * 0.97);
      ctx.stroke();
    }
  }

  // Kandawgyi Lake water shimmer lines beneath main Shwedagon silhouette
  ctx.fillStyle = `rgba(0, 32, 91, ${(0.18 * alpha).toFixed(3)})`;
  for (let r = 0; r < 4; r++) {
    const rw = mainH * (0.48 - r * 0.10);
    ctx.fillRect(rightX - rw * 0.5, yHorizon + 4 + r * 4.5, rw, 1.3);
  }

  ctx.restore();
}

// =========================================================================
// Act II Upper Horizon: Bangkok Wat Arun (Phra Prang) & Chao Phraya Twilight
// =========================================================================

// Steep stepped Rattanakosin/Khmer pyramidal terraces + ribbed vertical corn-cob tiers (completely distinct from smooth Burmese zedi!)
const PRANG_TIERS: ReadonlyArray<readonly [number, number]> = [
  [0.64, 0.00],
  [0.60, 0.10],
  [0.48, 0.10],
  [0.45, 0.22],
  [0.36, 0.22],
  [0.33, 0.36],
  [0.27, 0.38],
  [0.25, 0.52],
  [0.21, 0.54],
  [0.19, 0.67],
  [0.15, 0.69],
  [0.13, 0.80],
  [0.09, 0.83],
  [0.05, 0.91],
  [0.00, 0.96],
];

function traceThaiPrang(
  ctx: CanvasRenderingContext2D,
  cx: number,
  baseY: number,
  h: number
): void {

  ctx.beginPath();
  ctx.moveTo(cx - h * PRANG_TIERS[0][0] * 0.5, baseY);
  for (let i = 1; i < PRANG_TIERS.length; i++) {
    ctx.lineTo(cx - h * PRANG_TIERS[i][0] * 0.5, baseY - h * PRANG_TIERS[i][1]);
  }
  for (let i = PRANG_TIERS.length - 2; i >= 0; i--) {
    ctx.lineTo(cx + h * PRANG_TIERS[i][0] * 0.5, baseY - h * PRANG_TIERS[i][1]);
  }
  ctx.closePath();
}

export function drawBangkokPrangHorizon(
  ctx: CanvasRenderingContext2D,
  S: StageBox,
  alpha: number,
  insideLens: boolean,
  isMobile: boolean
): void {
  ctx.save();
  const yHorizon = S.top + S.height * (isMobile ? 0.245 : 0.25);
  const mainH = isMobile ? 68 : 114;

  // 1. Seamless Nocturnal Chao Phraya Radial Twilight Glow behind Wat Arun (ZERO hard vertical seam at S.left!)
  const centerPrangX = S.left + S.width * (isMobile ? 0.76 : 0.79);
  const glowR = Math.max(S.width * 0.58, mainH * 3.4);
  const glowCx = centerPrangX - S.width * 0.12;
  const glowCy = yHorizon - mainH * 0.18;
  // Squash the glow vertically so it fades to zero above the chart instead of stopping at a box edge.
  const glowKy = Math.max(0.15, Math.min(1, (yHorizon + mainH * 0.9 - glowCy) / glowR));
  const skyGlow = ctx.createRadialGradient(0, 0, mainH * 0.15, 0, 0, glowR);
  skyGlow.addColorStop(0, `rgba(255, 198, 72, ${(0.20 * alpha).toFixed(3)})`);
  skyGlow.addColorStop(0.42, `rgba(82, 126, 224, ${(0.14 * alpha).toFixed(3)})`);
  skyGlow.addColorStop(0.85, `rgba(42, 76, 156, ${(0.04 * alpha).toFixed(3)})`);
  skyGlow.addColorStop(1, 'rgba(0, 32, 91, 0)');
  ctx.save();
  ctx.translate(glowCx, glowCy);
  ctx.scale(1, glowKy);
  ctx.fillStyle = skyGlow;
  ctx.fillRect(-glowR, -glowR, glowR * 2, glowR * 2);
  ctx.restore();

  // Chao Phraya river datum line
  const riverX0 = isMobile ? S.left + 14 : S.left + S.width * 0.35;
  const riverX1 = S.left + S.width - (isMobile ? 14 : 40);
  const riverRule = ctx.createLinearGradient(riverX0, yHorizon, riverX1, yHorizon);
  riverRule.addColorStop(0, 'rgba(255, 212, 96, 0)');
  riverRule.addColorStop(0.18, `rgba(255, 212, 96, ${(0.22 * alpha).toFixed(3)})`);
  riverRule.addColorStop(0.78, `rgba(255, 212, 96, ${(0.30 * alpha).toFixed(3)})`);
  riverRule.addColorStop(1, 'rgba(255, 212, 96, 0)');
  ctx.strokeStyle = riverRule;
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  ctx.moveTo(riverX0, yHorizon);
  ctx.lineTo(riverX1, yHorizon);
  ctx.stroke();

  // Wat Arun Quincunx (Central Phra Prang + symmetric flanking corner satellite Prangs)
  const prangs = [
    { x: centerPrangX, h: mainH, primary: true },
    { x: centerPrangX - mainH * 0.45, h: mainH * 0.49, primary: false },
    { x: centerPrangX + mainH * 0.45, h: mainH * 0.49, primary: false },
  ];

  for (const pr of prangs) {
    traceThaiPrang(ctx, pr.x, yHorizon, pr.h);
    if (insideLens) {
      ctx.fillStyle = `rgba(255, 214, 72, ${(0.24 * alpha).toFixed(3)})`;
      ctx.fill();
      ctx.strokeStyle = `rgba(255, 220, 0, ${(0.72 * alpha).toFixed(3)})`;
      ctx.lineWidth = 0.95;
      ctx.stroke();
    } else {
      ctx.fillStyle = pr.primary
        ? `rgba(255, 206, 78, ${(0.28 * alpha).toFixed(3)})`
        : `rgba(215, 180, 92, ${(0.19 * alpha).toFixed(3)})`;
      ctx.fill();
      ctx.strokeStyle = pr.primary
        ? `rgba(255, 220, 96, ${(0.34 * alpha).toFixed(3)})`
        : `rgba(255, 210, 88, ${(0.20 * alpha).toFixed(3)})`;
      ctx.lineWidth = 0.75;
      ctx.stroke();
    }

    // Crowning Trishula (3-pronged trident spire of Indra/Shiva atop each Thai Prang)
    const tipY = yHorizon - pr.h * 0.96;
    const tridH = pr.h * 0.09;
    const tridW = pr.h * 0.035;
    ctx.strokeStyle = insideLens
      ? `rgba(255, 220, 0, ${(0.78 * alpha).toFixed(3)})`
      : `rgba(255, 214, 92, ${(0.44 * alpha).toFixed(3)})`;
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(pr.x, tipY + 2);
    ctx.lineTo(pr.x, tipY - tridH);
    ctx.moveTo(pr.x - tridW, tipY - tridH * 0.75);
    ctx.lineTo(pr.x - tridW, tipY - tridH * 0.35);
    ctx.lineTo(pr.x + tridW, tipY - tridH * 0.35);
    ctx.lineTo(pr.x + tridW, tipY - tridH * 0.75);
    ctx.stroke();
  }

  // Distant Thai ubosot multi-tiered gable roof with upturned chofah sky-finials on the opposite bank
  const uboX = S.left + S.width * (isMobile ? 0.24 : 0.50);
  const uboW = mainH * 0.64;
  const uboH = mainH * 0.36;
  ctx.fillStyle = `rgba(182, 204, 248, ${(0.16 * alpha).toFixed(3)})`;
  ctx.beginPath();
  ctx.moveTo(uboX - uboW * 0.46, yHorizon);
  ctx.lineTo(uboX - uboW * 0.46, yHorizon - uboH * 0.45);
  ctx.lineTo(uboX - uboW * 0.56, yHorizon - uboH * 0.45);
  ctx.quadraticCurveTo(uboX - uboW * 0.18, yHorizon - uboH * 0.72, uboX, yHorizon - uboH * 1.12);
  ctx.quadraticCurveTo(uboX + uboW * 0.18, yHorizon - uboH * 0.72, uboX + uboW * 0.56, yHorizon - uboH * 0.45);
  ctx.lineTo(uboX + uboW * 0.46, yHorizon - uboH * 0.45);
  ctx.lineTo(uboX + uboW * 0.46, yHorizon);
  ctx.closePath();
  ctx.fill();

  // Chao Phraya nocturnal golden water reflection under Wat Arun
  ctx.fillStyle = `rgba(255, 208, 72, ${(0.24 * alpha).toFixed(3)})`;
  for (let r = 0; r < 5; r++) {
    const rw = mainH * (0.50 - r * 0.085);
    ctx.fillRect(centerPrangX - rw * 0.5, yHorizon + 4 + r * 4.5, rw, 1.35);
  }

  ctx.restore();
}
