import { jsPDF } from "jspdf";
import { BRAND_EMBLEM_IMAGE } from "../data/defaults";
import type { CreatorMonthlyRecord } from "../types/portal";

export interface StatementPdfOptions {
  agencyName: string;
  agencyId: string;
  hostId: string;
  hostName: string;
  periodLabel: string;
  records: CreatorMonthlyRecord[];
  logoUrl?: string;
}

// High-DPI A4 portrait canvas (~200 DPI for crisp print & mobile zoom)
const PAGE_W = 1654;
const PAGE_H = 2339;
const MARGIN = 72;

function parseNum(raw: string | number | undefined): number {
  if (typeof raw === "number") return Number.isFinite(raw) ? raw : 0;
  const n = Number(String(raw || "").replace(/[^0-9.-]/g, ""));
  return Number.isFinite(n) ? n : 0;
}

function formatIndian(val: number): string {
  return new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(
    Math.max(0, Math.round(val))
  );
}

function formatInr(val: number): string {
  return `₹${formatIndian(val)}`;
}

function formatCompact(val: number): string {
  if (val >= 10000000) return `${(val / 10000000).toFixed(2).replace(/\.00$/, "")}Cr`;
  if (val >= 100000) return `${(val / 100000).toFixed(1).replace(/\.0$/, "")}L`;
  if (val >= 1000) return `${(val / 1000).toFixed(1).replace(/\.0$/, "")}K`;
  return String(Math.round(val));
}

function truncateText(ctx: CanvasRenderingContext2D, text: string, maxW: number): string {
  if (ctx.measureText(text).width <= maxW) return text;
  let out = text;
  while (out.length > 2 && ctx.measureText(`${out}…`).width > maxW) {
    out = out.slice(0, -1);
  }
  return `${out}…`;
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function loadImageSafe(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    const timer = window.setTimeout(() => resolve(null), 2500);
    img.onload = () => {
      window.clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      resolve(null);
    };
    img.src = src;
  });
}

function drawCurvedStampText(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  cy: number,
  radius: number,
  startAngle: number,
  endAngle: number,
  invertBottom = false
) {
  const chars = Array.from(text);
  if (chars.length === 0) return;
  const step = chars.length > 1 ? (endAngle - startAngle) / (chars.length - 1) : 0;

  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  chars.forEach((ch, idx) => {
    const angle = invertBottom ? endAngle - idx * step : startAngle + idx * step;
    ctx.save();
    ctx.translate(cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius);
    ctx.rotate(angle + (invertBottom ? -Math.PI / 2 : Math.PI / 2));
    ctx.fillText(ch, 0, 0);
    ctx.restore();
  });
  ctx.restore();
}

/**
 * Draws a rich, authentic TEAM UDAN Official Circular Agency Seal / Muhar (मुहर)
 */
function drawOfficialAgencySeal(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  agencyName: string,
  agencyId: string
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((-11 * Math.PI) / 180);

  // Subtle ambient ink halo
  const halo = ctx.createRadialGradient(0, 0, radius * 0.25, 0, 0, radius * 1.12);
  halo.addColorStop(0, "rgba(159, 18, 57, 0.06)");
  halo.addColorStop(1, "rgba(159, 18, 57, 0)");
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 1.12, 0, Math.PI * 2);
  ctx.fill();

  const inkPrimary = "rgba(148, 16, 52, 0.88)";
  const inkGold = "rgba(180, 120, 32, 0.90)";

  // Outer serrated rosette ring
  const spikes = 48;
  ctx.beginPath();
  for (let i = 0; i <= spikes * 2; i++) {
    const a = (i * Math.PI) / spikes;
    const r = i % 2 === 0 ? radius : radius - 6;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.strokeStyle = inkPrimary;
  ctx.lineWidth = 3.2;
  ctx.stroke();

  // Secondary solid inner border
  ctx.beginPath();
  ctx.arc(0, 0, radius - 13, 0, Math.PI * 2);
  ctx.strokeStyle = inkPrimary;
  ctx.lineWidth = 4.5;
  ctx.stroke();

  // Inner delicate gold ring
  ctx.beginPath();
  ctx.arc(0, 0, radius - 21, 0, Math.PI * 2);
  ctx.strokeStyle = inkGold;
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // Inner circle separating arched text from core
  ctx.beginPath();
  ctx.arc(0, 0, radius - 54, 0, Math.PI * 2);
  ctx.strokeStyle = inkPrimary;
  ctx.lineWidth = 2.6;
  ctx.stroke();

  // Arched Top Text
  ctx.fillStyle = inkPrimary;
  ctx.font = "900 18px 'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif";
  drawCurvedStampText(
    ctx,
    `★ ${agencyName.toUpperCase()} OFFICIAL AGENCY ★`,
    0,
    0,
    radius - 37,
    -Math.PI * 0.88,
    -Math.PI * 0.12,
    false
  );

  // Arched Bottom Text
  ctx.font = "800 16px 'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif";
  drawCurvedStampText(
    ctx,
    `POPPO ID : ${agencyId} • VERIFIED`,
    0,
    0,
    radius - 36,
    Math.PI * 0.14,
    Math.PI * 0.86,
    true
  );

  // Center double banner box ("VERIFIED / MUHAR")
  const boxW = radius * 1.48;
  const boxH = 44;
  ctx.fillStyle = "rgba(255, 251, 245, 0.92)";
  roundRectPath(ctx, -boxW / 2, -boxH / 2, boxW, boxH, 8);
  ctx.fill();
  ctx.strokeStyle = inkPrimary;
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.strokeStyle = inkGold;
  ctx.lineWidth = 1.2;
  roundRectPath(ctx, -boxW / 2 + 4, -boxH / 2 + 4, boxW - 8, boxH - 8, 5);
  ctx.stroke();

  ctx.fillStyle = inkPrimary;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "900 22px 'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif";
  ctx.fillText("OFFICIAL VERIFIED", 0, 1);

  // Crown stars above & below center ribbon
  ctx.fillStyle = inkGold;
  ctx.font = "900 18px Arial, sans-serif";
  ctx.fillText("★  ★  ★", 0, -40);
  ctx.fillStyle = inkPrimary;
  ctx.font = "800 13px 'Plus Jakarta Sans', Arial, sans-serif";
  ctx.fillText("AUTHORIZED SEAL", 0, 40);

  ctx.restore();
}

