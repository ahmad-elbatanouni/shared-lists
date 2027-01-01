/** All user-facing text. Shared with the service worker, so no DOM access here. */
import { DEFAULT_LIST_ID, DEFAULT_LIST_NAME, type List } from './types'

export type Lang = 'ar' | 'en'
export const DEFAULT_LANG: Lang = 'ar'

/** Keeps a name in another script from scrambling the sentence around it. */
const q = (text: string) => `\u2068${text}\u2069`
const times = (n: number) => `\u2066x${n}\u2069`

const en = {
  appName: 'Shared Lists',
  defaultList: DEFAULT_LIST_NAME,
  birthdaySoon: "Countdown to Ahmad's birthday",
  birthdayJoke: "Start saving. Gifts don't buy themselves, and a thumbs-up in the family chat doesn't count.",
  birthdayToday: "It's Ahmad's birthday!",
  birthdayTodayJoke: "Nobody asks Ahmad to buy anything today. The cake is on you.",
  timeUnits: ['days', 'hours', 'min', 'sec'],
  laugh: 'Laugh',
  laughReply: "You're so funny, Ahmad!",
  switchLanguage: 'العربية',

  save: 'Save',
  cancel: 'Cancel',
  renameList: 'Rename list',
  listName: 'List name',
  lists: 'Lists',
  newList: 'New List',
  newListName: 'New list name',
  newListPlaceholder: 'e.g. Hardware Store',
  create: 'Create',
  deleteList: 'Delete list',
  confirmDelete: (name: string) => `Delete "${q(name)}" and all its items? This removes it for everyone.`,

  synced: 'Synced',
  syncing: 'Syncing…',
  offline: 'Offline · Changes saved locally',
  lastSynced: 'Last synced:',
  never: 'never',
  syncNow: 'Sync now',
  installApp: 'Install App',
  notSetUp: 'Sharing is not set up, so lists stay on this device.',
  unreachable: "Couldn't reach the server. Your changes are kept and will be sent later.",
  rejected: 'A change could not be saved and was discarded.',

  addAnItem: 'Add an item',
  itemName: 'Item name',
  itemPlaceholder: 'e.g. Oat milk',
  quantity: 'Quantity',
  less: 'Decrease',
  more: 'Increase',
  addItem: 'Add item',
  yourList: 'Your list',
  itemsLeft: (n: number) => `${n} ${n === 1 ? 'item' : 'items'} left`,
  loading: 'Loading your shared lists…',
  empty: 'Nothing here yet. Add your first item above.',
  clearChecked: 'Clear checked',
  edit: 'Edit',
  editItem: (name: string) => `Edit ${q(name)}`,
  delete: 'Delete',
  deleteItem: (name: string) => `Delete ${q(name)}`,

  undo: 'Undo',
  deleted: (n: number) => (n === 1 ? 'Item deleted' : `${n} items deleted`),
  suggestions: 'Suggestions',
  alreadyThere: (name: string, n: number) => `${q(name)} is already on the list (${times(n)}).`,
  makeIt: (n: number) => `Make it ${times(n)}`,
  addSeparately: 'Add separately',
  nameQuestion: "What's your name?",
  namePlaceholder: 'e.g. Mum',
  nameHint: 'It appears next to what you add, and in the others’ notifications.',
  yourName: 'Your name',

  passwordIntro: 'Enter the household password. You only need to do this once on this device.',
  password: 'Password',
  openLists: 'Open lists',
  checking: 'Checking…',
  wrongPassword: 'Wrong password.',
  needOnline: 'Connect to the internet to sign in the first time.',
  signInFailed: "Couldn't sign in. Try again.",

  enableNotifications: 'Enable Notifications',
  notificationsOn: 'Notifications on',
  confirmPushOff: "Turn off notifications? This phone or computer won't be told when someone changes a list.",
  turnOn: 'Turn on notifications',
  turningOn: 'Turning on…',
  notNow: 'Not now',
  promptText: "Get notified when someone changes a list, and keep it up to date for when you're offline.",
  iosHint: 'Tap Share → Add to Home Screen first to enable notifications on iPhone.',
  blocked: 'Notifications are blocked. Allow them for this app in your browser or phone settings, then reopen it.',
  pushOffline: 'Connect to the internet to change notifications.',
  pushFailed: "Couldn't change notifications. Try again.",

  pushGeneric: 'Your lists have changed.',
  pushListDeleted: 'List deleted',
  pushRenamed: (from: string) => `Renamed from ${q(from)}`,
  pushAdded: (name: string, n: number) => `Added: ${q(name)} (${times(n)})`,
  pushChanged: (name: string, n: number) => `Changed: ${q(name)} (${times(n)})`,
  pushReplaced: (from: string, name: string, n: number) => `Changed: ${q(from)} → ${q(name)} (${times(n)})`,
  pushChecked: (name: string) => `Checked off: ${q(name)}`,
  pushBack: (name: string, n: number) => `Back on the list: ${q(name)} (${times(n)})`,
  pushRemoved: (name: string) => `Removed: ${q(name)}`,
}

export type Strings = typeof en

