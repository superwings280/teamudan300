/**
 * ============================================================
 * TEAM UDAN | UNIFIED 10-TAB PRIMARY GOOGLE SHEET API (Code.gs)
 * Linked Sheet ID: 19mfLAsrqVW5WBbGveG3W4ctYUpdJUL2JNiKWgYGb9SI
 *
 * Manages ALL 10 primary data tabs automatically (20-second bidirectional server sync):
 *   1. PortalSettings       (Admin portal branding, links & live Slot economy rewards)
 *   2. NocPolicy            (Guaranteed NOC Exit Tiers & USD Fees)
 *   3. NocRequests          (NOC Applications, Approval Status & Digital Certificates)
 *   4. SlotProfiles         (Permanent Player Profiles + Phone - edit Fun Credits/Poppo Coins,
 *                            type custom Player Name or REMOVE, type REMOVE in DP Avatar to reset DP)
 *   5. SlotRankingHistory   (Daily 12:00 AM IST auto-refreshing Leaderboard logs)
 *   6. SlotDailyTop3Archive (Permanent 12:00 AM IST Daily Top 3 Winners Archive -
 *                            auto-saved as PENDING; change Payout Status to PAID to credit Coins!)
 *   7. SlotRedemptions      (Poppo Coin Payouts - mark PAID here to auto-deduct Coins!)
 *   8. CreatorFeedback      (Creator Feedback & Voice Box)
 *   9. PartyUsers           (Live Party Room Google Accounts, Unique Team Party IDs, Country,
 *                            DOB/Age, 3D Level/XP, Ban/Suspension, Comment Mute & Blacklist -
 *                            Two-way synced! Edit Country, XP, Ban [6h/12h/24h/7d/PERMANENT/UNBAN]
 *                            or Comment Mute [1h/6h/12h/24h/PERMANENT/UNMUTE] directly here!)
 *  10. PartyRooms           (Live & Recent Royal Crown Party Rooms - edit Title/Notice/Theme
 *                            or change Status from ACTIVE to CLOSED to end a room remotely!)
 *
 * ONE-TIME 30-SECOND SETUP:
 * 1. Open your Google Sheet -> Extensions -> Apps Script
 * 2. Delete any default code, paste this ENTIRE file into Code.gs, and click Save
 * 3. Click Deploy -> Manage Deployments -> Edit (or New Deployment) -> Web App
 *    - Execute as: Me
 *    - Who has access: Anyone
 * 4. Authorize when prompted & copy the Web App URL (ends with /exec)
 * 5. Paste the Web App URL into TEAM UDAN Admin Panel -> 3D Slot / Live Party Rooms
 *    -> Your server immediately starts two-way syncing all 10 tabs every 20 seconds 24/7!
 * ============================================================
 */

var LINKED_SPREADSHEET_ID = "19mfLAsrqVW5WBbGveG3W4ctYUpdJUL2JNiKWgYGb9SI";

var SETTINGS_SHEET_NAME = "PortalSettings";
var NOC_POLICY_SHEET_NAME = "NocPolicy";
var NOC_REQUESTS_SHEET_NAME = "NocRequests";
var SLOT_PROFILES_SHEET_NAME = "SlotProfiles";
var SLOT_RANKINGS_SHEET_NAME = "SlotRankingHistory";
var SLOT_DAILY_TOP3_SHEET_NAME = "SlotDailyTop3Archive";
var SLOT_REDEMPTIONS_SHEET_NAME = "SlotRedemptions";
var FEEDBACK_SHEET_NAME = "CreatorFeedback";
var PARTY_USERS_SHEET_NAME = "PartyUsers";
var PARTY_ROOMS_SHEET_NAME = "PartyRooms";
var PARTY_MESSAGES_SHEET_NAME = "PartyMessages";
var AGENCY_APPLICATIONS_SHEET_NAME = "AgencyApplications";

var SETTINGS_HEADERS = ["Key", "Value", "Updated At ISO"];

var NOC_POLICY_HEADERS = [
  "Tier ID",
  "Level Range",
  "Fee USD",
  "Guarantee (EN)",
  "Guarantee (HI)",
  "Guarantee (Hinglish)",
  "Active"
];

var NOC_REQUEST_HEADERS = [
  "Request ID",
  "Submitted At",
  "Host ID",
  "Host Name",
  "Level Range",
  "Fee USD",
  "Contact",
  "Reason",
  "Payment Ref",
  "Status",
  "Certificate No",
  "Approved At",
  "Approved By",
  "Admin Note"
];

var SLOT_PROFILE_HEADERS = [
  "Poppo ID",
  "Player Name",
  "Phone Number",
  "DP Avatar",
  "Fun Credits",
  "Poppo Coins",
  "Total Spins",
  "Total Won Credits",
  "Biggest Win",
  "Last Daily Claim ISO",
  "Created At ISO",
  "Updated At ISO",
  "PIN Hash"
];

var SLOT_RANKING_HEADERS = [
  "Entry ID",
  "Created At ISO",
  "IST Date",
  "Poppo ID",
  "Player Name",
  "Score Delta",
  "Win Credits",
  "Bet Credits",
  "Win Tier"
];

var SLOT_DAILY_TOP3_HEADERS = [
  "Archive ID",
  "IST Date",
  "Rank",
  "Poppo ID",
  "Player Name",
  "Phone Number",
  "Final Fun Credits",
  "Best Win Today",
  "Prize Poppo Coins",
  "Payout Status",
  "Archived At ISO",
  "Paid At ISO",
  "Admin Note"
];

var SLOT_REDEMPTION_HEADERS = [
  "Redemption ID",
  "Requested At",
  "Player Poppo ID",
  "Player Name",
  "Target Poppo ID",
  "Poppo Coins",
  "Status",
  "Processed At",
  "Admin Note"
];

var FEEDBACK_HEADERS = [
  "Feedback ID",
  "Submitted At",
  "Category",
  "Rating (1-5)",
  "Host ID",
  "Host Name",
  "Anonymous",
  "Message",
  "Status",
  "Admin Note"
];

var PARTY_USERS_HEADERS = [
  "Team Party ID",
  "Google UID",
  "Email",
  "Display Name",
  "Gender",
  "DOB (YYYY-MM-DD)",
  "Age",
  "Country",
  "DP Avatar",
  "Bio",
  "XP",
  "Level",
  "Watch Mins",
  "Shares Count",
  "Profile Completed",
  "Ban Status / Until",
  "Ban Reason",
  "Comment Mute Until",
  "Mute Reason",
  "Blacklist IDs",
  "Created At ISO",
  "Updated At ISO",
  "Followers IDs",
  "Following IDs",
  "Live Mins",
  "Daily Share Key",
  "Daily Share Count",
  "Equipped Frame",
  "Equipped Badge",
  "Privacy Accepted"
];

var PARTY_ROOMS_HEADERS = [
  "Room ID",
  "Title",
  "Notice",
  "Host Party ID",
  "Host Name",
  "Locked (PIN)",
  "Theme",
  "Status",
  "Muted Users JSON",
  "Created At ISO",
  "Updated At ISO"
];

var PARTY_MESSAGES_HEADERS = [
  "Message ID",
  "Conversation ID",
  "From Party ID",
  "To Party ID",
  "Text",
  "Created At ISO",
  "Read"
];

var AGENCY_APPLICATION_HEADERS = [
  "Application ID",
  "Submitted At",
  "Agency Name",
  "WhatsApp Number",
  "Number Of Host",
  "Recipient Email",
  "Mail Status",
  "Status",
  "Admin Note"
];

function setupAllTeamUdanSheets() {
  var s0 = getOrCreateSettingsSheet_();
  var s1 = getOrCreateNocPolicySheet_();
  var s2 = getOrCreateNocRequestsSheet_();
  var s3 = getOrCreateSlotProfilesSheet_();
  var s4 = getOrCreateSlotRankingsSheet_();
  var s5 = getOrCreateSlotDailyTop3Sheet_();
  var s6 = getOrCreateSlotRedemptionsSheet_();
  var s7 = getOrCreateFeedbackSheet_();
  var s8 = getOrCreatePartyUsersSheet_();
  var s9 = getOrCreatePartyRoomsSheet_();
  var s10 = getOrCreatePartyMessagesSheet_();
  var s11 = getOrCreateAgencyApplicationsSheet_();
  return {
    success: true,
    sheets: [
      s0.getName(),
      s1.getName(),
      s2.getName(),
      s3.getName(),
      s4.getName(),
      s5.getName(),
      s6.getName(),
      s7.getName(),
      s8.getName(),
      s9.getName(),
      s10.getName(),
      s11.getName()
    ]
  };
}

function onOpen() {
  try {
    SpreadsheetApp.getUi()
      .createMenu("TEAM UDAN Control")
      .addItem("Setup All 10 Primary Tabs", "setupAllTeamUdanSheets")
      .addItem("Refresh Daily 12 AM IST Rankings Now", "pruneOldSlotRankingHistory")
      .addItem("Enable 12:00 AM IST Daily Auto-Refresh", "setupDailyRetentionTrigger")
      .addToUi();
  } catch (err) {
    // Safe no-op when executed outside active Spreadsheet UI context
  }
}

function getTargetSpreadsheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss && LINKED_SPREADSHEET_ID) {
    ss = SpreadsheetApp.openById(LINKED_SPREADSHEET_ID);
  }
  if (!ss) {
    throw new Error("Could not open linked Google Sheet. Please check LINKED_SPREADSHEET_ID.");
  }
  return ss;
}