/**
 * Draws subtle diagonal security watermark & page parchment border frame
 */
function drawPageBackdropAndWatermark(
  ctx: CanvasRenderingContext2D,
  agencyName: string,
  agencyId: string,
  pageNumber: number,
  totalPages: number,
  statementRef: string
) {
  // Warm luxury ivory parchment gradient
  const bg = ctx.createLinearGradient(0, 0, PAGE_W, PAGE_H);
  bg.addColorStop(0, "#FFFDF9");
  bg.addColorStop(0.55, "#FCF7EE");
  bg.addColorStop(1, "#F7EFE0");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, PAGE_W, PAGE_H);

  // Soft ambient architectural corner glow
  const glow1 = ctx.createRadialGradient(PAGE_W * 0.85, 240, 40, PAGE_W * 0.85, 240, 620);
  glow1.addColorStop(0, "rgba(200, 146, 62, 0.11)");
  glow1.addColorStop(1, "rgba(200, 146, 62, 0)");
  ctx.fillStyle = glow1;
  ctx.fillRect(0, 0, PAGE_W, PAGE_H);

  const glow2 = ctx.createRadialGradient(220, PAGE_H - 360, 40, 220, PAGE_H - 360, 580);
  glow2.addColorStop(0, "rgba(159, 18, 57, 0.06)");
  glow2.addColorStop(1, "rgba(159, 18, 57, 0)");
  ctx.fillStyle = glow2;
  ctx.fillRect(0, 0, PAGE_W, PAGE_H);

  // Diagonal tiled security watermark
  ctx.save();
  ctx.translate(PAGE_W / 2, PAGE_H / 2);
  ctx.rotate((-32 * Math.PI) / 180);
  ctx.font = "900 34px 'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif";
  ctx.fillStyle = "rgba(159, 18, 57, 0.042)";
  ctx.textAlign = "center";
  const wmLine = `${agencyName.toUpperCase()}  •  OFFICIAL VERIFIED STATEMENT  •  ID ${agencyId}`;
  for (let row = -1200; row <= 1200; row += 235) {
    for (let col = -1200; col <= 1200; col += 960) {
      ctx.fillText(wmLine, col + ((row / 235) % 2 === 0 ? 0 : 420), row);
    }
  }
  ctx.restore();

  // Large centered subtle crest watermark behind main content
  ctx.save();
  ctx.translate(PAGE_W / 2, PAGE_H * 0.54);
  ctx.strokeStyle = "rgba(180, 132, 54, 0.075)";
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(0, 0, 310, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 274, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = "rgba(180, 132, 54, 0.065)";
  ctx.font = "900 84px 'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(agencyName.toUpperCase(), 0, -24);
  ctx.font = "800 34px 'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif";
  ctx.fillText(`OFFICIAL RECORD · ${agencyId}`, 0, 44);
  ctx.restore();

  // Official double certificate border frame
  ctx.strokeStyle = "#7E1330";
  ctx.lineWidth = 4;
  roundRectPath(ctx, 32, 32, PAGE_W - 64, PAGE_H - 64, 24);
  ctx.stroke();

  ctx.strokeStyle = "#C8923E";
  ctx.lineWidth = 1.8;
  roundRectPath(ctx, 44, 44, PAGE_W - 88, PAGE_H - 88, 18);
  ctx.stroke();

  // Corner decorative gold brackets
  const corners = [
    [54, 54, 1, 1],
    [PAGE_W - 54, 54, -1, 1],
    [54, PAGE_H - 54, 1, -1],
    [PAGE_W - 54, PAGE_H - 54, -1, -1],
  ] as const;
  ctx.strokeStyle = "#C8923E";
  ctx.lineWidth = 4;
  for (const [cx, cy, dx, dy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx, cy + dy * 36);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + dx * 36, cy);
    ctx.stroke();
  }

  // Official Footer Bar on every page
  const footerY = PAGE_H - 96;
  ctx.strokeStyle = "rgba(180, 132, 54, 0.35)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(MARGIN, footerY - 18);
  ctx.lineTo(PAGE_W - MARGIN, footerY - 18);
  ctx.stroke();

  ctx.fillStyle = "#6B5E53";
  ctx.font = "700 18px 'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText(
    `© 2026 ${agencyName.toUpperCase()} · Official Poppo Live Creator Agency (ID: ${agencyId}) · Ref: ${statementRef}`,
    MARGIN,
    footerY + 8
  );

  ctx.textAlign = "right";
  ctx.fillStyle = "#7E1330";
  ctx.font = "800 18px 'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif";
  ctx.fillText(`Page ${pageNumber} of ${totalPages}`, PAGE_W - MARGIN, footerY + 8);
}

/**
 * Draws the 3D beveled metallic executive header plate
 */
