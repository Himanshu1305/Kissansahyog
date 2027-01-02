// Legal page content (Privacy Policy + Terms of Use). Like disclaimers.js, this
// is an i18n content source: each point is { hi, en } and both languages are
// rendered together (Hindi first) so the page is fully bilingual regardless of
// the selected UI language.
//
// LEGAL REVIEW PENDING: this is a plain-language placeholder written to avoid a
// 404 and set honest expectations. Have it reviewed by counsel before public
// launch. Contact for data/legal queries: hello@kissansahyog.com

export { termsOfUse, termsNote } from './termsContent.js'

// Batch 33: rewritten for the Android app, OTP login and account deletion. It must say the same as docs/store/data-safety-answers.md.
export const PRIVACY_UPDATED = { hi: 'अपडेट: 2 जनवरी 2027', en: 'Updated: 2 January 2027' }

export const privacyPolicy = [
  {
    title: { hi: 'यह नीति किसके लिए है', en: 'What this policy covers' },
    hi: 'यह नीति किसान सहयोग की वेबसाइट (kissansahyog.com) और Android ऐप दोनों के लिए है। किसान सहयोग के स्वामी और संचालक श्री अभिनन्दन दीक्षित हैं। वेबसाइट और ऐप USD Vision AI LLP ने बनाए हैं; वही इनका रखरखाव करती है और Google Play पर ऐप प्रकाशित करती है।',
    en: 'This policy covers both the Kissan Sahyog website (kissansahyog.com) and the Android app. Kissan Sahyog is owned and run by Shri Abhinandan Dixit. USD Vision AI LLP built and maintains the website and app, and publishes the app on Google Play.',
  },
  {
    title: { hi: 'हम क्या जानकारी लेते हैं', en: 'What we collect' },
    hi: 'देखने के लिए खाता ज़रूरी नहीं है। खाता बनाने पर: नाम, गाँव या कस्बा, और मोबाइल नंबर या ईमेल (ईमेल वाले खाते में पासवर्ड भी, जो सुरक्षित रूप में रखा जाता है)। आप चाहें तो: ज़मीन, मुख्य फसलें, पसंदीदा मंडी और WhatsApp पर जानकारी पाने की सहमति (शुरू में बंद)। लिस्टिंग डालने पर: उसका विवरण, जगह और फ़ोटो। फ़ॉर्म भरने पर: आपका संदेश, सवाल या कहानी, और संपर्क अगर आप दें।',
    en: 'You do not need an account to look around. When you create an account: name, village or town, and mobile number or email (an email account also has a password, stored in protected form). If you choose: land, main crops, preferred mandi and consent to receive information on WhatsApp (off to begin with). When you post a listing: its details, place and photos. When you fill in a form: your message, question or story, and your contact if you give it.',
  },
  {
    title: { hi: 'अपने-आप दर्ज होने वाली जानकारी', en: 'What is recorded automatically' },
    hi: 'लिस्टिंग कितनी बार देखी गई, "नंबर देखें" कितनी बार दबाया गया, और वे खोजें जिनका कोई नतीजा नहीं मिला। गिनती सही रखने और गलत इस्तेमाल रोकने के लिए ऐप या ब्राउज़र एक रैंडम नंबर बनाता है; यह आपके फ़ोन की असली पहचान (IMEI या विज्ञापन आईडी) नहीं है। सुरक्षा के लिए लॉगिन की कोशिशें और इंटरनेट पता (IP) कुछ समय के लिए दर्ज हो सकते हैं।',
    en: 'How often a listing is viewed, how often "show number" is pressed, and searches that found nothing. To keep counts right and prevent misuse, the app or browser creates a random number; it is not your phone’s real identity (IMEI or advertising ID). For security, login attempts and the internet address (IP) may be recorded for some time.',
  },
  {
    title: { hi: 'इसका उपयोग कैसे होता है', en: 'How it is used' },
    hi: 'खाता चलाने, आपकी लिस्टिंग दूसरों को दिखाने, आपके पास के ऑफ़र, मंडी भाव और मौसम दिखाने, आपके संदेश का जवाब देने और गलत इस्तेमाल रोकने के लिए। आपकी लिस्टिंग और उसकी फ़ोटो सबको दिखती है। आपका नाम और नंबर तभी दिखता है जब कोई उपयोगकर्ता सूचना पढ़कर संपर्क करना चुनता है, और तब नहीं जब आपने इसे छिपाने का विकल्प चुना हो। आपकी लिस्टिंग के बारे में मदद के लिए हम या हमारे किसान मित्र (गाँव में काम करने वाले साथी) आपसे फ़ोन या WhatsApp पर संपर्क कर सकते हैं; इसके लिए उन्हें आपका नाम, गाँव और नंबर दिया जाता है। छिपाने पर भी, जिस लिस्टिंग पर आपने नंबर दिखाने की सहमति दी है, उसमें नंबर दिखेगा।',
    en: 'To run your account, show your listing to others, show offers, mandi prices and weather near you, reply to your messages and prevent misuse. Your listing and its photos are visible to everyone. Your name and number are shown only when a user reads the notice and chooses to make contact, and not if you chose to keep them hidden. To help with your listing, we or our Kisan Mitras (our helpers in the villages) may contact you by phone or WhatsApp; for this they are given your name, village and number. Even then, a listing on which you agreed to show your number will show it.',
  },
  {
    title: { hi: 'मोबाइल नंबर और OTP', en: 'Mobile number and OTP' },
    hi: 'मोबाइल से लॉगिन के लिए आपका नंबर SMS सेवा 2Factor को भेजा जाता है, ताकि OTP आप तक पहुँचे। ऐप आपके SMS नहीं पढ़ता। अपना OTP किसी को न बताएँ; हम फ़ोन करके OTP कभी नहीं माँगते।',
    en: 'To log in by mobile, your number is sent to the SMS service 2Factor so that the OTP reaches you. The app does not read your SMS. Never share your OTP; we never call to ask for it.',
  },
  // Location: states only what the code does (userLocation.js, postPosition.js, weatherApiV2.js, locationStore.js, places.js).
  {
    title: { hi: 'आपकी लोकेशन', en: 'Your location' },
    hi: 'लोकेशन देना ज़रूरी नहीं है; आप गाँव या कस्बा लिख सकते हैं। ऐप सिर्फ़ अनुमानित लोकेशन लेता है, वह भी तब जब ऐप खुला हो और आप अनुमति दें; बैकग्राउंड में कभी नहीं। यह आपके पास के ऑफ़र, मंडी भाव, मौसम और दूरी दिखाने के काम आती है और आपके फ़ोन या ब्राउज़र में ही सेव रहती है। मौसम के लिए जगह को लगभग 10 किमी तक गोल करके हमारे मौसम-भंडार और मौसम सेवा Open-Meteo को भेजा जाता है। जगह का नाम बताने के लिए लोकेशन नक्शा सेवा BigDataCloud को भेजी जा सकती है, और जो नाम आप नक्शे पर खोजें वह OpenStreetMap को जाता है। लिस्टिंग डालते समय "अभी की लोकेशन" चुनने पर जगह लगभग 500 मीटर तक गोल करके लिस्टिंग के साथ सेव होती है और सबको दिख सकती है। "बदलें" या "मेरी लोकेशन हटाएँ" से इसे बदलें या हटाएँ; फ़ोन या ब्राउज़र की सेटिंग में अनुमति भी बंद कर सकते हैं।',
    en: 'Sharing your location is optional; you can type your village or town. The app uses only your approximate location, and only while it is open and you allow it; never in the background. It is used to show offers, mandi prices, weather and distances near you, and is saved only on your phone or in your browser. For weather, the place is rounded to about 10 km and sent to our weather store and the weather service Open-Meteo. To name your place, the location may be sent to the map service BigDataCloud, and a name you look up on the map goes to OpenStreetMap. If you choose "current location" while posting a listing, the place is rounded to about 500 m, saved with the listing and can be seen by everyone. Use "Change" or "Clear my location" to change or remove it; you can also turn off the permission in your phone or browser settings.',
  },
  {
    title: { hi: 'माइक और बोलकर खोज', en: 'Microphone and voice search' },
    hi: 'माइक सिर्फ़ तब चलता है जब आप बोलकर खोजने का बटन दबाते हैं। ऐप में आपके फ़ोन की अपनी आवाज़ सेवा (आमतौर पर Google) सुनकर शब्द लिखती है; रिकॉर्डिंग हमारे पास नहीं आती। वेबसाइट पर यह काम आपके फ़ोन या ब्राउज़र की सेवा (जैसे Google या Apple) करती है, या छोटी रिकॉर्डिंग हमारे सर्वर से होकर Google की Gemini सेवा को जाती है। हम रिकॉर्डिंग सेव नहीं करते।',
    en: 'The microphone works only when you press the voice search button. In the app, your phone’s own voice service (usually Google) listens and writes the words; the recording does not come to us. On the website, your phone or browser’s service (for example Google or Apple) does this, or the short recording goes through our server to Google’s Gemini service. We do not save the recording.',
  },
  {
    title: { hi: 'आपके फ़ोन में क्या रहता है', en: 'What stays on your phone' },
    hi: 'आपका लॉगिन, चुनी हुई जगह, भाषा और जिन लोगों को आपने ब्लॉक किया है उनकी सूची। ऐप मंडी भाव, मौसम और लिस्टिंग जैसी सार्वजनिक जानकारी की एक छोटी कॉपी भी रखता है, ताकि नेटवर्क न होने पर वह दिखे। लॉगआउट करने पर लॉगिन हट जाता है और ऐप हटाने पर यह सब हट जाता है।',
    en: 'Your login, chosen place, language, and the list of people you have blocked. The app also keeps a small copy of public information, such as mandi prices, weather and listings, so it can be shown without a network. Logging out removes the login, and uninstalling the app removes all of it.',
  },
  {
    title: { hi: 'हम क्या नहीं करते', en: 'What we do not do' },
    hi: 'हम आपका डेटा बेचते नहीं, कोई भुगतान नहीं संभालते, और विज्ञापन के लिए डेटा साझा नहीं करते। ऐप में विज्ञापन या ट्रैकिंग का कोई टूल नहीं है। सेवा चलाने के लिए डेटा इन कंपनियों के सिस्टम से गुज़रता है: Supabase (डेटाबेस, मुंबई), Cloudflare (वेबसाइट), 2Factor (SMS), Resend (ईमेल) और ऊपर बताई गई नक्शा, मौसम और आवाज़ सेवाएँ। कानून के तहत माँगे जाने पर जानकारी देनी पड़ सकती है।',
    en: 'We do not sell your data, do not process any payments, and do not share data for advertising. The app has no advertising or tracking tools. To run the service, data passes through the systems of these companies: Supabase (database, Mumbai), Cloudflare (website), 2Factor (SMS), Resend (email) and the map, weather and voice services named above. We may have to give information when the law requires it.',
  },
  {
    title: { hi: 'खाता हटाना और सहमति वापस लेना', en: 'Deleting your account and withdrawing consent' },
    hi: 'प्रोफ़ाइल पेज से आप WhatsApp की सहमति वापस ले सकते हैं या खाता हटा सकते हैं। खाता हटाने पर आपकी प्रोफ़ाइल, लॉगिन, सभी लिस्टिंग और उनकी फ़ोटो हमेशा के लिए हट जाती हैं। ऐप के बिना हटवाने का तरीका "खाता हटाएँ" पेज (/delete-account) पर है। खाता रहने तक आपकी जानकारी रखी जाती है। यह डिजिटल व्यक्तिगत डेटा संरक्षण (DPDP) नियम, 2025 की भावना के अनुरूप है।',
    en: 'On the Profile page you can withdraw your WhatsApp consent or delete your account. Deleting it permanently removes your profile, login, all your listings and their photos. The "Delete account" page (/delete-account) explains how to ask without the app. Your information is kept while your account exists. This follows the spirit of the Digital Personal Data Protection (DPDP) Rules, 2025.',
  },
  {
    title: { hi: 'बच्चे', en: 'Children' },
    hi: 'यह सेवा 18 साल या उससे बड़े लोगों के लिए है।',
    en: 'This service is meant for people aged 18 or over.',
  },
  {
    title: { hi: 'संपर्क', en: 'Contact' },
    hi: 'सुझाव और शिकायत फ़ॉर्म में दिया गया ईमेल या मोबाइल नंबर केवल आपके संदेश का जवाब देने के लिए रखा जाता है और सार्वजनिक रूप से नहीं दिखाया जाता। डेटा से जुड़े सवाल या अपना डेटा हटवाने के लिए hello@kissansahyog.com पर लिखें। शिकायत के लिए grievance@kissansahyog.com पर लिखें या सुझाव और शिकायत पेज (/grievance) का फ़ॉर्म भरें।',
    en: 'The email or mobile number you give in the Feedback & Grievance form is stored only to reply to your message and is not shown publicly. For data questions or deletion requests, write to hello@kissansahyog.com. For complaints, write to grievance@kissansahyog.com or use the form on the Feedback & Grievance page (/grievance).',
  },
]