function getOrCreateSheet_(name, headers, bgHex, fgHex) {
  var ss = getTargetSpreadsheet_();
  var sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
  }
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(headers);
    var headerRange = sheet.getRange(1, 1, 1, headers.length);
    headerRange
      .setFontWeight("bold")
      .setBackground(bgHex || "#F7EFE3")
      .setFontColor(fgHex || "#7A1E36");
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function getOrCreateSettingsSheet_() {
  return getOrCreateSheet_(SETTINGS_SHEET_NAME, SETTINGS_HEADERS, "#EDE9FE", "#4C1D95");
}

function getOrCreateNocPolicySheet_() {
  return getOrCreateSheet_(NOC_POLICY_SHEET_NAME, NOC_POLICY_HEADERS, "#FEF3C7", "#78350F");
}

function getOrCreateNocRequestsSheet_() {
  return getOrCreateSheet_(NOC_REQUESTS_SHEET_NAME, NOC_REQUEST_HEADERS, "#DBEAFE", "#1E3A8A");
}

function getOrCreateSlotProfilesSheet_() {
  var sheet = getOrCreateSheet_(SLOT_PROFILES_SHEET_NAME, SLOT_PROFILE_HEADERS, "#FAF2E4", "#6B4E16");
  // Auto-upgrade legacy 12-column SlotProfiles sheet to include column 13 ("PIN Hash")
  if (sheet.getLastRow() >= 1 && sheet.getLastColumn() < SLOT_PROFILE_HEADERS.length) {
    var headerCell = sheet.getRange(1, SLOT_PROFILE_HEADERS.length);
    headerCell
      .setValue("PIN Hash")
      .setFontWeight("bold")
      .setBackground("#FAF2E4")
      .setFontColor("#6B4E16");
  }
  return sheet;
}

function getOrCreateSlotRankingsSheet_() {
  return getOrCreateSheet_(SLOT_RANKINGS_SHEET_NAME, SLOT_RANKING_HEADERS, "#E6F4F3", "#0F514C");
}

function getOrCreateSlotDailyTop3Sheet_() {
  return getOrCreateSheet_(SLOT_DAILY_TOP3_SHEET_NAME, SLOT_DAILY_TOP3_HEADERS, "#FEF3C7", "#78350F");
}

function getOrCreateSlotRedemptionsSheet_() {
  return getOrCreateSheet_(SLOT_REDEMPTIONS_SHEET_NAME, SLOT_REDEMPTION_HEADERS, "#ECFDF5", "#065F46");
}

function getOrCreateFeedbackSheet_() {
  return getOrCreateSheet_(FEEDBACK_SHEET_NAME, FEEDBACK_HEADERS, "#F9ECEE", "#7A1E36");
}

function getOrCreatePartyUsersSheet_() {
  var sheet = getOrCreateSheet_(PARTY_USERS_SHEET_NAME, PARTY_USERS_HEADERS, "#FDF2DC", "#7A183B");
  if (sheet.getLastRow() >= 1 && sheet.getLastColumn() < PARTY_USERS_HEADERS.length) {
    sheet.getRange(1, 1, 1, PARTY_USERS_HEADERS.length)
      .setValues([PARTY_USERS_HEADERS])
      .setFontWeight("bold")
      .setBackground("#FDF2DC")
      .setFontColor("#7A183B");
  }
  return sheet;
}

function getOrCreatePartyRoomsSheet_() {
  var sheet = getOrCreateSheet_(PARTY_ROOMS_SHEET_NAME, PARTY_ROOMS_HEADERS, "#F3E8FF", "#581C87");
  if (sheet.getLastRow() >= 1 && sheet.getLastColumn() < PARTY_ROOMS_HEADERS.length) {
    sheet.getRange(1, 1, 1, PARTY_ROOMS_HEADERS.length)
      .setValues([PARTY_ROOMS_HEADERS])
      .setFontWeight("bold")
      .setBackground("#F3E8FF")
      .setFontColor("#581C87");
  }
  return sheet;
}

function getOrCreatePartyMessagesSheet_() {
  var sheet = getOrCreateSheet_(PARTY_MESSAGES_SHEET_NAME, PARTY_MESSAGES_HEADERS, "#FCE7F3", "#831843");
  if (sheet.getLastRow() >= 1 && sheet.getLastColumn() < PARTY_MESSAGES_HEADERS.length) {
    sheet.getRange(1, 1, 1, PARTY_MESSAGES_HEADERS.length)
      .setValues([PARTY_MESSAGES_HEADERS])
      .setFontWeight("bold")
      .setBackground("#FCE7F3")
      .setFontColor("#831843");
  }
  return sheet;
}

function getOrCreateAgencyApplicationsSheet_() {
  return getOrCreateSheet_(
    AGENCY_APPLICATIONS_SHEET_NAME,
    AGENCY_APPLICATION_HEADERS,
    "#FEF3C7",
    "#78350F"
  );
}

function getTodayIstKey_() {
  return Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy-MM-dd");
}

/**
 * Normalizes a Sheet cell that may be a plain "yyyy-MM-dd" string OR a Date object
 * auto-converted by Google Sheets back into an exact "yyyy-MM-dd" IST date key.
 */
function normalizeIstDateCell_(val, fallbackIso) {
  if (val instanceof Date && !isNaN(val.getTime())) {
    return Utilities.formatDate(val, "Asia/Kolkata", "yyyy-MM-dd");
  }
  var s = String(val === undefined || val === null ? "" : val).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    return s;
  }
  if (s) {
    var parsed = new Date(s);
    if (!isNaN(parsed.getTime())) {
      return Utilities.formatDate(parsed, "Asia/Kolkata", "yyyy-MM-dd");
    }
  }
  if (fallbackIso) {
    var fb = fallbackIso instanceof Date ? fallbackIso : new Date(String(fallbackIso));
    if (!isNaN(fb.getTime())) {
      return Utilities.formatDate(fb, "Asia/Kolkata", "yyyy-MM-dd");
    }
  }
  return "";
}

function safeSheetCell_(value) {
  var str = String(value === undefined || value === null ? "" : value);
  if (/^[=+\-@\t\r]/.test(str)) {
    return "'" + str;
  }
  return str;
}

function jsonOut_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function replaceSheetRows_(sheet, headers, rows, plainTextCols) {
  sheet.clearContents();
  var allRows = [headers];
  for (var i = 0; i < rows.length; i++) {
    allRows.push(rows[i]);
  }
  // Force plain-text format on IST date / ID columns BEFORE setValues so Sheets never converts "2026-12-07" into a Date object
  if (plainTextCols && plainTextCols.length > 0 && allRows.length > 1) {
    for (var c = 0; c < plainTextCols.length; c++) {
      sheet.getRange(2, plainTextCols[c], allRows.length - 1, 1).setNumberFormat("@");
    }
  }
  sheet.getRange(1, 1, allRows.length, headers.length).setValues(allRows);
  sheet.setFrozenRows(1);
}

/**
 * Daily 12:00 AM IST Refresh Policy for SlotRankingHistory ONLY.
 * SlotProfiles (including Phone Numbers), SlotDailyTop3Archive, and NocRequests remain saved permanently.
 */
function pruneOldSlotRankingHistory(targetIstDayKey) {
  var todayIst = normalizeIstDateCell_(targetIstDayKey) || getTodayIstKey_();
  var sheet = getOrCreateSlotRankingsSheet_();
  var data = sheet.getDataRange().getValues();
  var deleted = 0;

  for (var i = data.length - 1; i >= 1; i--) {
    var rowIstKey = normalizeIstDateCell_(data[i][2], data[i][1]);
    if (rowIstKey && rowIstKey !== todayIst) {
      sheet.deleteRow(i + 1);
      deleted++;
    }
  }
  return { success: true, pruned: deleted, istDayKey: todayIst };
}

function setupDailyRetentionTrigger() {
  var triggers = ScriptApp.getProjectTriggers();
  for (var i = 0; i < triggers.length; i++) {
    if (triggers[i].getHandlerFunction() === "pruneOldSlotRankingHistory") {
      ScriptApp.deleteTrigger(triggers[i]);
    }
  }
  ScriptApp.newTrigger("pruneOldSlotRankingHistory")
    .timeBased()
    .inTimezone("Asia/Kolkata")
    .everyDays(1)
    .atHour(0)
    .create();
  return { success: true, message: "Daily 12:00 AM IST ranking refresh trigger installed." };
}