function draw3DHeaderPlate(
  ctx: CanvasRenderingContext2D,
  agencyName: string,
  agencyId: string,
  periodLabel: string,
  statementRef: string,
  issuedDate: string,
  logoImg: HTMLImageElement | null
) {
  const x = MARGIN;
  const y = 78;
  const w = PAGE_W - MARGIN * 2;
  const h = 236;

  // 3D Ambient Shadow
  ctx.save();
  ctx.shadowColor = "rgba(54, 14, 28, 0.32)";
  ctx.shadowBlur = 32;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 18;
  ctx.fillStyle = "#20131C";
  roundRectPath(ctx, x, y, w, h, 24);
  ctx.fill();
  ctx.restore();

  // 3D Bottom Gold Extrusion Rim
  ctx.fillStyle = "#9C691F";
  roundRectPath(ctx, x, y + 8, w, h, 24);
  ctx.fill();

  // Main Deep Royal Burgundy-Obsidian Metallic Face
  const plateGrad = ctx.createLinearGradient(x, y, x + w, y + h);
  plateGrad.addColorStop(0, "#1D1322");
  plateGrad.addColorStop(0.45, "#5A122B");
  plateGrad.addColorStop(0.85, "#2A1525");
  plateGrad.addColorStop(1, "#1A121D");
  ctx.fillStyle = plateGrad;
  roundRectPath(ctx, x, y, w, h, 24);
  ctx.fill();

  // Glossy Top Specular Sheen
  const sheen = ctx.createLinearGradient(x, y, x, y + h * 0.55);
  sheen.addColorStop(0, "rgba(255, 245, 224, 0.16)");
  sheen.addColorStop(1, "rgba(255, 245, 224, 0)");
  ctx.fillStyle = sheen;
  roundRectPath(ctx, x + 2, y + 2, w - 4, h * 0.55, 22);
  ctx.fill();

  // Gold Rim Border
  ctx.strokeStyle = "#E2B257";
  ctx.lineWidth = 2.5;
  roundRectPath(ctx, x, y, w, h, 24);
  ctx.stroke();

  // Brand Emblem Medallion (left)
  const medX = x + 94;
  const medY = y + h / 2;
  const medR = 60;

  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.45)";
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 6;
  ctx.beginPath();
  ctx.arc(medX, medY, medR + 5, 0, Math.PI * 2);
  const rimGrad = ctx.createLinearGradient(medX - medR, medY - medR, medX + medR, medY + medR);
  rimGrad.addColorStop(0, "#FFF1C1");
  rimGrad.addColorStop(0.5, "#C8923E");
  rimGrad.addColorStop(1, "#8A5915");
  ctx.fillStyle = rimGrad;
  ctx.fill();
  ctx.restore();

  if (logoImg) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(medX, medY, medR, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(logoImg, medX - medR, medY - medR, medR * 2, medR * 2);
    ctx.restore();
  } else {
    ctx.beginPath();
    ctx.arc(medX, medY, medR, 0, Math.PI * 2);
    ctx.fillStyle = "#881337";
    ctx.fill();
    ctx.fillStyle = "#FEF3C7";
    ctx.font = "900 44px 'Plus Jakarta Sans', Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("TU", medX, medY + 2);
  }

  // Title Block
  const tx = x + 182;
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#FDE68A";
  ctx.font = "800 18px 'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif";
  ctx.fillText("OFFICIAL CREATOR EARNING STATEMENT  •  3D VERIFIED REPORT", tx, y + 66);

  // Embossed Gold-White Brand Name
  const nameGrad = ctx.createLinearGradient(tx, y + 84, tx, y + 148);
  nameGrad.addColorStop(0, "#FFFFFF");
  nameGrad.addColorStop(0.55, "#FDE68A");
  nameGrad.addColorStop(1, "#D69E3B");
  ctx.fillStyle = nameGrad;
  ctx.font = "900 54px 'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif";
  ctx.fillText(agencyName.toUpperCase(), tx, y + 134);

  ctx.fillStyle = "rgba(255, 248, 236, 0.88)";
  ctx.font = "600 22px 'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif";
  ctx.fillText(`Poppo Live Verified Agency Partner   |   Agency ID: ${agencyId}`, tx, y + 178);

  // Right Embossed Metadata Card
  const metaW = 430;
  const metaH = 166;
  const metaX = x + w - metaW - 30;
  const metaY = y + (h - metaH) / 2;

  ctx.fillStyle = "rgba(15, 10, 18, 0.56)";
  roundRectPath(ctx, metaX, metaY, metaW, metaH, 16);
  ctx.fill();
  ctx.strokeStyle = "rgba(226, 178, 87, 0.55)";
  ctx.lineWidth = 1.6;
  ctx.stroke();

  const metaRows = [
    ["STATEMENT NO", statementRef],
    ["STATEMENT PERIOD", periodLabel],
    ["ISSUED ON", issuedDate],
  ];
  metaRows.forEach(([lbl, val], idx) => {
    const ry = metaY + 34 + idx * 48;
    ctx.fillStyle = "rgba(253, 230, 138, 0.78)";
    ctx.font = "800 14px 'Plus Jakarta Sans', Arial, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(lbl, metaX + 20, ry);

    ctx.fillStyle = "#FFFFFF";
    ctx.font = "800 20px 'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif";
    ctx.fillText(truncateText(ctx, val, metaW - 40), metaX + 20, ry + 23);
  });
}

/**
 * Draws a single 3D elevated executive KPI card with extruded bottom bevel & top sheen
 */
