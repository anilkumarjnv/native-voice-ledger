/**
 * Telugu UI strings. Every visible word lives here so another language is just another file.
 * (English glosses in comments are for developers.)
 */
export const te = {
  appTitle: "ఇంటి ఖర్చులు", // Home expenses
  thisMonthSpent: "ఈ నెల ఖర్చు", // Spent this month
  thisMonthReceived: "ఈ నెల వచ్చింది", // Received this month
  leftThisMonth: "ఈ నెల మిగిలింది", // Left this month
  overspent: "వచ్చిన దానికంటే ఎక్కువ ఖర్చు", // Spent more than received
  spent: "ఖర్చు", // Spent
  incomeHint: "డబ్బులు వచ్చినప్పుడు కూడా చెప్పండి: \"ఆయన 20000 ఇచ్చారు\"", // Also say when money comes in
  today: "ఈరోజు", // Today
  yesterday: "నిన్న", // Yesterday
  tabExpenses: "ఖర్చులు", // Expenses
  tabIncome: "ఆదాయం", // Income
  noExpensesYet: "ఈ వారం ఇంకా ఏ ఖర్చూ రాయలేదు", // No expenses written this week
  noIncomeYet: "ఈ నెల వచ్చిన డబ్బులు ఇంకా రాయలేదు", // No income written this month
  fromWhom: "ఎవరి నుంచి ఎంత వచ్చింది", // How much came from whom
  tapToSpeak: "నొక్కి చెప్పండి", // Tap and speak
  exampleHint: "ఉదా: పాలు 60, కూరగాయలు 200", // e.g. milk 60, vegetables 200
  listening: "వింటున్నాను…", // Listening…
  understanding: "అర్థం చేసుకుంటున్నాను…", // Understanding…
  youSaid: "మీరు చెప్పింది", // What you said
  checkAndSave: "సరిగ్గా ఉందా? చూసి సేవ్ చేయండి", // Is it right? Check and save
  save: "సేవ్ చేయండి", // Save
  speakAgain: "మళ్ళీ చెప్పండి", // Say it again
  typeInstead: "టైప్ చేయండి", // Type instead
  typePlaceholder: "ఇక్కడ రాయండి: పాలు 60", // Write here: milk 60
  ok: "సరే", // OK
  cancel: "వద్దు", // Cancel
  remove: "తీసేయండి", // Remove
  received: "వచ్చింది", // Received
  noSpeech: "ఏమీ వినిపించలేదు. మళ్ళీ చెప్పండి.", // Heard nothing
  noAmount: "ఎంత ఖర్చు అయిందో వినిపించలేదు. డబ్బు మొత్తం కూడా చెప్పండి.", // Didn't hear an amount
  network: "ఇంటర్నెట్ కనెక్షన్ చూడండి. మళ్ళీ ప్రయత్నించండి.", // Check internet
  dailyLimit: "ఈరోజుకి పరిమితి అయిపోయింది. రేపు ప్రయత్నించండి.", // Daily limit reached
  failed: "ఏదో పొరపాటు జరిగింది. మళ్ళీ ప్రయత్నించండి.", // Something went wrong
  micPermission: "మైక్ అనుమతి ఇస్తేనే వినగలను. సెట్టింగ్స్‌లో అనుమతి ఇవ్వండి.", // Need mic permission
  speechUnavailable: "ఈ ఫోన్‌లో మాట గుర్తింపు లేదు. టైప్ చేయండి.", // Speech recognition unavailable
} as const;

const MONTHS = [
  "జనవరి", "ఫిబ్రవరి", "మార్చి", "ఏప్రిల్", "మే", "జూన్",
  "జూలై", "ఆగస్టు", "సెప్టెంబర్", "అక్టోబర్", "నవంబర్", "డిసెంబర్",
];

/** "ఈరోజు", "నిన్న", or "10 డిసెంబర్". */
export function teluguDay(date: string, today: string, yesterday: string): string {
  if (date === today) return te.today;
  if (date === yesterday) return te.yesterday;
  const [, m, d] = date.split("-").map(Number);
  return `${d} ${MONTHS[(m ?? 1) - 1]}`;
}