function readFullState_() {
  setupAllTeamUdanSheets();

  // 1. PortalSettings
  var settingsRows = getOrCreateSettingsSheet_().getDataRange().getValues();
  var settings = {};
  for (var s = 1; s < settingsRows.length; s++) {
    var k = String(settingsRows[s][0] || "").trim();
    if (!k) continue;
    settings[k] = String(settingsRows[s][1] === undefined || settingsRows[s][1] === null ? "" : settingsRows[s][1]);
  }

  // 2. NocPolicy
  var polRows = getOrCreateNocPolicySheet_().getDataRange().getValues();
  var nocPolicy = [];
  for (var p = 1; p < polRows.length; p++) {
    var pr = polRows[p];
    if (!pr[0]) continue;
    nocPolicy.push({
      tier_id: String(pr[0] || ""),
      level_range: String(pr[1] || ""),
      fee_usd: String(pr[2] || ""),
      guarantee_en: String(pr[3] || ""),
      guarantee_hi: String(pr[4] || ""),
      guarantee_hinglish: String(pr[5] || ""),
      active: String(pr[6] || "YES").toUpperCase() === "NO" ? "NO" : "YES"
    });
  }

  // 3. NocRequests
  var nocRows = getOrCreateNocRequestsSheet_().getDataRange().getValues();
  var nocRequests = [];
  for (var n = 1; n < nocRows.length; n++) {
    var nr = nocRows[n];
    if (!nr[0]) continue;
    nocRequests.push({
      request_id: String(nr[0] || ""),
      submitted_at: String(nr[1] || ""),
      host_id: String(nr[2] || ""),
      host_name: String(nr[3] || ""),
      level_range: String(nr[4] || ""),
      fee_usd: String(nr[5] || ""),
      contact: String(nr[6] || ""),
      reason: String(nr[7] || ""),
      payment_ref: String(nr[8] || ""),
      status: String(nr[9] || "PENDING").toUpperCase(),
      certificate_no: String(nr[10] || ""),
      approved_at: String(nr[11] || ""),
      approved_by: String(nr[12] || ""),
      admin_note: String(nr[13] || "")
    });
  }

  // 4. SlotProfiles
  var profRows = getOrCreateSlotProfilesSheet_().getDataRange().getValues();
  var profiles = [];
  for (var i = 1; i < profRows.length; i++) {
    var r = profRows[i];
    if (!r[0]) continue;
    profiles.push({
      poppoId: String(r[0] || ""),
      name: String(r[1] || ""),
      phone: String(r[2] || ""),
      dp: String(r[3] || "avatar:champagne-crown"),
      credits: Number(r[4] || 0),
      poppoCoins: Number(r[5] || 0),
      totalSpins: Number(r[6] || 0),
      totalWonCredits: Number(r[7] || 0),
      biggestWin: Number(r[8] || 0),
      lastDailyClaimIso: r[9] instanceof Date ? r[9].toISOString() : String(r[9] || ""),
      createdAtIso: r[10] instanceof Date ? r[10].toISOString() : String(r[10] || ""),
      updatedAtIso: r[11] instanceof Date ? r[11].toISOString() : String(r[11] || ""),
      pinHash: String(r[12] || "")
    });
  }

  // 5. SlotRankingHistory (return all rows with normalized yyyy-MM-dd IST date keys)
  var todayIst = getTodayIstKey_();
  var rnkRows = getOrCreateSlotRankingsSheet_().getDataRange().getValues();
  var rankingHistory = [];
  for (var j = 1; j < rnkRows.length; j++) {
    var rr = rnkRows[j];
    if (!rr[0]) continue;
    var rowIst = normalizeIstDateCell_(rr[2], rr[1]) || todayIst;
    rankingHistory.push({
      entryId: String(rr[0] || ""),
      createdAtIso: rr[1] instanceof Date ? rr[1].toISOString() : String(rr[1] || ""),
      istDayKey: rowIst,
      poppoId: String(rr[3] || ""),
      name: String(rr[4] || ""),
      scoreDelta: Number(rr[5] || 0),
      winCredits: Number(rr[6] || 0),
      betCredits: Number(rr[7] || 0),
      winTier: String(rr[8] || "NORMAL")
    });
  }

  // 6. SlotDailyTop3Archive (permanent daily Top 3 archive with normalized yyyy-MM-dd IST date keys)
  var archRows = getOrCreateSlotDailyTop3Sheet_().getDataRange().getValues();
  var dailyTop3Archive = [];
  for (var a = 1; a < archRows.length; a++) {
    var ar = archRows[a];
    if (!ar[0]) continue;
    dailyTop3Archive.push({
      archiveId: String(ar[0] || ""),
      istDayKey: normalizeIstDateCell_(ar[1], ar[10]),
      rank: Number(ar[2] || 1),
      poppoId: String(ar[3] || ""),
      name: String(ar[4] || ""),
      phone: String(ar[5] || ""),
      walletCredits: Number(ar[6] || 0),
      bestWinToday: Number(ar[7] || 0),
      rewardCoins: Number(ar[8] || 0),
      payoutStatus: String(ar[9] || "PENDING").toUpperCase(),
      archivedAtIso: ar[10] instanceof Date ? ar[10].toISOString() : String(ar[10] || ""),
      paidAtIso: ar[11] instanceof Date ? ar[11].toISOString() : String(ar[11] || ""),
      adminNote: String(ar[12] || "")
    });
  }

  // 7. SlotRedemptions
  var rdmRows = getOrCreateSlotRedemptionsSheet_().getDataRange().getValues();
  var redemptions = [];
  for (var m = 1; m < rdmRows.length; m++) {
    var rm = rdmRows[m];
    if (!rm[0]) continue;
    redemptions.push({
      redemptionId: String(rm[0] || ""),
      requestedAt: String(rm[1] || ""),
      poppoId: String(rm[2] || ""),
      playerName: String(rm[3] || ""),
      targetPoppoId: String(rm[4] || ""),
      coins: Number(rm[5] || 0),
      status: String(rm[6] || "PENDING").toUpperCase(),
      processedAt: String(rm[7] || ""),
      adminNote: String(rm[8] || "")
    });
  }

  // 8. CreatorFeedback
  var fbRows = getOrCreateFeedbackSheet_().getDataRange().getValues();
  var feedback = [];
  for (var f = 1; f < fbRows.length; f++) {
    var fr = fbRows[f];
    if (!fr[0]) continue;
    feedback.push({
      feedback_id: String(fr[0] || ""),
      submitted_at: String(fr[1] || ""),
      category: String(fr[2] || "SUGGESTION"),
      rating: Number(fr[3] || 5),
      host_id: String(fr[4] || ""),
      host_name: String(fr[5] || ""),
      anonymous: String(fr[6] || "").toUpperCase() === "YES",
      message: String(fr[7] || ""),
      status: String(fr[8] || "NEW").toUpperCase(),
      admin_note: String(fr[9] || "")
    });
  }

  // 9. PartyUsers (Live Party Room Google accounts, unique Team Party ID, moderation, social follow graph & baggage)
  var puRows = getOrCreatePartyUsersSheet_().getDataRange().getValues();
  var partyUsers = [];
  for (var pu = 1; pu < puRows.length; pu++) {
    var pru = puRows[pu];
    if (!pru[0]) continue;
    var dobStr = normalizeIstDateCell_(pru[5], "");
    var rawBl = String(pru[19] || "").trim();
    var blArr = rawBl
      ? rawBl.split(/[,\s]+/).map(function (x) { return String(x || "").trim(); }).filter(function (x) { return x.length > 0; })
      : [];
    var rawFollowers = String(pru[22] || "").trim();
    var followersArr = rawFollowers
      ? rawFollowers.split(/[,\s]+/).map(function (x) { return String(x || "").trim(); }).filter(function (x) { return x.length > 0; })
      : [];
    var rawFollowing = String(pru[23] || "").trim();
    var followingArr = rawFollowing
      ? rawFollowing.split(/[,\s]+/).map(function (x) { return String(x || "").trim(); }).filter(function (x) { return x.length > 0; })
      : [];
    partyUsers.push({
      partyId: String(pru[0] || "").trim(),
      googleUid: String(pru[1] || "").trim(),
      email: String(pru[2] || "").trim(),
      name: String(pru[3] || "").trim(),
      gender: String(pru[4] || "male").trim().toLowerCase(),
      dob: dobStr,
      country: String(pru[7] || "India").trim(),
      dp: String(pru[8] || "avatar:champagne-crown").trim(),
      bio: String(pru[9] || "").trim(),
      xp: Number(pru[10] || 0),
      level: Number(pru[11] || 1),
      watchMinutesTotal: Number(pru[12] || 0),
      sharesCount: Number(pru[13] || 0),
      profileCompleted: String(pru[14] || "NO").toUpperCase() === "YES",
      bannedUntilIso: pru[15] instanceof Date ? pru[15].toISOString() : String(pru[15] || "").trim(),
      banReason: String(pru[16] || "").trim(),
      globalCommentMutedUntilIso: pru[17] instanceof Date ? pru[17].toISOString() : String(pru[17] || "").trim(),
      globalMuteReason: String(pru[18] || "").trim(),
      blacklist: blArr,
      createdAtIso: pru[20] instanceof Date ? pru[20].toISOString() : String(pru[20] || "").trim(),
      updatedAtIso: pru[21] instanceof Date ? pru[21].toISOString() : String(pru[21] || "").trim(),
      followers: followersArr,
      following: followingArr,
      liveMinutesTotal: Number(pru[24] || 0),
      dailyShareDateKey: normalizeIstDateCell_(pru[25], ""),
      dailyShareCount: Number(pru[26] || 0),
      equippedFrameId: String(pru[27] || "").trim(),
      equippedEntryBadgeId: String(pru[28] || "").trim(),
      privacyAccepted: String(pru[29] || "NO").toUpperCase() === "YES"
    });
  }

  // 10. PartyRooms (Live & recent Royal Crown Party Rooms)
  var prmRows = getOrCreatePartyRoomsSheet_().getDataRange().getValues();
  var partyRooms = [];
  for (var prm = 1; prm < prmRows.length; prm++) {
    var rmr = prmRows[prm];
    if (!rmr[0]) continue;
    var parsedMutes = {};
    try {
      var rawM = String(rmr[8] || "").trim();
      if (rawM && rawM.indexOf("{") === 0) parsedMutes = JSON.parse(rawM);
    } catch (eMute) {
      parsedMutes = {};
    }
    var rawStatusText = String(rmr[7] === undefined || rmr[7] === null || rmr[7] === "" ? "ACTIVE" : rmr[7])
      .trim()
      .toUpperCase();
    partyRooms.push({
      roomId: String(rmr[0] || "").trim(),
      title: String(rmr[1] || "").trim(),
      notice: String(rmr[2] || "").trim(),
      hostPartyId: String(rmr[3] || "").trim(),
      hostName: String(rmr[4] || "").trim(),
      isLocked: String(rmr[5] || "NO").trim().toUpperCase() === "YES",
      theme: String(rmr[6] || "vanijya-crown").trim(),
      isActive:
        rawStatusText === "ACTIVE" ||
        rawStatusText === "LIVE" ||
        rawStatusText === "OPEN" ||
        rawStatusText === "YES",
      statusText: rawStatusText,
      mutedUsers: parsedMutes,
      createdAtIso: rmr[9] instanceof Date ? rmr[9].toISOString() : String(rmr[9] || "").trim(),
      updatedAtIso: rmr[10] instanceof Date ? rmr[10].toISOString() : String(rmr[10] || "").trim()
    });
  }

  // 11. PartyMessages (Persistent Direct Private Messages / Inbox)
  var pmRows = getOrCreatePartyMessagesSheet_().getDataRange().getValues();
  var partyMessages = [];
  for (var pmi = 1; pmi < pmRows.length; pmi++) {
    var pmr = pmRows[pmi];
    if (!pmr[0]) continue;
    partyMessages.push({
      id: String(pmr[0] || "").trim(),
      conversationId: String(pmr[1] || "").trim(),
      fromPartyId: String(pmr[2] || "").trim(),
      toPartyId: String(pmr[3] || "").trim(),
      text: String(pmr[4] || ""),
      createdAtIso: pmr[5] instanceof Date ? pmr[5].toISOString() : String(pmr[5] || "").trim(),
      read: String(pmr[6] || "NO").toUpperCase() === "YES"
    });
  }

  // 12. AgencyApplications (Advance Agency Partner Applications)
  var appRows = getOrCreateAgencyApplicationsSheet_().getDataRange().getValues();
  var agencyApplications = [];
  for (var api = 1; api < appRows.length; api++) {
    var apr = appRows[api];
    if (!apr[0]) continue;
    agencyApplications.push({
      application_id: String(apr[0] || "").trim(),
      submitted_at: String(apr[1] || "").trim(),
      agency_name: String(apr[2] || "").trim(),
      whatsapp_number: String(apr[3] || "").trim(),
      host_count: Number(apr[4] || 0),
      recipient_email: String(apr[5] || "").trim(),
      email_status: String(apr[6] || "PORTAL_ONLY").toUpperCase(),
      status: String(apr[7] || "NEW").toUpperCase(),
      admin_note: String(apr[8] || "").trim()
    });
  }

  return {
    success: true,
    istDayKey: todayIst,
    spreadsheetTitle: getTargetSpreadsheet_().getName(),
    settings: settings,
    nocPolicy: nocPolicy,
    nocRequests: nocRequests,
    profiles: profiles,
    rankingHistory: rankingHistory,
    dailyTop3Archive: dailyTop3Archive,
    redemptions: redemptions,
    feedback: feedback,
    partyUsers: partyUsers,
    partyRooms: partyRooms,
    partyMessages: partyMessages,
    agencyApplications: agencyApplications
  };
}