function draw3DKpiCard(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  options: {
    label: string;
    value: string;
    sub: string;
    accentColor: string;
    rimColor: string;
    tintBgTop: string;
    tintBgBottom: string;
    valueColor: string;
  }
) {
  // Ground shadow
  ctx.save();
  ctx.shadowColor = "rgba(62, 34, 18, 0.16)";
  ctx.shadowBlur = 22;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 14;
  ctx.fillStyle = options.rimColor;
  roundRectPath(ctx, x, y + 7, w, h, 18);
  ctx.fill();
  ctx.restore();

  // 3D Bottom Thickness Rim
  ctx.fillStyle = options.rimColor;
  roundRectPath(ctx, x, y + 7, w, h, 18);
  ctx.fill();

  // Main Card Face
  const grad = ctx.createLinearGradient(x, y, x, y + h);
  grad.addColorStop(0, options.tintBgTop);
  grad.addColorStop(1, options.tintBgBottom);
  ctx.fillStyle = grad;
  roundRectPath(ctx, x, y, w, h, 18);
  ctx.fill();

  // Top Accent Bar
  ctx.fillStyle = options.accentColor;
  roundRectPath(ctx, x + 18, y + 14, 56, 6, 3);
  ctx.fill();

  // Border Highlight
  ctx.strokeStyle = "rgba(200, 146, 62, 0.45)";
  ctx.lineWidth = 1.6;
  roundRectPath(ctx, x, y, w, h, 18);
  ctx.stroke();

  // Text Content
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#6F5F50";
  ctx.font = "800 17px 'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif";
  ctx.fillText(options.label.toUpperCase(), x + 20, y + 48);

  ctx.fillStyle = options.valueColor;
  ctx.font = "900 34px 'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif";
  ctx.fillText(truncateText(ctx, options.value, w - 40), x + 20, y + 100);

  ctx.fillStyle = "#7D6C5E";
  ctx.font = "700 17px 'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif";
  ctx.fillText(truncateText(ctx, options.sub, w - 40), x + 20, y + 134);
}

/**
 * Draws a true 3D Extruded Isometric Bar Chart mapping monthly INR or revenue breakdown
 */
function draw3DEarningsChart(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  records: CreatorMonthlyRecord[]
) {
  // Stage outer 3D recessed frame
  ctx.save();
  ctx.shadowColor = "rgba(56, 32, 16, 0.12)";
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 12;
  ctx.fillStyle = "#FFFFFF";
  roundRectPath(ctx, x, y, w, h, 22);
  ctx.fill();
  ctx.restore();

  const stageGrad = ctx.createLinearGradient(x, y, x, y + h);
  stageGrad.addColorStop(0, "#FFFFFF");
  stageGrad.addColorStop(1, "#FAF3E7");
  ctx.fillStyle = stageGrad;
  roundRectPath(ctx, x, y, w, h, 22);
  ctx.fill();

  ctx.strokeStyle = "#E1CEB4";
  ctx.lineWidth = 2;
  roundRectPath(ctx, x, y, w, h, 22);
  ctx.stroke();

  const isMultiMonth = records.length > 1;
  const chartTitle = isMultiMonth
    ? "3D MONTHLY EARNING PERFORMANCE MAP (INR)"
    : `3D REVENUE BREAKDOWN MAP — ${(records[0]?.month || records[0]?.tabName || "MONTH").toUpperCase()}`;

  // Section Header
  ctx.textAlign = "left";
  ctx.fillStyle = "#7E1330";
  ctx.font = "900 22px 'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif";
  ctx.fillText(chartTitle, x + 28, y + 44);

  ctx.textAlign = "right";
  ctx.fillStyle = "#8C6726";
  ctx.font = "800 16px 'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif";
  ctx.fillText(
    isMultiMonth ? "Isometric Monthly Comparison" : "Points Composition (Gifts / Game / Rewards)",
    x + w - 28,
    y + 44
  );

  // Build bars dataset
  interface BarDatum {
    label: string;
    value: number;
    displayVal: string;
    frontTop: string;
    frontBot: string;
    sideColor: string;
    roofColor: string;
  }

  let bars: BarDatum[] = [];
  if (isMultiMonth) {
    // Show up to 9 most recent months in chronological/order sequence
    const slice = records.slice(0, 9).reverse();
    const palettes = [
      ["#9F1239", "#690C26", "#4D081B", "#E14D71"],
      ["#0F766E", "#0B524D", "#073B37", "#2DB7A8"],
      ["#C8923E", "#92621A", "#6D4811", "#F2C776"],
      ["#6D28D9", "#4C1D95", "#36126E", "#A78BFA"],
    ];
    bars = slice.map((rec, i) => {
      const p = palettes[i % palettes.length];
      const val = Math.max(0, rec.inrNumeric || parseNum(rec.totalINREarned));
      const rawLabel = (rec.month || rec.tabName || `M${i + 1}`).replace(/\s+20(\d{2})/, " '$1");
      return {
        label: rawLabel,
        value: val,
        displayVal: `₹${formatCompact(val)}`,
        frontTop: p[0],
        frontBot: p[1],
        sideColor: p[2],
        roofColor: p[3],
      };
    });
  } else {
    const rec = records[0];
    const gifts = parseNum(rec?.totalGiftReceived);
    const game = parseNum(rec?.totalGameTipsGuardian);
    const reward = parseNum(rec?.totalPlatformReward);
    const totalPts = Math.max(parseNum(rec?.totalReceivedPoints), gifts + game + reward);
    bars = [
      {
        label: "Live Gifts",
        value: gifts,
        displayVal: `${formatCompact(gifts)} Pts`,
        frontTop: "#BE123C",
        frontBot: "#881337",
        sideColor: "#5E0B24",
        roofColor: "#FB7185",
      },
      {
        label: "Game + Guardian",
        value: game,
        displayVal: `${formatCompact(game)} Pts`,
        frontTop: "#7C3AED",
        frontBot: "#5B21B6",
        sideColor: "#3D157C",
        roofColor: "#C4B5FD",
      },
      {
        label: "Platform Reward",
        value: reward,
        displayVal: `${formatCompact(reward)} Pts`,
        frontTop: "#D97706",
        frontBot: "#9A4E04",
        sideColor: "#6E3602",
        roofColor: "#FCD34D",
      },
      {
        label: "Total Points",
        value: totalPts,
        displayVal: `${formatCompact(totalPts)} Pts`,
        frontTop: "#0F766E",
        frontBot: "#115E59",
        sideColor: "#093B38",
        roofColor: "#5EEAD4",
      },
    ];
  }

  const maxVal = Math.max(1, ...bars.map((b) => b.value));

  // Plot area
  const plotL = x + 106;
  const plotR = x + w - 46;
  const plotT = y + 92;
  const plotB = y + h - 74;
  const plotW = plotR - plotL;
  const plotH = plotB - plotT;

  // 3D Isometric Floor Plane
  ctx.fillStyle = "rgba(200, 146, 62, 0.10)";
  ctx.beginPath();
  ctx.moveTo(plotL, plotB);
  ctx.lineTo(plotL + 22, plotB - 18);
  ctx.lineTo(plotR + 14, plotB - 18);
  ctx.lineTo(plotR - 8, plotB);
  ctx.closePath();
  ctx.fill();

  // Horizontal Guide Gridlines + Y-axis labels
  const steps = 4;
  for (let i = 0; i <= steps; i++) {
    const ratio = i / steps;
    const gy = plotB - ratio * plotH;
    ctx.strokeStyle = i === 0 ? "#B89A74" : "rgba(184, 154, 116, 0.28)";
    ctx.lineWidth = i === 0 ? 2 : 1.2;
    ctx.beginPath();
    ctx.moveTo(plotL, gy);
    ctx.lineTo(plotR, gy);
    ctx.stroke();

    const tickVal = maxVal * ratio;
    ctx.fillStyle = "#7A6A5B";
    ctx.font = "700 15px 'Plus Jakarta Sans', Arial, sans-serif";
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    const tickTxt = isMultiMonth ? `₹${formatCompact(tickVal)}` : formatCompact(tickVal);
    ctx.fillText(tickTxt, plotL - 14, gy);
  }

  // Draw True 3D Extruded Columns
  const depthX = 20;
  const depthY = 14;
  const slotW = plotW / Math.max(1, bars.length);
  const barW = Math.min(118, Math.max(46, slotW * 0.54));

  bars.forEach((b, idx) => {
    const centerX = plotL + slotW * idx + slotW / 2;
    const bx = centerX - barW / 2 - depthX / 2;
    const barH = Math.max(14, (b.value / maxVal) * (plotH - 32));
    const by = plotB - barH;

    // Soft cast shadow on 3D floor
    ctx.fillStyle = "rgba(38, 22, 14, 0.14)";
    ctx.beginPath();
    ctx.moveTo(bx + 6, plotB);
    ctx.lineTo(bx + barW + depthX + 12, plotB - depthY + 4);
    ctx.lineTo(bx + barW + depthX + 20, plotB + 6);
    ctx.lineTo(bx + 14, plotB + 6);
    ctx.closePath();
    ctx.fill();

    // 1) Right 3D Extruded Face
    ctx.fillStyle = b.sideColor;
    ctx.beginPath();
    ctx.moveTo(bx + barW, by);
    ctx.lineTo(bx + barW + depthX, by - depthY);
    ctx.lineTo(bx + barW + depthX, plotB - depthY);
    ctx.lineTo(bx + barW, plotB);
    ctx.closePath();
    ctx.fill();

    // 2) Top 3D Roof Face
    ctx.fillStyle = b.roofColor;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(bx + depthX, by - depthY);
    ctx.lineTo(bx + barW + depthX, by - depthY);
    ctx.lineTo(bx + barW, by);
    ctx.closePath();
    ctx.fill();

    // 3) Front Shaded Metallic Face
    const faceGrad = ctx.createLinearGradient(bx, by, bx, plotB);
    faceGrad.addColorStop(0, b.frontTop);
    faceGrad.addColorStop(1, b.frontBot);
    ctx.fillStyle = faceGrad;
    ctx.fillRect(bx, by, barW, barH);

    // Subtle Left Specular Edge Highlight on Front Face
    ctx.fillStyle = "rgba(255, 255, 255, 0.22)";
    ctx.fillRect(bx, by, 5, barH);

    // Floating Value Callout Pill above Roof
    const labelY = by - depthY - 14;
    ctx.font = "900 16px 'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif";
    const valW = ctx.measureText(b.displayVal).width + 18;
    const pillX = bx + barW / 2 + depthX / 2 - valW / 2;

    ctx.fillStyle = "#1E1622";
    roundRectPath(ctx, pillX, labelY - 22, valW, 28, 7);
    ctx.fill();

    ctx.fillStyle = "#FDE68A";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(b.displayVal, pillX + valW / 2, labelY - 8);

    // X-axis Month / Category Label
    ctx.fillStyle = "#2E241E";
    ctx.font = "800 16px 'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillText(truncateText(ctx, b.label, slotW - 10), centerX, plotB + 16);
  });
}

