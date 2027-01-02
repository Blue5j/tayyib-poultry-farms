export const APP_VERSION = '1.15.0';
export const UPDATES_BOARD_MIN_VERSION = '1.13.0';
export const LAST_SEEN_VERSION_KEY = 'tpf_last_seen_version_v1';

export interface ReleaseNote {
  version: string;
  date: string;
  titleEn: string;
  titleUr: string;
  shortSummaryEn: string;
  shortSummaryUr: string;
  bulletsEn: string[];
  bulletsUr: string[];
}

export const CHANGELOG: ReleaseNote[] = [
  {
    version: '1.15.0',
    date: '2027-01-02',
    titleEn: 'Clearer Daily Tags & Stacked Updates',
    titleUr: 'واضح روزانہ ٹیگز اور تمام نئی اپڈیٹس',
    shortSummaryEn:
      'Added Power, Supply, and Other tags with distinct colors on Daily Log, and stacked all missed updates inside the Updates Board.',
    shortSummaryUr:
      'ڈیلی لاگ میں بجلی، سپلائی اور دیگر کے رنگین ٹیگز شامل کیے گئے، اور اپڈیٹس بورڈ اب تمام نئی اپڈیٹس ایک ساتھ دکھاتا ہے۔',
    bulletsEn: [
      'Added 3 new Daily Log tags — Power, Supply, and Other — each with its own clear color and icon.',
      'Tapping Other clears other tags and opens the Note box right away so you can explain.',
      'If you missed more than one release, the Updates Board now shows every new update stacked newest to oldest.',
    ],
    bulletsUr: [
      'ڈیلی لاگ میں 3 نئے ٹیگز شامل کیے گئے: بجلی، سپلائی اور دیگر — ہر ایک کا اپنا رنگ اور آئیکن ہے۔',
      'دیگر پر کلک کرنے سے باقی ٹیگز ہٹ جاتے ہیں اور نیچے نوٹ لکھنے کا باکس خود کھل جاتا ہے۔',
      'اگر ایک سے زیادہ اپڈیٹس آ گئی ہوں تو اپڈیٹس بورڈ اب نئی سے پرانی ترتیب میں سب ایک ساتھ دکھاتا ہے۔',
    ],
  },
  {
    version: '1.14.1',
    date: '2027-01-02',
    titleEn: 'Fresh Icon Everywhere',
    titleUr: 'ہر جگہ نیا فارم ہاؤس آئیکن',
    shortSummaryEn:
      'Added high-res PNG app icons and cache busting so browser tabs and installed Android home-screen icons switch cleanly to the new Farmhouse icon.',
    shortSummaryUr:
      'براؤزر ٹیب اور موبائل ہوم اسکرین پر نیا فارم ہاؤس آئیکن فوراً اپڈیٹ ہونے کے لیے نئے PNG آئیکنز اور کیشے ریفریش شامل کیا گیا۔',
    bulletsEn: [
      'Added crisp 192px and 512px PNG Farmhouse icons for Android home-screen shortcuts.',
      'Refreshed browser tab favicon and offline cache so the old TPF icon clears automatically.',
    ],
    bulletsUr: [
      'اینڈرائیڈ ہوم اسکرین کے لیے صاف 192px اور 512px فارم ہاؤس آئیکنز شامل کیے گئے۔',
      'براؤزر ٹیب اور آف لائن کیشے ریفریش کر دیا گیا تاکہ پرانا TPF آئیکن خودبخود ہٹ جائے۔',
    ],
  },
  {
    version: '1.14.0',
    date: '2027-01-02',
    titleEn: 'New Farmhouse App Icon',
    titleUr: 'نیا فارم ہاؤس آئیکن',
    shortSummaryEn:
      'Replaced the plain TPF letters with a custom illustrated farmhouse icon across the app, browser tab, and phone home screen.',
    shortSummaryUr:
      'سادہ TPF حروف کی جگہ اب ایپ، براؤزر ٹیب اور موبائل اسکرین پر خوبصورت فارم ہاؤس آئیکن نظر آتا ہے۔',
    bulletsEn: [
      'New colorful farmhouse icon featuring a rising sun, green pasture, barn doors, and a tiny golden rooster on the roof.',
      'Updated everywhere — sign-in screen, side navigation bar, browser favicon, and installed Android app icon.',
    ],
    bulletsUr: [
      'ابھرتے سورج، ہریالی، فارم ہاؤس اور چھت پر سنہری مرغے کے ساتھ نیا رنگین آئیکن شامل کیا گیا۔',
      'سائن ان اسکرین، سائیڈ بار، براؤزر ٹیب اور انسٹال شدہ موبائل ایپ سب جگہ نیا آئیکن اپڈیٹ ہو گیا۔',
    ],
  },
  {
    version: '1.13.1',
    date: '2027-01-02',
    titleEn: 'Brighter Updates Bell',
    titleUr: 'زیادہ واضح اپڈیٹ گھنٹی',
    shortSummaryEn:
      'Made the floating Updates bell brighter, more colorful, and much easier to spot when a new release arrives.',
    shortSummaryUr:
      'نئی اپڈیٹ آنے پر گھنٹی کے بٹن کو زیادہ رنگین، واضح اور پرکشش بنا دیا گیا ہے۔',
    bulletsEn: [
      'Upgraded the bottom-right Updates button with a golden halo, version badge, and detailed ringing bell animation.',
      'Still disappears cleanly once you open and close the Updates Board.',
    ],
    bulletsUr: [
      'نیچے دائیں کونے میں اپڈیٹ بٹن کو سنہری چمک، ورژن بیج اور خوبصورت بجتی گھنٹی کے ساتھ مزید واضح بنا دیا گیا ہے۔',
      'اپڈیٹ بورڈ کھول کر بند کرنے پر یہ پہلے کی طرح خود غائب ہو جاتا ہے۔',
    ],
  },
  {
    version: '1.13.0',
    date: '2027-01-02',
    titleEn: 'Updates Board & Smarter Manager Calendar',
    titleUr: 'اپڈیٹس بورڈ اور بہتر مینجر کیلنڈر',
    shortSummaryEn:
      'Floating ringing bell for new updates, Version Tracker in Admin, and supervisor hover breakdown on the Manager calendar.',
    shortSummaryUr:
      'نئی اپڈیٹس کے لیے گھنٹی کا بٹن، ایڈمن میں ورژن ٹریکر، اور مینجر کیلنڈر پر ہر سپروائزر کا اسٹیٹس۔',
    bulletsEn: [
      'A ringing bell now pops up in the bottom-right corner whenever a new update goes live — tap it to see what changed.',
      'Added a Version Tracker at the bottom of Admin so you can browse every release from v0.0.0 to today.',
      'Managers no longer see an empty personal streak bar on the Calendar.',
      'When viewing All Supervisors on the Calendar, hover over any logged or past day to see green/red dots for each supervisor.',
    ],
    bulletsUr: [
      'اب ہر نئی اپڈیٹ پر نیچے دائیں کونے میں گھنٹی کا بٹن نظر آئے گا — اس پر کلک کر کے نئی تبدیلیاں دیکھیں۔',
      'ایڈمن کے آخر میں ورژن ٹریکر شامل کر دیا گیا ہے جہاں v0.0.0 سے آج تک کی تمام اپڈیٹس دیکھی جا سکتی ہیں۔',
      'مینجرز کو اب کیلنڈر پر خالی اسٹریک بار نظر نہیں آئے گا۔',
      'تمام سپروائزرز دیکھتے وقت کسی بھی دن پر ماؤس لانے سے ہر سپروائزر کا ہرا یا لال نقطہ نظر آئے گا۔',
    ],
  },
  {
    version: '1.12.0',
    date: '2027-01-02',
    titleEn: 'User Roles, Cleaner Inputs & Smooth Urdu',
    titleUr: 'یوزر رولز، سادہ ان پٹ اور بہتر اردو',
    shortSummaryEn:
      'Added Supervisor/Manager roles, colored chat badges, Today stays grey until midnight, plain Daily Log inputs, and smoother Urdu.',
    shortSummaryUr:
      'سپروائزر اور مینجر رولز، چیٹ میں رنگین ٹیگز، آج کی تاریخ گرے، سادہ ٹائپنگ باکس اور بہتر اردو۔',
    bulletsEn: [
      'Every team member now has a clear role (Supervisor or Manager) shown as a colored tag in Chat and Team Members.',
      'Only the sender or a Manager can delete chat messages.',
      'Today is never marked as missing — it stays grey until the day is actually over.',
      'Removed the extra +/- buttons on Daily Log so you can type feed and mortality straight into clean boxes.',
      'Shows a bold red No Internet Connection pill when offline, plus hover details when sync is pending.',
    ],
    bulletsUr: [
      'اب ہر ممبر کا رول (سپروائزر یا مینجر) چیٹ اور ٹیم لسٹ میں رنگین ٹیگ کے ساتھ نظر آتا ہے۔',
      'چیٹ کا پیغام صرف بھیجنے والا یا مینجر ہی ڈیلیٹ کر سکتا ہے۔',
      'آج کی تاریخ کبھی غائب شمار نہیں ہوگی — جب تک دن ختم نہ ہو وہ گرے رہے گی۔',
      'ڈیلی لاگ سے فالتو +/- بٹن ہٹا دیے گئے ہیں تاکہ آپ سیدھا صاف باکس میں نمبر لکھ سکیں۔',
      'انٹرنیٹ بند ہونے پر لال وارننگ نظر آتی ہے اور پینڈنگ سنک پر تفصیل دکھائی دیتی ہے۔',
    ],
  },
  {
    version: '1.11.0',
    date: '2027-01-02',
    titleEn: 'Playful Animated Tab Icons',
    titleUr: 'خوبصورت اینیمیٹڈ ٹیب آئیکنز',
    shortSummaryEn:
      'Custom animated icons for all 6 tabs including a real-date flipping calendar, opening book, and sparking Admin lock.',
    shortSummaryUr:
      'تمام 6 ٹیبز کے لیے اینیمیٹڈ آئیکنز، اصل تاریخ والا کیلنڈر، کھلنے والی کتاب اور چمکنے والا ایڈمن لاک۔',
    bulletsEn: [
      'Daily Log pen writes across the clipboard, Calendar flips off yesterday to show today’s real date.',
      'Register book opens while you view it and closes when you leave.',
      'Charts bars dance, Chat dots bounce, and the Admin lock bursts with sparks when unlocked.',
    ],
    bulletsUr: [
      'ڈیلی لاگ کا قلم چلتا ہے اور کیلنڈر کل کی تاریخ اڑا کر آج کی اصل تاریخ دکھاتا ہے۔',
      'رجسٹر کی کتاب کھولنے پر کھلی رہتی ہے اور باہر جانے پر بند ہو جاتی ہے۔',
      'گراف کے بارز، چیٹ کے نقطے اور ایڈمن لاک کھلتے وقت خوبصورت اینیمیشن دکھاتے ہیں۔',
    ],
  },
  {
    version: '1.10.0',
    date: '2027-01-01',
    titleEn: 'Unified Charts Studio & Better Google Sheets',
    titleUr: 'نیا گراف اسٹوڈیو اور بہتر گوگل شیٹس',
    shortSummaryEn:
      'Combined Dashboard and Compare into one Charts tab with real charts inside Google Sheets and no first-log waiting queue.',
    shortSummaryUr:
      'ڈیش بورڈ اور موازنہ کو ایک ہی گراف ٹیب میں اکٹھا کیا، گوگل شیٹس میں اصل گراف شامل کیے اور پہلی لاگ کی قطار ختم کی۔',
    bulletsEn: [
      'Pick 1 flock for a deep look or 2+ flocks to compare side by side in the new Charts tab.',
      'Google Sheets exports now reliably fill all rows and include real native charts.',
      'Removed the first-log approval queue so signed-in staff can log right away.',
    ],
    bulletsUr: [
      'اب نئے گراف ٹیب میں ایک فلاک کا جائزہ لیں یا کئی فلاکس کا ساتھ موازنہ کریں۔',
      'گوگل شیٹس ایکسپورٹ اب سارا ڈیٹا صحیح لکھتا ہے اور اندر اصل گراف بھی بناتا ہے۔',
      'پہلی لاگ کی منظوری والی قطار ختم کر دی گئی ہے، اب عملہ فوراً لاگ کر سکتا ہے۔',
    ],
  },
  {
    version: '1.9.0',
    date: '2027-01-01',
    titleEn: 'Team Chat, Linked Previews & Sync Fixes',
    titleUr: 'ٹیم چیٹ، لنکڈ پریویو اور سنک کی درستی',
    shortSummaryEn:
      'Realtime Team Chat with fullscreen linked logs/charts, unread badges, push alerts, and reliable cloud sync.',
    shortSummaryUr:
      'ریئل ٹائم ٹیم چیٹ، لاگز اور گراف کا فل اسکرین لنک، نئے پیغامات کا بیج اور بہتر کلاؤڈ سنک۔',
    bulletsEn: [
      'Chat with your farm team and attach any daily log, flock, or chart that opens fullscreen in one tap.',
      'Unread count badges and browser push alerts keep everyone in the loop.',
      'Fixed cloud sync so new Google users and flocks save cleanly to Firestore.',
    ],
    bulletsUr: [
      'فارم ٹیم سے چیٹ کریں اور کوئی بھی لاگ، فلاک یا گراف لنک کریں جو ایک کلک پر فل اسکرین کھلے۔',
      'نئے پیغامات کے بیج اور پش نوٹیفکیشن شامل کیے گئے۔',
      'کلاؤڈ سنک کا مسئلہ حل کر دیا گیا تاکہ ہر نیا یوزر اور فلاک صحیح محفوظ ہو۔',
    ],
  },
  {
    version: '1.8.0',
    date: '2027-01-01',
    titleEn: 'Mid-Flock Opening Totals',
    titleUr: 'چلتے فلاک کے پچھلے مجموعی اعداد',
    shortSummaryEn:
      'Enter previous feed and mortality lump sums when starting a flock mid-cycle.',
    shortSummaryUr:
      'پہلے سے چلتے فلاک کے لیے پچھلی کل فیڈ اور اموات ایک ساتھ درج کرنے کا آپشن۔',
    bulletsEn: [
      'New optional lump-sum section inside Create Flock for prior feed bags, mortality, and covered-up-to date.',
      'Opening balance shows clearly at the top of the Register and flows into every total automatically.',
    ],
    bulletsUr: [
      'نیا فلاک بناتے وقت پچھلی کل فیڈ، اموات اور تاریخ درج کرنے کا اختیاری خانہ شامل کیا گیا۔',
      'یہ ابتدائی ریکارڈ رجسٹر کے اوپر نظر آتا ہے اور تمام مجموعی حساب میں خودبخود شامل ہوتا ہے۔',
    ],
  },
  {
    version: '1.7.1',
    date: '2027-01-01',
    titleEn: 'Delete Flocks & Full-Screen Popups',
    titleUr: 'فلاک ڈیلیٹ اور فل اسکرین پاپ اپس',
    shortSummaryEn:
      'Admins can delete flocks cleanly, buttons stay perfectly round, and popups dim the entire screen.',
    shortSummaryUr:
      'ایڈمن فلاک ڈیلیٹ کر سکتے ہیں، بٹن ہمیشہ گول رہتے ہیں اور پاپ اپس پوری اسکرین کو ڈھانپتے ہیں۔',
    bulletsEn: [
      'Added Delete Flock in Admin with confirmation and automatic cleanup of its logs.',
      'Fixed button outline glitches and made every modal dim the whole screen edge to edge.',
    ],
    bulletsUr: [
      'ایڈمن میں فلاک ڈیلیٹ کرنے کا آپشن شامل کیا گیا جو اس کے لاگز بھی صاف کر دیتا ہے۔',
      'بٹن کلک کرنے پر کونے خراب ہونے کا مسئلہ حل کیا اور تمام پاپ اپس پوری اسکرین پر کر دیے۔',
    ],
  },
  {
    version: '1.7.0',
    date: '2027-01-01',
    titleEn: 'Calendar Streaks, Hen Celebration & Typo Guard',
    titleUr: 'کیلنڈر اسٹریک، مرغی کا جشن اور ٹائپو وارننگ',
    shortSummaryEn:
      'Added Calendar tab, full-screen flapping hen streak celebration, typo warnings, and 1-tap WhatsApp summary.',
    shortSummaryUr:
      'کیلنڈر ٹیب، لاگ محفوظ کرنے پر مرغی کا جشن، غلط نمبر کی وارننگ اور ایک کلک میں واٹس ایپ رپورٹ۔',
    bulletsEn: [
      'New Calendar tab with green/red/grey day dots and daily logging streaks.',
      'Flapping hen celebration pops up on every log, and typo warnings catch accidental 3× spikes.',
      'Added a 1-tap Today’s Farm Summary button for WhatsApp.',
    ],
    bulletsUr: [
      'نیا کیلنڈر ٹیب ہرے، لال اور گرے نقطوں اور روزانہ اسٹریک کے ساتھ۔',
      'ہر لاگ پر مرغی کی خوشی کا جشن اور غیر معمولی بڑے نمبر پر ٹائپو وارننگ۔',
      'واٹس ایپ پر آج کا فارم خلاصہ بھیجنے کا ایک کلک بٹن شامل کیا گیا۔',
    ],
  },
  {
    version: '1.6.0',
    date: '2027-01-01',
    titleEn: 'Tactile Flock Pulse Redesign',
    titleUr: 'نیا فلاک پلس ڈیزائن',
    shortSummaryEn:
      'Deep-forest Flock Pulse hero with live survival ring and tidy collapsible Admin sections.',
    shortSummaryUr:
      'گہرے سبز رنگ کا فلاک پلس کارڈ، لائیو سروائیول رنگ اور صاف ایڈمن سیکشنز۔',
    bulletsEn: [
      'Added a bold Flock Pulse banner with an animated survival ring.',
      'Grouped less-used Admin settings into neat collapsible sections.',
    ],
    bulletsUr: [
      'فلاک پلس بینر اور اینیمیٹڈ سروائیول رنگ شامل کیا گیا۔',
      'ایڈمن کی کم استعمال ہونے والی سیٹنگز کو سادہ فولڈ ہونے والے خانوں میں رکھا گیا۔',
    ],
  },
  {
    version: '1.5.0',
    date: '2027-01-01',
    titleEn: 'Adaptive Navigation, Name Editing & Per-Log Exports',
    titleUr: 'نیا مینو، نام کی تبدیلی اور ہر لاگ کا ایکسپورٹ',
    shortSummaryEn:
      'Side rail on desktop, bottom bar on mobile, editable display names, per-log exports, and Firebase Danger Zone.',
    shortSummaryUr:
      'کمپیوٹر پر سائیڈ بار، موبائل پر نیچے مینو، نام بدلنے کی سہولت اور کسی بھی دن کی لاگ کا ایکسپورٹ۔',
    bulletsEn: [
      'Edit your display name anytime from the top bar.',
      'Export any older individual log to Sheets, WhatsApp, Excel, CSV, or PDF.',
      'Protected Firebase settings inside a red-bordered Danger Zone.',
    ],
    bulletsUr: [
      'اوپر والے بار سے کسی بھی وقت اپنا نام تبدیل کریں۔',
      'کسی بھی پرانی تاریخ کی لاگ کو الگ سے شیٹس، واٹس ایپ، ایکسل یا PDF میں ایکسپورٹ کریں۔',
      'فائربیس سیٹنگز کو لال بارڈر والے خطرے کے زون میں محفوظ کیا گیا۔',
    ],
  },
  {
    version: '1.4.0',
    date: '2027-01-01',
    titleEn: 'Clean Start & Persistent Login',
    titleUr: 'صاف آغاز اور مستقل لاگ ان',
    shortSummaryEn:
      'Removed sample filler data and kept users signed in across page reloads.',
    shortSummaryUr:
      'فرضی ڈیمو ڈیٹا ہٹا دیا گیا اور پیج ری لوڈ کرنے پر لاگ ان برقرار رہتا ہے۔',
    bulletsEn: [
      'Fresh start with zero filler flocks or fake entries.',
      'Refreshing the browser no longer signs you out.',
    ],
    bulletsUr: [
      'اب ایپ بالکل صاف شروع ہوتی ہے، کوئی فرضی فلاک یا لاگ نہیں۔',
      'براؤزر ریفریش کرنے پر اب آپ سائن آؤٹ نہیں ہوتے۔',
    ],
  },
  {
    version: '1.3.0',
    date: '2027-01-01',
    titleEn: 'Admin Log Search & Delete',
    titleUr: 'ایڈمن لاگ تلاش اور ڈیلیٹ',
    shortSummaryEn:
      'Search logs by date, flock, or text and delete mistakes with instant recalculation.',
    shortSummaryUr:
      'تاریخ، فلاک یا نوٹ سے لاگ تلاش کریں اور غلط اندراج ڈیلیٹ کریں۔',
    bulletsEn: [
      'Filter daily logs by date, flock, or keyword inside Admin.',
      'Deleting a log updates all totals, charts, and the Audit Trail immediately.',
    ],
    bulletsUr: [
      'ایڈمن میں تاریخ، فلاک یا لفظ سے کوئی بھی لاگ آسانی سے تلاش کریں۔',
      'لاگ ڈیلیٹ کرتے ہی تمام مجموعی حساب، گراف اور آڈٹ ریکارڈ فوراً اپڈیٹ ہوتے ہیں۔',
    ],
  },
  {
    version: '1.2.0',
    date: '2027-01-01',
    titleEn: 'Enterprise Visual Polish',
    titleUr: 'صاف اور جدید ڈیزائن',
    shortSummaryEn:
      'Cleaner cards, sharper tables, and easier readability across desktop and mobile.',
    shortSummaryUr:
      'موبائل اور کمپیوٹر دونوں پر صاف کارڈز، بہتر ٹیبلز اور واضح لکھائی۔',
    bulletsEn: [
      'Refreshed layout with calm light surfaces, clean spacing, and crisp tabular numbers.',
    ],
    bulletsUr: [
      'آرام دہ رنگوں، صاف فاصلوں اور واضح نمبروں کے ساتھ بہتر لے آؤٹ۔',
    ],
  },
  {
    version: '1.1.0',
    date: '2027-01-01',
    titleEn: 'Live Firebase Connection',
    titleUr: 'لائیو فائربیس کنکشن',
    shortSummaryEn:
      'Connected live tayyib-poultry-farms Firestore database and Google Sign-In.',
    shortSummaryUr:
      'طیب پولٹری فارمز کا لائیو فائربیس ڈیٹابیس اور گوگل سائن ان جوڑ دیا گیا۔',
    bulletsEn: [
      'Google Sign-In and live multi-device Firestore sync enabled out of the box.',
    ],
    bulletsUr: [
      'گوگل سائن ان اور مختلف ڈیوائسز پر لائیو ڈیٹا سنک فعال کر دیا گیا۔',
    ],
  },
  {
    version: '1.0.0',
    date: '2027-01-01',
    titleEn: 'First Live Web Release',
    titleUr: 'پہلی لائیو ویب ریلیز',
    shortSummaryEn:
      'Published Tayyib Poultry Farms to GitHub Pages with daily logging, register, charts, and exports.',
    shortSummaryUr:
      'طیب پولٹری فارمز ویب ایپ گٹ ہب پیجز پر لائیو کر دی گئی۔',
    bulletsEn: [
      'Launched live with mobile daily shed logging, 4-column mortality, register, charts, and WhatsApp/Excel/CSV/PDF exports.',
    ],
    bulletsUr: [
      'موبائل ڈیلی لاگنگ، 4 کالم اموات، رجسٹر، گراف اور واٹس ایپ/ایکسل/PDF ایکسپورٹ کے ساتھ لائیو لانچ۔',
    ],
  },
  {
    version: '0.1.0',
    date: '2027-01-01',
    titleEn: 'Core Farm Screens & Security Rules',
    titleUr: 'بنیادی فارم اسکرینز اور سیکیورٹی',
    shortSummaryEn:
      'Built Daily Log, Register, Analytics, Admin controls, and Firestore security rules.',
    shortSummaryUr:
      'ڈیلی لاگ، رجسٹر، گراف، ایڈمن کنٹرولز اور ڈیٹابیس سیکیورٹی رولز بنائے گئے۔',
    bulletsEn: [
      'Completed core operational screens, bilingual English/Urdu dictionary, and database rules.',
    ],
    bulletsUr: [
      'بنیادی فارم اسکرینز، اردو/انگریزی زبان اور ڈیٹابیس کی حفاظت کے اصول مکمل کیے گئے۔',
    ],
  },
  {
    version: '0.0.0',
    date: '2027-01-01',
    titleEn: 'Initial Foundation',
    titleUr: 'ابتدائی بنیاد',
    shortSummaryEn:
      'Set up project structure, 50 kg feed/mortality math engine, and offline PWA base.',
    shortSummaryUr:
      'پروجیکٹ کا بنیادی ڈھانچہ، 50 کلو فیڈ/اموات کا حساب اور آف لائن ایپ کی بنیاد۔',
    bulletsEn: [
      'Created the core feed bag (50 kg) and chronological cumulative calculation engine.',
    ],
    bulletsUr: [
      '50 کلو بوری کے مطابق فیڈ اور اموات کا خودکار حساب کتاب تیار کیا گیا۔',
    ],
  },
];

export function compareSemver(a: string, b: string): number {
  const pa = a.split('.').map((n) => parseInt(n, 10) || 0);
  const pb = b.split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const diff = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

export function getLatestRelease(): ReleaseNote {
  return CHANGELOG[0];
}

export function getUnseenReleases(): ReleaseNote[] {
  let lastSeen: string | null = null;
  if (typeof window !== 'undefined') {
    try {
      lastSeen = window.localStorage.getItem(LAST_SEEN_VERSION_KEY);
    } catch {
      lastSeen = null;
    }
  }
  return CHANGELOG.filter(
    (r) =>
      compareSemver(r.version, UPDATES_BOARD_MIN_VERSION) >= 0 &&
      (!lastSeen || compareSemver(r.version, lastSeen) > 0)
  );
}

export function hasUnseenUpdate(): boolean {
  if (typeof window === 'undefined') return false;
  return getUnseenReleases().length > 0;
}

export function markCurrentVersionSeen(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LAST_SEEN_VERSION_KEY, APP_VERSION);
  } catch {
    // ignore storage errors
  }
}
