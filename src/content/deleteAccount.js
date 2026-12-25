// /delete-account - how to delete an account and its data (Batch 33). Google Play needs this page for apps with accounts.
// Every statement matches migration 0081 (what is removed) and docs/review/batch32/DECISIONS.md (what is not linked to an account).
export const deleteAccount = {
  title: { hi: 'अपना खाता और डेटा हटाएँ', en: 'Delete your account and data' },
  lead: {
    hi: 'आप किसान सहयोग (Kissan Sahyog) की वेबसाइट और Android ऐप का अपना खाता कभी भी हटा सकते हैं।',
    en: 'You can delete your Kissan Sahyog account, used on the website and in the Android app, at any time.',
  },
  self: {
    title: { hi: 'खुद हटाएँ (तुरंत)', en: 'Delete it yourself (immediate)' },
    steps: [
      { hi: 'ऐप या वेबसाइट पर अपने मोबाइल नंबर या ईमेल से लॉगिन करें।', en: 'Log in to the app or website with your mobile number or email.' },
      { hi: '"प्रोफ़ाइल" खोलें और सबसे नीचे जाएँ।', en: 'Open "Profile" and go to the bottom.' },
      { hi: '"अकाउंट डिलीट करें" दबाएँ और पुष्टि करें।', en: 'Press "Delete Account" and confirm.' },
    ],
    button: { hi: 'प्रोफ़ाइल खोलें', en: 'Open Profile' },
  },
  mail: {
    title: { hi: 'ऐप या लॉगिन के बिना हटवाएँ', en: 'Ask us, without the app or a login' },
    text: {
      hi: 'hello@kissansahyog.com पर ईमेल भेजें। विषय में "खाता हटाएँ" लिखें और वह मोबाइल नंबर या ईमेल बताएँ जिससे खाता बना है। हटाने से पहले हम पक्का करेंगे कि खाता आपका ही है।',
      en: 'Email hello@kissansahyog.com with the subject "Delete my account" and the mobile number or email the account was made with. Before deleting, we will check that the account is yours.',
    },
    button: { hi: 'ईमेल लिखें', en: 'Write the email' },
    subject: 'Delete my account - Kissan Sahyog',
  },
  removed: {
    title: { hi: 'क्या-क्या हमेशा के लिए हट जाता है', en: 'What is removed permanently' },
    items: [
      { hi: 'आपकी प्रोफ़ाइल: नाम, मोबाइल नंबर, ईमेल, गाँव और खेती की जानकारी', en: 'Your profile: name, mobile number, email, village and farming details' },
      { hi: 'आपका लॉगिन और पासवर्ड', en: 'Your login and password' },
      { hi: 'आपकी सभी लिस्टिंग और उनकी फ़ोटो', en: 'All your listings and their photos' },
      { hi: 'आपके खाते से जुड़े लॉगिन रिकॉर्ड', en: 'Sign-in records linked to your account' },
    ],
  },
  kept: {
    title: { hi: 'क्या अपने-आप नहीं हटता', en: 'What is not removed automatically' },
    text: {
      hi: 'सुझाव या शिकायत, किसान सवाल, सफलता की कहानी और मेले की जानकारी बिना खाते के भी भेजी जा सकती है, इसलिए ये आपके खाते से जुड़ी नहीं होतीं। इन्हें हटवाने के लिए ऊपर दिए ईमेल पर लिखें। कानून के लिए ज़रूरी रिकॉर्ड, अगर कोई हो, तय समय तक रखा जा सकता है।',
      en: 'Feedback or complaints, Kisan Sawaal questions, success stories and fair details can be sent without an account, so they are not linked to yours. Write to the email above to have them removed. A record the law requires, if any, may be kept for the required time.',
    },
  },
  some: {
    title: { hi: 'सिर्फ़ कुछ जानकारी हटानी है?', en: 'Want to delete only some data?' },
    text: {
      hi: 'खाता रखते हुए "मेरी लिस्टिंग" से कोई भी लिस्टिंग और उसकी फ़ोटो हटा सकते हैं। बाकी जानकारी हटवाने के लिए ईमेल करें।',
      en: 'You can keep your account and delete any listing with its photos from "My listings". For anything else, email us.',
    },
  },
}