/**
 * Draws the official verification & signatory footer with circular TEAM UDAN Muhar
 */
function drawOfficialVerificationFooter(
  ctx: CanvasRenderingContext2D,
  y: number,
  agencyName: string,
  agencyId: string,
  statementRef: string,
  issuedDate: string
) {
  const x = MARGIN;
  const w = PAGE_W - MARGIN * 2;
  const h = 285;

  // Elevated Certificate Verification Box
  ctx.save();
  ctx.shadowColor = "rgba(56, 32, 16, 0.10)";
  ctx.shadowBlur = 20;
  ctx.shadowOffsetY = 8;
  ctx.fillStyle = "#FFFFFF";
  roundRectPath(ctx, x, y, w, h, 22);
  ctx.fill();
  ctx.restore();

  const boxGrad = ctx.createLinearGradient(x, y, x + w, y + h);
  boxGrad.addColorStop(0, "#FFFDF9");
  boxGrad.addColorStop(1, "#F8EFE0");
  ctx.fillStyle = boxGrad;
  roundRectPath(ctx, x, y, w, h, 22);
  ctx.fill();
  ctx.strokeStyle = "#D4B07A";
  ctx.lineWidth = 2;
  ctx.stroke();

  // Left Verification Details
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#0F766E";
  ctx.font = "900 18px 'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif";
  ctx.fillText("✓  DIGITALLY VERIFIED OFFICIAL EARNING RECORD", x + 32, y + 52);

  ctx.fillStyle = "#3E332B";
  ctx.font = "600 18px 'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif";
  ctx.fillText(
    `This official statement is generated directly from verified ${agencyName} creator records.`,
    x + 32,
    y + 92
  );
  ctx.fillText(
    `For any audit query or confirmation, contact Agency Owner on WhatsApp or Poppo ID ${agencyId}.`,
    x + 32,
    y + 122
  );

  // Reference Chip
  ctx.fillStyle = "#1E1622";
  roundRectPath(ctx, x + 32, y + 150, 480, 46, 10);
  ctx.fill();
  ctx.fillStyle = "#FDE68A";
  ctx.font = "800 17px 'Plus Jakarta Sans', monospace";
  ctx.fillText(`REF: ${statementRef}  •  ISSUED: ${issuedDate}`, x + 50, y + 179);

  ctx.fillStyle = "#7D6C5E";
  ctx.font = "600 15px 'Plus Jakarta Sans', Arial, sans-serif";
  ctx.fillText(
    "Confidential document — unauthorized alteration renders this statement invalid.",
    x + 32,
    y + 234
  );

  // Center-Right Official TEAM UDAN Circular Muhar / Stamp
  drawOfficialAgencySeal(ctx, x + w - 470, y + h / 2, 118, agencyName, agencyId);

  // Far-Right Authorized Signatory Block
  const sigCenterX = x + w - 175;
  ctx.save();
  // Stylized executive signature flourish vector
  ctx.strokeStyle = "#1E1630";
  ctx.lineWidth = 3.2;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(sigCenterX - 96, y + 126);
  ctx.bezierCurveTo(sigCenterX - 68, y + 66, sigCenterX - 38, y + 72, sigCenterX - 34, y + 118);
  ctx.bezierCurveTo(sigCenterX - 24, y + 92, sigCenterX + 8, y + 88, sigCenterX + 18, y + 116);
  ctx.bezierCurveTo(sigCenterX + 36, y + 96, sigCenterX + 68, y + 92, sigCenterX + 94, y + 112);
  ctx.stroke();

  // Signature underline sweep
  ctx.strokeStyle = "#C8923E";
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(sigCenterX - 105, y + 140);
  ctx.quadraticCurveTo(sigCenterX, y + 132, sigCenterX + 108, y + 138);
  ctx.stroke();
  ctx.restore();

  ctx.textAlign = "center";
  ctx.fillStyle = "#1D151B";
  ctx.font = "900 20px 'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif";
  ctx.fillText("Authorized Director", sigCenterX, y + 178);

  ctx.fillStyle = "#7E1330";
  ctx.font = "800 17px 'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif";
  ctx.fillText(`${agencyName.toUpperCase()}`, sigCenterX, y + 206);

  ctx.fillStyle = "#6F5F50";
  ctx.font = "700 15px 'Plus Jakarta Sans', Arial, sans-serif";
  ctx.fillText(`Poppo Agency ID: ${agencyId}`, sigCenterX, y + 232);
}

