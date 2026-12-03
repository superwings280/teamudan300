import type { NocRequestRecord, PortalConfig } from "../types/portal";

export function downloadDigitalNocCertificatePng(record: NocRequestRecord, config: PortalConfig): void {
  const canvas = document.createElement("canvas");
  canvas.width = 1400;
  canvas.height = 960;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  // Luxury Parchment Background
  const grad = ctx.createLinearGradient(0, 0, 1400, 960);
  grad.addColorStop(0, "#FFFDF7");
  grad.addColorStop(1, "#F5EDD8");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1400, 960);

  // Subtle Radial Center Warmth
  const rad = ctx.createRadialGradient(700, 480, 60, 700, 480, 520);
  rad.addColorStop(0, "rgba(245, 158, 11, 0.08)");
  rad.addColorStop(1, "rgba(245, 158, 11, 0)");
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, 1400, 960);

  // Outer & Inner Ornamental Gold Borders
  ctx.strokeStyle = "#B45309";
  ctx.lineWidth = 10;
  ctx.strokeRect(36, 36, 1328, 888);

  ctx.strokeStyle = "#D97706";
  ctx.lineWidth = 2.5;
  ctx.strokeRect(56, 56, 1288, 848);

  // Corner Accent Squares
  const corners: [number, number][] = [
    [56, 56],
    [1326, 56],
    [56, 886],
    [1326, 886],
  ];
  ctx.fillStyle = "#B45309";
  for (const [cx, cy] of corners) {
    ctx.fillRect(cx - 4, cy - 4, 22, 22);
  }

  // Agency Heading
  const agencyName = (record.agency_name || config.AGENCY_NAME || "TEAM UDAN").toUpperCase();
  const agencyId = record.agency_id || config.AGENCY_ID || "2931185";

  ctx.textAlign = "center";
  ctx.fillStyle = "#0F172A";
  ctx.font = "800 44px Outfit, sans-serif";
  ctx.fillText(agencyName, 700, 136);

  ctx.fillStyle = "#475569";
  ctx.font = "600 19px Plus Jakarta Sans, sans-serif";
  ctx.fillText(`OFFICIAL POPPO LIVE CREATOR AGENCY  ·  AGENCY ID: ${agencyId}`, 700, 174);

  // Divider line
  ctx.strokeStyle = "rgba(180, 83, 9, 0.28)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(220, 198);
  ctx.lineTo(1180, 198);
  ctx.stroke();

  // Certificate Title
  ctx.fillStyle = "#B45309";
  ctx.font = "800 38px Outfit, sans-serif";
  ctx.fillText("OFFICIAL LEAVE & NO OBJECTION CERTIFICATE", 700, 254);

  // Certificate Number Plate
  ctx.fillStyle = "#0F172A";
  ctx.fillRect(450, 276, 500, 44);
  ctx.fillStyle = "#FDE68A";
  ctx.font = "700 20px JetBrains Mono, monospace";
  ctx.fillText(`CERT NO: ${record.certificate_no || "UDAN-NOC-VERIFIED"}`, 700, 305);

  // Formal Certification Prose
  ctx.fillStyle = "#334155";
  ctx.font = "500 21px Plus Jakarta Sans, sans-serif";
  ctx.fillText(
    "This is to formally certify that the undermentioned Live Creator has fulfilled all agency exit",
    700,
    372
  );
  ctx.fillText(
    "requirements under the Official Guaranteed Leave Policy and is granted FULL RELEASE WITH ZERO OBJECTION.",
    700,
    405
  );

  // Certified Creator Highlight Panel
  ctx.fillStyle = "rgba(180, 83, 9, 0.08)";
  ctx.fillRect(200, 444, 1000, 148);
  ctx.strokeStyle = "rgba(180, 83, 9, 0.35)";
  ctx.lineWidth = 2;
  ctx.strokeRect(200, 444, 1000, 148);

  ctx.fillStyle = "#92400E";
  ctx.font = "700 16px Plus Jakarta Sans, sans-serif";
  ctx.fillText("CERTIFIED LIVE CREATOR / HOST", 700, 480);

  ctx.fillStyle = "#0F172A";
  ctx.font = "800 46px Outfit, sans-serif";
  ctx.fillText(String(record.host_name || "").toUpperCase(), 700, 536);

  ctx.fillStyle = "#1E293B";
  ctx.font = "700 22px JetBrains Mono, monospace";
  ctx.fillText(`OFFICIAL HOST ID: ${record.host_id}`, 700, 574);

  // Structured Detail Grid (2x2)
  ctx.textAlign = "left";
  const details: [string, string][] = [
    ["STREAMING LEVEL TIER", record.level_range || ""],
    ["SETTLEMENT VERIFIED", `${record.fee_usd || ""} (Guaranteed Exit)`],
    ["REQUEST REFERENCE", record.request_id || ""],
    ["APPROVAL & ISSUE DATE", record.approved_at || ""],
  ];

  for (let i = 0; i < details.length; i++) {
    const x = i % 2 === 0 ? 200 : 730;
    const y = i < 2 ? 628 : 710;

    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(x, y, 470, 66);
    ctx.strokeStyle = "#CBD5E1";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x, y, 470, 66);

    ctx.fillStyle = "#64748B";
    ctx.font = "700 13px Plus Jakarta Sans, sans-serif";
    ctx.fillText(details[i][0], x + 18, y + 24);

    ctx.fillStyle = "#0F172A";
    ctx.font = "700 21px Outfit, sans-serif";
    ctx.fillText(details[i][1], x + 18, y + 52);
  }

  // Footer Verification Seal & Signatory
  ctx.fillStyle = "#065F46";
  ctx.fillRect(200, 818, 440, 52);
  ctx.fillStyle = "#ECFDF5";
  ctx.font = "700 17px Plus Jakarta Sans, sans-serif";
  ctx.fillText("OFFICIALLY APPROVED  ·  ZERO OBJECTION", 224, 850);

  ctx.textAlign = "right";
  ctx.fillStyle = "#0F172A";
  ctx.font = "800 23px Outfit, sans-serif";
  ctx.fillText(
    record.approved_by || config.CERT_SIGNATORY || "Authorized Director • Team Udan",
    1200,
    842
  );
  ctx.fillStyle = "#64748B";
  ctx.font = "500 15px Plus Jakarta Sans, sans-serif";
  ctx.fillText("Digitally Verified Official Leave Certificate", 1200, 868);

  const link = document.createElement("a");
  link.download = `TEAM-UDAN-NOC-${record.host_id || "Host"}.png`;
  link.href = canvas.toDataURL("image/png");
  link.click();
}
