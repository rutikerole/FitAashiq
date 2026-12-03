// Copy bank: Hinglish lines per moment (docs/RESEARCH.md §E). Playful by default; savage lines
// only appear when Savage mode is on. Tokens: {name} {days} {streak} {exercise} {g:masc|fem}.
import type { CopyLine } from '../copy/types.ts'

export const COPY: readonly CopyLine[] = [
  // ---------- onboarding_welcome ----------
  {
    id: 'welcome-01',
    m: 'onboarding_welcome',
    t: 'Welcome to FitAashiq. Yahan pyaar iron se hota hai.',
  },
  {
    id: 'welcome-02',
    m: 'onboarding_welcome',
    t: 'Swagat hai! Aaj se gym tumhari mehbooba. Aur yeh kabhi ghost nahi karti.',
  },
  {
    id: 'welcome-03',
    m: 'onboarding_welcome',
    t: 'Har love story ek rep se shuru hoti hai. Tumhari aaj se.',
  },
  { id: 'welcome-04', m: 'onboarding_welcome', t: 'Yahan dil bhi majboot hoga, deadlift bhi.' },
  {
    id: 'welcome-05',
    m: 'onboarding_welcome',
    t: 'Log chhod ke chale jaate hain. Dumbbell roz wahin milta hai.',
  },
  {
    id: 'welcome-06',
    m: 'onboarding_welcome',
    t: 'Hum yahan cupid hain. Tumhe aur gym ko milana humara kaam.',
  },
  {
    id: 'welcome-07',
    m: 'onboarding_welcome',
    t: 'Ek love story shuru hone wali hai. Lead role mein: tum.',
  },
  {
    id: 'welcome-08',
    m: 'onboarding_welcome',
    t: 'Welcome! Membership le ke bhool jaane wali aadat? Woh yahin chhod do.',
    savage: true,
  },
  {
    id: 'welcome-09',
    m: 'onboarding_welcome',
    t: 'Yahan ‘Monday se pakka’ wale vaade nahi chalte. Welcome.',
    savage: true,
  },

  // ---------- onboarding_step ----------
  { id: 'step-01', m: 'onboarding_step', t: 'Thoda aur batao. Achha rishta samajh ke banta hai.' },
  {
    id: 'step-02',
    m: 'onboarding_step',
    t: 'Bas kuch sawaal aur. Pehli date pe itna toh banta hai.',
  },
  { id: 'step-03', m: 'onboarding_step', t: 'Koi galat jawaab nahi. Bas sachcha jawaab.' },
  {
    id: 'step-04',
    m: 'onboarding_step',
    t: 'Plan tumhare hisaab se banega, reels ke hisaab se nahi.',
  },
  { id: 'step-05', m: 'onboarding_step', t: 'Bas thoda sa aur. Barbell ko tumhe jaanne do.' },
  { id: 'step-06', m: 'onboarding_step', t: 'Almost done. Pyaar mein sabar, onboarding mein bhi.' },
  {
    id: 'step-07',
    m: 'onboarding_step',
    t: 'Haan haan, ‘6 din har hafte’ sab likhte hain. Sach likhna.',
    savage: true,
  },
  {
    id: 'step-08',
    m: 'onboarding_step',
    t: 'Level ‘advanced’? Pakka? Plan bhi phir advanced hi milega.',
    savage: true,
  },

  // ---------- onboarding_injury ----------
  {
    id: 'injury-01',
    m: 'onboarding_injury',
    t: 'Koi dard ya chot? Batao, plan usi hisaab se banega.',
  },
  {
    id: 'injury-02',
    m: 'onboarding_injury',
    t: 'Pyaar mein care pehle. Jahan dard hai, wahan narmi.',
  },
  {
    id: 'injury-03',
    m: 'onboarding_injury',
    t: 'Batane ke liye shukriya. Us joint ka khaas khayal rakhenge.',
  },
  {
    id: 'injury-04',
    m: 'onboarding_injury',
    t: 'Chot chhupana bahaduri nahi. Batana asli strength hai.',
  },
  {
    id: 'injury-05',
    m: 'onboarding_injury',
    t: 'Dard serious hai toh pehle doctor ya physio. Gym wait kar lega.',
  },
  {
    id: 'injury-06',
    m: 'onboarding_injury',
    t: 'Purani chot bhi bata do. Weight dhyaan se badhayenge.',
  },
  {
    id: 'injury-07',
    m: 'onboarding_injury',
    t: 'Koi jaldi nahi. Plan tumhare hisaab se chalega, tum plan ke hisaab se nahi.',
  },

  // ---------- plan_ready ----------
  { id: 'plan-01', m: 'plan_ready', t: '{name}, tumhara plan ready hai. Ab bas nibhana hai.' },
  { id: 'plan-02', m: 'plan_ready', t: 'Plan ready! Rishta pakka samjhein?' },
  { id: 'plan-03', m: 'plan_ready', t: 'Plan taiyaar. Pehli date kab rakhein?' },
  { id: 'plan-04', m: 'plan_ready', t: 'Sets, reps aur thoda sa ishq. Sab set hai.' },
  { id: 'plan-05', m: 'plan_ready', t: 'Plan ban gaya. Ab barbell ko ‘haan’ bolna baaki hai.' },
  {
    id: 'plan-06',
    m: 'plan_ready',
    t: 'Yeh plan sirf tumhare liye bana hai. Copy-paste wala pyaar nahi.',
  },
  {
    id: 'plan-07',
    m: 'plan_ready',
    t: 'Plan ready. Isse bhi membership ki tarah bhool mat jaana.',
    savage: true,
  },
  { id: 'plan-08', m: 'plan_ready', t: 'Plan ready. Bahaanon wala plan cancel.', savage: true },

  // ---------- workout_start ----------
  { id: 'start-01', m: 'workout_start', t: 'Chalo, date shuru.' },
  { id: 'start-02', m: 'workout_start', t: 'Phone side mein, dil barbell pe.' },
  { id: 'start-03', m: 'workout_start', t: 'Warm-up pehle, ishq baad mein.' },
  { id: 'start-04', m: 'workout_start', t: 'Aaj ka menu: pyaar, pasina, progressive overload.' },
  { id: 'start-05', m: 'workout_start', t: 'Barbell intezaar mein hai. Late mat karo.' },
  { id: 'start-06', m: 'workout_start', t: 'Playlist on, duniya off.' },
  { id: 'start-07', m: 'workout_start', t: 'Shuru karo. Mood raste mein mil jayega.' },
  { id: 'start-08', m: 'workout_start', t: 'Paani ki bottle? Check. Iraada? Double check.' },
  { id: 'start-09', m: 'workout_start', t: 'Aaj bhi haazir? Yahi toh sachcha pyaar hai.' },
  { id: 'start-10', m: 'workout_start', t: 'How’s the josh? Chalo, dikhao.' },
  { id: 'start-11', m: 'workout_start', t: 'Dumbbell ke liye toh bas tum hi ho. Chalo.' },
  {
    id: 'start-12',
    m: 'workout_start',
    t: 'Reels pe workout bahut dekh liya. Ab asli wala.',
    savage: true,
  },
  { id: 'start-13', m: 'workout_start', t: 'Mirror selfie baad mein. Pehle sets.', savage: true },
  {
    id: 'start-14',
    m: 'workout_start',
    t: 'Excuses locker mein band karo. Chaabi ghar bhool jao.',
    savage: true,
  },
  {
    id: 'start-15',
    m: 'workout_start',
    t: 'Sirf warm-up karke ghar bhaagne ka plan? Cancel.',
    savage: true,
  },
  {
    id: 'start-16',
    m: 'workout_start',
    t: 'Warm-up ke naam pe 15 min gossip? Aaj nahi.',
    savage: true,
  },

  // ---------- rest_timer ----------
  { id: 'rest-01', m: 'rest_timer', t: 'Saans lo. Dhadkan ko settle hone do.' },
  { id: 'rest-02', m: 'rest_timer', t: 'Rest bhi rishte ka hissa hai.' },
  { id: 'rest-03', m: 'rest_timer', t: 'Paani piyo. Ishq mein hydration zaroori hai.' },
  { id: 'rest-04', m: 'rest_timer', t: 'Sabar ka phal heavy hota hai.' },
  { id: 'rest-05', m: 'rest_timer', t: 'Muscles charging… thoda aur, phir agla round.' },
  { id: 'rest-06', m: 'rest_timer', t: 'Agla set: wahi josh, thoda aur hosh.' },
  { id: 'rest-07', m: 'rest_timer', t: 'Timer bajte hi… palat. Bench ki taraf.' },
  { id: 'rest-08', m: 'rest_timer', t: 'Rest utna hi, jitna rishte mein space. Na kam, na zyada.' },
  { id: 'rest-09', m: 'rest_timer', t: 'Saans lo, bolo ‘All is well’. Agla set aane wala hai.' },
  {
    id: 'rest-10',
    m: 'rest_timer',
    t: 'Agle set mein bas ek rep zyada. Itna sa sapna.',
    push: true,
  },
  { id: 'rest-11', m: 'rest_timer', t: 'Rest ke naam pe 20 minute ki chat? Na.', savage: true },
  {
    id: 'rest-12',
    m: 'rest_timer',
    t: 'Reels mat kholo. Haan, tumse hi baat ho rahi hai.',
    savage: true,
  },
  {
    id: 'rest-13',
    m: 'rest_timer',
    t: 'Rest ke beech reels? Barbell ko ghosting wali feeling aa rahi hai.',
    savage: true,
  },
  {
    id: 'rest-14',
    m: 'rest_timer',
    t: 'Machine pe baith ke rest? Queue mein aur bhi aashiq hain.',
    savage: true,
  },
  { id: 'rest-15', m: 'rest_timer', t: 'Bench pe rest lo, ghar mat basao.', savage: true },

  // ---------- set_done ----------
  { id: 'set-01', m: 'set_done', t: 'Set done. Barbell impressed hai.' },
  { id: 'set-02', m: 'set_done', t: 'Badhiya! Yeh hui na baat.' },
  { id: 'set-03', m: 'set_done', t: '{exercise} ka set done. Pyaar badh raha hai.' },
  { id: 'set-04', m: 'set_done', t: 'Clean set. Form ne dil jeet liya.' },
  { id: 'set-05', m: 'set_done', t: 'Har set ek love letter hai. Yeh wala bhi sent.' },
  { id: 'set-06', m: 'set_done', t: 'Kya baat hai! Reps bhi poore, iraade bhi.' },
  { id: 'set-07', m: 'set_done', t: 'Set logged. Itihaas mein naam darj.' },
  { id: 'set-08', m: 'set_done', t: 'Tick. Dumbbell ne diary mein likh liya.' },
  { id: 'set-09', m: 'set_done', t: 'Is set mein toh dil dikh raha tha.' },
  { id: 'set-10', m: 'set_done', t: 'Ek set kam, ek kadam aage.' },
  { id: 'set-11', m: 'set_done', t: 'Set done. Ab reels wala set mat shuru karna.', savage: true },
  { id: 'set-12', m: 'set_done', t: 'Dekha? Bahaane ke bina bhi set ho jaata hai.', savage: true },
  {
    id: 'set-13',
    m: 'set_done',
    t: 'Barbell bol raha hai: ‘Bas? Main toh abhi garam hua tha.’',
    savage: true,
  },
  {
    id: 'set-14',
    m: 'set_done',
    t: 'Achha set. Grunt thoda kam, reps thode zyada next time.',
    savage: true,
  },

  // ---------- last_set ----------
  { id: 'last-01', m: 'last_set', t: 'Aakhri set. Sab kuch de do.', push: true },
  { id: 'last-02', m: 'last_set', t: 'Last set, last dance. Dil se.' },
  { id: 'last-03', m: 'last_set', t: 'Jaan laga do, phir chhutti.', push: true },
  { id: 'last-04', m: 'last_set', t: 'Yeh wala set yaad rehna chahiye.' },
  { id: 'last-05', m: 'last_set', t: 'Aakhri set. Iske baad thoda aaram, phir agla.' },
  { id: 'last-06', m: 'last_set', t: '{exercise} ka last set. Isse yaadgaar banao.' },
  { id: 'last-07', m: 'last_set', t: 'Bas ek aur. Itna toh mehbooba ke liye banta hai.' },
  { id: 'last-08', m: 'last_set', t: 'Itni door aa {g:gaye|gayi} ho. Ab bas ek set.' },
  {
    id: 'last-09',
    m: 'last_set',
    t: 'Last set mein bhi energy bachaake kisko dikhani hai?',
    savage: true,
    push: true,
  },
  {
    id: 'last-10',
    m: 'last_set',
    t: 'Aakhri set hai. Ab koi bahaana bacha hi nahi.',
    savage: true,
    push: true,
  },
  { id: 'last-11', m: 'last_set', t: 'Last set hai, story nahi. Phone neeche.', savage: true },

  // ---------- new_pr ----------
  { id: 'pr-01', m: 'new_pr', t: 'Naya PR! Barbell ne bhi taali bajayi.' },
  { id: 'pr-02', m: 'new_pr', t: 'Mere paas PR hai.' },
  { id: 'pr-03', m: 'new_pr', t: '{exercise} pe naya record. Ishq level: upgrade.' },
  { id: 'pr-04', m: 'new_pr', t: 'Yeh hui na sachchi mohabbat.' },
  { id: 'pr-05', m: 'new_pr', t: 'Record toota. Dil nahi, form nahi. Sirf record.' },
  { id: 'pr-06', m: 'new_pr', t: 'PR unlocked. Mehbooba ne ‘haan’ bol diya.' },
  { id: 'pr-07', m: 'new_pr', t: 'Rishtedaar marks poochte the. Ab PR poochenge.' },
  { id: 'pr-08', m: 'new_pr', t: 'Itne din yeh taakat kahan chhupa rakhi thi?' },
  { id: 'pr-09', m: 'new_pr', t: '{name} ka naya PR! Kal ke akhbaar mein headline yahi.' },
  { id: 'pr-10', m: 'new_pr', t: 'Aaj dinner mein extra paneer banta hai. Naya PR!' },
  { id: 'pr-11', m: 'new_pr', t: 'PR ko rokna mushkil hi nahi, namumkin hai.' },
  { id: 'pr-12', m: 'new_pr', t: 'Kaun kehta tha tum nahi kar {g:sakte|sakti}? Naya PR.' },
  { id: 'pr-13', m: 'new_pr', t: 'Purana PR ab ex hai. Yaad mat karna.', savage: true },
  { id: 'pr-14', m: 'new_pr', t: 'Naya PR. Haters please line mein lagein.', savage: true },
  { id: 'pr-15', m: 'new_pr', t: 'Pichhla PR ro raha hai. Tissue bhej do.', savage: true },
  {
    id: 'pr-16',
    m: 'new_pr',
    t: 'Group chat mein PR 3 baar mat bhejna. Achha, 2 baar.',
    savage: true,
  },

  // ---------- workout_done ----------
  { id: 'done-01', m: 'workout_done', t: 'Aaj ki date ka bill: thoda pasina, poora pyaar.' },
  { id: 'done-02', m: 'workout_done', t: 'Pasina = pyaar ka saboot.' },
  { id: 'done-03', m: 'workout_done', t: 'Mohabbat nibhayi. Ab protein aur neend.' },
  { id: 'done-04', m: 'workout_done', t: 'Done! Barbell ne thank-you note bheja hai.' },
  { id: 'done-05', m: 'workout_done', t: 'Aaj ka vaada poora. Agli date jaldi.' },
  { id: 'done-06', m: 'workout_done', t: 'Kya session tha! Body bhi khush, dil bhi.' },
  { id: 'done-07', m: 'workout_done', t: 'Session khatam, josh nahi.' },
  { id: 'done-08', m: 'workout_done', t: '{name}, aaj ka din tumhara tha.' },
  { id: 'done-09', m: 'workout_done', t: 'Workout done. Future self ne thank you bola hai.' },
  { id: 'done-10', m: 'workout_done', t: 'Stretch karo, paani piyo, phir duniya jeeto.' },
  {
    id: 'done-11',
    m: 'workout_done',
    t: 'Aaj toh {g:chha gaye|chha gayi}! Dumbbell ab tumhara fan hai.',
  },
  {
    id: 'done-12',
    m: 'workout_done',
    t: 'Ho gaya. Ab caption sochne mein 20 minute mat lagana.',
    savage: true,
  },
  {
    id: 'done-13',
    m: 'workout_done',
    t: 'Done. Ab sabko batana mat… achha theek hai, bata do.',
    savage: true,
  },
  { id: 'done-14', m: 'workout_done', t: 'Final score: Tum 1, Bahaane 0.', savage: true },

  // ---------- streak_kept ----------
  { id: 'streak-01', m: 'streak_kept', t: '{streak}-week streak! Isse kehte hain wafa.' },
  { id: 'streak-02', m: 'streak_kept', t: 'Week {streak} bhi nibha diya. Rishta strong.' },
  {
    id: 'streak-03',
    m: 'streak_kept',
    t: 'Consistency hi asli romance hai. Week {streak} and counting.',
  },
  { id: 'streak-04', m: 'streak_kept', t: '{streak} hafte ka saath. Barbell blush kar raha hai.' },
  { id: 'streak-05', m: 'streak_kept', t: 'Streak zinda hai, ishq bhi.' },
  { id: 'streak-06', m: 'streak_kept', t: 'Week {streak}: pyaar ab aadat ban gaya.' },
  {
    id: 'streak-07',
    m: 'streak_kept',
    t: '{streak}-week streak. Ab yeh relationship official hai.',
  },
  { id: 'streak-08', m: 'streak_kept', t: 'Week {streak} anniversary mubarak!' },
  { id: 'streak-09', m: 'streak_kept', t: 'Har hafta ek vaada. Week {streak} tak, sab poore.' },
  { id: 'streak-10', m: 'streak_kept', t: 'Streak safe. Pyaar ki EMI time pe bhar di.' },
  {
    id: 'streak-11',
    m: 'streak_kept',
    t: '{streak}-week streak. Ex bhi itna loyal nahi tha.',
    savage: true,
  },
  {
    id: 'streak-12',
    m: 'streak_kept',
    t: 'Relatives ab poochenge: ‘Rishta pakka?’ {streak}-week streak!',
    savage: true,
  },
  {
    id: 'streak-13',
    m: 'streak_kept',
    t: 'Streak bachi. Bahaane abhi bhi waiting room mein baithe hain.',
    savage: true,
  },
  {
    id: 'streak-14',
    m: 'streak_kept',
    t: 'Week {streak}! Gym membership ab charity nahi lag rahi.',
    savage: true,
  },

  // ---------- streak_broken ----------
  { id: 'broken-01', m: 'streak_broken', t: 'Streak toot gayi, rishta nahi. Is hafte phir se.' },
  { id: 'broken-02', m: 'streak_broken', t: 'Har love story mein ek intermission hota hai.' },
  { id: 'broken-03', m: 'streak_broken', t: 'Ek hafta miss hua, poori kahani nahi.' },
  { id: 'broken-04', m: 'streak_broken', t: 'Haar ke jeetne wale ko comeback kehte hain.' },
  { id: 'broken-05', m: 'streak_broken', t: 'Picture abhi baaki hai. Nayi streak, aaj se.' },
  { id: 'broken-06', m: 'streak_broken', t: 'Counter reset hua hai, tumhari mehnat nahi.' },
  { id: 'broken-07', m: 'streak_broken', t: 'Streak gayi? Apna time aayega. Shuruaat aaj se.' },
  {
    id: 'broken-08',
    m: 'streak_broken',
    t: 'Streak gayi. Dumbbell ne status lagaya: ‘Trust issues.’',
    savage: true,
  },
  {
    id: 'broken-09',
    m: 'streak_broken',
    t: 'Bench ne ‘Channa Mereya’ repeat pe laga diya hai.',
    savage: true,
  },
  {
    id: 'broken-10',
    m: 'streak_broken',
    t: 'Streak toot gayi. Ab ‘tareekh pe tareekh’ mat dena. Aaj aao.',
    savage: true,
  },
  {
    id: 'broken-11',
    m: 'streak_broken',
    t: 'Streak gayi. Bahaane party kar rahe hain. Unki party kharab karo.',
    savage: true,
  },

  // ---------- comeback_short ----------
  { id: 'cbs-01', m: 'comeback_short', t: 'Barbell ne yaad kiya. {days} din baad, finally!' },
  { id: 'cbs-02', m: 'comeback_short', t: 'Chalta hai, {days} din ka break. Aaj se phir.' },
  { id: 'cbs-03', m: 'comeback_short', t: 'Wapsi mubarak! {days} din baad bhi pyaar wahi.' },
  { id: 'cbs-04', m: 'comeback_short', t: 'Chhota sa break tha, breakup nahi. Shuru karein?' },
  { id: 'cbs-05', m: 'comeback_short', t: '{days} din baad pehla set? Halka rakho, josh poora.' },
  {
    id: 'cbs-06',
    m: 'comeback_short',
    t: 'Rishte mein thoda gap chalta hai. Bas gap ko aadat mat banana.',
    push: true,
  },
  { id: 'cbs-07', m: 'comeback_short', t: '{name}, der aaye durust aaye.' },
  { id: 'cbs-08', m: 'comeback_short', t: 'Barbell ne {days} din tak dhool nahi lagne di. Chalo.' },
  {
    id: 'cbs-09',
    m: 'comeback_short',
    t: 'No judgement, no lecture. {days} din baad bas aaj ka set.',
  },
  { id: 'cbs-10', m: 'comeback_short', t: 'Gym ka darwaza khula hai. Dil bhi.' },
  {
    id: 'cbs-11',
    m: 'comeback_short',
    t: '{days} din gayab… aur ek message tak nahi? Barbell hurt hai.',
    savage: true,
  },
  {
    id: 'cbs-12',
    m: 'comeback_short',
    t: '{days} din ka ghosting? Dumbbell ke messages abhi bhi ‘seen’ pe hain.',
    savage: true,
  },
  {
    id: 'cbs-13',
    m: 'comeback_short',
    t: 'Squat rack {days} din se ‘Tum Bin’ sun raha tha.',
    savage: true,
  },
  {
    id: 'cbs-14',
    m: 'comeback_short',
    t: '{days} din ki chhutti? Itni toh office bhi nahi deta.',
    savage: true,
  },

  // ---------- comeback_long ----------
  { id: 'cbl-01', m: 'comeback_long', t: '{days} din baad? Welcome home.' },
  { id: 'cbl-02', m: 'comeback_long', t: 'Koi sawaal nahi, koi taana nahi. Bas welcome back.' },
  { id: 'cbl-03', m: 'comeback_long', t: 'Gym ki chaabi wahi rakhi hai, jahan chhodi thi.' },
  {
    id: 'cbl-04',
    m: 'comeback_long',
    t: 'Weight halka rakho, pyaar poora. Pehle dosti, phir record.',
  },
  { id: 'cbl-05', m: 'comeback_long', t: '{days} din lambi doori thi. Aaj pehla kadam.' },
  { id: 'cbl-06', m: 'comeback_long', t: 'Purane PR ke peeche mat bhaago. Pehle haath milao.' },
  {
    id: 'cbl-07',
    m: 'comeback_long',
    t: 'Sachcha pyaar laut ke aata hi hai. {days} din baad bhi.',
  },
  { id: 'cbl-08', m: 'comeback_long', t: 'Pehla hafta: halka weight, achhi form, zero ego.' },
  {
    id: 'cbl-09',
    m: 'comeback_long',
    t: '{name}, welcome back. Is baar dheere, par lambe time ke liye.',
  },
  { id: 'cbl-10', m: 'comeback_long', t: 'Comeback ki kahaniyan hi sabse achhi hoti hain.' },
  { id: 'cbl-11', m: 'comeback_long', t: 'Welcome back! Barbell se ek jaadu ki jhappi lo.' },
  {
    id: 'cbl-12',
    m: 'comeback_long',
    t: '{days} din? Dumbbell ne ‘missing’ ka poster laga diya tha.',
    savage: true,
  },
  {
    id: 'cbl-13',
    m: 'comeback_long',
    t: '{days} din? Itna bada leap toh TV serials mein hota hai.',
    savage: true,
  },
  {
    id: 'cbl-14',
    m: 'comeback_long',
    t: '{days} din! Barbell ne breakup songs ki playlist bana li thi.',
    savage: true,
  },
  {
    id: 'cbl-15',
    m: 'comeback_long',
    t: 'Welcome back! New Year resolution wale bhi itna late nahi aate.',
    savage: true,
  },

  // ---------- rest_day ----------
  { id: 'restday-01', m: 'rest_day', t: 'Aaj rest day. Doori nahi, bas thoda sa space.' },
  {
    id: 'restday-02',
    m: 'rest_day',
    t: 'Bade bade gyms mein chhoti chhoti chhuttiyan hoti rehti hain.',
  },
  { id: 'restday-03', m: 'rest_day', t: 'Aaj muscles ki date neend se hai.' },
  { id: 'restday-04', m: 'rest_day', t: 'Rest bhi training hai. Muscles aaj hi bante hain.' },
  { id: 'restday-05', m: 'rest_day', t: '{name}, aaj sirf walk, paani aur neend.' },
  { id: 'restday-06', m: 'rest_day', t: 'Barbell bhi aaj chhutti pe hai. Tum bhi lo.' },
  { id: 'restday-07', m: 'rest_day', t: 'Rest day = muscles ka spa day.' },
  { id: 'restday-08', m: 'rest_day', t: 'Thoda stretching, thoda series. Dono allowed.' },
  { id: 'restday-09', m: 'rest_day', t: 'Rest lena bhi wafa hai, body ke saath.' },
  { id: 'restday-10', m: 'rest_day', t: 'Aaj ka workout: 8 ghante ki neend.' },
  { id: 'restday-11', m: 'rest_day', t: 'Rest day hai, breakup nahi. Agli date pakki.' },
  {
    id: 'restday-12',
    m: 'rest_day',
    t: 'Rest day pe gym? Itna clingy mat bano. Space do.',
    savage: true,
  },
  {
    id: 'restday-13',
    m: 'rest_day',
    t: '‘Bas ek chhota sa set’ wala jhooth aaj nahi chalega. Rest day hai.',
    savage: true,
  },
  {
    id: 'restday-14',
    m: 'rest_day',
    t: 'Aaj rest. Haan, tumhe bhi. Nahi, ‘sirf biceps’ bhi nahi.',
    savage: true,
  },
  {
    id: 'restday-15',
    m: 'rest_day',
    t: 'Overtraining toxic rishta hai. Aaj chhutti, no argument.',
    savage: true,
  },

  // ---------- deload ----------
  { id: 'deload-01', m: 'deload', t: 'Deload week: rishte mein thoda sukoon.' },
  { id: 'deload-02', m: 'deload', t: 'Weight kam, form perfect. Yahi samajhdaari hai.' },
  { id: 'deload-03', m: 'deload', t: 'Is hafte halka. Body recharge, ishq full charge.' },
  {
    id: 'deload-04',
    m: 'deload',
    t: 'Deload matlab peeche hatna nahi, lambi chhalaang ki taiyaari.',
  },
  { id: 'deload-05', m: 'deload', t: 'Joints ne request bheji hai: is hafte thoda pyaar se.' },
  { id: 'deload-06', m: 'deload', t: 'Thoda halka, thoda dheere. Agle hafte se phir poora josh.' },
  { id: 'deload-07', m: 'deload', t: 'Har lambi love story mein ek sukoon wala hafta hota hai.' },
  { id: 'deload-08', m: 'deload', t: 'Deload bhi pyaar hai. Lambe rishte ke liye.' },

  // ---------- plan_completed ----------
  {
    id: 'plandone-01',
    m: 'plan_completed',
    t: 'Poora plan complete! Ab yeh rishta certified hai.',
  },
  { id: 'plandone-02', m: 'plan_completed', t: 'Rishta pakka! Agla chapter shuru karein?' },
  { id: 'plandone-03', m: 'plan_completed', t: 'Plan khatam, pyaar nahi. Next level ready?' },
  { id: 'plandone-04', m: 'plan_completed', t: 'Har session nibhaya. Dil se salaam.' },
  {
    id: 'plandone-05',
    m: 'plan_completed',
    t: 'Shuru se aakhir tak saath. Yahi toh asli aashiqui hai.',
  },
  {
    id: 'plandone-06',
    m: 'plan_completed',
    t: 'Plan done. Ab tumhare PRs tumhari kahani sunate hain.',
  },
  { id: 'plandone-07', m: 'plan_completed', t: 'Pehle din se aaj tak ka safar. Garv hai tum pe.' },
  {
    id: 'plandone-08',
    m: 'plan_completed',
    t: 'Plan khatam. Ab ‘next plan Monday se’ mat bolna.',
    savage: true,
  },
  {
    id: 'plandone-09',
    m: 'plan_completed',
    t: 'Plan complete. Gym membership ka paisa finally vasool.',
    savage: true,
  },

  // ---------- leg_day ----------
  { id: 'leg-01', m: 'leg_day', t: 'Aaj leg day hai. Bhaagna mana hai.', push: true },
  { id: 'leg-02', m: 'leg_day', t: 'Kal seedhiyan dushman lagengi. Worth it.', push: true },
  {
    id: 'leg-03',
    m: 'leg_day',
    t: 'Leg day: jahan sachche aashiq pehchaane jaate hain.',
    push: true,
  },
  { id: 'leg-04', m: 'leg_day', t: 'Squat ho ya ishq, aadha-adhoora nahi chalega.', push: true },
  { id: 'leg-05', m: 'leg_day', t: 'Skip karna bewafai hai. Aaj leg day nibhao.', push: true },
  {
    id: 'leg-06',
    m: 'leg_day',
    t: '{exercise} se pehle achha warm-up. Ghutne bhi pyaar maangte hain.',
  },
  { id: 'leg-07', m: 'leg_day', t: 'Aaj ka funda: gehri saans, gehra squat.', push: true },
  {
    id: 'leg-08',
    m: 'leg_day',
    t: 'Kuch kuch hota hai… leg day ke baad. Mostly seedhiyon pe.',
    push: true,
  },
  { id: 'leg-09', m: 'leg_day', t: 'Aaj legs ki baari. Unhone kabhi complain nahi kiya.' },
  { id: 'leg-10', m: 'leg_day', t: 'Leg day: sabse tough date, sabse loyal partner.' },
  { id: 'leg-11', m: 'leg_day', t: 'Kal pe mat taalo. Kal bhi leg day hi hoga.', push: true },
  {
    id: 'leg-12',
    m: 'leg_day',
    t: 'Leg day skip karne ka plan? Bewafa.',
    savage: true,
    push: true,
  },
  {
    id: 'leg-13',
    m: 'leg_day',
    t: 'Achanak ‘urgent kaam’ aaj hi? Leg day hai, purani trick hai.',
    savage: true,
  },
  {
    id: 'leg-14',
    m: 'leg_day',
    t: 'Har hafte leg day skip? Squat rack ne FIR likhwa di hai.',
    savage: true,
  },
  {
    id: 'leg-15',
    m: 'leg_day',
    t: 'Squat rack ne tumhara number ‘Bewafa’ naam se save kiya hai.',
    savage: true,
  },
  // Gentle leg-day lines: for knees, hips, pregnancy and 50+ the others push too hard.
  { id: 'leg-16', m: 'leg_day', t: 'Leg day: dheere, saaf, poore control mein. Wahi asli pyaar.' },
  { id: 'leg-17', m: 'leg_day', t: 'Aaj legs ki baari. Apni speed, apna rhythm.' },
  { id: 'leg-18', m: 'leg_day', t: 'Leg day hai, race nahi. Har rep saaf, har saans poori.' },

  // ---------- empty_history ----------
  { id: 'empty-01', m: 'empty_history', t: 'Abhi tak koi kahani nahi. Pehla chapter aaj likhein?' },
  { id: 'empty-02', m: 'empty_history', t: 'Yahan utna hi khaali hai jitna Sunday subah ka gym.' },
  { id: 'empty-03', m: 'empty_history', t: 'Pehli date abhi baaki hai.' },
  { id: 'empty-04', m: 'empty_history', t: 'History khaali hai. Future bharpoor hoga.' },
  { id: 'empty-05', m: 'empty_history', t: 'Pehla workout log karo. Love story yahin se shuru.' },
  { id: 'empty-06', m: 'empty_history', t: 'Koi entry nahi? Har legend ka ek Day 1 hota hai.' },
  {
    id: 'empty-07',
    m: 'empty_history',
    t: 'Itihaas khaali hai. Naye shoes ka dabba bhi abhi tak band hai?',
    savage: true,
  },
  {
    id: 'empty-08',
    m: 'empty_history',
    t: 'History khaali hai. Dumbbell ko tumhara naam tak nahi pata.',
    savage: true,
  },

  // ---------- body_weight_logged ----------
  { id: 'bw-01', m: 'body_weight_logged', t: 'Logged. Number sirf data hai, report card nahi.' },
  { id: 'bw-02', m: 'body_weight_logged', t: 'Note ho gaya. Ek din nahi, trend dekhenge.' },
  { id: 'bw-03', m: 'body_weight_logged', t: 'Weighing machine ka mood, tumhara mood nahi.' },
  {
    id: 'bw-04',
    m: 'body_weight_logged',
    t: 'Darj ho gaya. Paani, neend, namak: sab number pe asar karte hain.',
  },
  {
    id: 'bw-05',
    m: 'body_weight_logged',
    t: 'Logged. Strength aur energy bhi utni hi important hain.',
  },
  { id: 'bw-06', m: 'body_weight_logged', t: 'Logged! Regular track karna hi asli jeet hai.' },
  {
    id: 'bw-07',
    m: 'body_weight_logged',
    t: 'Weighing machine bolti bahut hai, jaanti kam hai.',
    savage: true,
  },
  {
    id: 'bw-08',
    m: 'body_weight_logged',
    t: 'Scale bhi kya cheez hai. Ek glass paani pe drama.',
    savage: true,
  },

  // ---------- coming_soon_diet ----------
  {
    id: 'diet-01',
    m: 'coming_soon_diet',
    t: 'Diet feature dheemi aanch pe pak raha hai. Thoda sabar.',
  },
  { id: 'diet-02', m: 'coming_soon_diet', t: 'Khaane se bhi ishq hoga. Bas thoda wait.' },
  {
    id: 'diet-03',
    m: 'coming_soon_diet',
    t: 'Diet section jaldi aa raha hai. Tab tak ghar ka khana zindabad.',
  },
  {
    id: 'diet-04',
    m: 'coming_soon_diet',
    t: 'Coming soon: khaane ka plan. Tab tak protein aur paani se dosti.',
  },
  { id: 'diet-05', m: 'coming_soon_diet', t: 'Recipe ready ho rahi hai. Menu jaldi khulega.' },
  {
    id: 'diet-06',
    m: 'coming_soon_diet',
    t: 'Bina guilt, bina gyaan. Diet feature aa raha hai, promise.',
  },
  {
    id: 'diet-07',
    m: 'coming_soon_diet',
    t: 'Tab tak forward wala diet gyaan ignore karo. Feature jaldi aa raha hai.',
    savage: true,
  },
  {
    id: 'diet-08',
    m: 'coming_soon_diet',
    t: 'Diet feature aa raha hai. Tab tak ‘detox tea’ wali reels skip.',
    savage: true,
  },

  // ---------- coming_soon_focus ----------
  {
    id: 'focus-01',
    m: 'coming_soon_focus',
    t: 'Focus mode aa raha hai. Tab tak phone ko bhi rest day do.',
  },
  { id: 'focus-02', m: 'coming_soon_focus', t: 'Focus wala feature ban raha hai… dhyaan se.' },
  { id: 'focus-03', m: 'coming_soon_focus', t: 'Coming soon: focus. Ek kaam, ek waqt, poora dil.' },
  {
    id: 'focus-04',
    m: 'coming_soon_focus',
    t: 'Focus feature on the way. Tab tak notifications ko thoda ghost karo.',
  },
  {
    id: 'focus-05',
    m: 'coming_soon_focus',
    t: 'Gym mein focus aa gaya. Ab kaam mein bhi aayega. Jaldi.',
  },
  { id: 'focus-06', m: 'coming_soon_focus', t: 'Deep work ka bhi workout hoga. Bas thoda wait.' },
  {
    id: 'focus-07',
    m: 'coming_soon_focus',
    t: 'Focus feature coming soon. Tab tak woh 37 tabs band karo.',
    savage: true,
  },
  {
    id: 'focus-08',
    m: 'coming_soon_focus',
    t: 'Focus mode aa raha hai. Tab tak ‘bas ek reel’ wala jhooth band.',
    savage: true,
  },

  // ---------- coming_soon_tasks ----------
  {
    id: 'tasks-01',
    m: 'coming_soon_tasks',
    t: 'Tasks feature aa raha hai. Abhi ka task: paani piyo.',
  },
  { id: 'tasks-02', m: 'coming_soon_tasks', t: 'To-do list ka bhi gym banega. Jaldi.' },
  {
    id: 'tasks-03',
    m: 'coming_soon_tasks',
    t: 'Coming soon: tasks. Kaam bhi sets ki tarah, ek-ek karke.',
  },
  {
    id: 'tasks-04',
    m: 'coming_soon_tasks',
    t: 'Sabse bada task abhi: aaj ka workout. Tasks feature jaldi.',
  },
  { id: 'tasks-05', m: 'coming_soon_tasks', t: 'Pending kaam ka bhi PR todenge. Thoda wait.' },
  {
    id: 'tasks-06',
    m: 'coming_soon_tasks',
    t: 'List banana aasaan, nibhana asli kaam. Feature jaldi.',
  },
  {
    id: 'tasks-07',
    m: 'coming_soon_tasks',
    t: 'Tasks feature coming soon. Waise ‘kal se pakka’ koi task nahi hota.',
    savage: true,
  },
  {
    id: 'tasks-08',
    m: 'coming_soon_tasks',
    t: 'Tasks aa rahe hain. Woh 2019 wala pending kaam bhi yaad dilayenge.',
    savage: true,
  },

  // ---------- coming_soon_goals ----------
  {
    id: 'goals-01',
    m: 'coming_soon_goals',
    t: 'Goals feature aa raha hai. Tab tak ka goal: is hafte ke saare sessions.',
  },
  { id: 'goals-02', m: 'coming_soon_goals', t: 'Sapne bade, sets poore. Goals feature jaldi.' },
  {
    id: 'goals-03',
    m: 'coming_soon_goals',
    t: 'Coming soon: goals. Dil ki wishlist ka proper plan.',
  },
  {
    id: 'goals-04',
    m: 'coming_soon_goals',
    t: 'Goal set karna pyaar ka izhaar hai. Feature on the way.',
  },
  { id: 'goals-05', m: 'coming_soon_goals', t: 'Bade goals, chhote kadam. Jaldi milte hain.' },
  {
    id: 'goals-06',
    m: 'coming_soon_goals',
    t: 'Tab tak har hafta jeeto. Goals feature ban raha hai.',
  },
  {
    id: 'goals-07',
    m: 'coming_soon_goals',
    t: 'Goals feature coming soon. Purane New Year resolutions ka hisaab bhi lenge.',
    savage: true,
  },
  {
    id: 'goals-08',
    m: 'coming_soon_goals',
    t: 'Goals aa rahe hain. Is baar vision board se aage badhenge.',
    savage: true,
  },

  // ---------- excuse_tired ----------
  { id: 'tired-01', m: 'excuse_tired', t: 'Thakaan? 20 min ka halka session. Bas haath milane.' },
  {
    id: 'tired-02',
    m: 'excuse_tired',
    t: 'Thakaan body ki hai ya mann ki? Mann wali 10 min mein bhaag jaati hai.',
    push: true,
  },
  { id: 'tired-03', m: 'excuse_tired', t: 'Neend kam hui? Aaj chhota session, phir jaldi sona.' },
  {
    id: 'tired-04',
    m: 'excuse_tired',
    t: 'Thakaan ka ilaaj kabhi-kabhi movement hi hota hai. 15 min try?',
  },
  { id: 'tired-05', m: 'excuse_tired', t: 'Sach mein bahut thakaan hai? Aaj rest. Kal pakka.' },
  {
    id: 'tired-06',
    m: 'excuse_tired',
    t: 'Bas warm-up karo. Mann kiya toh aage, warna ghar. Deal?',
  },
  {
    id: 'tired-07',
    m: 'excuse_tired',
    t: 'Thakaan asli hai ya binge-watch wali?',
    savage: true,
    push: true,
  },
  {
    id: 'tired-08',
    m: 'excuse_tired',
    t: 'Thakaan gym ke time hi kyun aati hai? Party ke time kahan jaati hai?',
    savage: true,
    push: true,
  },
  {
    id: 'tired-09',
    m: 'excuse_tired',
    t: 'Sofa ne phir propose kar diya? Mana karo. 15 min.',
    savage: true,
  },

  // ---------- excuse_no_time ----------
  { id: 'notime-01', m: 'excuse_no_time', t: 'Time nahi? 15 min ki chhoti si date chalegi?' },
  {
    id: 'notime-02',
    m: 'excuse_no_time',
    t: 'Ek ghanta nahi, 15 minute do. Pyaar mein duration nahi, consistency chahiye.',
  },
  {
    id: 'notime-03',
    m: 'excuse_no_time',
    t: 'Calendar mein likh do: ‘Date with dumbbell’. Meeting jitna important.',
  },
  {
    id: 'notime-04',
    m: 'excuse_no_time',
    t: '3 exercise, 20 minute, zero bahaana. Chalo.',
    push: true,
  },
  { id: 'notime-05', m: 'excuse_no_time', t: 'Time milta nahi, nikaalna padta hai. Bas 10 min.' },
  {
    id: 'notime-06',
    m: 'excuse_no_time',
    t: 'Full workout nahi toh mini workout. Kuch nahi se kuch behtar.',
  },
  {
    id: 'notime-07',
    m: 'excuse_no_time',
    t: 'Reels ke liye 2 ghante, reps ke liye zero? Hisaab gadbad hai.',
    savage: true,
  },
  {
    id: 'notime-08',
    m: 'excuse_no_time',
    t: 'Screen time report kholein? Nahi? Toh 15 min nikaal lo.',
    savage: true,
  },
  {
    id: 'notime-09',
    m: 'excuse_no_time',
    t: 'Yeh bahaana itna purana hai, isko bhi rest day chahiye.',
    savage: true,
  },

  // ---------- excuse_no_mood ----------
  {
    id: 'nomood-01',
    m: 'excuse_no_mood',
    t: 'Mood nahi? Mood workout ke 10 min baad aata hai. Pakka.',
  },
  { id: 'nomood-02', m: 'excuse_no_mood', t: 'Mood ko mat poochho. Playlist lagao, shoes pehno.' },
  { id: 'nomood-03', m: 'excuse_no_mood', t: 'Kal ho na ho, aaj ek set toh ho.' },
  { id: 'nomood-04', m: 'excuse_no_mood', t: 'Sirf 10 minute. Mood na bane toh wapas ghar. Deal?' },
  { id: 'nomood-05', m: 'excuse_no_mood', t: 'Motivation aata-jaata hai. Aadat tikti hai.' },
  {
    id: 'nomood-06',
    m: 'excuse_no_mood',
    t: 'Gym jaane ka mood kam hi hota hai. Wapas aane pe khushi hamesha.',
  },
  {
    id: 'nomood-07',
    m: 'excuse_no_mood',
    t: 'Mann bhaari hai? Toh aaj sirf 10 min ki walk. Itna kaafi hai.',
  },
  {
    id: 'nomood-08',
    m: 'excuse_no_mood',
    t: 'Mood nahi hai? Barbell ka bhi nahi tha, phir bhi wait kiya.',
    savage: true,
  },
  {
    id: 'nomood-09',
    m: 'excuse_no_mood',
    t: 'Mood ka intezaar? Woh toh train se bhi late aata hai.',
    savage: true,
  },
  {
    id: 'nomood-10',
    m: 'excuse_no_mood',
    t: 'Gym ka bhi 6 baje khulne ka mood nahi tha. Phir bhi khula.',
    savage: true,
  },

  // ---------- excuse_work ----------
  { id: 'work-01', m: 'excuse_work', t: 'Office ne pakad liya? 20 min ka session shaam ko?' },
  { id: 'work-02', m: 'excuse_work', t: 'Deadline zaroori hai, deadlift bhi.' },
  {
    id: 'work-03',
    m: 'excuse_work',
    t: 'Kaam kabhi khatam nahi hota. Isliye break zaroori hai, gym wala.',
  },
  { id: 'work-04', m: 'excuse_work', t: '15 min ka workout = dimaag ka refresh button.' },
  {
    id: 'work-05',
    m: 'excuse_work',
    t: 'Padhai ho ya kaam, fresh dimaag dono mein chahiye. 15 min do.',
  },
  {
    id: 'work-06',
    m: 'excuse_work',
    t: 'Laptop band karo, bas 20 min. Email kahin nahi bhaagegi.',
  },
  {
    id: 'work-07',
    m: 'excuse_work',
    t: 'Yeh meeting email ho sakti thi. Workout nahi.',
    savage: true,
  },
  {
    id: 'work-08',
    m: 'excuse_work',
    t: 'Boss ke liye overtime, barbell ke liye zero? Bewafai dekho.',
    savage: true,
  },
  {
    id: 'work-09',
    m: 'excuse_work',
    t: 'Har roz urgent? Company tumhare bina 20 min chal jayegi.',
    savage: true,
  },

  // ---------- excuse_sore ----------
  {
    id: 'sore-01',
    m: 'excuse_sore',
    t: 'Soreness matlab muscles ne pyaar ka jawaab diya. Aaj halki movement.',
  },
  {
    id: 'sore-02',
    m: 'excuse_sore',
    t: 'Sore hai ya chot? Chot hai toh rest. Sore hai toh light session.',
  },
  {
    id: 'sore-03',
    m: 'excuse_sore',
    t: 'Kal ka leg day aaj bhi yaad aa raha hai? Walk aur stretching karo.',
  },
  { id: 'sore-04', m: 'excuse_sore', t: 'Halki walk se soreness kam lagti hai. 20 min?' },
  { id: 'sore-05', m: 'excuse_sore', t: 'Jo hissa sore nahi hai, aaj uski baari.' },
  { id: 'sore-06', m: 'excuse_sore', t: 'Aaj stretching day. Body ko pyaar do, dhakka nahi.' },

  // ---------- excuse_weather ----------
  {
    id: 'weather-01',
    m: 'excuse_weather',
    t: 'Baarish? Ghar pe 20 min ka workout. Chhatri ki zaroorat nahi.',
  },
  {
    id: 'weather-02',
    m: 'excuse_weather',
    t: 'Rajai se breakup mushkil hai. Bas ek ghante ka break lo.',
  },
  {
    id: 'weather-03',
    m: 'excuse_weather',
    t: 'Garmi hai? Paani zyada, intensity thodi kam. Par aao.',
    push: true,
  },
  {
    id: 'weather-04',
    m: 'excuse_weather',
    t: 'AQI kharab? Bahar ka cardio cancel, ghar pe workout.',
  },
  { id: 'weather-05', m: 'excuse_weather', t: 'Mausam badalta hai, pyaar nahi.' },
  { id: 'weather-06', m: 'excuse_weather', t: 'Thand mein warm-up thoda lamba. Baaki sab same.' },
  {
    id: 'weather-07',
    m: 'excuse_weather',
    t: 'Baarish mein pakode ka plan hai na? Pehle squats.',
    savage: true,
  },
  {
    id: 'weather-08',
    m: 'excuse_weather',
    t: 'Mausam ka bahaana? Gym mein chhat bhi hai, AC bhi.',
    savage: true,
  },
  {
    id: 'weather-09',
    m: 'excuse_weather',
    t: 'Weather app check karke bahaana dhoondhna bhi workout hai kya?',
    savage: true,
  },

  // ---------- excuse_party ----------
  { id: 'party-01', m: 'excuse_party', t: 'Kal raat party thi? Aaj light session, paani zyada.' },
  { id: 'party-02', m: 'excuse_party', t: 'Shaadi mein naach liya? Woh cardio tha. Aaj weights.' },
  { id: 'party-03', m: 'excuse_party', t: 'Late night thi? Pehle neend poori, phir shaam ko gym.' },
  { id: 'party-04', m: 'excuse_party', t: 'Party ho gayi. Ab body ko thoda pyaar do. 20 min.' },
  {
    id: 'party-05',
    m: 'excuse_party',
    t: 'Sangeet ki practice? Kamaal ka cardio. Kal weights pakka.',
  },
  { id: 'party-06', m: 'excuse_party', t: 'Party ka plan hai? Pehle workout, phir dance floor.' },
  {
    id: 'party-07',
    m: 'excuse_party',
    t: 'Party mein 4 ghante naach liya, aur 40 minute gym nahi?',
    savage: true,
  },
  {
    id: 'party-08',
    m: 'excuse_party',
    t: 'DJ ke liye energy hai, deadlift ke liye nahi? Interesting.',
    savage: true,
  },
  {
    id: 'party-09',
    m: 'excuse_party',
    t: 'Party ki photos mein energy full thi. Wahi energy yahan laao.',
    savage: true,
  },

  // ---------- excuse_travel ----------
  { id: 'travel-01', m: 'excuse_travel', t: 'Travel pe ho? Hotel room mein 15 min bodyweight.' },
  {
    id: 'travel-02',
    m: 'excuse_travel',
    t: 'Long-distance rishta bhi chalta hai. Bodyweight se nibhao.',
  },
  {
    id: 'travel-03',
    m: 'excuse_travel',
    t: 'Airport pe chalna bhi cardio hai. Baaki 10 min squats.',
  },
  {
    id: 'travel-04',
    m: 'excuse_travel',
    t: 'Hotel gym mein bas ek treadmill? Kaafi hai. Pyaar jugaad se chalta hai.',
  },
  {
    id: 'travel-05',
    m: 'excuse_travel',
    t: 'Suitcase squats, chair dips, wall sit. Safar mein bhi saath.',
  },
  {
    id: 'travel-06',
    m: 'excuse_travel',
    t: 'Upper berth pe chadhna = pull-up. Baaki 10 min floor pe.',
  },
  {
    id: 'travel-07',
    m: 'excuse_travel',
    t: 'Suitcase uth gaya, dumbbell nahi uthega?',
    savage: true,
  },
  {
    id: 'travel-08',
    m: 'excuse_travel',
    t: 'Vacation pe 200 photos, 20 squats nahi?',
    savage: true,
  },
  {
    id: 'travel-09',
    m: 'excuse_travel',
    t: 'Hotel ki website pe ‘gym’ likha tha. Humne bhi padha.',
    savage: true,
  },

  // ---------- excuse_sick ----------
  { id: 'sick-01', m: 'excuse_sick', t: 'Bimaar ho toh rest hi workout hai. Jaldi theek ho jao.' },
  { id: 'sick-02', m: 'excuse_sick', t: 'Aaj sirf soup, neend aur paani. Gym kahin nahi ja raha.' },
  { id: 'sick-03', m: 'excuse_sick', t: 'Bukhaar mein workout bilkul nahi. Get well soon.' },
  { id: 'sick-04', m: 'excuse_sick', t: 'Barbell bhi yahi bolega: pehle sehat, phir set.' },
  {
    id: 'sick-05',
    m: 'excuse_sick',
    t: 'Theek hone ke baad halke weight se shuru karna. Koi jaldi nahi.',
  },
  { id: 'sick-06', m: 'excuse_sick', t: 'Sachcha pyaar intezaar kar leta hai. Aaram karo.' },
  { id: 'sick-07', m: 'excuse_sick', t: 'Tabiyat zyada kharab ho toh doctor ko zaroor dikhana.' },
  { id: 'sick-08', m: 'excuse_sick', t: 'Streak ki chinta baad mein. Abhi sirf tabiyat.' },

  // ---------- excuse_injured ----------
  {
    id: 'injured-01',
    m: 'excuse_injured',
    t: 'Chot hai toh rest. Seriously. Pyaar intezaar kar lega.',
  },
  {
    id: 'injured-02',
    m: 'excuse_injured',
    t: 'Doctor ya physio ko dikhao. Plan hum adjust kar denge.',
  },
  {
    id: 'injured-03',
    m: 'excuse_injured',
    t: 'Injury mein jaldbaazi nahi. Comeback strong chahiye, fast nahi.',
  },
  {
    id: 'injured-04',
    m: 'excuse_injured',
    t: 'Dard ko push karna bahaduri nahi. Rest karna samajhdaari hai.',
  },
  {
    id: 'injured-05',
    m: 'excuse_injured',
    t: 'Jab tak doctor haan na bole, dard wale hisse ko chhutti.',
  },
  { id: 'injured-06', m: 'excuse_injured', t: 'Gym kahin nahi ja raha. Pehle tum theek ho jao.' },
  { id: 'injured-07', m: 'excuse_injured', t: 'Chot ka khayal rakhna bhi training ka hissa hai.' },
  {
    id: 'injured-08',
    m: 'excuse_injured',
    t: 'Theek hoke wapas aao. Halke se shuru karenge, saath mein.',
  },

  // ---------- ghost_beat (Purana Tu vs Naya Tu: this set beat last time's) ----------
  {
    id: 'ghost-beat-01',
    m: 'ghost_beat',
    t: 'Purana tu dekh raha hai. Aur taaliyan bajaa raha hai.',
  },
  {
    id: 'ghost-beat-02',
    m: 'ghost_beat',
    t: 'Kal wale tum se aaj wale tum zyada pyaare lag rahe ho.',
  },
  { id: 'ghost-beat-03', m: 'ghost_beat', t: 'Ishq badh raha hai. Numbers gawaah hain.' },
  {
    id: 'ghost-beat-04',
    m: 'ghost_beat',
    t: 'Naya tu jeeta. Purana tu bhi khush hai: yeh usi ki mehnat ka phal hai.',
  },
  { id: 'ghost-beat-05', m: 'ghost_beat', t: 'Har hafte thoda aur. Isi ko toh pyaar kehte hain.' },
  { id: 'ghost-beat-06', m: 'ghost_beat', t: '{exercise} ne aaj tumhara naya roop dekha.' },
  { id: 'ghost-beat-07', m: 'ghost_beat', t: 'Purane tum se jeetna: duniya ki sabse pyaari race.' },
  { id: 'ghost-beat-08', m: 'ghost_beat', t: '{name}, yeh wala set diary mein likhne layak hai.' },
  {
    id: 'ghost-beat-09',
    m: 'ghost_beat',
    t: 'Purana tu: "Itna?" Naya tu: "Abhi toh shuruaat hai."',
    savage: true,
  },

  // ---------- ghost_under (a set below last time's: never shamed) ----------
  { id: 'ghost-under-01', m: 'ghost_under', t: 'Aaj ka din alag hai, koi baat nahi.' },
  { id: 'ghost-under-02', m: 'ghost_under', t: 'Kuch din halke hote hain. Pyaar kam nahi hota.' },
  {
    id: 'ghost-under-03',
    m: 'ghost_under',
    t: 'Number chhota, haazri poori. Woh zyada zaroori hai.',
  },
  { id: 'ghost-under-04', m: 'ghost_under', t: 'Body ki bhi sunni padti hai. Achha kiya.' },
  {
    id: 'ghost-under-05',
    m: 'ghost_under',
    t: 'Har din purane tu se aage nikalne ka nahi hota. Aana hi jeet hai.',
  },
  {
    id: 'ghost-under-06',
    m: 'ghost_under',
    t: 'Purana tu bhi aise din dekh chuka hai. Phir bhi aage aaya.',
  },
  {
    id: 'ghost-under-07',
    m: 'ghost_under',
    t: 'Neend, khaana, mood: sab ginti mein aata hai. Aaram se.',
  },
  { id: 'ghost-under-08', m: 'ghost_under', t: 'Aaj thoda kam sahi. Rishta lamba hai, {name}.' },

  // ---------- first_date (the very first finished workout: its summary and its card) ----------
  { id: 'first-date-01', m: 'first_date', t: 'Pehli date. Yaad rahegi.' },
  { id: 'first-date-02', m: 'first_date', t: 'Kahani ka pehla panna likh diya. Agla jaldi.' },
  { id: 'first-date-03', m: 'first_date', t: 'Pehla kadam sabse bhaari hota hai. Utha liya.' },
  { id: 'first-date-04', m: 'first_date', t: 'Pehli date pe hi impress kar diya.' },
  { id: 'first-date-05', m: 'first_date', t: '{name}, pehli date ho gayi. Ab yeh rishta chalega.' },
  { id: 'first-date-06', m: 'first_date', t: 'Pehli mulaqat ka pasina. Isse sundar kuch nahi.' },
  { id: 'first-date-07', m: 'first_date', t: 'Aaj se tum gym waale ho. Pehli date mubarak.' },
]
