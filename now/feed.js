// The "עכשיו" strip on hania360.com: what is happening now, each item linked to the app that helps.
// Written by the daily scan (a scheduled task) after checking every fact against its sources; nothing shows
// until the owner approves it at hania360.com/now, except during Shabbat, when new items go up on their own.
// Each item: id, from/until (YYYY-MM-DD, Israel), chip, title, body, optional big number, sources [[label, url]],
// apps [[icon, name, line, href, button]] (none for civic or sensitive items), lead (the wide first card),
// for: whom it is most for, "f:<FotMob team id>" (ids in sport/api.js HE) or "b:TEL"/"b:HTA" (EuroLeague);
// img: a key of IMG in lib/images.js (free Wikimedia Commons photos with credit), or none.
// Ticker: [label, value] or [label, null, "YYYY-MM-DDTHH:MM" Israel time] for a live countdown.

export const TICKER = [
  ["ליטר בנזין 95, מ־1.12", "7.61 ₪"],
  ["אינפלציה שנתית, אוקטובר", "1.1%"],
  ["ריבית בנק ישראל, מ־23.11", "3.25%"],
  ["חשמל, מ־1.1.2027", "+2.17%"],
  ["מים, מ־1.1.2027", "+5.8%"],
];

export default [
  {
    id: "2026-12-13-round14-weekend", img: "now-ligat-haal", for: ["f:7855", "f:459591", "f:10185", "f:8173", "f:10181", "f:9754", "f:8301"], from: "2026-12-13", until: "2026-12-15", chip: "כדורגל", big: "0:0",
    title: "מכבי תל אביב נעצרה ב־0:0 מול הפועל ירושלים, ומחר בית״ר נגד הפועל תל אביב",
    body: "בשבת 12.12 בבלומפילד, מול 26,031 צופים, מכבי תל אביב סיימה 0:0 עם הפועל ירושלים ונשארה ראשונה עם 34 נקודות. מכבי חיפה ניצחה 0:2 את הפועל רמת גן ברחובות (ברוניניו ואיתן אזולאי). בשישי הפועל פתח תקווה הובילה 0:3 וסיימה 3:3 עם עירוני טבריה. ביום שני 14.12: הפועל חיפה מול הפועל באר שבע ב־20:00, ובית״ר ירושלים מול הפועל תל אביב (29 נקודות, משחק אחד פחות) ב־20:30 בטדי.",
    sources: [["מכבי תל אביב (האתר הרשמי)", "https://www.maccabi-tlv.co.il/2026/12/%D7%9E%D7%9B%D7%91%D7%99-%D7%A0%D7%A4%D7%A8%D7%93%D7%94-%D7%91-00-%D7%9E%D7%94%D7%A4%D7%95%D7%A2%D7%9C-%D7%99%D7%A8%D7%95%D7%A9%D7%9C%D7%99%D7%9D/"], ["ערוץ הספורט", "https://playbyplay.sport5.co.il/?FLNum=16&GameID=150300"], ["NWS (מכבי חיפה)", "https://nws.report/sport/157558/"], ["וואלה ספורט (פ״ת–טבריה)", "https://sports.walla.co.il/item/3879198"], ["ONE (המחזור)", "https://www.one.co.il/Article/541036.html"]],
    apps: [["⚽", "HaniaSport", "הטבלה, המחזור הבא והקבוצה שלכם", "https://sport.hania360.com/#il", "לטבלה"]],
  },
  {
    id: "2026-12-13-avdija-nba-cup", from: "2026-12-13", until: "2026-12-17", chip: "כדורסל", big: "27.6",
    title: "דני אבדיה נבחר לנבחרת הטורניר של גביע ה־NBA",
    body: "ה־NBA הודיעה ב־12.12 שאבדיה נבחר לנבחרת הטורניר של גביע ה־NBA 2026. בחמשת משחקי הגביע הוא קלע בממוצע 27.6 נקודות, עם 8.6 ריבאונדים ו־6.8 אסיסטים. פורטלנד הגיעה לשלב הנוקאאוט לראשונה, ונעצרה ברבע הגמר מול ממפיס. בגמר בוסטון ניצחה 84:94 את סן אנטוניו.",
    sources: [["פורטלנד בלייזרס (NBA.com)", "https://www.nba.com/blazers/news/deni-avdija-named-to-emirates-nba-cup-2026-all-tournament-team"], ["וואלה ספורט", "https://sports.walla.co.il/item/3879288"], ["ONE", "https://www.one.co.il/Article/541512.html"], ["NBA.com (הגמר)", "https://www.nba.com/news/emirates-nba-cup-championship-spurs-celtics-live-updates"]],
    apps: [["🏀", "HaniaSport", "המשחקים של אבדיה ופורטלנד", "https://sport.hania360.com/#hoops", "לכדורסל"]],
  },
  {
    id: "2026-12-14-hapoel-asvel", for: ["b:HTA"], from: "2026-12-14", until: "2026-12-17", chip: "כדורסל", big: "110:81",
    title: "הפועל תל אביב ניצחה 110:81 את וילרבאן וחזרה למאזן 8–8",
    body: "ביום חמישי 10.12, במחזור ה־16 של היורוליג בסופיה, הפועל תל אביב ניצחה 110:81 את וילרבאן ועצרה רצף של שלושה הפסדים. זאק לידיי קלע 21, דן אוטורו 17, ואמיר קופי ואנטוניו בלייקני 15 כל אחד. בשבת 12.12 בליגת העל הקבוצה הפסידה 74:72 להפועל העמק. המשחקים הבאים ביורוליג: ביום שלישי 15.12 ב־19:45 מול פנרבחצ׳ה במינכן, וביום חמישי 17.12 ב־20:00 מול ז׳לגיריס קובנה בסופיה.",
    sources: [["הפועל תל אביב (האתר הרשמי)", "https://hapoelbc.com/hapoel-won-asvel/"], ["וואלה ספורט", "https://sports.walla.co.il/item/3879169"], ["Jerusalem Post", "https://www.jpost.com/israel-news/sports/article-918062"], ["הארץ (הפועל העמק)", "https://www.haaretz.co.il/sport/basketball/2026-12-12/ty-article/000001a2-6bbf-d0aa-a1ef-6bbf15140000"]],
    apps: [["🏀", "HaniaSport", "תוצאות וטבלת היורוליג", "https://sport.hania360.com/#hoops", "לכדורסל"]],
  },
  {
    id: "2026-12-12-maccabi-bologna", for: ["b:TEL"], from: "2026-12-12", until: "2026-12-15", chip: "כדורסל", big: "100:87",
    title: "מכבי תל אביב הפסידה 100:87 לווירטוס בולוניה",
    body: "ביום שישי 11.12, במחזור ה־16 של היורוליג, מכבי תל אביב הפסידה בחוץ 100:87 לווירטוס בולוניה. דים מאדר קלע 24 ובונזי קולסון 18. המאזן של מכבי: 4 ניצחונות ו־12 הפסדים. המשחקים הבאים: ביום שלישי 15.12 מול ז׳לגיריס קובנה, וביום חמישי 17.12 מול פנרבחצ׳ה.",
    sources: [["ישראל היום", "https://www.israelhayom.co.il/sport/israeli-basketball/article/22046713"], ["וואלה ספורט", "https://sports.walla.co.il/item/3879227"], ["ONE", "https://www.one.co.il/Article/541449.html"]],
    apps: [["🏀", "HaniaSport", "תוצאות וטבלת היורוליג", "https://sport.hania360.com/#hoops", "לכדורסל"]],
  },
  {
    id: "2026-12-12-asara-btevet", from: "2026-12-12", until: "2026-12-20", chip: "חגים", big: "20.12",
    title: "צום עשרה בטבת ביום ראשון 20.12",
    body: "עשרה בטבת תשפ״ז יוצא ביום ראשון 20.12. זה צום קצר: מתחיל בעלות השחר ונגמר בצאת הכוכבים באותו ערב, ולא מהערב שלפני. זמני הצום משתנים לפי העיר.",
    sources: [["חב״ד", "https://he.chabad.org/calendar/view/day.asp?tdate=12%2F20%2F2026"], ["Hebcal", "https://hebcal.com/h/asara-btevet-20261220?i=on&um=api&us=js"]],
    apps: [["🕍", "היהדות שלי", "זמני הצום והחגים לפי העיר", "https://yahadut.hania360.com/", "לזמנים"]],
  },
  {
    id: "2026-12-11-bit-fee", from: "2026-12-11", until: "2027-01-15", chip: "כסף", big: "1.1%",
    title: "מ־1.1.2027 העמלה על קבלת כסף בביט עולה ל־1.1%",
    body: "בנק הפועלים מעלה את העמלה על כסף שמקבלים בביט מ־0.8% ל־1.1%. העמלה חלה רק על הסכום שמעל 25,000 ₪ שמקבלים בשנה קלנדרית, ומי שמקבל פחות לא משלם כלום. לפי וואלה, מי שמקבל 50,000 ₪ בשנה ישלם כ־275 ₪ במקום 200 ₪. גם שכר דירה, איסוף כסף לקבוצה או החזרים מחברים נספרים בסכום, אז כדאי לבדוק כמה עובר אצלכם בביט בשנה.",
    sources: [["וואלה כסף", "https://finance.walla.co.il/item/3879107"], ["i24NEWS", "https://www.i24news.co.il/news/economic/bit-app-raises-transfer-fees-2027"]],
    apps: [],
  },
  {
    id: "2026-12-09-allowances-january", from: "2026-12-09", until: "2026-12-16", chip: "כסף", big: "~1.6%",
    title: "קצבאות ביטוח לאומי עולות בינואר: ההערכה כ־1.6%, וקצבת נכות כ־3.5%",
    body: "קצבת ילדים, קצבת אזרח ותיק והבטחת הכנסה מתעדכנות ב־1.1 לפי המדד, וההערכה היא עלייה של כ־1.6% (בין 1.2% ל־2%). קצבת ילדים לילד הראשון: מ־173 ל־כ־176 ₪, לילד השני עד הרביעי: מ־219 ל־כ־223 ₪. אזרח ותיק יחיד: מ־1,838 ל־כ־1,867 ₪. קצבת נכות כללית מלאה צמודה לשכר הממוצע, ועשויה לעלות בכ־3.5%, מ־4,711 ל־כ־4,870 ₪. אלה הערכות: המספר הסופי ייקבע אחרי מדד נובמבר, שיפורסם ב־15.12.",
    sources: [["ביזפורטל", "https://www.bizportal.co.il/israel_economy/news/article/20047064"], ["אייס", "https://www.ice.co.il/consumerism/news/article/1140545"]],
    apps: [],
  },
  {
    id: "2026-12-09-elal-marrakesh", from: "2026-12-09", until: "2026-12-28", chip: "טיסות", big: "21.12",
    title: "אל על חוזרת למרקש ב־21.12, וארקיע מצטרפת ב־4.1",
    body: "לראשונה מאז אוקטובר 2023, אל על תטוס ישירות מתל אביב למרקש פעמיים בשבוע, בימי שני ורביעי, החל מ־21.12. לפי ynet, המחיר מתחיל ב־599 דולר הלוך ושוב (כולל טרולי ותיק גב). ארקיע חוזרת לקו ב־4.1.2027, גם בשני וברביעי, מ־299 דולר לכיוון. כדאי להשוות את המחיר הכולל עם כבודה לפני שמזמינים.",
    sources: [["ynet", "https://www.ynet.co.il/vacation/flights/article/sk00u100x17x"], ["mako", "https://www.mako.co.il/news-money/consumer/Article-124234ce1c202a1027.htm"]],
    apps: [["🛫", "HaniaTisa", "מה המריא ונחת בנתב״ג עכשיו", "https://tisa.hania360.com/", "לטיסות"], ["🧳", "ביטוח נסיעות", "ימים חינם וביטול לפי הכרטיסים שלכם", "https://save.hania360.com/insurance/travel", "לבדיקה"]],
  },
  {
    id: "2026-12-08-car-test-prices", img: "now-car", from: "2026-12-08", until: "2027-01-31", chip: "רכב", big: "131.38 ₪",
    title: "מינואר 2027 הטסט לרכב מתייקר בכ־4%",
    body: "לפי כלכליסט, אגרות מבחן הרישוי מתעדכנות בינואר לפי המדד. טסט לרכב פרטי רגיל: 131.38 ₪ במקום 126.19 ₪. לרכב חשמלי: 110.69 ₪ במקום 106.32 ₪. טסט חוזר אחרי כישלון: 31.09 ₪ במקום 29.86 ₪. גם אגרת הרישוי השנתית צפויה להתעדכן בהמשך. כדאי לדעת מתי הטסט שלכם, כדי לתכנן את ההוצאה.",
    sources: [["כלכליסט", "https://www.calcalist.co.il/local_news/car/article/rkios98jml"], ["אמס", "https://www.emess.co.il/radio/1970596"]],
    apps: [["🚘", "HaniaCheck", "מתי הטסט והביטוח של הרכב שלכם", "https://check.hania360.com/", "לבדוק"]],
  },
  {
    id: "2026-12-08-nutrilon-january", from: "2026-12-08", until: "2026-12-31", chip: "קניות", big: "9%",
    title: "תחליף החלב נוטרילון מתייקר ב־9% מינואר",
    body: "נוטרילון, שמשווקת על ידי טבע, הודיעה לרשתות על העלאת מחיר של 9% מ־1.1.2027. נוטרילון AR ומשפחת נוטרילון פפטי לא מתייקרים. לפי מעריב, בסופר־פארם אריזת 800 גרם עולה היום 69.90 ₪. משפחה שקונה שש אריזות בחודש תשלם כ־450 ₪ יותר בשנה, אם כל ההעלאה תגיע למדף. המחיר הסופי נקבע בכל רשת.",
    sources: [["ynet", "https://www.ynet.co.il/news/article/hyiv1e7gxe"], ["מעריב", "https://www.maariv.co.il/economy/consumerism/article-1395946"], ["וואלה כסף", "https://finance.walla.co.il/item/3878711"]],
    apps: [["🛒", "HaniaCart", "רשימת הקניות והמחירים בסופר", "https://cart.hania360.com/", "לקניות"]],
  },
  {
    id: "2026-12-04-electricity-january", from: "2026-12-04", until: "2027-01-15", chip: "כסף", big: "2.17%",
    title: "מ־1.1.2027 החשמל מתייקר ב־2.17%",
    body: "רשות החשמל הודיעה ביום חמישי 3.12 על העדכון החצי־שנתי. למשק בית ממוצע (8,000 קוט״ש בשנה) זה כ־8.6 ₪ יותר בחודש לפני מע״מ, כ־103 ₪ בשנה. הסיבות העיקריות: הדולר התחזק ומחיר הפחם בעולם עלה, ועוד עלה מס הבלו על גז טבעי. גם התשלום הקבוע בחשבון, שמשלמים גם בלי לצרוך, עולה. ביולי 2026 התעריף ירד ב־0.57%.",
    sources: [["אתר האנרגיה", "https://www.energya.co.il/electricity/202612032/"], ["News1", "https://m.news1.co.il/Archive/001-D-527446-00.html"], ["כל רגע", "https://www.kore.co.il/viewArticle/226848"]],
    apps: [["🧾", "HaniaBills", "כל החשבונות של הבית במקום אחד", "https://bills.hania360.com/", "לחשבונות"]],
  },

  {
    id: "2026-12-01-elal-buenos-aires", from: "2026-12-01", until: "2026-12-21", chip: "טיסות", big: "16 שעות",
    title: "אל על התחילה לטוס ישירות לבואנוס איירס",
    body: "טיסת הבכורה נחתה בארגנטינה ביום שני 30.11, אחרי 15 שעות ו־55 דקות, עם 251 נוסעים. זו הטיסה הישירה הארוכה ביותר שיוצאת היום מנתב״ג. הקו פועל פעמיים בשבוע, במטוסי דרימליינר, עם המראות מתל אביב בימי ראשון ושלישי. זו הפעם הראשונה מאז 2011 שאל על טסה לדרום אמריקה.",
    sources: [["ynet", "https://www.ynet.co.il/vacation/flights/article/rymeroumsjqg"], ["אייס", "https://www.ice.co.il/tourism/news/article/1139442"]],
    apps: [["🛫", "HaniaTisa", "מה המריא ונחת בנתב״ג עכשיו", "https://tisa.hania360.com/", "לטיסות"], ["🧳", "ביטוח נסיעות", "ימים חינם וביטול לפי הכרטיסים שלכם", "https://save.hania360.com/insurance/travel", "לבדיקה"]],
  },
  {
    id: "2026-11-30-flydubai-back", img: "now-flydubai", from: "2026-11-30", until: "2026-12-14", chip: "טיסות", lead: true, big: "3.12",
    title: "פליי דובאי חוזרת לנתב״ג ביום חמישי 3.12",
    body: "אחרי כחודשיים בלי טיסות, מאז ניסיון ההשתלטות על טיסה לנתב״ג ב־30.9, החברה חוזרת עם עד שש טיסות ביום (עד 42 בשבוע). לפי ynet, כרטיס הלוך ושוב לדובאי ב־3–6.12 התחיל ב־780 דולר. אל על, ישראייר וארקיע עדיין לא קיבלו אישור לחזור לדובאי, ולפי ynet זה צפוי ברבעון הראשון של 2027. יש לכם כרטיס ישן שבוטל? כדאי לבדוק מול החברה מה מגיע לכם.",
    sources: [["ynet", "https://www.ynet.co.il/vacation/flights/article/sjmcx5lkqx"], ["מעריב", "https://www.maariv.co.il/lifestyle/travel/article-1392438"]],
    apps: [["🛫", "HaniaTisa", "מה המריא ונחת בנתב״ג עכשיו", "https://tisa.hania360.com/", "לטיסות"], ["🧳", "ביטוח נסיעות", "ימים חינם וביטול לפי הכרטיסים שלכם", "https://save.hania360.com/insurance/travel", "לבדיקה"]],
  },
  {
    id: "2026-11-30-fuel-december", img: "now-fuel", from: "2026-11-30", until: "2026-12-31", chip: "כסף", big: "7.61 ₪",
    title: "מ־1.12 הבנזין זול ב־24 אגורות: 7.61 ₪ לליטר",
    body: "מהלילה שבין 30.11 ל־1.12, ליטר בנזין 95 בשירות עצמי יעלה 7.61 ₪ במקום 7.85 ₪. ההנחה בבלו נגמרה והוסיפה כ־50 אגורות, אבל מחיר הבנזין בעולם ירד בכ־27%, אז בסוף המחיר יורד. תוספת שירות מלא: 26 אגורות. באילת: 6.45 ₪ (בלי מע״מ).",
    sources: [["ynet", "https://www.ynet.co.il/economy/article/sjsxqvkk7g"], ["כיכר השבת", "https://www.kikar.co.il/israel-news/fuel-price-update-december-2026-24-agorot-increase"]],
    apps: [["⛽", "HaniaSave", "איזה כרטיס שלכם נותן הנחה בתדלוק", "https://save.hania360.com/", "לבדוק"]],
  },

  {
    id: "2026-11-26-delta-atlanta", from: "2026-11-26", until: "2026-12-26", chip: "טיסות", big: "19.12",
    title: "דלתא חוזרת לאטלנטה ב־19.12, ומוסיפה טיסה שנייה ביום לניו יורק מ־29.11",
    body: "לפי ההודעה, הקו תל אביב–אטלנטה חוזר ב־19.12, שלוש פעמים בשבוע (בחורף: שלישי, חמישי ושבת), באיירבוס A350-900. מ־29.11 דלתא מוסיפה טיסה יומית שנייה בין JFK בניו יורק לנתב״ג, באיירבוס A330-900neo, בגלל הביקוש בחגים. כדאי לבדוק את הלו״ז באתר של דלתא לפני שמזמינים.",
    sources: [["ישראל היום", "https://www.israelhayom.com/2026/11/25/delta-air-lines-atlanta-tel-aviv-flights-second-daily-new-york-flight/"], ["Jerusalem Post", "https://www.jpost.com/travel/article-916101"]],
    apps: [["🛫", "HaniaTisa", "מה המריא ונחת בנתב״ג עכשיו", "https://tisa.hania360.com/", "לטיסות"], ["🧳", "ביטוח נסיעות", "ימים חינם וביטול לפי הכרטיסים שלכם", "https://save.hania360.com/insurance/travel", "לבדיקה"]],
  },
  {
    id: "2026-11-24-rate-hold", from: "2026-11-24", until: "2027-01-04", chip: "כסף", big: "3.25%",
    title: "בנק ישראל השאיר את הריבית על 3.25%. ההחלטה הבאה ב־4.1.2027",
    body: "ביום שני 23.11 הריבית נשארה בלי שינוי, כצפוי, והפריים נשאר 4.75%. אז התשלום החודשי במסלול פריים במשכנתא לא משתנה, וגם הריבית על אוברדרפט והלוואות בפריים. האינפלציה השנתית ירדה ל־1.1%, ולפי החזאים שבנק ישראל מצטט, היא צפויה לעלות לכ־2% בתחילת 2027. ההחלטה הבאה: יום שני 4.1.2027.",
    sources: [["ביזפורטל", "https://www.bizportal.co.il/general/news/article/20049762"], ["mako N12", "https://www.mako.co.il/news-money/2026_q4/Article-13e7482de9802a1027.htm"]],
    apps: [["🧾", "HaniaBills", "כל החשבונות של הבית במקום אחד", "https://bills.hania360.com/", "לחשבונות"]],
  },

  {
    id: "2026-12-14-january-water-arnona", from: "2026-12-14", until: "2026-12-31", chip: "כסף", big: "5.8%",
    title: "מינואר: המים עולים ב־5.8% והארנונה ב־3.05%",
    body: "רשות המים אישרה העלאה ממוצעת של כ־5.8% בתעריפי המים והביוב מ־1.1.2027. מחיר קוב בכמות המוכרת (הזולה): 9 ₪ במקום 8.51 ₪. כל קוב מעבר לה: 16.52 ₪ במקום 15.62 ₪ (כולל מע״מ). לפי רשות המים, משפחה של ארבעה שצורכת כ־16 קוב בחודש תשלם כ־8.7 ₪ יותר בחשבון. העדכון האוטומטי של הארנונה ל־2027 הוא 3.05% בכל הרשויות, וכמה ערים ביקשו יותר (זה עוד צריך אישור). החשמל עולה ב־2.17% מ־1.1. התחבורה הציבורית לא מתייקרת בינואר.",
    sources: [["גלובס (מים)", "https://globes.co.il/news/article.aspx?did=1001567180"], ["כיכר השבת (מים)", "https://www.kikar.co.il/israel-news/water-electricity-prices-january-2027"], ["ביזפורטל", "https://www.bizportal.co.il/financialconsumerism/news/article/20048643"], ["מעריב (ארנונה)", "https://www.maariv.co.il/news/politics/article-1387641"], ["דבר (תחבורה ציבורית)", "https://www.davar1.co.il/709523/"]],
    apps: [["🧾", "HaniaBills", "כל החשבונות של הבית במקום אחד", "https://bills.hania360.com/", "לחשבונות"]],
  },

  {
    id: "2026-11-15-ev-tax", from: "2026-11-15", until: "2027-01-31", chip: "רכב", big: "10.2.2027",
    title: "מס הקנייה המופחת על רכב חשמלי נשאר עד 10.2.2027",
    body: "ההטבה הייתה אמורה להיגמר בסוף 2026, אבל בגלל הבחירות היא הוארכה אוטומטית. לפי רשות המסים, עד 10.2.2027 רכב חשמלי פרטי משלם 48% מס קנייה במקום 83%, עם תקרת הטבה של 22,000 ₪. אחרי זה המחירון יכול לעלות באלפי שקלים, ובאוצר שוקלים העלאה הדרגתית. מתכננים לקנות? כדאי לבדוק את מועד המסירה.",
    sources: [["ביזפורטל", "https://www.bizportal.co.il/car/news/article/20045896"], ["ice", "https://www.ice.co.il/auto/news/article/1134753"]],
    apps: [],
  },

];