/**
 * Draws the official tabular monthly statement ledger
 */
function drawLedgerTable(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  rows: CreatorMonthlyRecord[],
  includeGrandTotal: boolean,
  grandTotals: {
    totalInr: number;
    totalPoints: number;
    totalGifts: number;
    totalGame: number;
    totalReward: number;
    totalMonths: number;
  },
  titleText: string
): number {
  const headerH = 54;
  const rowH = 56;
  const totalRowH = includeGrandTotal ? 62 : 0;
  const titleBarH = 44;
  const fullH = titleBarH + headerH + rows.length * rowH + totalRowH + 14;

  // Outer Card Shadow
  ctx.save();
  ctx.shadowColor = "rgba(56, 32, 16, 0.11)";
  ctx.shadowBlur = 22;
  ctx.shadowOffsetY = 10;
  ctx.fillStyle = "#FFFFFF";
  roundRectPath(ctx, x, y, w, fullH, 20);
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = "#FFFFFF";
  roundRectPath(ctx, x, y, w, fullH, 20);
  ctx.fill();
  ctx.strokeStyle = "#E1CEB4";
  ctx.lineWidth = 2;
  ctx.stroke();

  // Table Title Strip
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#1F171E";
  ctx.font = "900 21px 'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif";
  ctx.fillText(titleText, x + 24, y + 32);

  // Column layout (total width = PAGE_W - 144 = 1510)
  const cols = [
    { key: "month", label: "MONTH", width: 225, align: "left" as const },
    { key: "duration", label: "LIVE TIME", width: 175, align: "center" as const },
    { key: "gifts", label: "GIFT RECEIVED", width: 220, align: "right" as const },
    { key: "game", label: "GAME + GUARDIAN", width: 225, align: "right" as const },
    { key: "reward", label: "PLATFORM REWARD", width: 225, align: "right" as const },
    { key: "points", label: "TOTAL POINTS", width: 225, align: "right" as const },
    { key: "inr", label: "INR EARNED", width: w - 1295, align: "right" as const },
  ];

  // Header Gradient Bar
  const hy = y + titleBarH;
  const hdrGrad = ctx.createLinearGradient(x, hy, x + w, hy);
  hdrGrad.addColorStop(0, "#6E102B");
  hdrGrad.addColorStop(0.55, "#9F1239");
  hdrGrad.addColorStop(1, "#5A1228");
  ctx.fillStyle = hdrGrad;
  ctx.fillRect(x + 2, hy, w - 4, headerH);

  // Gold hairline under header
  ctx.fillStyle = "#E2B257";
  ctx.fillRect(x + 2, hy + headerH - 3, w - 4, 3);

  ctx.fillStyle = "#FFF9ED";
  ctx.font = "800 16px 'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif";
  ctx.textBaseline = "middle";
  let curX = x;
  cols.forEach((col) => {
    ctx.textAlign = col.align;
    const textX =
      col.align === "left"
        ? curX + 22
        : col.align === "center"
          ? curX + col.width / 2
          : curX + col.width - 18;
    ctx.fillText(col.label, textX, hy + headerH / 2);
    curX += col.width;
  });

  // Data Rows
  rows.forEach((rec, idx) => {
    const ry = hy + headerH + idx * rowH;
    ctx.fillStyle = idx % 2 === 0 ? "#FFFFFF" : "#FCF6EC";
    ctx.fillRect(x + 2, ry, w - 4, rowH);

    // Subtle row divider
    ctx.strokeStyle = "#EFE2CF";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(x + 14, ry + rowH);
    ctx.lineTo(x + w - 14, ry + rowH);
    ctx.stroke();

    const vals = [
      rec.month || rec.tabName || "Monthly Record",
      rec.totalLiveDuration || "0:00:00",
      formatIndian(parseNum(rec.totalGiftReceived)),
      formatIndian(parseNum(rec.totalGameTipsGuardian)),
      formatIndian(parseNum(rec.totalPlatformReward)),
      formatIndian(parseNum(rec.totalReceivedPoints)),
      rec.totalINREarned || formatInr(rec.inrNumeric),
    ];

    let rx = x;
    cols.forEach((col, cIdx) => {
      ctx.textAlign = col.align;
      const textX =
        col.align === "left"
          ? rx + 22
          : col.align === "center"
            ? rx + col.width / 2
            : rx + col.width - 18;

      if (cIdx === 0) {
        ctx.fillStyle = "#1E1622";
        ctx.font = "800 18px 'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif";
      } else if (cIdx === cols.length - 1) {
        ctx.fillStyle = "#047857";
        ctx.font = "900 20px 'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif";
      } else if (cIdx === cols.length - 2) {
        ctx.fillStyle = "#7E1330";
        ctx.font = "800 18px 'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif";
      } else {
        ctx.fillStyle = "#3F352E";
        ctx.font = "700 18px 'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif";
      }

      ctx.fillText(truncateText(ctx, vals[cIdx], col.width - 28), textX, ry + rowH / 2);
      rx += col.width;
    });
  });

  // Grand Total Summary Row
  if (includeGrandTotal) {
    const ty = hy + headerH + rows.length * rowH;
    const totGrad = ctx.createLinearGradient(x, ty, x + w, ty);
    totGrad.addColorStop(0, "#1E1522");
    totGrad.addColorStop(1, "#3B1525");
    ctx.fillStyle = totGrad;
    ctx.fillRect(x + 2, ty, w - 4, totalRowH);

    const totVals = [
      `GRAND TOTAL (${grandTotals.totalMonths} ${grandTotals.totalMonths === 1 ? "MONTH" : "MONTHS"})`,
      "—",
      formatIndian(grandTotals.totalGifts),
      formatIndian(grandTotals.totalGame),
      formatIndian(grandTotals.totalReward),
      formatIndian(grandTotals.totalPoints),
      formatInr(grandTotals.totalInr),
    ];

    let tx = x;
    cols.forEach((col, cIdx) => {
      ctx.textAlign = col.align;
      const textX =
        col.align === "left"
          ? tx + 22
          : col.align === "center"
            ? tx + col.width / 2
            : tx + col.width - 18;
      ctx.fillStyle = cIdx === cols.length - 1 ? "#6EE7B7" : "#FDE68A";
      ctx.font =
        cIdx === cols.length - 1
          ? "900 22px 'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif"
          : "800 17px 'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif";
      ctx.fillText(truncateText(ctx, totVals[cIdx], col.width - 26), textX, ty + totalRowH / 2);
      tx += col.width;
    });
  }

  return y + fullH;
}

