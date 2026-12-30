// Batch 16A - EVERY Hindi phrase of the daily morning message lives in this one file. Reword here, never in logic files.
// Placeholders look like {name}. Keep the spoken, simple style (what a farmer would say). The rules in
// BATCH16A_DAILY_MORNING_MESSAGE_PROMPT.md section 1 and 6 still apply: no "जी", no sell/hold/buy advice, no price prediction.
export const S = {
  // ---- greeting block (message top)
  greeting: '🙏 *सीताराम किसान भाइयो-बहनो!*',          // exact text required; used as the first line
  tithi: 'आज {paksha} की {tithi}',                       // {paksha} = शुक्ल पक्ष / कृष्ण पक्ष, {tithi} = tithi name
  tithiBold: 'आज *{paksha} की {tithi}*',                 // used for एकादशी, अमावस्या, पूर्णिमा
  tithiPoornima: 'आज *पूर्णिमा*',                         // used on पूर्णिमा (no paksha word)
  tithiAmavasya: 'आज *अमावस्या*',                         // used on अमावस्या
  pakshaShukla: 'शुक्ल पक्ष',
  pakshaKrishna: 'कृष्ण पक्ष',
  dateLine: '📅 {day}, {d} {m}',                          // Batch 17D: weekday, day, month of the post's IST date; the tithi follows after ' · '
  dateTithiSep: ' · ',
  tithiShort: '{paksha} {tithi}',                       // Batch 17D: tithi on the date line, no 'आज', no 'की'
  tithiShortBold: '*{paksha} {tithi}*',
  festival: '🎉 आज *{name}* है',                         // verified festival of the day
  pollYesterday: 'कल {pct}% साथियों ने "{answer}" कहा',    // {answer} comes from polls.json yes_label of yesterday's question
  pollYesterdayShort: 'कल {pct}% साथियों ने हाँ कहा',      // used when the question has no custom label
  // ---- weather
  weatherHeading: '☁️ *आज सागर का मौसम*',                   // Batch 17D layout: heading, then a temperature line, a rain line, then the next two days
  weatherTemp: '🌡️ {tmin}–{tmax}°C',                      // + ' · {sky}' when the day is dry (the sky word has no rain wording of its own)
  weatherTempSky: '🌡️ {tmin}–{tmax}°C · {sky}',
  weatherRain: '💧 {rain}',                                 // {rain} = the rain part of the ONE phrase from lib/weatherLine.js (S.wx below)
  weatherNext: 'कल: {a} · परसों: {b}',                     // next two days, compact
  weatherNextTwo: ['कल: {a}', 'परसों: {b}'],              // used when the two days do not fit on one short line
  weatherDay: '{tmin}–{tmax}°C, {wx}',                     // a day whose temperatures differ from today's; {wx} = S.wxDay phrase
  weatherDayRainOnly: '{wx}',                              // a day whose temperatures equal today's: the numbers are shown once, above
  // ---- Batch 18: the weather of all six districts of Sagar Sambhag (a section right after the Sagar weather block)
  districtHeading: '🗺️ *सागर संभाग के ज़िलों का मौसम*',
  districtNames: { Sagar: 'सागर', Damoh: 'दमोह', Panna: 'पन्ना', Tikamgarh: 'टीकमगढ़', Chhatarpur: 'छतरपुर', Niwari: 'निवाड़ी' },   // as in public.places
  districtLine: '{sym} {name} {tmin}–{tmax}° · {word}{soon}',   // one line per district, in the fixed order Sagar, Damoh, Panna, Tikamgarh, Chhatarpur, Niwari
  districtLineNone: '▫️ {name} · जानकारी अभी उपलब्ध नहीं',          // a district without a forecast is never dropped silently
  districtSoon: ' · कल-परसों बारिश',                                // added when light rain or more is expected tomorrow or the day after
  districtSym: { dry: '☀️', drizzle: '🌦️', light: '🌧️', moderate: '🌧️', heavy: '⛈️' },
  districtWord: { dry: 'बारिश नहीं', drizzle: 'हल्की बूँदाबाँदी', light: 'हल्की बारिश', moderate: 'मध्यम बारिश', heavy: 'भारी बारिश' },
  districtClosing: '📲 अपने गाँव का मौसम: kissansahyog.com/mausam',   // plain URL, WhatsApp makes it a link; message and card only, never spoken
  // ---- Batch 31: one weather block for the whole division, one link per post
  divisionHeading: '☁️ *आज का मौसम · सागर संभाग*',
  divisionLine: '{sky}, तापमान {tmin}° से {tmax}°C',
  divisionTemp: 'तापमान {tmin}° से {tmax}°C',
  divisionDry: 'आज बारिश नहीं',
  divisionSentence: '{temp}; {rain}।',
  divisionMinorToday: 'हल्की बूँदाबाँदी, खेत के काम पर असर नहीं',        // Batch 31F: under the rain-warning amount
  divisionMinorTomorrow: 'कल हल्की बूँदाबाँदी, खेत के काम पर असर नहीं',
  divisionRainToday: 'आज कुछ जगह {word} हो सकती है (करीब {mm} मिमी)',
  divisionRainTomorrow: 'कल कुछ जगह {word} हो सकती है (करीब {mm} मिमी)',
  divisionColdest: 'सबसे ठंडा: {name} ({tmin}°)',
  palaLine: '⚠️ पाले का खतरा: न्यूनतम तापमान {tmin}° तक जा सकता है। छोटी फसल और नर्सरी को ढकें।',
  officialWarningLine: '🚨 {text}',
  linkLine: '🔗 {url}',
  // ---- Batch 31 (part B): the new post. Weather advice block
  adviceHeading: '🌦 *मौसम और खेत सलाह · सागर संभाग*',
  adviceRisk: '⚠️ {text}',
  adviceAlso: '⚠️ साथ ही: {text}',
  adviceDo: '✅ *करें:* {text}',
  adviceDont: '🚫 *न करें:* {text}',
  adviceRemember: '⚠️ ध्यान रखें: {text}',
  adviceFallback: 'आज का मौसम अभी नहीं मिला; खेत पर निकलने से पहले अपने गाँव का मौसम देख लें।',
  expertSource: 'सलाह का स्रोत: {who}',
  expertPhrase: 'विशेषज्ञ द्वारा समीक्षित',
  // ---- festival, lead
  leadTitle: '⭐ *आज की सबसे जरूरी बात*',
  leadDeadlineFirst: '{title}: सिर्फ़ {days} दिन बाकी',
  leadDeadlineOne: '{title}: आख़िरी तारीख़ कल है',
  leadDeadlineLast: '{title}: आज आख़िरी दिन है',
  leadDeadlineDate: 'आख़िरी तारीख़: {date}',
  leadCountdown: [                                        // the one line of the last days, by days left: 0, 1, 2, 3
    '{who}: आज ही आवेदन करें ({where})।',
    '{who}: हो सके तो आज ही आवेदन कर दें ({where})।',
    '{who}: {date} तक {where} जाकर आवेदन पूरा करें।',
    '{who} {date} तक आवेदन कर दें ({where})।',
  ],
  leadLineSource: '{line} स्रोत: {source}',
  // one reminder line under the day's block, on the days a deadline does not lead
  reminderDays: '⏳ *{title}:* आख़िरी तारीख़ {date}, अभी {days} दिन बाकी',
  reminderOne: '⏳ *{title}:* आख़िरी तारीख़ कल है ({date})',
  reminderLast: '⏳ *{title}:* आज आख़िरी दिन है ({date})',
  teaserDeadline: '{title} की आख़िरी तारीख़ की याद',
  leadWhere: 'आवेदन कहाँ: {where}',
  leadSource: 'स्रोत: {source}',
  leadMove: '{crop} का भाव ₹{from} से ₹{to} प्रति क्विंटल दर्ज हुआ है',
  leadMoveBasis: '({n} मंडियों के दोनों दिन के भाव से)',
  leadMoveNote: 'यह सिर्फ़ दर्ज भाव है। अपनी मंडी का भाव देखकर ही फ़ैसला लें।',
  leadWarningHead: 'ऊपर दी गई मौसम चेतावनी आज सबसे अहम है।',
  leadWarningNote: 'अपने गाँव का मौसम देखते रहें।',
  // ---- weekday themes (title lines, fixed closing lines)
  themeScheme: '🏛️ *योजना और पैसा*',
  themeMela: '🎪 *किसान मेला काउंटडाउन*',
  themeFestival: '🪔 *त्योहार और खेती*',
  themeSawaal: '🙋 *किसान का सवाल*',
  themeGyaan: '📘 *आज का ज्ञान*',
  themePest: '🔍 *फसल की पहचान*',
  themeSaving: '💡 *खेती में बचत*',
  themeKahawat: '🪔 *शनिवार की कहावत*',
  themeRecap: '🗓️ *इस हफ़्ते संभाग में*',
  schemeWho: 'किसके लिए: {who}',
  schemeNext: 'अगली तारीख़: {date}',
  schemeApply: 'कहाँ जाएँ: {where}',
  festivalDays: '{title}: {days} दिन बाद ({date})',
  sawaalQuestion: '"{text}"',
  sawaalMore: '👉 पूरा जवाब नीचे के लिंक पर पढ़ें।',
  pestSee: 'क्या देखें: {text}',
  pestDo: 'क्या करें: {text}',
  kahawatMeaningLine: 'मतलब: {meaning}',
  kahawatLesson: '🌾 खेत में भी यही बात है: {lesson}',
  kahawatFolk: 'लोक कहावत',
  kahawatBy: '— {who}',
  kahawatNotForecast: '(लोक कहावत, मौसम की भविष्यवाणी नहीं)',
  recapDeadline: '📌 {title}: {date} तक',
  recapFact: '🏛️ {text}',                                   // Batch 31F: one money or scheme fact, never only a title and an audience
  // Batch 31F: sentences with no fact in them; the lint refuses a post that holds one
  fillerLines: ['आज मौसम से कोई ख़ास ख़तरा नहीं; खेत के रोज़ के काम करें।', 'आज का मौसम खेत के काम के लिए सामान्य है; रोज़ के काम करें।', 'मौसम से आज कोई बड़ी चिंता नहीं; खेत का एक चक्कर ज़रूर लगाएँ।', '👉 इसे अपने खेत में देखकर अपनाएँ।', '👉 इस हफ़्ते अपने खेत पर यह आज़माएँ।', '👉 अपने कागज़ अभी से तैयार रखें।', '👉 आने वाले हफ़्ते की तारीख़ें नोट कर लें।', 'तारीख़ नोट कर लें।'],
  // ---- crop line, mandi box, teaser, nearby
  cropLineHeading: '🌱 *आज का काम*',
  boxHeader: '🛒 *मंडी भाव · सागर संभाग* ({date} के दर्ज भाव)',
  boxHeaderOld: '🛒 *मंडी भाव · सागर संभाग* ({date} के दर्ज भाव, कल के नहीं)',
  boxLine: '▪️ {crop} ₹{price} · {n} मंडियों का औसत{change}',
  boxChange: ' · {arrow}₹{delta}',
  boxSame: ' · ▬',
  boxOldDated: '{crop} ₹{price} ({date})',                      // a crop priced on an earlier day than the heading says so
  boxOldItem: '{crop} ₹{price}',                             // Batch 31F: one price of the short old-price line
  boxWeekChange: ' · हफ़्ते भर में {arrow}₹{delta}',         // Batch 31F: Sunday
  boxWeekSame: ' · हफ़्ते भर में वैसा ही',
  teaser: '👉 *कल:* {text}',
  teasers: {
    scheme: 'योजना और पैसे की एक काम की बात',
    mela: 'किसान मेले की उलटी गिनती',
    sawaal: 'एक किसान साथी का सवाल और जवाब',
    gyaan: 'आज का ज्ञान, खेत के काम की एक बात',
    pest: 'खेत में कौन-सा निशान देखें',
    saving: 'खेती में बचत का एक तरीका',
    kahawat: 'शनिवार की कहावत',
    recap: 'हफ़्ते भर का हाल',
  },
  nearbyHeading: '📍 *अपने आसपास*',
  nearbyLine: '{category} — {place} क्षेत्र',
  listingCategory: { equipment: 'कृषि यंत्र किराये पर', transport: 'ढुलाई के लिए गाड़ी', agri_inputs: 'खेती का सामान', bhusa: 'भूसा', land: 'खेत की ज़मीन', labour: 'खेत के मज़दूर', produce: 'उपज', livestock: 'पशु', seeds: 'बीज' },
  // ---- Batch 31C: the second block (one item every day) and the poll question in the message
  secondFair: '🎪 अगला किसान मेला: {title}{place} — {dates}  ({days} दिन बाकी)',
  secondFairPlace: ', {place}',
  secondNearbyOne: '📍 {line}',
  secondMoney: '💰 {text}',
  pollQuestion: '🗳️ आज का सवाल: {question}',
  pollBelow: 'जवाब नीचे पोल में 👇',
  // ---- words that make an answer unfit to quote (medicine, dose, product, quantity)
  doseWords: ['दवा', 'दवाई', 'कीटनाशक', 'फफूंदनाशक', 'खरपतवारनाशक', 'रसायन', 'छिड़क', 'स्प्रे', 'मिली', 'मिलीलीटर', 'लीटर', 'किलो', 'ग्राम', 'क्विंटल बीज', 'प्रति एकड़', 'प्रति हेक्टेयर', 'घोल', 'इंजेक्शन', 'टीका', 'गोली', 'यूरिया', 'डीएपी', 'पोटाश', 'सल्फर', 'ज़िंक', 'जिंक'],
  // ---- words the new post must never contain (lint)
  chemicalWords: ['कीटनाशक', 'फफूंदनाशक', 'खरपतवारनाशक', 'यूरिया', 'डीएपी', 'क्लोरपायरीफॉस', 'इमिडाक्लोप्रिड', 'मैंकोज़ेब', 'कार्बेन्डाजिम', 'प्रोपिकोनाज़ोल', 'ग्लाइफोसेट', 'डाइमेथोएट', 'imidacloprid', 'chlorpyrifos', 'mancozeb', 'carbendazim', 'propiconazole', 'glyphosate', 'dimethoate'],
  doseUnits: ['ग्राम', 'मिली', 'लीटर', 'किलो', 'ml', 'kg', 'gm'],
  bestPriceWords: ['सबसे ऊँचा भाव', 'सबसे अच्छा भाव', 'सबसे ऊंचा भाव', 'highest price', 'best price'],
  imdWords: ['IMD', 'आईएमडी'],
  // ---- voice (new post)
  voiceMillimetre: ['मिमी', 'मिलीमीटर'],                 // Batch 31F: the short form as written -> as spoken
  voiceDecimal: 'दशमलव',
  voicePmKisanApp: ['PM-Kisan', 'पी एम किसान'],         // Batch 31NY: the new year lead only
  voiceHello: 'सीताराम किसान भाइयो!',
  voiceToday: 'आज {date} है।',
  voiceRisk: 'ध्यान दें, {text}',
  voiceDo: 'करें, {text}',
  voiceDont: 'न करें, {text}',
  voicePricesYesterday: 'अब कल के दर्ज मंडी भाव सुनिए।',
  voicePrices: 'अब {date} के दर्ज मंडी भाव सुनिए।',
  voicePrice: '{crop}, {price}',
  voicePriceDated: '{crop}, {price}, {date} का भाव',       // Batch 31F: an older price in a mixed box
  voiceChangeUp: '{delta} ऊपर',
  voiceChangeDown: '{delta} नीचे',
  voiceWeekUp: 'हफ़्ते भर में {delta} ऊपर',                 // Batch 31F: Sunday
  voiceWeekDown: 'हफ़्ते भर में {delta} नीचे',
  // ---- aaj ka kaam
  workHeader: '🌾 *आज का काम*',
  workItem: '✅ {text}',
  // ---- mandi
  mandiHeader: '🛒 *कल की मंडी · सागर संभाग*',
  mandiHeaderOld: '🛒 *मंडी का भाव · सागर संभाग* ({date} के भाव)', // used when the data date is older than yesterday
  mandiLine: '▪️ *{crop}* ₹{price}/क्विंटल {arrow}{delta}',   // one entry per crop; arrow ▲ ▼ ▬, delta "₹20"; the MSP gap goes right under it
  mandiBest: '🏆 सबसे ऊँचा {crop} भाव: {market} ₹{price}',   // headline crop only, after the last crop entry
  mandiNone: '🛒 *मंडी*\nमंडी के ताज़ा आँकड़े अभी नहीं आए',
  mandiArrowUp: '▲',
  mandiArrowDown: '▼',
  mandiArrowFlat: '▬',
  mandiSame: 'वैसा ही',
  // ---- MSP line
  mspBelow: '    MSP ({season}) से ₹{gap} नीचे',            // season like 2026-27; indented under its crop entry
  mspAbove: '    MSP ({season}) से ₹{gap} ऊपर',
  mspAt: '    MSP ({season}) के बराबर',
  noteMark: 'ℹ️ ',                                         // Batch 17D: prefix of the procurement / ask-KVK lines (their wording below is unchanged)
  procurementActive: 'सरकारी खरीद चालू: {details}',         // only with a verified active window
  procurementUntil: '{crop}: {date} तक',                  // default detail of an active procurement window
  procurementAsk: 'MSP से नीचे है। खरीद की जानकारी KVK सागर ({phone}) या कृषि विभाग से पूछें।', // exact wording required
  // ---- bhav ka rujhan
  rujhanHeader: '📈 *भाव का रुझान*',
  rujhanUp: '{crop} पिछले 3 दिन से बढ़ा है।',
  rujhanDown: '{crop} पिछले 3 दिन से घटा है।',
  rujhanMixed: '{crop} पिछले 3 दिन में ऊपर-नीचे रहा है।',
  rujhanWeather: 'अगले दो दिन बारिश हो सकती है (करीब {mm} मिमी तक)।',  // plain weather fact, separate sentence; only when light rain or more is expected
  rujhanDisclaimer: '(यह रुझान है, पक्की बात नहीं।)',      // fixed line, exact
  // ---- rotating slot
  slotScheme: '📋 *योजना की खबर*',
  slotSchemeLine: '{title} - {who}',
  slotSchemeDeadline: 'आख़िरी तारीख़: {date} ({days} दिन बाकी)',
  slotSchemeSource: 'स्रोत: {source}',
  slotCountdown: '⏳ *{text}*',
  countdownSowing: 'रबी बुवाई की खिड़की में {days} दिन बाकी',
  countdownScheme: '{title}: {days} दिन बाकी',
  slotSaving: '💡 *आज की बचत*',
  slotGyaan: '📘 *मंडी का ज्ञान*',
  slotKahawat: '🗣️ *आज की कहावत*',
  slotRecap: '📊 *इस हफ़्ते का हाल*',
  // ---- Batch 21: the weekly menu (the old keys above stay: MORNING_CONTENT=off needs them)
  slotUpcoming: '⏳ *अब आगे क्या?*',
  slotMoney: '💰 *पैसे से जुड़ा एक तथ्य*',
  slotKnow: '❓ *क्या आप जानते हैं?*',
  slotHowto: '📝 *ऐसे करें आवेदन*',
  upcomingWindow: '{title}: {days} दिन बाकी ({date} तक)',
  upcomingEvent: '{title}: {days} दिन बाद ({date})',
  upcomingEventRange: '{title}: {days} दिन बाद ({date} से {date2})',
  upcomingPlace: ' · {place}',
  // ---- Batch 24: the fairs get their own heading (any weekday)
  slotMela: '🎪 *किसान मेला*',
  melaRunning: '{title}: आज चल रहा है ({date} तक)',
  // ---- Batch 31: the Tuesday fair countdown and the 7-day / 1-day reminders (they replace the daily fair block)
  melaCountdownHeading: '🎪 *किसान मेला काउंटडाउन*',
  melaName: '{title} · {place}',
  melaDates: '{date} से {date2}',
  melaDaysLeft: 'सिर्फ़ {days} दिन बाकी',
  melaWhy: 'क्यों जाएँ: {why}',
  melaNext: 'अगला मेला: {title} · {place} ({date})',
  melaRemember: 'तारीख़ नोट कर लें।',
  melaReminder7: '🎪 7 दिन बाद {title}, {place} ({date} से)',
  melaReminder1: '🎪 कल से {title}, {place}',
  recapMelaLine: '🎪 {title}: {days} दिन बाद ({date})',
  schemeNews: '{title} - {news}',
  schemeAction: '{action}',
  sourceWithDate: 'स्रोत: {source}, {date}',
  howtoPremium: '{premium}',
  howtoCarry: 'साथ ले जाएँ: {docs}',
  howtoWhere: 'जहाँ: {where}',
  howtoLast: 'आख़िरी तारीख़: {date}',
  kahawatMeaning: 'मतलब: {meaning}',
  kahawatSource: '({source})',
  cohortLine: '{a} से {b} के बीच बोई गेहूं की {stage} का समय अब है (बुवाई के {x}-{y} दिन बाद)',   // Batch 21B: the dates are computed (lib/workRules.js)
  recapLine: '{crop}: इस हफ़्ते {arrow}{delta}',            // facts only
  recapLineFlat: '{crop}: इस हफ़्ते लगभग वैसा ही',
  // ---- closing
  closing1: '🗳️ आज का सवाल नीचे पोल में 👇',
  closing2: '🌐 kissansahyog.com/msp',
  // ---- general
  dataDateLabel: '{d} {m}',                                 // "12 अक्टूबर"
  months: ['जनवरी', 'फ़रवरी', 'मार्च', 'अप्रैल', 'मई', 'जून', 'जुलाई', 'अगस्त', 'सितंबर', 'अक्टूबर', 'नवंबर', 'दिसंबर'],
  monthAliases: [['अक्तूबर', 'अक्टूबर']],                    // other spellings read as the same month when a text is checked for dates (Batch 27)
  deadlineWords: ['तक', 'से पहले'],                          // "25 नवंबर तक" / "25 नवंबर से पहले" = a deadline date inside a text (Batch 27)
  kvkLateSowing: 'देर से बुवाई: {date} तक बो सकते हैं',            // Batch 29: an answer from the admin KVK tab (late-sown wheat); {date} = "5 जनवरी"
  kvkLateSeed: 'बीज {pct}% ज़्यादा लगता है',                     // Batch 29: joined to the line above when KVK also gave the extra seed
  weekdays: ['रविवार', 'सोमवार', 'मंगलवार', 'बुधवार', 'गुरुवार', 'शुक्रवार', 'शनिवार'],
  tithiNames: ['प्रतिपदा', 'द्वितीया', 'तृतीया', 'चतुर्थी', 'पंचमी', 'षष्ठी', 'सप्तमी', 'अष्टमी', 'नवमी', 'दशमी', 'एकादशी', 'द्वादशी', 'त्रयोदशी', 'चतुर्दशी', 'पूर्णिमा', 'अमावस्या'],
  // ---- weather words (WMO code groups)
  sky: { clear: 'साफ़ आसमान', fewClouds: 'कुछ बादल', cloudy: 'बादल', fog: 'कोहरा', lightRain: 'हल्की बारिश', rain: 'बारिश', heavyRain: 'तेज़ बारिश', storm: 'आँधी-बिजली' },  // Batch 17B: the weather phrase only ever uses clear/fewClouds/cloudy/fog from here (lib/weatherLine.js)
  // ---- Batch 17B: the one weather phrase (lib/weatherLine.js picks by the rain level; {sky} is a sky word above)
  wx: {
    dry: '{sky}, आज बारिश नहीं',
    drizzle: 'हल्की बूँदाबाँदी संभव (करीब {mm} मिमी)',
    light: 'हल्की बारिश संभव, संभावना {p}% (करीब {mm} मिमी)',
    moderate: 'मध्यम बारिश संभव, संभावना {p}% (करीब {mm} मिमी)',
    heavy: 'भारी बारिश की चेतावनी, संभावना {p}% (करीब {mm} मिमी)',
  },
  wxProbless: {   // used when only a day total is known and no chance (%) came with it
    light: 'हल्की बारिश संभव (करीब {mm} मिमी)', moderate: 'मध्यम बारिश संभव (करीब {mm} मिमी)', heavy: 'भारी बारिश की चेतावनी (करीब {mm} मिमी)',
  },
  wxDay: { dry: 'बारिश नहीं', drizzle: 'हल्की बूँदाबाँदी', light: 'हल्की बारिश (करीब {mm} मिमी)', moderate: 'मध्यम बारिश (करीब {mm} मिमी)', heavy: 'भारी बारिश (करीब {mm} मिमी)' },
  // spoken (voice) sentences - natural speech, no abbreviations; {mm} {p} are digits that the voice step turns into Hindi words
  wxVoiceSky: { clear: 'सागर में आज आसमान साफ़ रहेगा', fewClouds: 'सागर में आज आसमान में कुछ बादल रहेंगे', cloudy: 'सागर में आज आसमान में बादल छाए रहेंगे', fog: 'सागर में आज सुबह कोहरा रहेगा' },
  wxVoice: {
    dry: '{sky}, और आज बारिश नहीं होगी',
    drizzle: 'सागर में आज हल्की बूँदाबाँदी हो सकती है, करीब {mm} मिलीमीटर',
    light: 'सागर में आज हल्की बारिश हो सकती है, संभावना {p}% की है, करीब {mm} मिलीमीटर',
    moderate: 'सागर में आज मध्यम बारिश हो सकती है, संभावना {p}% की है, करीब {mm} मिलीमीटर',
    heavy: 'सागर में आज भारी बारिश की चेतावनी है, संभावना {p}% की है, करीब {mm} मिलीमीटर',
  },
  wxVoiceProbless: { light: 'सागर में आज हल्की बारिश हो सकती है, करीब {mm} मिलीमीटर', moderate: 'सागर में आज मध्यम बारिश हो सकती है, करीब {mm} मिलीमीटर', heavy: 'सागर में आज भारी बारिश की चेतावनी है, करीब {mm} मिलीमीटर' },
  // ---- Batch 18 (P3): the ONE spoken district sentence (names only the districts with rain today or tomorrow; the mausam link is never spoken)
  voiceDistrictRain: 'आज या कल {names} में बारिश हो सकती है',
  voiceDistrictDry: 'सागर संभाग के किसी भी ज़िले में आज बारिश नहीं होगी',
  voiceDistrictAnd: ' और ',
  voicePala: 'पाले का खतरा है, छोटी फसल और नर्सरी को ढकें।',
  voiceDistrictOthers: 'अन्य ज़िलों',
  // ---- poll file labels
  pollFileTitle: 'आज का सवाल',
  // ---- card (image)
  cardBrand: 'किसान सहयोग',
  cardWeatherTitle: 'आज का मौसम · सागर',
  cardMaxMin: 'अधिकतम {tmax}° · न्यूनतम {tmin}°',
  cardPriceTitle: 'मंडी भाव · {unit} ({date})',
  cardUnit: '₹ प्रति क्विंटल',
  cardFooter: 'पूरी जानकारी: kissansahyog.com · जय किसान',
  cardGreeting: 'सीताराम किसान भाइयो!',
  cardSub: '{day}, {d} {m} · सागर संभाग',
  weekdaysShort: ['रवि', 'सोम', 'मंगल', 'बुध', 'गुरु', 'शुक्र', 'शनि'],
  cardWind: 'हवा {wind} किमी/घंटा',
  cardDayRain: 'बारिश {mm} मिमी',
  cardDayDry: 'बारिश नहीं',
  cardBestMandi: 'ऊँचा: {market}',
  cardToday: 'आज',
  cardSchemeTitle: 'आज की योजना · {title}',
  cardTaskTitle: 'आज का काम',
  cardTipTitle: 'आज की सलाह',
  cardDistrictTitle: 'सागर संभाग के ज़िले',                  // Batch 18: the district strip on the card
  cardDistrictHint: 'अपने गाँव का मौसम: kissansahyog.com/mausam',
  cardDistrictNone: 'जानकारी नहीं',
  cardDistrictSoon: 'कल-परसों बारिश',
  cardWeekNote: '(बदलाव हफ़्ते भर का)',                  // Batch 31F: Sunday
  cardOldNote: '({date} के भाव)',                        // card note when the prices are older than yesterday
  cardNoData: 'आज के आँकड़े अभी नहीं आए',
}

export function fmt(template, vars = {}) {
  return String(template).replace(/\{(\w+)\}/g, (_, k) => (vars[k] === undefined || vars[k] === null ? '' : String(vars[k])))
}
