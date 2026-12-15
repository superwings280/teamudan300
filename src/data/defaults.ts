import type { StoredPortalDatabase } from "../types/portal.ts";
import type { SlotDatabaseSlice } from "../types/slot.ts";

export const HERO_STUDIO_IMAGE = "/images/hero_broadcast_studio.webp";
export const BRAND_EMBLEM_IMAGE = "/images/udan_brand_emblem.webp";
export const CREATOR_ACADEMY_IMAGE = "/images/creator_academy_setup.webp";

export function createDefaultSlotData(): SlotDatabaseSlice {
  return {
    config: {
      dailyRewardCredits: 100000,
      top1Coins: 10000,
      top2Coins: 8000,
      top3Coins: 6000,
      top4To10Coins: 1000,
      coinsPerConversionUnit: 5000,
      creditsPerConversionUnit: 100000,
      minRedeemCoins: 500,
      rankingRetentionDays: 1,
    },
    profiles: [],
    rankingHistory: [],
    redemptions: [],
    dailyTop3Archive: [],
  };
}

export function createDefaultPortalDatabase(): StoredPortalDatabase {
  return {
    config: {
      APP_NAME: "TEAM UDAN | Live Creator Studio",
      AGENCY_NAME: "TEAM UDAN",
      AGENCY_ID: "2931185",
      ADMIN_USER: "admin",
      CERT_SIGNATORY: "Authorized Director • Team Udan",
      LOGO_TYPE: "IMAGE",
      LOGO_URL: BRAND_EMBLEM_IMAGE,
      LOGO_ICON: "radio",
      DOWNLOAD_URL: "https://static.pp-static.com/uploads/25b39c3cf65af377e900a687f45c6cc31795749931.apk",
      SUPPORT_URL: "https://sites.google.com/view/guidance280/home",
      GALLERY_URL: "#gallerySection",
      THEME_BG: "#16141A",
      THEME_ACCENT: "#9F1239",
      THEME_SECONDARY: "#7C2D12",
      THEME_GOLD: "#C8923E",
      TICKER_TEXT: "Live Creator Payout Boost & 100% Transparent Guaranteed NOC Policy Active",
      STAT_1_VAL: "100%",
      STAT_1_LBL: "Transparent Payouts",
      STAT_2_VAL: "24/7",
      STAT_2_LBL: "Live Host Support",
      STAT_3_VAL: "4 Tiers",
      STAT_3_LBL: "Guaranteed NOC Exit",
      STAT_4_VAL: "Instant",
      STAT_4_LBL: "Digital NOC Certificate",
      SHOW_NEWS: "YES",
      SHOW_DOWNLOAD: "YES",
      SHOW_AGENCY: "YES",
      SHOW_NOC: "YES",
      SHOW_FEEDBACK: "YES",
      SHOW_FAQ: "YES",
      SHOW_SUPPORT: "YES",
      GOOGLE_SHEET_ID: "19mfLAsrqVW5WBbGveG3W4ctYUpdJUL2JNiKWgYGb9SI",
      GOOGLE_SHEET_WEBHOOK_URL: "",
      CREATOR_DASHBOARD_SOURCE_URL:
        "https://script.google.com/macros/s/AKfycbzRarbICihaKIDgxBczSBR6lXs2OkR1XQXUqTbnWkoOC7qSjxmBV-CfWkUg6MZkFYtYLw/exec",
      PREVIOUS_RECORDS_SHEET_URL:
        "https://docs.google.com/spreadsheets/d/1tE2WmPXH4askXayn2oIADMns8glObUt58Nqkd7iKm54/edit",
      DEFAULT_LANG: "en",
    },
    nocPolicy: [
      {
        tier_id: "TIER_1",
        level_range: "Level 5 – 10",
        fee_usd: "$300",
        guarantee_en: "Guaranteed Leave · Zero Objection",
        guarantee_hi: "गारंटीड लीव · बिना किसी आपत्ति के",
        guarantee_hinglish: "Guaranteed Leave · Bina Objection",
        active: "YES",
      },
      {
        tier_id: "TIER_2",
        level_range: "Level 10 – 15",
        fee_usd: "$600",
        guarantee_en: "Guaranteed Leave · Zero Objection",
        guarantee_hi: "गारंटीड लीव · बिना किसी आपत्ति के",
        guarantee_hinglish: "Guaranteed Leave · Bina Objection",
        active: "YES",
      },
      {
        tier_id: "TIER_3",
        level_range: "Level 15 – 20",
        fee_usd: "$800",
        guarantee_en: "Guaranteed Leave · Zero Objection",
        guarantee_hi: "गारंटीड लीव · बिना किसी आपत्ति के",
        guarantee_hinglish: "Guaranteed Leave · Bina Objection",
        active: "YES",
      },
      {
        tier_id: "TIER_4",
        level_range: "Level 20+",
        fee_usd: "$1,200",
        guarantee_en: "Guaranteed Leave · Zero Objection",
        guarantee_hi: "गारंटीड लीव · बिना किसी आपत्ति के",
        guarantee_hinglish: "Guaranteed Leave · Bina Objection",
        active: "YES",
      },
    ],
    nocRequests: [
      {
        request_id: "REQ-260418",
        submitted_at: "18 Nov 2026, 04:15 PM",
        host_id: "48291034",
        host_name: "Aanya Sharma",
        level_range: "Level 10 – 15",
        fee_usd: "$600",
        contact: "+91 98765 41209",
        reason: "Relocating broadcast schedule",
        payment_ref: "UTR9284019283",
        status: "APPROVED",
        certificate_no: "UDAN-NOC-2026-84219",
        approved_at: "19 Nov 2026",
        approved_by: "Authorized Director • Team Udan",
        admin_note: "Settlement verified. Full release granted with zero objection.",
      },
      {
        request_id: "REQ-260592",
        submitted_at: "21 Nov 2026, 11:30 AM",
        host_id: "51904412",
        host_name: "Rohan Verma",
        level_range: "Level 5 – 10",
        fee_usd: "$300",
        contact: "+91 98112 30944",
        reason: "Personal break from daily streaming",
        payment_ref: "UTR7741902311",
        status: "PENDING",
        certificate_no: "",
        approved_at: "",
        approved_by: "",
        admin_note: "Submitted online. Awaiting Admin verification.",
      },
    ],
    feedback: (() => {
      const daysAgo = (n: number) => {
        const d = new Date(Date.now() - n * 86400000);
        return {
          iso: d.toISOString(),
          label: d.toLocaleString("en-GB", {
            day: "2-digit",
            month: "short",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
            hour12: true,
          }),
        };
      };
      const d1 = daysAgo(1);
      const d3 = daysAgo(3);
      const d6 = daysAgo(6);
      const d9 = daysAgo(9);
      const d13 = daysAgo(13);
      const d18 = daysAgo(18);
      const d22 = daysAgo(22);
      const d27 = daysAgo(27);
      return [
        {
          feedback_id: "FB-904512",
          submitted_at: d1.label,
          created_at_iso: d1.iso,
          category: "APPRECIATION",
          rating: 5,
          host_id: "",
          host_name: "Anonymous Creator",
          anonymous: true,
          message:
            "Loved how transparent the weekly payout breakdown and Digital NOC certificate tracking are. Manager response time has been super quick.",
          status: "NEW",
          admin_note: "",
          sheet_synced: false,
        },
        {
          feedback_id: "FB-904480",
          submitted_at: d3.label,
          created_at_iso: d3.iso,
          category: "SUGGESTION",
          rating: 5,
          host_id: "49201844",
          host_name: "Meera Nair",
          anonymous: false,
          message:
            "Please add a weekend evening PK tournament bracket for acoustic singers—our live rooms get the highest gift engagement between 8 PM and 11 PM.",
          status: "REVIEWED",
          admin_note: "Added to December PK schedule review.",
          sheet_synced: false,
        },
        {
          feedback_id: "FB-904419",
          submitted_at: d6.label,
          created_at_iso: d6.iso,
          category: "SUPPORT",
          rating: 4,
          host_id: "52881019",
          host_name: "Kavya Joshi",
          anonymous: false,
          message:
            "Need lighting calibration tips for dual-screen PK battles on smartphone—my ring light creates slight glare on glasses.",
          status: "RESOLVED",
          admin_note: "Shared Host Training Center lighting guide.",
          sheet_synced: false,
        },
        {
          feedback_id: "FB-904372",
          submitted_at: d9.label,
          created_at_iso: d9.iso,
          category: "SUGGESTION",
          rating: 5,
          host_id: "51042983",
          host_name: "Arjun Kapoor",
          anonymous: false,
          message:
            "Direct links to Current Month and Previous Month Records right inside the Command Hub save so much time before weekly audits.",
          status: "RESOLVED",
          admin_note: "Implemented in Command Hub quick cards.",
          sheet_synced: false,
        },
        {
          feedback_id: "FB-904318",
          submitted_at: d13.label,
          created_at_iso: d13.iso,
          category: "COMPLAINT",
          rating: 3,
          host_id: "",
          host_name: "Anonymous Creator",
          anonymous: true,
          message:
            "Late-night PK room matchups sometimes take 10+ minutes to pair—can managers pre-schedule fixed opponent slots?",
          status: "REVIEWED",
          admin_note: "Coordinating fixed 10 PM IST PK slots.",
          sheet_synced: false,
        },
        {
          feedback_id: "FB-904265",
          submitted_at: d18.label,
          created_at_iso: d18.iso,
          category: "APPRECIATION",
          rating: 5,
          host_id: "47612098",
          host_name: "Priya Deshmukh",
          anonymous: false,
          message:
            "Best Poppo agency experience so far. Got my first weekly leaderboard bonus credited right on time with full clarity.",
          status: "RESOLVED",
          admin_note: "Thanked creator in agency broadcast.",
          sheet_synced: false,
        },
        {
          feedback_id: "FB-904210",
          submitted_at: d22.label,
          created_at_iso: d22.iso,
          category: "SUPPORT",
          rating: 4,
          host_id: "50318842",
          host_name: "Nisha Verma",
          anonymous: false,
          message:
            "Could we get a short Hindi walkthrough video on setting up external condenser mics with Android?",
          status: "REVIEWED",
          admin_note: "Queued for Host Training Center update.",
          sheet_synced: false,
        },
        {
          feedback_id: "FB-904155",
          submitted_at: d27.label,
          created_at_iso: d27.iso,
          category: "SUGGESTION",
          rating: 5,
          host_id: "48920114",
          host_name: "Devika Sen",
          anonymous: false,
          message:
            "Adding a monthly top-gifted host spotlight in the Studio Gallery would motivate new creators joining Team Udan.",
          status: "RESOLVED",
          admin_note: "Planned for next monthly showcase.",
          sheet_synced: false,
        },
      ];
    })(),
    agencyApplications: [],
    news: [
      {
        id: "news_1",
        tag: "LIVE BOOST",
        title_en: "New Weekly Host Bonus & Live Streaming Target Rewards Active",
        title_hi: "नया साप्ताहिक होस्ट बोनस और लाइव स्ट्रीमिंग टारगेट रिवॉर्ड शुरू",
        title_hinglish: "Naya Weekly Host Bonus aur Live Streaming Target Rewards Active",
        date: "Active Circular",
        link: "#hubSection",
        content:
          "All verified Team Udan live creators can now access weekly performance bonuses, direct payout support, and priority PK battle scheduling. Check your Creator Dashboard daily to track completed streaming hours and gift milestones.",
        pinned: true,
      },
      {
        id: "news_2",
        tag: "NOC POLICY",
        title_en: "Official Guaranteed Leave & NOC Rules Active",
        title_hi: "आधिकारिक गारंटीड लीव और NOC नियम लागू हैं",
        title_hinglish: "Official Guaranteed Leave aur NOC Rules Active Hain",
        date: "2026 Policy",
        link: "#nocSection",
        content:
          "Team Udan ensures 100% transparent creator rights. Agency NOC amounts shown (Level 5–10: $300, Level 10–15: $600, Level 15–20: $800, Level 20+: $1,200) are approximate reference estimates only—the final decision is taken strictly after direct conversation with the Agency Owner on WhatsApp or Poppo Live ID 2931185.",
        pinned: true,
      },
    ],
    buttons: [],
    faqs: [
      {
        id: "faq_1",
        q_en: "How can I start earning from Live Streaming with Team Udan?",
        q_hi: "मैं टीम उड़ान के साथ लाइव स्ट्रीमिंग से कमाई कैसे शुरू करूं?",
        q_hinglish: "Team Udan ke saath live streaming se earning kaise start karein?",
        a_en: "Download Poppo Live, go to Profile → My Agency, enter Official Agency ID 2931185, and tap Join. Once approved, start streaming daily to earn from gifts, hourly targets, and weekly bonuses.",
        a_hi: "Poppo Live डाउनलोड करें, Profile → My Agency में जाएं, आधिकारिक Agency ID 2931185 डालें और Join करें। अप्रूवल के बाद डेली लाइव आकर गिफ्ट्स, टारगेट और बोनस से कमाई करें।",
        a_hinglish:
          "Poppo Live download karein, Profile → My Agency me Official Agency ID 2931185 enter karke Join karein. Approval ke baad daily live karke gifts aur targets se earn karein.",
        active: "YES",
      },
      {
        id: "faq_2",
        q_en: "How does the Guaranteed Leave / NOC Policy work?",
        q_hi: "गारंटीड लीव / NOC पॉलिसी कैसे काम करती है?",
        q_hinglish: "Guaranteed Leave / NOC Policy kaise kaam karti hai?",
        a_en: "NOC follows our live level policy (Level 5–10: ~$300, Level 10–15: ~$600, Level 15–20: ~$800, Level 20+: ~$1,200). Please note these amounts are approximate estimates only—the final decision is taken strictly after direct conversation with the Agency Owner on WhatsApp or Poppo Live ID 2931185.",
        a_hi: "NOC के लिए दिए गए सभी अमाउंट (लेवल 5–10: $300, 10–15: $600, 15–20: $800, 20+: $1,200) केवल अनुमानित (Approx.) हैं। NOC पर अंतिम निर्णय सीधे एजेंसी ओनर से WhatsApp या Poppo ID 2931185 पर बातचीत के बाद ही लिया जाएगा।",
        a_hinglish:
          "NOC ke liye bataye gaye sabhi amounts ($300, $600, $800, $1,200) sirf approx. reference hain. Antim nirnay (final decision) sirf Agency Owner se WhatsApp ya Poppo ID 2931185 par conversation ke baad hi liya jayega.",
        active: "YES",
      },
      {
        id: "faq_3",
        q_en: "Where should I contact for Agency NOC or Leave?",
        q_hi: "एजेंसी NOC या लीव के लिए कहाँ संपर्क करें?",
        q_hinglish: "Agency NOC ya Leave ke liye kahan contact karein?",
        a_en: "Do not fill any online form or message third parties. Contact the Agency Owner directly on WhatsApp or send a message on Poppo Live ID 2931185 with your Host ID and current level.",
        a_hi: "कोई भी ऑनलाइन फॉर्म न भरें। अपनी Host ID और लेवल की जानकारी के साथ सीधे एजेंसी ओनर को WhatsApp या Poppo Live ID 2931185 पर मैसेज करें।",
        a_hinglish:
          "Koi online request form nahi bharna hai. Apni Host ID aur current level ke saath direct Agency Owner se WhatsApp par ya Poppo Live ID 2931185 par baat karein.",
        active: "YES",
      },
      {
        id: "faq_4",
        q_en: "How can I check my daily targets and contact support?",
        q_hi: "दैनिक लक्ष्य कैसे देखें और सपोर्ट से कैसे जुड़ें?",
        q_hinglish: "Daily targets kaise check karein aur support se kaise connect karein?",
        a_en: "Use the Creator Dashboard button in the Command Hub for daily live targets and payout milestones, or open the Creator Academy below for live setup guides and direct manager assistance.",
        a_hi: "लाइव आंकड़ों के लिए कमांड हब में Creator Dashboard खोलें या नीचे दिए गए Creator Academy बटन से ट्रेनिंग और सहायता प्राप्त करें।",
        a_hinglish:
          "Live metrics ke liye Command Hub me Creator Dashboard open karein ya niche Creator Academy button se direct training aur manager support lein.",
        active: "YES",
      },
    ],
    translations: {
      brand_sub: {
        en: "Official Live Creator Network",
        hi: "आधिकारिक लाइव क्रिएटर नेटवर्क",
        hinglish: "Official Live Creator Network",
      },
      hero_headline: {
        en: "Stream Live. Grow Fast. Earn Globally.",
        hi: "लाइव आएं। तेजी से बढ़ें। ग्लोबल कमाई करें।",
        hinglish: "Live Aayein. Grow Karein. Social Media Se Earn Karein.",
      },
      hero_sub: {
        en: "Partner with India's premier live-streaming creator agency. Receive daily gift payouts, PK battle bonuses, 24/7 host guidance, and written zero-objection NOC exit rights.",
        hi: "भारत की प्रीमियम लाइव-स्ट्रीमिंग क्रिएटर एजेंसी से जुड़ें। डेली गिफ्ट इनकम, PK बोनस, 24/7 मार्गदर्शन और 100% पारदर्शी NOC पॉलिसी पाएं।",
        hinglish:
          "India ki top live-streaming creator agency join karein. Daily gift income, PK bonus, 24/7 guidance aur 100% transparent NOC exit rights payein.",
      },
      btn_download: {
        en: "Download Poppo Live",
        hi: "पोप्पो लाइव डाउनलोड करें",
        hinglish: "Download Poppo Live",
      },
      btn_noc_jump: {
        en: "NOC & Leave Portal",
        hi: "NOC और लीव पोर्टल",
        hinglish: "NOC & Leave Portal",
      },
      sec_quick: {
        en: "Creator Command Hub",
        hi: "क्रिएटर कमांड हब",
        hinglish: "Creator Command Hub",
      },
      sec_earn: {
        en: "Social Media Live Earning Ecosystem",
        hi: "सोशल मीडिया लाइव अर्निंग इकोसिस्टम",
        hinglish: "Social Media Live Earning Ecosystem",
      },
      sec_agency: {
        en: "Official Agency Binding",
        hi: "आधिकारिक एजेंसी बाइंडिंग",
        hinglish: "Official Agency Binding",
      },
      agency_desc: {
        en: "Bind your Poppo Live profile with our verified Agency ID to activate transparent payout tracking, daily live targets, and dedicated manager onboarding.",
        hi: "तुरंत अर्निंग सपोर्ट, दैनिक लक्ष्य और VIP क्रिएटर सुविधाएं शुरू करने के लिए अपने Poppo Live अकाउंट को आधिकारिक एजेंसी आईडी से बाइंड करें।",
        hinglish:
          "Instant earning support, daily targets aur VIP creator perks ke liye apna Poppo Live account official Agency ID se bind karein.",
      },
      step_1: {
        en: "Open Poppo Live → Go to Profile → Tap 'My Agency'",
        hi: "Poppo Live खोलें → Profile पर जाएं → 'My Agency' दबाएं",
        hinglish: "Poppo Live open karein → Profile → 'My Agency' par tap karein",
      },
      step_2: {
        en: "Search Official Agency ID",
        hi: "आधिकारिक एजेंसी आईडी खोजें",
        hinglish: "Official Agency ID search karein",
      },
      step_3: {
        en: "Tap 'Join / Apply' for immediate creator onboarding",
        hi: "तुरंत जुड़ने के लिए 'Join / Apply' पर क्लिक करें",
        hinglish: "Instant onboarding ke liye 'Join / Apply' par tap karein",
      },
      sec_noc: {
        en: "Official NOC & Guaranteed Leave Policy",
        hi: "आधिकारिक NOC और गारंटीड लीव पॉलिसी",
        hinglish: "Official NOC & Guaranteed Leave Policy",
      },
      noc_sub: {
        en: "100% transparent exit policy. All listed level amounts are approximate reference only—final NOC decision is confirmed strictly after direct conversation with the Agency Owner on WhatsApp or Poppo ID 2931185.",
        hi: "100% पारदर्शी एग्ज़िट पॉलिसी। नीचे बताई गई सभी राशि अनुमानित (Approx.) हैं — अंतिम निर्णय सीधे एजेंसी ओनर से WhatsApp या Poppo ID 2931185 पर बातचीत के बाद ही लिया जाएगा।",
        hinglish:
          "100% transparent exit policy. Niche bataye gaye amounts sirf approx. reference hain — antim nirnay sirf Agency Owner se WhatsApp ya Poppo ID 2931185 par baat karne ke baad hi liya jayega.",
      },
      sec_faq: {
        en: "Frequently Asked Questions",
        hi: "अक्सर पूछे जाने वाले सवाल",
        hinglish: "Frequently Asked Questions",
      },
      sec_support: {
        en: "Need Pro Streaming Guidance?",
        hi: "प्रो स्ट्रीमिंग मार्गदर्शन चाहिए?",
        hinglish: "Need Pro Streaming Guidance?",
      },
      support_text: {
        en: "Open the Official Creator Academy for broadcast setup tutorials, gift-conversion strategies, and direct manager coaching.",
        hi: "लाइव सेटअप ट्यूटोरियल, कमाई बढ़ाने की रणनीति और सीधे मैनेजर मार्गदर्शन के लिए आधिकारिक क्रिएटर अकादमी खोलें।",
        hinglish:
          "Live setup tutorials, earning tips aur direct manager guidance ke liye Official Creator Academy open karein.",
      },
      sup_btn: {
        en: "Open Creator Academy",
        hi: "क्रिएटर अकादमी खोलें",
        hinglish: "Open Creator Academy",
      },
      footer_text: {
        en: "Official Live Streaming Agency Partner · Creator First Network",
        hi: "आधिकारिक लाइव स्ट्रीमिंग एजेंसी पार्टनर · क्रिएटर फर्स्ट नेटवर्क",
        hinglish: "Official Live Streaming Agency Partner · Creator First Network",
      },
      news_label: {
        en: "Live Bulletin",
        hi: "लाइव अपडेट",
        hinglish: "Live Bulletin",
      },
      sec_feedback: {
        en: "Creator Feedback & Voice Box",
        hi: "क्रिएटर फीडबैक और सुझाव बॉक्स",
        hinglish: "Creator Feedback & Suggestions",
      },
      feedback_sub: {
        en: "Share ideas, report payout or room issues, or send anonymous feedback directly to Team Udan management.",
        hi: "अपना सुझाव, शिकायत या अनुभव सीधे टीम उड़ान मैनेजमेंट को भेजें (गुमनाम विकल्प उपलब्ध है)।",
        hinglish:
          "Apne suggestions, complaints ya support feedback seedhe Team Udan management ko bhejein (Anonymous option ke saath).",
      },
      copied_toast: {
        en: "Agency ID copied to clipboard",
        hi: "एजेंसी आईडी कॉपी हो गई",
        hinglish: "Agency ID copy ho gayi",
      },
    },
    slotData: createDefaultSlotData(),
  };
}