/**
 * GET API Endpoint
 * ?action=ping | getFullState | getFeedback
 */
function doGet(e) {
  try {
    var action = (e && e.parameter && e.parameter.action) ? String(e.parameter.action) : "getFullState";
    if (action === "ping") {
      var setup = setupAllTeamUdanSheets();
      return jsonOut_({
        success: true,
        spreadsheetTitle: getTargetSpreadsheet_().getName(),
        sheets: setup.sheets,
        message: "TEAM UDAN 10-Tab Primary Sheet API active (20s bidirectional sync ready)"
      });
    }
    if (action === "getFullState") {
      return jsonOut_(readFullState_());
    }
    if (action === "getFeedback") {
      var full = readFullState_();
      return jsonOut_({ success: true, feedback: full.feedback.reverse() });
    }
    return jsonOut_({ success: false, message: "Unknown GET action" });
  } catch (err) {
    return jsonOut_({ success: false, message: String(err) });
  }
}

/**
 * POST API Endpoint
 * Supports atomic syncFullState (all 10 tabs) + instant incremental upserts
 */
function doPost(e) {
  var lock = LockService.getScriptLock();
  var lockAcquired = false;
  try {
    var raw = e && e.postData && e.postData.contents ? e.postData.contents : "{}";
    var payload = JSON.parse(raw);
    var action = String(payload.action || "ping");

    if (action === "ping") {
      var setup = setupAllTeamUdanSheets();
      return jsonOut_({
        success: true,
        spreadsheetTitle: getTargetSpreadsheet_().getName(),
        sheets: setup.sheets,
        message: "Connected! All 10 tabs (PortalSettings, NocPolicy, NocRequests, SlotProfiles, SlotRankingHistory, SlotDailyTop3Archive, SlotRedemptions, CreatorFeedback, PartyUsers, PartyRooms) are ready."
      });
    }

    lockAcquired = lock.tryLock(15000);
    if (!lockAcquired) {
      return jsonOut_({ success: false, message: "Sheet busy — retry shortly." });
    }

    if (action === "syncFullState") {
      var nowIso = new Date().toISOString();
      var todayIst = String(payload.istDayKey || getTodayIstKey_());

      // 1. PortalSettings
      if (payload.settings && typeof payload.settings === "object") {
        var sRows = [];
        var keys = Object.keys(payload.settings);
        for (var sk = 0; sk < keys.length; sk++) {
          var key = keys[sk];
          sRows.push([safeSheetCell_(key), safeSheetCell_(payload.settings[key]), nowIso]);
        }
        replaceSheetRows_(getOrCreateSettingsSheet_(), SETTINGS_HEADERS, sRows);
      }

      // 2. NocPolicy
      if (Array.isArray(payload.nocPolicy)) {
        var npRows = [];
        for (var np = 0; np < payload.nocPolicy.length; np++) {
          var tier = payload.nocPolicy[np];
          npRows.push([
            safeSheetCell_(tier.tier_id),
            safeSheetCell_(tier.level_range),
            safeSheetCell_(tier.fee_usd),
            safeSheetCell_(tier.guarantee_en),
            safeSheetCell_(tier.guarantee_hi),
            safeSheetCell_(tier.guarantee_hinglish),
            safeSheetCell_(tier.active || "YES")
          ]);
        }
        replaceSheetRows_(getOrCreateNocPolicySheet_(), NOC_POLICY_HEADERS, npRows);
      }

      // 3. NocRequests (honor deletedNocIds tombstones)
      if (Array.isArray(payload.nocRequests)) {
        var deletedNocMap = {};
        if (Array.isArray(payload.deletedNocIds)) {
          for (var dni = 0; dni < payload.deletedNocIds.length; dni++) {
            var dnk = String(payload.deletedNocIds[dni] || "").trim().toLowerCase();
            if (dnk) deletedNocMap[dnk] = true;
          }
        }
        var nrRows = [];
        for (var nr = 0; nr < payload.nocRequests.length; nr++) {
          var req = payload.nocRequests[nr];
          var nReqId = String(req.request_id || "").trim();
          if (!nReqId || deletedNocMap[nReqId.toLowerCase()]) continue;
          nrRows.push([
            safeSheetCell_(req.request_id),
            safeSheetCell_(req.submitted_at),
            safeSheetCell_(req.host_id),
            safeSheetCell_(req.host_name),
            safeSheetCell_(req.level_range),
            safeSheetCell_(req.fee_usd),
            safeSheetCell_(req.contact),
            safeSheetCell_(req.reason),
            safeSheetCell_(req.payment_ref),
            safeSheetCell_(req.status || "PENDING"),
            safeSheetCell_(req.certificate_no || ""),
            safeSheetCell_(req.approved_at || ""),
            safeSheetCell_(req.approved_by || ""),
            safeSheetCell_(req.admin_note || "")
          ]);
        }
        replaceSheetRows_(getOrCreateNocRequestsSheet_(), NOC_REQUEST_HEADERS, nrRows);
      }

      // 4. SlotProfiles (PERMANENT & merge-safe: never wipe existing players unless explicitly in deletedProfileIds)
      if (Array.isArray(payload.profiles)) {
        var profSheetSync = getOrCreateSlotProfilesSheet_();
        var existingProfData = profSheetSync.getDataRange().getValues();
        var deletedIdMap = {};
        if (Array.isArray(payload.deletedProfileIds)) {
          for (var di = 0; di < payload.deletedProfileIds.length; di++) {
            var dk = String(payload.deletedProfileIds[di] || "").trim().toLowerCase();
            if (dk) deletedIdMap[dk] = true;
          }
        }
        var existingPinMap = {};
        var existingRowByKey = {};
        for (var ep = 1; ep < existingProfData.length; ep++) {
          var epId = String(existingProfData[ep][0] || "").trim();
          var epKey = epId.toLowerCase();
          if (!epKey) continue;
          var epHash = String(existingProfData[ep][12] || "");
          if (epHash) existingPinMap[epKey] = epHash;
          existingRowByKey[epKey] = existingProfData[ep];
        }
        var seenProfileKeys = {};
        var pRows = [];
        for (var pi = 0; pi < payload.profiles.length; pi++) {
          var prof = payload.profiles[pi];
          var profIdStr = String(prof.poppoId || "").trim();
          var profKey = profIdStr.toLowerCase();
          if (!profKey || deletedIdMap[profKey]) continue;
          seenProfileKeys[profKey] = true;
          var dpVal = String(prof.dp || "");
          if (dpVal.indexOf("data:image/") === 0 && dpVal.length > 45000) dpVal = "Custom Uploaded DP";
          var pinHashVal = String(prof.pinHash || existingPinMap[profKey] || "");
          pRows.push([
            safeSheetCell_(profIdStr),
            safeSheetCell_(prof.name),
            safeSheetCell_(prof.phone || ""),
            safeSheetCell_(dpVal),
            Number(prof.credits || 0),
            Number(prof.poppoCoins || 0),
            Number(prof.totalSpins || 0),
            Number(prof.totalWonCredits || 0),
            Number(prof.biggestWin || 0),
            safeSheetCell_(prof.lastDailyClaimIso || ""),
            safeSheetCell_(prof.createdAtIso || ""),
            safeSheetCell_(prof.updatedAtIso || ""),
            safeSheetCell_(pinHashVal)
          ]);
        }
        // Preserve any permanent Sheet profile missing from a stale instance push unless explicitly deleted
        var exKeys = Object.keys(existingRowByKey);
        for (var ek = 0; ek < exKeys.length; ek++) {
          var keepKey = exKeys[ek];
          if (seenProfileKeys[keepKey] || deletedIdMap[keepKey]) continue;
          var orig = existingRowByKey[keepKey];
          pRows.push([
            safeSheetCell_(orig[0]),
            safeSheetCell_(orig[1]),
            safeSheetCell_(orig[2]),
            safeSheetCell_(orig[3]),
            Number(orig[4] || 0),
            Number(orig[5] || 0),
            Number(orig[6] || 0),
            Number(orig[7] || 0),
            Number(orig[8] || 0),
            safeSheetCell_(orig[9] || ""),
            safeSheetCell_(orig[10] || ""),
            safeSheetCell_(orig[11] || ""),
            safeSheetCell_(orig[12] || "")
          ]);
        }
        replaceSheetRows_(profSheetSync, SLOT_PROFILE_HEADERS, pRows, [1, 3, 10, 11, 12]);
      }

      // 5. SlotRankingHistory (today IST only, plain-text Col 3 so Sheets never converts yyyy-MM-dd to Date)
      if (Array.isArray(payload.rankingHistory)) {
        var rkRows = [];
        for (var ri = 0; ri < payload.rankingHistory.length; ri++) {
          var ent = payload.rankingHistory[ri];
          var entKey = normalizeIstDateCell_(ent.istDayKey, ent.createdAtIso) || todayIst;
          if (entKey !== todayIst) continue;
          rkRows.push([
            safeSheetCell_(ent.entryId),
            safeSheetCell_(ent.createdAtIso),
            safeSheetCell_(entKey),
            safeSheetCell_(ent.poppoId),
            safeSheetCell_(ent.name),
            Number(ent.scoreDelta || 0),
            Number(ent.winCredits || 0),
            Number(ent.betCredits || 0),
            safeSheetCell_(ent.winTier || "NORMAL")
          ]);
        }
        replaceSheetRows_(getOrCreateSlotRankingsSheet_(), SLOT_RANKING_HEADERS, rkRows, [3, 4]);
      }

      // 6. SlotDailyTop3Archive (PERMANENT & merge-safe 12:00 AM IST Top 3 Winners Archive unless explicitly deleted)
      if (Array.isArray(payload.dailyTop3Archive)) {
        var archSheetSync = getOrCreateSlotDailyTop3Sheet_();
        var existingArchData = archSheetSync.getDataRange().getValues();
        var deletedArchMap = {};
        if (Array.isArray(payload.deletedArchiveIds)) {
          for (var dai = 0; dai < payload.deletedArchiveIds.length; dai++) {
            var dak = String(payload.deletedArchiveIds[dai] || "").trim();
            if (dak) deletedArchMap[dak] = true;
          }
        }
        var mergedArchMap = {};
        for (var ea = 1; ea < existingArchData.length; ea++) {
          var er = existingArchData[ea];
          var eaId = String(er[0] || "").trim();
          if (!eaId || deletedArchMap[eaId]) continue;
          mergedArchMap[eaId] = [
            safeSheetCell_(eaId),
            safeSheetCell_(normalizeIstDateCell_(er[1], er[10])),
            Number(er[2] || 1),
            safeSheetCell_(er[3]),
            safeSheetCell_(er[4]),
            safeSheetCell_(er[5] || ""),
            Number(er[6] || 0),
            Number(er[7] || 0),
            Number(er[8] || 0),
            safeSheetCell_(String(er[9] || "PENDING").toUpperCase()),
            safeSheetCell_(er[10] instanceof Date ? er[10].toISOString() : String(er[10] || "")),
            safeSheetCell_(er[11] instanceof Date ? er[11].toISOString() : String(er[11] || "")),
            safeSheetCell_(er[12] || "")
          ];
        }
        for (var ai = 0; ai < payload.dailyTop3Archive.length; ai++) {
          var arch = payload.dailyTop3Archive[ai];
          var aId = String(arch.archiveId || "").trim();
          if (!aId || deletedArchMap[aId]) continue;
          var existingRow = mergedArchMap[aId];
          var nextStatus = String(arch.payoutStatus || "PENDING").toUpperCase();
          if (existingRow && String(existingRow[9]).toUpperCase() === "PAID" && nextStatus !== "PAID") {
            continue; // Never downgrade PAID back to PENDING
          }
          mergedArchMap[aId] = [
            safeSheetCell_(aId),
            safeSheetCell_(normalizeIstDateCell_(arch.istDayKey, arch.archivedAtIso)),
            Number(arch.rank || 1),
            safeSheetCell_(arch.poppoId),
            safeSheetCell_(arch.name),
            safeSheetCell_(arch.phone || ""),
            Number(arch.walletCredits || 0),
            Number(arch.bestWinToday || 0),
            Number(arch.rewardCoins || 0),
            safeSheetCell_(nextStatus),
            safeSheetCell_(arch.archivedAtIso || ""),
            safeSheetCell_(arch.paidAtIso || ""),
            safeSheetCell_(arch.adminNote || "")
          ];
        }
        var archWriteRows = [];
        var archIds = Object.keys(mergedArchMap);
        for (var ak = 0; ak < archIds.length; ak++) {
          archWriteRows.push(mergedArchMap[archIds[ak]]);
        }
        archWriteRows.sort(function (x, y) {
          if (String(x[1]) !== String(y[1])) return String(y[1]).localeCompare(String(x[1]));
          return Number(x[2] || 1) - Number(y[2] || 1);
        });
        replaceSheetRows_(archSheetSync, SLOT_DAILY_TOP3_HEADERS, archWriteRows, [2, 4, 6]);
      }

      // 7. SlotRedemptions (honor deletedRedemptionIds tombstones)
      if (Array.isArray(payload.redemptions)) {
        var deletedRdmMap = {};
        if (Array.isArray(payload.deletedRedemptionIds)) {
          for (var dri = 0; dri < payload.deletedRedemptionIds.length; dri++) {
            var drk = String(payload.deletedRedemptionIds[dri] || "").trim().toLowerCase();
            if (drk) deletedRdmMap[drk] = true;
          }
        }
        var rdRows = [];
        for (var rdi = 0; rdi < payload.redemptions.length; rdi++) {
          var rdm = payload.redemptions[rdi];
          var rdmIdStr = String(rdm.redemptionId || "").trim();
          if (!rdmIdStr || deletedRdmMap[rdmIdStr.toLowerCase()]) continue;
          rdRows.push([
            safeSheetCell_(rdm.redemptionId),
            safeSheetCell_(rdm.requestedAt),
            safeSheetCell_(rdm.poppoId),
            safeSheetCell_(rdm.playerName),
            safeSheetCell_(rdm.targetPoppoId || rdm.poppoId),
            Number(rdm.coins || 0),
            safeSheetCell_(rdm.status || "PENDING"),
            safeSheetCell_(rdm.processedAt || ""),
            safeSheetCell_(rdm.adminNote || "")
          ]);
        }
        replaceSheetRows_(getOrCreateSlotRedemptionsSheet_(), SLOT_REDEMPTION_HEADERS, rdRows);
      }

      // 8. CreatorFeedback (honor deletedFeedbackIds tombstones)
      if (Array.isArray(payload.feedback)) {
        var deletedFbMap = {};
        if (Array.isArray(payload.deletedFeedbackIds)) {
          for (var dfi = 0; dfi < payload.deletedFeedbackIds.length; dfi++) {
            var dfk = String(payload.deletedFeedbackIds[dfi] || "").trim().toLowerCase();
            if (dfk) deletedFbMap[dfk] = true;
          }
        }
        var fbRows = [];
        for (var fi = 0; fi < payload.feedback.length; fi++) {
          var fb = payload.feedback[fi];
          var fbIdStr = String(fb.feedback_id || "").trim();
          if (!fbIdStr || deletedFbMap[fbIdStr.toLowerCase()]) continue;
          fbRows.push([
            safeSheetCell_(fb.feedback_id),
            safeSheetCell_(fb.submitted_at),
            safeSheetCell_(fb.category || "SUGGESTION"),
            Number(fb.rating || 5),
            fb.anonymous ? "" : safeSheetCell_(fb.host_id || ""),
            fb.anonymous ? "Anonymous Creator" : safeSheetCell_(fb.host_name || ""),
            fb.anonymous ? "YES" : "NO",
            safeSheetCell_(fb.message || ""),
            safeSheetCell_(fb.status || "NEW"),
            safeSheetCell_(fb.admin_note || "")
          ]);
        }
        replaceSheetRows_(getOrCreateFeedbackSheet_(), FEEDBACK_HEADERS, fbRows);
      }

      // 9. PartyUsers (PERMANENT & merge-safe: never wipe existing users unless explicitly in deletedPartyUserIds)
      if (Array.isArray(payload.partyUsers)) {
        var puSheetSync = getOrCreatePartyUsersSheet_();
        var existingPuData = puSheetSync.getDataRange().getValues();
        var deletedPuMap = {};
        if (Array.isArray(payload.deletedPartyUserIds)) {
          for (var dpi = 0; dpi < payload.deletedPartyUserIds.length; dpi++) {
            var dpk = String(payload.deletedPartyUserIds[dpi] || "").trim().toLowerCase();
            if (dpk) deletedPuMap[dpk] = true;
          }
        }
        var existingPuByKey = {};
        for (var epu = 1; epu < existingPuData.length; epu++) {
          var epuId = String(existingPuData[epu][0] || "").trim();
          var epuKey = epuId.toLowerCase();
          if (epuKey) existingPuByKey[epuKey] = existingPuData[epu];
        }
        var seenPuKeys = {};
        var puWriteRows = [];
        for (var pui = 0; pui < payload.partyUsers.length; pui++) {
          var u = payload.partyUsers[pui];
          var uId = String(u.partyId || "").trim();
          var uKey = uId.toLowerCase();
          if (!uKey || deletedPuMap[uKey]) continue;
          seenPuKeys[uKey] = true;
          var uDp = String(u.dp || "");
          if (uDp.indexOf("data:image/") === 0 && uDp.length > 45000) uDp = "Custom Uploaded DP";
          var blStr = Array.isArray(u.blacklist) ? u.blacklist.join(", ") : String(u.blacklist || "");
          var flwStr = Array.isArray(u.followers) ? u.followers.join(", ") : String(u.followers || "");
          var flgStr = Array.isArray(u.following) ? u.following.join(", ") : String(u.following || "");
          puWriteRows.push([
            safeSheetCell_(uId),
            safeSheetCell_(u.googleUid || ""),
            safeSheetCell_(u.email || ""),
            safeSheetCell_(u.name || ""),
            safeSheetCell_(u.gender || "male"),
            safeSheetCell_(u.dob || ""),
            u.age !== undefined && u.age !== null && u.age !== "" ? Number(u.age) : "",
            safeSheetCell_(u.country || "India"),
            safeSheetCell_(uDp),
            safeSheetCell_(u.bio || ""),
            Number(u.xp || 0),
            Number(u.level || 1),
            Number(u.watchMinutesTotal || 0),
            Number(u.sharesCount || 0),
            u.profileCompleted ? "YES" : "NO",
            safeSheetCell_(u.bannedUntilIso || ""),
            safeSheetCell_(u.banReason || ""),
            safeSheetCell_(u.globalCommentMutedUntilIso || ""),
            safeSheetCell_(u.globalMuteReason || ""),
            safeSheetCell_(blStr),
            safeSheetCell_(u.createdAtIso || ""),
            safeSheetCell_(u.updatedAtIso || ""),
            safeSheetCell_(flwStr),
            safeSheetCell_(flgStr),
            Number(u.liveMinutesTotal || 0),
            safeSheetCell_(u.dailyShareDateKey || ""),
            Number(u.dailyShareCount || 0),
            safeSheetCell_(u.equippedFrameId || ""),
            safeSheetCell_(u.equippedEntryBadgeId || ""),
            u.privacyAccepted ? "YES" : "NO"
          ]);
        }
        // Preserve any permanent Sheet PartyUser missing from a stale instance push unless explicitly deleted
        var exPuKeys = Object.keys(existingPuByKey);
        for (var ekp = 0; ekp < exPuKeys.length; ekp++) {
          var kpKey = exPuKeys[ekp];
          if (seenPuKeys[kpKey] || deletedPuMap[kpKey]) continue;
          var origU = existingPuByKey[kpKey];
          puWriteRows.push([
            safeSheetCell_(origU[0]),
            safeSheetCell_(origU[1]),
            safeSheetCell_(origU[2]),
            safeSheetCell_(origU[3]),
            safeSheetCell_(origU[4]),
            safeSheetCell_(normalizeIstDateCell_(origU[5], "")),
            origU[6] === "" || origU[6] === null || origU[6] === undefined ? "" : Number(origU[6]),
            safeSheetCell_(origU[7]),
            safeSheetCell_(origU[8]),
            safeSheetCell_(origU[9]),
            Number(origU[10] || 0),
            Number(origU[11] || 1),
            Number(origU[12] || 0),
            Number(origU[13] || 0),
            safeSheetCell_(origU[14] || "NO"),
            safeSheetCell_(origU[15] instanceof Date ? origU[15].toISOString() : String(origU[15] || "")),
            safeSheetCell_(origU[16] || ""),
            safeSheetCell_(origU[17] instanceof Date ? origU[17].toISOString() : String(origU[17] || "")),
            safeSheetCell_(origU[18] || ""),
            safeSheetCell_(origU[19] || ""),
            safeSheetCell_(origU[20] instanceof Date ? origU[20].toISOString() : String(origU[20] || "")),
            safeSheetCell_(origU[21] instanceof Date ? origU[21].toISOString() : String(origU[21] || "")),
            safeSheetCell_(origU[22] || ""),
            safeSheetCell_(origU[23] || ""),
            Number(origU[24] || 0),
            safeSheetCell_(normalizeIstDateCell_(origU[25], "")),
            Number(origU[26] || 0),
            safeSheetCell_(origU[27] || ""),
            safeSheetCell_(origU[28] || ""),
            safeSheetCell_(origU[29] || "NO")
          ]);
        }
        replaceSheetRows_(puSheetSync, PARTY_USERS_HEADERS, puWriteRows, [1, 2, 6, 16, 18, 21, 22, 26]);
      }

      // 10. PartyRooms
      if (Array.isArray(payload.partyRooms)) {
        var prmWriteRows = [];
        for (var rmi = 0; rmi < payload.partyRooms.length; rmi++) {
          var rmObj = payload.partyRooms[rmi];
          var mutesJson = "{}";
          try {
            mutesJson = JSON.stringify(rmObj.mutedUsers || {});
          } catch (eM) {
            mutesJson = "{}";
          }
          prmWriteRows.push([
            safeSheetCell_(rmObj.roomId || ""),
            safeSheetCell_(rmObj.title || ""),
            safeSheetCell_(rmObj.notice || ""),
            safeSheetCell_(rmObj.hostPartyId || ""),
            safeSheetCell_(rmObj.hostName || ""),
            rmObj.isLocked ? "YES" : "NO",
            safeSheetCell_(rmObj.theme || "vanijya-crown"),
            rmObj.isActive ? "ACTIVE" : "CLOSED",
            safeSheetCell_(mutesJson),
            safeSheetCell_(rmObj.createdAtIso || ""),
            safeSheetCell_(rmObj.updatedAtIso || nowIso)
          ]);
        }
        replaceSheetRows_(getOrCreatePartyRoomsSheet_(), PARTY_ROOMS_HEADERS, prmWriteRows, [1, 4, 10, 11]);
      }

      // 11. PartyMessages (merge-safe PM Inbox unless explicitly deleted)
      if (Array.isArray(payload.partyMessages)) {
        var pmSheetSync = getOrCreatePartyMessagesSheet_();
        var existingPmData = pmSheetSync.getDataRange().getValues();
        var deletedPmMap = {};
        if (Array.isArray(payload.deletedPartyMessageIds)) {
          for (var dmi = 0; dmi < payload.deletedPartyMessageIds.length; dmi++) {
            var dmk = String(payload.deletedPartyMessageIds[dmi] || "").trim();
            if (dmk) deletedPmMap[dmk] = true;
          }
        }
        var seenPmIds = {};
        var pmWriteRows = [];
        for (var pmiIdx = 0; pmiIdx < payload.partyMessages.length; pmiIdx++) {
          var pmObj = payload.partyMessages[pmiIdx];
          var pmId = String(pmObj.id || "").trim();
          if (!pmId || deletedPmMap[pmId]) continue;
          seenPmIds[pmId] = true;
          pmWriteRows.push([
            safeSheetCell_(pmId),
            safeSheetCell_(pmObj.conversationId || ""),
            safeSheetCell_(pmObj.fromPartyId || ""),
            safeSheetCell_(pmObj.toPartyId || ""),
            safeSheetCell_(pmObj.text || ""),
            safeSheetCell_(pmObj.createdAtIso || nowIso),
            pmObj.read ? "YES" : "NO"
          ]);
        }
        for (var epm = 1; epm < existingPmData.length; epm++) {
          var exPm = existingPmData[epm];
          var exPmId = String(exPm[0] || "").trim();
          if (!exPmId || seenPmIds[exPmId] || deletedPmMap[exPmId]) continue;
          pmWriteRows.push([
            safeSheetCell_(exPmId),
            safeSheetCell_(exPm[1] || ""),
            safeSheetCell_(exPm[2] || ""),
            safeSheetCell_(exPm[3] || ""),
            safeSheetCell_(exPm[4] || ""),
            safeSheetCell_(exPm[5] instanceof Date ? exPm[5].toISOString() : String(exPm[5] || "")),
            safeSheetCell_(exPm[6] || "NO")
          ]);
        }
        if (pmWriteRows.length > 2500) {
          pmWriteRows = pmWriteRows.slice(pmWriteRows.length - 2500);
        }
        replaceSheetRows_(pmSheetSync, PARTY_MESSAGES_HEADERS, pmWriteRows, [1, 2, 3, 4, 6]);
      }

      // 12. AgencyApplications (merge-safe unless explicitly deleted)
      if (Array.isArray(payload.agencyApplications)) {
        var appSheetSync = getOrCreateAgencyApplicationsSheet_();
        var existingAppData = appSheetSync.getDataRange().getValues();
        var deletedAppMap = {};
        if (Array.isArray(payload.deletedAgencyAppIds)) {
          for (var dai2 = 0; dai2 < payload.deletedAgencyAppIds.length; dai2++) {
            var dak2 = String(payload.deletedAgencyAppIds[dai2] || "").trim().toLowerCase();
            if (dak2) deletedAppMap[dak2] = true;
          }
        }
        var seenAppIds = {};
        var appWriteRows = [];
        for (var api2 = 0; api2 < payload.agencyApplications.length; api2++) {
          var appObj = payload.agencyApplications[api2];
          var appIdStr = String(appObj.application_id || "").trim();
          var appKeyStr = appIdStr.toLowerCase();
          if (!appKeyStr || deletedAppMap[appKeyStr]) continue;
          seenAppIds[appKeyStr] = true;
          appWriteRows.push([
            safeSheetCell_(appIdStr),
            safeSheetCell_(appObj.submitted_at || ""),
            safeSheetCell_(appObj.agency_name || ""),
            safeSheetCell_(appObj.whatsapp_number || ""),
            Number(appObj.host_count || 0),
            safeSheetCell_(appObj.recipient_email || ""),
            safeSheetCell_(appObj.email_status || "PORTAL_ONLY"),
            safeSheetCell_(appObj.status || "NEW"),
            safeSheetCell_(appObj.admin_note || "")
          ]);
        }
        for (var eap = 1; eap < existingAppData.length; eap++) {
          var exApp = existingAppData[eap];
          var exAppId = String(exApp[0] || "").trim();
          var exAppKey = exAppId.toLowerCase();
          if (!exAppKey || seenAppIds[exAppKey] || deletedAppMap[exAppKey]) continue;
          appWriteRows.push([
            safeSheetCell_(exAppId),
            safeSheetCell_(exApp[1] || ""),
            safeSheetCell_(exApp[2] || ""),
            safeSheetCell_(exApp[3] || ""),
            Number(exApp[4] || 0),
            safeSheetCell_(exApp[5] || ""),
            safeSheetCell_(exApp[6] || "PORTAL_ONLY"),
            safeSheetCell_(exApp[7] || "NEW"),
            safeSheetCell_(exApp[8] || "")
          ]);
        }
        replaceSheetRows_(appSheetSync, AGENCY_APPLICATION_HEADERS, appWriteRows, [1, 4]);
      }

      return jsonOut_({
        success: true,
        istDayKey: todayIst,
        spreadsheetTitle: getTargetSpreadsheet_().getName(),
        syncedAtIso: nowIso
      });
    }

    if (action === "upsertNocRequest") {
      var nSheet = getOrCreateNocRequestsSheet_();
      var reqRec = payload.request || payload;
      var reqId = safeSheetCell_(reqRec.request_id || "");
      if (!reqId) return jsonOut_({ success: false, message: "Missing request_id" });
      var nVals = [
        reqId,
        safeSheetCell_(reqRec.submitted_at || ""),
        safeSheetCell_(reqRec.host_id || ""),
        safeSheetCell_(reqRec.host_name || ""),
        safeSheetCell_(reqRec.level_range || ""),
        safeSheetCell_(reqRec.fee_usd || ""),
        safeSheetCell_(reqRec.contact || ""),
        safeSheetCell_(reqRec.reason || ""),
        safeSheetCell_(reqRec.payment_ref || ""),
        safeSheetCell_(reqRec.status || "PENDING"),
        safeSheetCell_(reqRec.certificate_no || ""),
        safeSheetCell_(reqRec.approved_at || ""),
        safeSheetCell_(reqRec.approved_by || ""),
        safeSheetCell_(reqRec.admin_note || "")
      ];
      var existingN = nSheet.getDataRange().getValues();
      for (var ni = 1; ni < existingN.length; ni++) {
        if (String(existingN[ni][0]) === String(reqId)) {
          nSheet.getRange(ni + 1, 1, 1, nVals.length).setValues([nVals]);
          return jsonOut_({ success: true, request_id: reqId, updated: true });
        }
      }
      nSheet.appendRow(nVals);
      return jsonOut_({ success: true, request_id: reqId, created: true });
    }

    if (action === "submitFeedback") {
      var fbSheet = getOrCreateFeedbackSheet_();
      var rec = payload.record || payload;
      var feedbackId = safeSheetCell_(rec.feedback_id || ("FB-" + Math.floor(100000 + Math.random() * 900000)));
      var data = fbSheet.getDataRange().getValues();
      for (var i = 1; i < data.length; i++) {
        if (String(data[i][0]) === String(feedbackId)) {
          return jsonOut_({ success: true, feedback_id: feedbackId, deduplicated: true });
        }
      }
      fbSheet.appendRow([
        feedbackId,
        safeSheetCell_(rec.submitted_at || new Date().toLocaleString()),
        safeSheetCell_(rec.category || "SUGGESTION"),
        Number(rec.rating || 5),
        rec.anonymous ? "" : safeSheetCell_(rec.host_id || ""),
        rec.anonymous ? "Anonymous Creator" : safeSheetCell_(rec.host_name || ""),
        rec.anonymous ? "YES" : "NO",
        safeSheetCell_(rec.message || ""),
        safeSheetCell_(rec.status || "NEW"),
        safeSheetCell_(rec.admin_note || "")
      ]);
      return jsonOut_({ success: true, feedback_id: feedbackId });
    }

    if (action === "submitAgencyApplication") {
      var appSheet = getOrCreateAgencyApplicationsSheet_();
      var appRec = payload.record || payload;
      var appId = safeSheetCell_(appRec.application_id || ("APP-" + Math.floor(100000 + Math.random() * 900000)));
      var targetEmail = String(payload.recipientEmail || appRec.recipient_email || "").trim();
      var agencyName = String(appRec.agency_name || "").trim();
      var whatsapp = String(appRec.whatsapp_number || "").trim();
      var hostCount = Number(appRec.host_count || 0);
      var submittedAt = String(appRec.submitted_at || new Date().toLocaleString());

      var existingApps = appSheet.getDataRange().getValues();
      var alreadyExists = false;
      for (var ai = 1; ai < existingApps.length; ai++) {
        if (String(existingApps[ai][0]) === String(appId)) {
          alreadyExists = true;
          break;
        }
      }
      if (!alreadyExists) {
        appSheet.appendRow([
          appId,
          safeSheetCell_(submittedAt),
          safeSheetCell_(agencyName),
          safeSheetCell_(whatsapp),
          hostCount,
          safeSheetCell_(targetEmail),
          safeSheetCell_(appRec.email_status || "PORTAL_ONLY"),
          safeSheetCell_(appRec.status || "NEW"),
          safeSheetCell_(appRec.admin_note || "")
        ]);
      }

      return jsonOut_({
        success: true,
        application_id: appId,
        sheetSaved: true,
        mailSent: false
      });
    }

    if (action === "updateFeedback") {
      var fbSheetUp = getOrCreateFeedbackSheet_();
      var targetId = String(payload.feedback_id || "");
      var rows = fbSheetUp.getDataRange().getValues();
      for (var j = 1; j < rows.length; j++) {
        if (String(rows[j][0]) === targetId) {
          if (payload.status) fbSheetUp.getRange(j + 1, 9).setValue(safeSheetCell_(payload.status));
          if (payload.admin_note !== undefined) fbSheetUp.getRange(j + 1, 10).setValue(safeSheetCell_(payload.admin_note));
          return jsonOut_({ success: true, feedback_id: targetId, updated: true });
        }
      }
      return jsonOut_({ success: false, message: "Feedback row not found in Sheet" });
    }

    if (action === "upsertSlotProfile") {
      var pSheet = getOrCreateSlotProfilesSheet_();
      var prof = payload.profile || payload;
      var poppoId = safeSheetCell_(prof.poppoId || "");
      if (!poppoId) return jsonOut_({ success: false, message: "Missing Poppo ID" });

      var dpLabel = String(prof.dp || "");
      if (dpLabel.indexOf("data:image/") === 0 && dpLabel.length > 45000) {
        dpLabel = "Custom Uploaded DP";
      }

      var pRowsUp = pSheet.getDataRange().getValues();
      var existingPinHash = "";
      var existingRowIndex = -1;
      for (var k = 1; k < pRowsUp.length; k++) {
        if (String(pRowsUp[k][0]) === String(poppoId)) {
          existingRowIndex = k;
          existingPinHash = String(pRowsUp[k][12] || "");
          break;
        }
      }

      var isSpinOnly = Boolean(payload.spinOnly);

      if (existingRowIndex >= 1 && isSpinOnly) {
        // Spin / daily-claim sync: update ONLY gameplay columns so manual Sheet edits to Name, Phone, DP, and Poppo Coins are NEVER overwritten!
        var rowNum = existingRowIndex + 1;
        pSheet.getRange(rowNum, 5).setValue(Number(prof.credits || 0));
        pSheet.getRange(rowNum, 7, 1, 4).setValues([[
          Number(prof.totalSpins || 0),
          Number(prof.totalWonCredits || 0),
          Number(prof.biggestWin || 0),
          safeSheetCell_(prof.lastDailyClaimIso || "")
        ]]);
        pSheet.getRange(rowNum, 12).setValue(safeSheetCell_(prof.updatedAtIso || new Date().toISOString()));
        return jsonOut_({ success: true, poppoId: poppoId, updated: true, spinOnly: true });
      }

      var rowValues = [
        poppoId,
        safeSheetCell_(prof.name || ""),
        safeSheetCell_(prof.phone || ""),
        safeSheetCell_(dpLabel),
        Number(prof.credits || 0),
        Number(prof.poppoCoins || 0),
        Number(prof.totalSpins || 0),
        Number(prof.totalWonCredits || 0),
        Number(prof.biggestWin || 0),
        safeSheetCell_(prof.lastDailyClaimIso || ""),
        safeSheetCell_(prof.createdAtIso || new Date().toISOString()),
        safeSheetCell_(prof.updatedAtIso || new Date().toISOString()),
        safeSheetCell_(String(prof.pinHash || existingPinHash || ""))
      ];

      if (existingRowIndex >= 1) {
        pSheet.getRange(existingRowIndex + 1, 1, 1, rowValues.length).setValues([rowValues]);
        return jsonOut_({ success: true, poppoId: poppoId, updated: true });
      }
      pSheet.appendRow(rowValues);
      return jsonOut_({ success: true, poppoId: poppoId, created: true });
    }

    if (action === "logSlotRanking") {
      var rSheet = getOrCreateSlotRankingsSheet_();
      var entry = payload.entry || payload;
      var istKey = normalizeIstDateCell_(entry.istDayKey || payload.istDayKey, entry.createdAtIso) || getTodayIstKey_();
      var entryPoppoId = safeSheetCell_(entry.poppoId || "");
      var rowData = [
        safeSheetCell_(entry.entryId || ("DAY-" + istKey + "-" + entryPoppoId)),
        safeSheetCell_(entry.createdAtIso || new Date().toISOString()),
        safeSheetCell_(istKey),
        entryPoppoId,
        safeSheetCell_(entry.name || ""),
        Number(entry.scoreDelta || 0),
        Number(entry.winCredits || 0),
        Number(entry.betCredits || 0),
        safeSheetCell_(entry.winTier || "NORMAL")
      ];

      // Upsert 1 compact row per active player per IST day so Sheet stays clean & fast
      var existingRows = rSheet.getDataRange().getValues();
      var matchRowIdx = -1;
      for (var ri = 1; ri < existingRows.length; ri++) {
        var exIstKey = normalizeIstDateCell_(existingRows[ri][2], existingRows[ri][1]);
        if (exIstKey === istKey && String(existingRows[ri][3] || "").trim().toLowerCase() === String(entryPoppoId).trim().toLowerCase()) {
          matchRowIdx = ri;
          break;
        }
      }
      if (matchRowIdx >= 1) {
        rSheet.getRange(matchRowIdx + 1, 3).setNumberFormat("@");
        rSheet.getRange(matchRowIdx + 1, 1, 1, rowData.length).setValues([rowData]);
      } else {
        var nextRow = rSheet.getLastRow() + 1;
        rSheet.getRange(nextRow, 3).setNumberFormat("@");
        rSheet.getRange(nextRow, 1, 1, rowData.length).setValues([rowData]);
      }
      return jsonOut_({ success: true, istDayKey: istKey, upserted: matchRowIdx >= 1 });
    }

    if (action === "pruneSlotRankingHistory") {
      return jsonOut_(pruneOldSlotRankingHistory(payload.istDayKey || getTodayIstKey_()));
    }

    if (action === "syncDailyTop3Archive") {
      var list = Array.isArray(payload.dailyTop3Archive) ? payload.dailyTop3Archive : [];
      var rowsOut = [];
      for (var d = 0; d < list.length; d++) {
        var item = list[d];
        rowsOut.push([
          safeSheetCell_(item.archiveId),
          safeSheetCell_(normalizeIstDateCell_(item.istDayKey, item.archivedAtIso)),
          Number(item.rank || 1),
          safeSheetCell_(item.poppoId),
          safeSheetCell_(item.name),
          safeSheetCell_(item.phone || ""),
          Number(item.walletCredits || 0),
          Number(item.bestWinToday || 0),
          Number(item.rewardCoins || 0),
          safeSheetCell_(item.payoutStatus || "PENDING"),
          safeSheetCell_(item.archivedAtIso || ""),
          safeSheetCell_(item.paidAtIso || ""),
          safeSheetCell_(item.adminNote || "")
        ]);
      }
      replaceSheetRows_(getOrCreateSlotDailyTop3Sheet_(), SLOT_DAILY_TOP3_HEADERS, rowsOut, [2, 4, 6]);
      return jsonOut_({ success: true, count: rowsOut.length });
    }

    if (action === "submitSlotRedemption") {
      var rdSheet = getOrCreateSlotRedemptionsSheet_();
      var rd = payload.redemption || payload;
      var rdId = safeSheetCell_(rd.redemptionId || ("RDM-" + Date.now()));
      var rdRowsEx = rdSheet.getDataRange().getValues();
      for (var m = 1; m < rdRowsEx.length; m++) {
        if (String(rdRowsEx[m][0]) === String(rdId)) {
          return jsonOut_({ success: true, redemptionId: rdId, deduplicated: true });
        }
      }
      rdSheet.appendRow([
        rdId,
        safeSheetCell_(rd.requestedAt || new Date().toLocaleString()),
        safeSheetCell_(rd.poppoId || ""),
        safeSheetCell_(rd.playerName || ""),
        safeSheetCell_(rd.targetPoppoId || rd.poppoId || ""),
        Number(rd.coins || 0),
        safeSheetCell_(rd.status || "PENDING"),
        safeSheetCell_(rd.processedAt || ""),
        safeSheetCell_(rd.adminNote || "")
      ]);
      return jsonOut_({ success: true, redemptionId: rdId });
    }

    if (action === "updateSlotRedemption") {
      var rdSheetUp = getOrCreateSlotRedemptionsSheet_();
      var targetRdId = String(payload.redemptionId || "");
      var existingRows = rdSheetUp.getDataRange().getValues();
      for (var n = 1; n < existingRows.length; n++) {
        if (String(existingRows[n][0]) === targetRdId) {
          if (payload.status) rdSheetUp.getRange(n + 1, 7).setValue(safeSheetCell_(payload.status));
          if (payload.processedAt !== undefined) rdSheetUp.getRange(n + 1, 8).setValue(safeSheetCell_(payload.processedAt));
          if (payload.adminNote !== undefined) rdSheetUp.getRange(n + 1, 9).setValue(safeSheetCell_(payload.adminNote));
          return jsonOut_({ success: true, redemptionId: targetRdId, updated: true });
        }
      }
      return jsonOut_({ success: false, message: "Redemption row not found in Sheet" });
    }

    if (action === "deleteSheetRecord") {
      var targetTable = String(payload.table || "");
      var targetKey = String(payload.id || "").trim();
      if (!targetKey) return jsonOut_({ success: false, message: "Missing record ID" });

      var delSheet = null;
      if (targetTable === "profiles") delSheet = getOrCreateSlotProfilesSheet_();
      else if (targetTable === "nocRequests") delSheet = getOrCreateNocRequestsSheet_();
      else if (targetTable === "feedback") delSheet = getOrCreateFeedbackSheet_();
      else if (targetTable === "redemptions") delSheet = getOrCreateSlotRedemptionsSheet_();
      else if (targetTable === "archive") delSheet = getOrCreateSlotDailyTop3Sheet_();
      else if (targetTable === "partyUsers") delSheet = getOrCreatePartyUsersSheet_();
      else if (targetTable === "partyRooms") delSheet = getOrCreatePartyRoomsSheet_();
      else if (targetTable === "partyMessages") delSheet = getOrCreatePartyMessagesSheet_();
      else if (targetTable === "agencyApplications") delSheet = getOrCreateAgencyApplicationsSheet_();

      if (!delSheet) return jsonOut_({ success: false, message: "Unsupported delete table" });

      var delRows = delSheet.getDataRange().getValues();
      var deletedCount = 0;
      for (var dr = delRows.length - 1; dr >= 1; dr--) {
        if (String(delRows[dr][0] || "").trim().toLowerCase() === targetKey.toLowerCase()) {
          delSheet.deleteRow(dr + 1);
          deletedCount++;
        }
      }
      return jsonOut_({ success: true, table: targetTable, id: targetKey, deleted: deletedCount });
    }

    return jsonOut_({ success: false, message: "Unsupported POST action" });
  } catch (err) {
    return jsonOut_({ success: false, message: String(err) });
  } finally {
    if (lockAcquired) {
      try {
        lock.releaseLock();
      } catch (releaseErr) {
        // Ignore lock release errors
      }
    }
  }
}