const ar: Strings = {
  appName: 'قوايم البيت',
  defaultList: 'طلبات البيت',
  birthdaySoon: 'العد التنازلي لعيد ميلاد أحمد',
  birthdayJoke: 'ابدأوا حوّشوا من دلوقتي.. الهدايا مش هتجيب نفسها، و"كل سنة وإنت طيب" على الجروب مش محسوبة.',
  birthdayToday: 'النهارده عيد ميلاد أحمد!',
  birthdayTodayJoke: 'ممنوع حد يطلب من أحمد يجيب أي حاجة النهارده.. والتورتة عليكم.',
  timeUnits: ['يوم', 'ساعة', 'دقيقة', 'ثانية'],
  laugh: 'اضحك',
  laughReply: 'دمك خفيف أوي يا أحمد!',
  switchLanguage: 'English',

  save: 'حفظ',
  cancel: 'إلغاء',
  renameList: 'غيّر اسم القايمة',
  listName: 'اسم القايمة',
  lists: 'القوايم',
  newList: 'قايمة جديدة',
  newListName: 'اسم القايمة الجديدة',
  newListPlaceholder: 'مثلًا: محل الأدوات',
  create: 'اعمل القايمة',
  deleteList: 'امسح القايمة',
  confirmDelete: (name) => `تمسح "${q(name)}" وكل اللي فيها؟ هتتمسح من عند الكل.`,

  synced: 'كله متحدّث',
  syncing: 'بيحدّث…',
  offline: 'مفيش نت · التغييرات محفوظة على الموبايل',
  lastSynced: 'آخر تحديث:',
  never: 'لسه',
  syncNow: 'حدّث دلوقتي',
  installApp: 'نزّل التطبيق',
  notSetUp: 'المشاركة مش متظبطة، فالقوايم محفوظة على الجهاز ده بس.',
  unreachable: 'مش عارفين نوصل للسيرفر. تغييراتك محفوظة وهتتبعت بعدين.',
  rejected: 'فيه تغيير ما اتحفظش واتلغى.',

  addAnItem: 'ضيف حاجة',
  itemName: 'اسم الحاجة',
  itemPlaceholder: 'مثلًا: لبن',
  quantity: 'العدد',
  less: 'قلّل',
  more: 'زوّد',
  addItem: 'ضيف',
  yourList: 'قايمتك',
  itemsLeft: (n) =>
    n === 0
      ? 'مفيش حاجة فاضلة'
      : n === 1
        ? 'فاضل حاجة واحدة'
        : n === 2
          ? 'فاضل حاجتين'
          : n <= 10
            ? `فاضل ${n} حاجات`
            : `فاضل ${n} حاجة`,
  loading: 'بنحمّل قوايمك…',
  empty: 'القايمة لسه فاضية. ضيف أول حاجة من فوق.',
  clearChecked: 'امسح اللي اتعلّم عليه',
  edit: 'تعديل',
  editItem: (name) => `عدّل ${q(name)}`,
  delete: 'مسح',
  deleteItem: (name) => `امسح ${q(name)}`,

  undo: 'تراجع',
  deleted: (n) => (n === 1 ? 'اتمسحت حاجة' : n === 2 ? 'اتمسحت حاجتين' : n <= 10 ? `اتمسح ${n} حاجات` : `اتمسح ${n} حاجة`),
  suggestions: 'اقتراحات',
  alreadyThere: (name, n) => `${q(name)} موجود في القايمة (${times(n)}).`,
  makeIt: (n) => `خليه ${times(n)}`,
  addSeparately: 'ضيفه لوحده',
  nameQuestion: 'اسمك إيه؟',
  namePlaceholder: 'مثلًا: ماما',
  nameHint: 'هيظهر جنب اللي بتضيفه، وفي الإشعارات عند الباقيين.',
  yourName: 'اسمك',

  passwordIntro: 'اكتب كلمة سر البيت. هتكتبها مرة واحدة بس على الجهاز ده.',
  password: 'كلمة السر',
  openLists: 'افتح القوايم',
  checking: 'بنتأكد…',
  wrongPassword: 'كلمة السر غلط.',
  needOnline: 'لازم يكون فيه نت أول مرة تدخل.',
  signInFailed: 'معرفناش ندخّلك. جرّب تاني.',

  enableNotifications: 'شغّل الإشعارات',
  notificationsOn: 'الإشعارات شغّالة',
  confirmPushOff: 'تقفل الإشعارات؟ الجهاز ده مش هيجيله تنبيه لما حد يغيّر في القوايم.',
  turnOn: 'شغّل الإشعارات',
  turningOn: 'بنشغّلها…',
  notNow: 'مش دلوقتي',
  promptText: 'هيوصلك إشعار لما حد يغيّر في القوايم، وهتفضل متحدّثة حتى لو النت قطع بعدها.',
  iosHint: 'على الآيفون: دوس على زرار المشاركة وبعدين "إضافة إلى الشاشة الرئيسية" الأول.',
  blocked: 'الإشعارات مقفولة. اسمح بيها للتطبيق من إعدادات المتصفح أو الموبايل، وبعدين افتحه تاني.',
  pushOffline: 'لازم يكون فيه نت عشان تغيّر الإشعارات.',
  pushFailed: 'معرفناش نغيّر الإشعارات. جرّب تاني.',

  pushGeneric: 'فيه تغيير في القوايم.',
  pushListDeleted: 'القايمة اتمسحت',
  pushRenamed: (from) => `الاسم اتغيّر من ${q(from)}`,
  pushAdded: (name, n) => `اتضاف: ${q(name)} (${times(n)})`,
  pushChanged: (name, n) => `اتعدّل: ${q(name)} (${times(n)})`,
  pushReplaced: (from, name, n) => `${q(from)} بقى ${q(name)} (${times(n)})`,
  pushChecked: (name) => `اتعلّم عليه: ${q(name)}`,
  pushBack: (name, n) => `رجع للقايمة: ${q(name)} (${times(n)})`,
  pushRemoved: (name) => `اتمسح: ${q(name)}`,
}

export const strings: Record<Lang, Strings> = { ar, en }

/**
 * The seeded list is stored under its English name. Show it translated until
 * someone renames it, without changing the shared data.
 */
export const listTitle = (list: Pick<List, 'id' | 'name'>, t: Strings) =>
  list.id === DEFAULT_LIST_ID && list.name === DEFAULT_LIST_NAME ? t.defaultList : list.name