export const legacyTermsOfUse = [
  {
    hi: 'किसान सहयोग केवल एक जानकारी सेवा है। हम उपयोगकर्ताओं के बीच किसी भी लेन-देन, सौदे या समझौते के लिए ज़िम्मेदार नहीं हैं।',
    en: 'Kissan Sahyog is an information service only. We are not liable for any transaction, deal, or agreement between users.',
  },
  {
    hi: 'ज़मीन की लिस्टिंग के लिए स्व-घोषणा ज़रूरी है — आप पुष्टि करते हैं कि ज़मीन आपकी है या आपको इसे लिस्ट करने का अधिकार है।',
    en: 'Land listings require a self-declaration — you confirm the land is yours or that you are authorised to list it.',
  },
  {
    hi: 'किसी भी लेन-देन से पहले दूसरे व्यक्ति की पहचान और जानकारी स्वयं जांच लें।',
    en: 'Verify the identity and details of the other party yourself before dealing.',
  },
  {
    hi: 'मिलने से पहले कभी पैसे न भेजें। आमने-सामने मिलकर ही लेन-देन करें — ऑनलाइन अग्रिम भुगतान से बचें।',
    en: 'Never send money before meeting in person. Deal only face to face — avoid any advance online payment.',
  },
  {
    hi: 'गलत या भ्रामक जानकारी वाली लिस्टिंग हटाई जा सकती है।',
    en: 'False or misleading listings may be removed.',
  },
  {
    hi: 'विक्रेता घोषणाएँ: कुछ श्रेणियों (जैसे उपकरण, गोदाम/कोल्ड स्टोरेज) में लिस्टिंग डालने से पहले विक्रेता को सुरक्षा व जानकारी की सत्यता की घोषणा पर सहमति देनी होती है। इन घोषणाओं की ज़िम्मेदारी विक्रेता की है।',
    en: 'Provider declarations: in some categories (e.g. equipment, warehouse/cold storage) the seller must agree to a declaration about safety and the accuracy of information before posting. Responsibility for these declarations lies with the seller.',
  },
  {
    hi: 'शिकायत व हटाने की प्रक्रिया: किसी लिस्टिंग या विक्रेता की शिकायत "शिकायत करें" बटन से, grievance@kissansahyog.com पर लिखकर या सुझाव और शिकायत पेज (/grievance) के फ़ॉर्म से करें। हम हर शिकायत की जाँच करते हैं और शिकायत सही पाए जाने पर लिस्टिंग/विक्रेता को हटा सकते हैं (सूचना प्रौद्योगिकी नियम, 2021 — G.S.R. 120(E), 10 फ़रवरी 2026 को संशोधित)।',
    en: 'Report & takedown: report any listing or seller via the "Report" button, by writing to grievance@kissansahyog.com, or by using the form on the Feedback & Grievance page (/grievance). We look into every complaint and may remove the listing or seller if the complaint is found valid (Information Technology Rules, 2021 — as amended by G.S.R. 120(E), 10 February 2026).',
  },
  {
    hi: 'मध्यस्थ की भूमिका: किसान सहयोग एक मध्यवर्ती मंच (intermediary) है और मंच पर कोई लेन-देन नहीं होता। सरकारी FARMS ऐप की तरह, उपयोगकर्ता व सेवा प्रदाता को जानकारी स्वयं स्वतंत्र रूप से जाँचनी चाहिए और मोल-भाव आमने-सामने करना चाहिए।',
    en: 'Intermediary role: Kissan Sahyog is an intermediary platform and no transaction happens on the platform. As with the government FARMS app, users and providers should verify information independently and negotiate offline.',
  },
  {
    hi: 'प्रायोजित सामग्री: भविष्य में कोई भुगतान-आधारित (प्रायोजित) लिस्टिंग स्पष्ट रूप से "प्रायोजित" लेबल के साथ दिखाई जाएगी (उपभोक्ता संरक्षण (ई-कॉमर्स) संशोधन नियम, 2026 — 10 सितंबर 2026 को अधिसूचित, 1 जनवरी 2027 से लागू)। अभी कोई विज्ञापन सक्रिय नहीं है।',
    en: 'Sponsored content: any future paid (sponsored) listing will be clearly labelled "Sponsored" (Consumer Protection (E-Commerce) Amendment Rules, 2026 — notified 10 September 2026, effective 1 January 2027). No ads are active at this time.',
  },
  {
    hi: 'ये शर्तें अभी शुरुआती मसौदा हैं। कानूनी समीक्षा बाकी है। लॉन्च से पहले इन्हें वकील से जँचवाया जाएगा।',
    en: 'This is an initial draft of the terms; legal review is pending. It will be reviewed by counsel before public launch.',
  },
]
