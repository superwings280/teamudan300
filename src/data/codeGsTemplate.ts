export const CREATOR_FEEDBACK_CODE_GS = `/**
 * ============================================================
 * TEAM UDAN | CREATOR FEEDBACK GOOGLE SHEET API (Code.gs)
 *
 * SETUP STEPS:
 * 1. Open your Google Sheet -> Extensions -> Apps Script
 * 2. Paste this code into Code.gs and click Save
 * 3. Run setupCreatorFeedbackSheet() once to create the tab
 * 4. Click Deploy -> New Deployment -> Web App
 *    - Execute as: Me
 *    - Who has access: Anyone
 * 5. Copy the Web App URL (ends with /exec) and paste it here
 * ============================================================
 */

var FEEDBACK_SHEET_NAME = "CreatorFeedback";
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

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu("TEAM UDAN Control")
    .addItem("Setup CreatorFeedback Sheet Tab", "setupCreatorFeedbackSheet")
    .addToUi();
}

function getOrCreateFeedbackSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(FEEDBACK_SHEET_NAME);
  if (!sheet) sheet = ss.insertSheet(FEEDBACK_SHEET_NAME);
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(FEEDBACK_HEADERS);
    sheet.getRange(1, 1, 1, FEEDBACK_HEADERS.length)
      .setFontWeight("bold")
      .setBackground("#FFE4EC")
      .setFontColor("#881337");
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function setupCreatorFeedbackSheet() {
  var sheet = getOrCreateFeedbackSheet_();
  sheet.autoResizeColumns(1, FEEDBACK_HEADERS.length);
  return { success: true, sheet: sheet.getName() };
}

function jsonOut_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function doGet(e) {
  try {
    var action = (e && e.parameter && e.parameter.action) ? String(e.parameter.action) : "getFeedback";
    if (action === "ping") {
      return jsonOut_({ success: true, message: "TEAM UDAN CreatorFeedback endpoint active" });
    }
    if (action === "getFeedback") {
      var sheet = getOrCreateFeedbackSheet_();
      var values = sheet.getDataRange().getValues();
      var rows = [];
      for (var i = 1; i < values.length; i++) {
        var r = values[i];
        if (!r[0]) continue;
        rows.push({
          feedback_id: String(r[0] || ""),
          submitted_at: String(r[1] || ""),
          category: String(r[2] || "SUGGESTION"),
          rating: Number(r[3] || 5),
          host_id: String(r[4] || ""),
          host_name: String(r[5] || ""),
          anonymous: String(r[6] || "").toUpperCase() === "YES",
          message: String(r[7] || ""),
          status: String(r[8] || "NEW"),
          admin_note: String(r[9] || "")
        });
      }
      return jsonOut_({ success: true, feedback: rows.reverse() });
    }
    return jsonOut_({ success: false, message: "Unknown GET action" });
  } catch (err) {
    return jsonOut_({ success: false, message: String(err) });
  }
}

function doPost(e) {
  try {
    var raw = e && e.postData && e.postData.contents ? e.postData.contents : "{}";
    var payload = JSON.parse(raw);
    var action = String(payload.action || "submitFeedback");

    if (action === "ping") {
      getOrCreateFeedbackSheet_();
      return jsonOut_({ success: true, message: "Google Sheet connected and CreatorFeedback tab ready." });
    }

    var sheet = getOrCreateFeedbackSheet_();

    if (action === "submitFeedback") {
      var rec = payload.record || payload;
      var feedbackId = String(rec.feedback_id || ("FB-" + Math.floor(100000 + Math.random() * 900000)));
      var data = sheet.getDataRange().getValues();
      for (var i = 1; i < data.length; i++) {
        if (String(data[i][0]) === feedbackId) {
          return jsonOut_({ success: true, feedback_id: feedbackId, deduplicated: true });
        }
      }
      sheet.appendRow([
        feedbackId,
        String(rec.submitted_at || new Date().toLocaleString()),
        String(rec.category || "SUGGESTION"),
        Number(rec.rating || 5),
        rec.anonymous ? "" : String(rec.host_id || ""),
        rec.anonymous ? "Anonymous Creator" : String(rec.host_name || ""),
        rec.anonymous ? "YES" : "NO",
        String(rec.message || ""),
        String(rec.status || "NEW"),
        String(rec.admin_note || "")
      ]);
      return jsonOut_({ success: true, feedback_id: feedbackId });
    }

    if (action === "updateFeedback") {
      var targetId = String(payload.feedback_id || "");
      var rows = sheet.getDataRange().getValues();
      for (var j = 1; j < rows.length; j++) {
        if (String(rows[j][0]) === targetId) {
          if (payload.status) sheet.getRange(j + 1, 9).setValue(String(payload.status));
          if (payload.admin_note !== undefined) sheet.getRange(j + 1, 10).setValue(String(payload.admin_note));
          return jsonOut_({ success: true, feedback_id: targetId, updated: true });
        }
      }
      return jsonOut_({ success: false, message: "Feedback row not found in Sheet" });
    }

    return jsonOut_({ success: false, message: "Unsupported POST action" });
  } catch (err) {
    return jsonOut_({ success: false, message: String(err) });
  }
}`;