/**
 * Generates and downloads an official 3D-mapped multi-page A4 PDF statement
 * featuring TEAM UDAN Official Circular Seal (Muhar) & Diagonal Security Watermark.
 */
export async function downloadOfficialStatementPdf(options: StatementPdfOptions): Promise<string> {
  const {
    agencyName = "TEAM UDAN",
    agencyId = "2931185",
    hostId,
    hostName,
    periodLabel,
    records,
    logoUrl = BRAND_EMBLEM_IMAGE,
  } = options;

  if (!records || records.length === 0) {
    throw new Error("No monthly records available to export.");
  }

  const logoImg = await loadImageSafe(logoUrl);

  // Compute accurate grand totals across all included records
  const grandTotals = records.reduce(
    (acc, rec) => {
      acc.totalInr += rec.inrNumeric || parseNum(rec.totalINREarned);
      acc.totalPoints += rec.pointsNumeric || parseNum(rec.totalReceivedPoints);
      acc.totalGifts += parseNum(rec.totalGiftReceived);
      acc.totalGame += parseNum(rec.totalGameTipsGuardian);
      acc.totalReward += parseNum(rec.totalPlatformReward);
      return acc;
    },
    {
      totalInr: 0,
      totalPoints: 0,
      totalGifts: 0,
      totalGame: 0,
      totalReward: 0,
      totalMonths: records.length,
    }
  );

  const now = new Date();
  const issuedDate = now.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
  const stampHash = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(
    now.getDate()
  ).padStart(2, "0")}-${String(hostId).slice(-4).padStart(4, "0")}`;
  const statementRef = `UDAN-STMT-${stampHash}`;

  // Paginate rows cleanly: Page 1 holds up to 9 rows cleanly with KPI + 3D Chart + Verification Seal;
  // If > 9 rows, Page 1 takes 11 rows and remaining rows continue on Page 2+ with the Official Seal at the bottom.
  const pageChunks: CreatorMonthlyRecord[][] = [];
  if (records.length <= 9) {
    pageChunks.push(records);
  } else {
    pageChunks.push(records.slice(0, 11));
    for (let i = 11; i < records.length; i += 22) {
      pageChunks.push(records.slice(i, i + 22));
    }
  }

  const totalPages = pageChunks.length;
  const pdf = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
    compress: true,
  });

  const canvas = document.createElement("canvas");
  canvas.width = PAGE_W;
  canvas.height = PAGE_H;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Canvas context unavailable for PDF rendering.");
  }

  for (let pIdx = 0; pIdx < totalPages; pIdx++) {
    const isFirstPage = pIdx === 0;
    const isLastPage = pIdx === totalPages - 1;
    const chunk = pageChunks[pIdx];

    ctx.clearRect(0, 0, PAGE_W, PAGE_H);
    drawPageBackdropAndWatermark(ctx, agencyName, agencyId, pIdx + 1, totalPages, statementRef);

    if (isFirstPage) {
      // 1) 3D Metallic Executive Header Plate
      draw3DHeaderPlate(
        ctx,
        agencyName,
        agencyId,
        periodLabel,
        statementRef,
        issuedDate,
        logoImg
      );

      // 2) 4 Floating 3D Executive KPI Cards
      const kpiY = 346;
      const kpiGap = 22;
      const kpiW = (PAGE_W - MARGIN * 2 - kpiGap * 3) / 4;
      const kpiH = 158;

      draw3DKpiCard(ctx, MARGIN, kpiY, kpiW, kpiH, {
        label: "Verified Creator",
        value: hostName || "Verified Host",
        sub: `Poppo Host ID: ${hostId}`,
        accentColor: "#9F1239",
        rimColor: "#D5BFA0",
        tintBgTop: "#FFFFFF",
        tintBgBottom: "#FAF3E8",
        valueColor: "#1D151B",
      });

      draw3DKpiCard(ctx, MARGIN + (kpiW + kpiGap) * 1, kpiY, kpiW, kpiH, {
        label: "Total INR Earned",
        value: formatInr(grandTotals.totalInr),
        sub: "Verified Statement Payout",
        accentColor: "#059669",
        rimColor: "#9ACFB9",
        tintBgTop: "#F4FBF7",
        tintBgBottom: "#E3F5EC",
        valueColor: "#047857",
      });

      draw3DKpiCard(ctx, MARGIN + (kpiW + kpiGap) * 2, kpiY, kpiW, kpiH, {
        label: "Total Points",
        value: `${formatIndian(grandTotals.totalPoints)}`,
        sub: "Gifts + Game + Platform Rewards",
        accentColor: "#C8923E",
        rimColor: "#D8BA85",
        tintBgTop: "#FFFDF7",
        tintBgBottom: "#F9EED9",
        valueColor: "#7E1330",
      });

      draw3DKpiCard(ctx, MARGIN + (kpiW + kpiGap) * 3, kpiY, kpiW, kpiH, {
        label: "Statement Scope",
        value:
          records.length === 1
            ? records[0].month || records[0].tabName || "1 Month"
            : `${records.length} Months`,
        sub:
          records.length === 1
            ? `Live Time: ${records[0].totalLiveDuration || "0:00:00"}`
            : "Verified Monthly Archive",
        accentColor: "#0F766E",
        rimColor: "#A6CBC7",
        tintBgTop: "#F6FCFB",
        tintBgBottom: "#E6F4F2",
        valueColor: "#0F514C",
      });

      // 3) True 3D Extruded Bar Chart Mapping
      draw3DEarningsChart(ctx, MARGIN, 536, PAGE_W - MARGIN * 2, 430, records);

      // 4) Official Monthly Statement Ledger Table
      const tableEndY = drawLedgerTable(
        ctx,
        MARGIN,
        998,
        PAGE_W - MARGIN * 2,
        chunk,
        isLastPage,
        grandTotals,
        "OFFICIAL VERIFIED EARNING LEDGER"
      );

      // 5) Official Seal (Muhar) & Authorized Signatory Block (if single page)
      if (isLastPage) {
        const sealY = Math.max(tableEndY + 34, PAGE_H - 420);
        drawOfficialVerificationFooter(ctx, sealY, agencyName, agencyId, statementRef, issuedDate);
      }
    } else {
      // Continuation page compact header bar
      ctx.fillStyle = "#5A122B";
      roundRectPath(ctx, MARGIN, 78, PAGE_W - MARGIN * 2, 86, 16);
      ctx.fill();
      ctx.strokeStyle = "#E2B257";
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#FDE68A";
      ctx.font = "900 26px 'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif";
      ctx.fillText(
        `${agencyName.toUpperCase()}  •  OFFICIAL EARNING STATEMENT (CONTINUED)`,
        MARGIN + 28,
        121
      );

      ctx.textAlign = "right";
      ctx.fillStyle = "#FFFFFF";
      ctx.font = "700 20px 'Plus Jakarta Sans', Arial, sans-serif";
      ctx.fillText(`Host: ${hostName} (ID: ${hostId})`, PAGE_W - MARGIN - 28, 121);

      const tableEndY = drawLedgerTable(
        ctx,
        MARGIN,
        196,
        PAGE_W - MARGIN * 2,
        chunk,
        isLastPage,
        grandTotals,
        `MONTHLY EARNING LEDGER (PAGE ${pIdx + 1} OF ${totalPages})`
      );

      if (isLastPage) {
        const sealY = Math.max(tableEndY + 40, PAGE_H - 420);
        drawOfficialVerificationFooter(ctx, sealY, agencyName, agencyId, statementRef, issuedDate);
      }
    }

    const imgData = canvas.toDataURL("image/jpeg", 0.94);
    if (pIdx > 0) pdf.addPage("a4", "portrait");
    pdf.addImage(imgData, "JPEG", 0, 0, 210, 297, undefined, "FAST");
  }

  const safePeriod = periodLabel
    .replace(/[^a-zA-Z0-9]+/g, "_")
    .replace(/^_|_$/g, "")
    .slice(0, 28);
  const filename = `${agencyName.replace(/\s+/g, "_")}_Official_Statement_${hostId}_${safePeriod || "Records"}.pdf`;
  pdf.save(filename);
  return filename;
}
