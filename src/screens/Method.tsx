import { useI18n } from '../i18n';
import { useStore } from '../store';
import { PageHeader } from '../components/ui';

type Section = { title: string; body: string[] };

function content(lang: 'ar' | 'en', gw: number, to: number, mae: string | null): Section[] {
  if (lang === 'en') return [
    { title: 'Where does the data come from?', body: [
      'Everything comes from the official Fantasy Premier League site: every player’s points, minutes, goals and assists, expected goals and assists (xG/xA), injury news, prices, ownership and the fixture list.',
      'Player and fixture data refresh automatically every 6 hours, and every hour on deadline day. Your own team and leagues are read from your public FPL profile when you enter your team ID.',
    ] },
    { title: 'Which gameweek do the predictions mean?', body: [
      `Every prediction is for the next gameweek whose deadline hasn’t passed — currently GW${gw}. Transfer advice looks at GW${gw} to GW${to}. Each card says which gameweek it means.`,
    ] },
    { title: 'How do we predict a player’s points?', body: [
      'For every fixture we combine five things:',
      '1) Will he play? From his recent starts and minutes, the official “chance of playing” and injury news.',
      '2) How strong are the two teams? For every team we measure attack and defence from the expected goals it created and conceded in each match this season (recent matches count more), plus home advantage.',
      '3) His share of his team’s goals and assists, from his expected goals and assists per 90 minutes.',
      '4) Clean-sheet chances from how many goals the opponent is expected to score.',
      '5) Bonus and defensive-contribution points from his record this season.',
      'And we ask: is his form real, or was it one match? If most of his recent points came from a single game, we trust him less. A regular starter keeps his credit after one quiet week.',
      'Then we apply the official FPL scoring rules for his position.',
    ] },
    { title: 'Why 10,000 simulations?', body: [
      'We play the gameweek out 10,000 times on the computer. In each run every match gets a scoreline, and the goals and assists go to players according to their chances. So instead of one number you see the full picture: the median, the worst 10%, the best 10% and the chance of 10+ points.',
    ] },
    { title: 'Fixture colours', body: [
      '“FPL rating” uses the official FPL difficulty numbers and colours (1 easiest → 5 hardest), exactly as on the FPL site.',
      '“Attack” and “Defence” are our own ratings from this season’s expected-goals numbers: Attack = how easy it is to score against that opponent (for forwards and midfielders), Defence = how easy it is to keep a clean sheet against them (for defenders and keepers). They come from match data, not guesswork.',
    ] },
    { title: 'Transfer advice', body: [
      'We try every possible transfer within your bank and the three-per-club rule. For each one we pick your best starting XI and captain in each of the next six gameweeks, and keep the moves that add the most expected points. An extra transfer costs 4 points, so we tell you whether it’s worth it.',
    ] },
    { title: 'Mini-league and “what if”', body: [
      'In your mini-league we simulate the gameweek for all your rivals’ real squads at once, so we know exactly where you’d be if a player blanks or hauls.',
      'For the world rank we can’t see 11 million squads, so we estimate it from each player’s global ownership. That figure is a rough guide, not an exact number.',
    ] },
    { title: 'How right were we, and skill or luck?', body: [
      'We rerun the predictions as they were before each deadline, without knowing the result. A good decision means you chose what was best on the information available then. Luck is the gap between the points you actually scored and the points expected.',
      '“How right were we?” uses the same replay: our prediction for your team in every gameweek next to what it scored, including the weeks we got wrong.',
    ] },
    { title: 'Is it guaranteed?', body: [
      `No — football is random. ${mae ? `Tested on this season, the average error per player is about ${mae} points per gameweek. ` : ''}Predictions get sharper as the season goes on. Use them as strong advice, and the final call is yours.`,
    ] },
  ];
  return [
    { title: 'من وين البيانات؟', body: [
      'كلها من موقع FPL الرسمي: نقاط كل لاعب ودقايقه وأهدافه، والإصابات، والأسعار، ومين عنده كل لاعب، وجدول المباريات.',
      'بتتحدث لحالها كل 6 ساعات، وكل ساعة بيوم إغلاق الجولة. وفريقك ودورياتك بنقرأهم من صفحتك العامة على FPL لما تكتب رقم فريقك.',
    ] },
    { title: 'التوقعات لأي جولة؟', body: [
      `للجولة الجاية اللي لسا ما سكّرت، وهي هسا الجولة ${gw}. ونصايح التبديلات بتحسب من الجولة ${gw} للجولة ${to}.`,
    ] },
    { title: 'كيف بنتوقع نقاط اللاعب؟', body: [
      'لكل مباراة بنجمع خمس شغلات:',
      '1) رح يلعب؟ من دقايقه بآخر المباريات، ونسبة المشاركة الرسمية، وأخبار الإصابات.',
      '2) مين أقوى؟ بنقيس هجوم ودفاع كل نادي من جودة الفرص اللي صنعها واللي انصنعت عليه (آخر المباريات بتأثر أكثر)، وبنحسب أفضلية الأرض.',
      '3) حصته من أهداف فريقه: من جودة فرصه هو (اسمها xG للأهداف وxA للأسيست).',
      '4) فرصة الشباك النظيفة: من كم هدف متوقع يسجّل الخصم.',
      '5) البونص ونقاط الدفاع: من أرقامه هالموسم.',
      'وبنسأل كمان: مستواه حقيقي ولا مباراة وحدة؟ إذا أغلب نقاطه من مباراة وحدة بنثق فيه أقل، والأساسي الثابت ما بيخسر ثقتنا من جولة هادية.',
      'وبالآخر بنطبّق قوانين نقاط FPL حسب مركزه.',
    ] },
    { title: 'ليش بنلعب الجولة 10,000 مرة؟', body: [
      'الكمبيوتر بيلعب الجولة 10,000 مرة، وكل مرة بتطلع نتائج مختلفة حسب فرص الأندية واللاعبين. هيك ما بنعطيك رقم واحد بس: بتشوف كم بيجيب اللاعب عادةً، وكم لو جولته سيئة، وكم لو انفجر.',
    ] },
    { title: 'ألوان جدول المباريات', body: [
      '«رقم FPL» هو رقم الصعوبة الرسمي ولونه (1 الأسهل، 5 الأصعب).',
      '«هجوم» و«دفاع» تقييمنا إحنا من أرقام هالموسم: «هجوم» يعني قديش سهل تسجّل على هالخصم، و«دفاع» يعني قديش سهل ما يسجّل عليك.',
    ] },
    { title: 'نصايح التبديلات', body: [
      'بنجرّب كل تبديل ممكن بالمبلغ اللي معك (وبحد أقصى 3 لاعبين من نفس النادي). لكل تبديل بنشوف أحسن تشكيلة وكابتن بكل جولة من الـ6 الجاية، وبنختار اللي بيزيد نقاطك أكثر. التبديل الزيادة بيكلّفك 4 نقاط، فبنقلك إذا بيستاهل.',
    ] },
    { title: 'دوريك و«شو بصير لو؟»', body: [
      'بدوريك بنلعب الجولة بالتشكيلات الحقيقية لكل خصومك مع بعض، فبنعرف وين بتصير لو لاعب خيّب أو انفجر.',
      'بالعالم ما بنقدر نشوف تشكيلات 11 مليون مدرب، فبنقدّر ترتيبك من كم واحد عنده كل لاعب. يعني رقم تقريبي.',
    ] },
    { title: '«كم صدقنا؟» و«شطارة ولا حظ؟»', body: [
      'بنرجع لكل جولة خلصت وبنعيد التوقع بس بالمعلومات اللي كانت قبلها، وبعدين بنقارنه باللي صار. بـ«كم صدقنا؟» بتشوف توقعنا ونقاطك جنب بعض، حتى الجولات اللي غلطنا فيها.',
      'وبـ«شطارة ولا حظ؟» القرار المنيح يعني اخترت الأحسن حسب المعلومات وقتها، والحظ هو الفرق بين نقاطك والمتوقع.',
    ] },
    { title: 'يعني مضمونة؟', body: [
      `لا، كرة القدم فيها مفاجآت. ${mae ? `هالموسم بنغلط بالمعدل ${mae} نقطة بتوقع اللاعب الواحد بالجولة. ` : ''}خذها نصيحة قوية، والقرار إلك.`,
    ] },
  ];
}

export function Method() {
  const { t, lang } = useI18n();
  const { analysis: a, phase2 } = useStore();
  if (!a) return null;
  const mae = phase2?.backtest ? phase2.backtest.accuracy.mae.toFixed(1) : null;
  const sections = content(lang, a.gw, a.horizon[Math.min(5, a.horizon.length - 1)], mae);
  return (
    <div>
      <PageHeader title={t('method.title')} back="#/more" />
      <div className="stack">
        {sections.map((s) => (
          <article key={s.title} className="card">
            <h2 className="section-title" style={{ margin: '0 0 6px' }}>{s.title}</h2>
            {s.body.map((p, i) => <p key={i} style={{ margin: '0 0 8px', lineHeight: 1.8 }}>{p}</p>)}
          </article>
        ))}
      </div>
    </div>
  );
}
