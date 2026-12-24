/**
 * Everyday English words that are rarely what a blog is about. Written by hand
 * for this package. A word that can be a topic ("train", "water", "design")
 * does not belong here, however common it is.
 */
const list = text => text.trim().split(/\s+/);

// Regular verbs; the other forms are made below.
const REGULAR = list(`
accept achieve admit agree aim allow announce annoy answer appear apply approach argue arrive ask assume attempt
avoid base battle believe belong bother bump call care carry cause check choose claim climb close collect
combine compare complain complete concern confirm confuse connect consider consist contain continue contribute
convince count cover create cross deal decide declare define deliver demand deny depend describe deserve
determine discover discuss divide double drop earn embrace employ enable encounter encourage end enjoy ensure
enter escape establish estimate excite exist expect experience explain explore face fail fasten figure
fill finish fit fix follow force gain gather grab greet guess handle happen hate head help hope hurry identify
ignore imagine impress improve include increase indicate inform insist inspire intend introduce invite involve
join jump keep kick lack last laugh lead lean learn let like list listen live locate look love maintain
manage mark matter mention mind miss mix move name need note notice obtain occur offer open order own pack
participate pass pause perform pick place plan point pop prefer prepare present press pretend prevent proceed
produce promise prove provide pull push put raise reach realise realize receive recognise recognize recommend
reduce refer refuse regard relate relax remain remember remind remove repeat replace reply represent request
require rescue respond rest result retain return reveal rush save seem serve settle share shift shout show
sit skip smile solve sort sound spot spread stand start state stay step stick stop stretch struggle stumble
succeed suffer suggest suppose surprise surround suspect talk tend thank throw tie touch treat
trust try turn use vary visit wait walk wander want warn waste watch wave wear welcome wish wonder work worry
wrap yell
`);
const IRREGULAR = list(`
am are be became become been began begin begun being bought bring brought buy came caught catch chose chosen come
coming cut cutting did do does doing done drawn drew fall fallen fell felt find finding found gave get getting give given
giving go goes going gone got gotten grew grow grown had has have having heard held hid hidden hit hitting hold
keeping kept knew know knowing known laid lay leave leaving led left lend lent lie lit lose losing lost made make making
mean meaning meant meet meeting met paid pay paying ran read reading ride rode run running said sat saw say saying see
seeing seek seen sell send sent set setting shut sitting slept sold sought speak spend spent spoke spoken stood
stuck swept take taken taking taught teach tell telling think thinking thought threw thrown told took understand understood built eat ate eaten buying
wake was wear went were woke won wore worn write writing written wrote
`);
const DESCRIBING = list(`
able absolute actual afraid alive alone amazing ancient angry annoying apparent appropriate asleep available average
awake aware awesome awful awkward bad basic beautiful best better big bizarre boring brief bright brilliant broad
broken busy calm careful certain cheap chief clear clever close comfortable common complete complex confident
considerable convenient cool correct crazy crucial curious current cute daily dead decent deep definite delicious
delighted dense different difficult dirty disappointing distant dull eager early easy effective elegant empty enormous
entire equal essential exact excellent exciting exhausted expensive extra extraordinary extreme fair false familiar
famous fancy fantastic far fast favorite favourite few final fine firm flat former fortunate free frequent friendly
frustrating full funny future general generous gentle genuine giant glad good gorgeous grand grateful great handy happy
hard harsh heavy helpful hidden high honest horrible huge hungry ideal immediate important impossible impressive incredible
individual initial inside intense interested interesting jealous keen kind large late latest lazy light likely little
local lonely long loose loud lovely low lucky mad main major massive maximum mean medium mild minimal minimum minor
modest multiple narrow nasty natural near nearby neat necessary negative new nice noisy normal notable numerous obvious
occasional odd official ok okay old only opposite ordinary original outside overall particular past perfect permanent
personal plain pleasant pleased plenty poor popular positive possible potential powerful precious precise present pretty
previous primary private probable proper proud pure quick quiet random rare raw ready real reasonable recent regular
relative relevant reliable remarkable remote responsible rich ridiculous right rough round rubbish sad safe same
satisfied scary secondary secret separate serious severe shallow sharp shiny short shy sick significant silly similar
simple single slight slow small smart smooth soft solid spare special specific spectacular splendid stable standard
steady steep straight strange strict strong stunning stupid subtle successful sudden sufficient suitable superb sure
surprising sweet tall terrible terrific thick thin tight tiny tired top total tough traditional tricky true typical ugly
unable unexpected unfortunate unique unknown unlikely unusual upset urgent useful useless usual valuable various vast
warm weak weird well whole wide wild wise wonderful wooden worried worse worst worth worthy wrong young yummy
above abroad afterwards again ago ahead almost alongside already also altogether always anymore anyway anywhere apart
aside away back backwards barely below beneath beside besides beyond downstairs elsewhere enough especially etc even
eventually ever everywhere forever forward forwards halfway hence hopefully however indeed indoors instead just later
least less maybe meanwhile moreover mostly much nearly never nevertheless next nonetheless nor nowadays nowhere
occasionally often once onwards otherwise outdoors perhaps quite rather seldom since somehow sometimes somewhat
somewhere soon still therefore though throughout thus today together tomorrow tonight too towards twice underneath
unless until upstairs upwards usually whatever whenever whereas wherever whether whichever whoever yesterday yet
anybody anyone anything everybody everyone everything nobody none nothing somebody someone something themselves
himself herself myself ourselves yourself itself
zero one two three four five six seven eight nine ten eleven twelve twenty thirty forty fifty hundred thousand million
billion dozen half quarter third fourth fifth sixth seventh eighth ninth tenth couple several
`);
const NOUNS = list(`
ability accident account action activity addition advance advantage advice afternoon age amount answer anybody approach
area arrival aspect attempt attention attitude background basis beginning behavior behaviour belief benefit bit bottom
boy break bunch case cause centre center century chance change choice circumstance combination comment community
comparison concept conclusion condition confidence consequence content context contrast conversation copy corner cost
crowd danger date day deal decade decision degree delay departure description desire detail difference difficulty
direction disadvantage disaster discussion distance downside edge effect effort element end entry evening event evidence
example excitement excuse existence expectation expense experience explanation extent eye face fact factor failure
fault favor favour feature feeling fellow folk foot form friend front fun future gap girl glance glimpse goal good
group guess guy habit half hand handful head heap heart height hint hope hour idea impact impression incident
information inside instance intention interest issue item job journey joy kid kind knowledge lack lady laugh length
letter level life limit line link list look lot luck majority man manner mark matter meaning means member memory mention
mess method middle mile mind minute miss mistake moment monday month mood morning mother move movement name nature need
news night noise nonsense noon note notice number object occasion offer opinion opportunity option order outcome outside
overview pace pack pair part partner past patience pause people percent period person perspective phase piece place plan
pleasure plenty point position possibility preparation presence present pressure price pride principle priority
problem process product progress proper purpose quality question range rate reach reaction reality reason relation
relationship relief request requirement response responsibility rest result return reward risk role room rough row rule
rush scale scene schedule search section selection sense sequence series setup shame shape side sight sign situation
size skill smile solution sort sound source space spot stage standard start state statement step stop story stranger
stretch struggle stuff style subject success suggestion sum summary surface surprise talk target task teenager
tendency term thanks theme thing thought title today tomorrow tone tonne topic total touch trend trick trouble truth try turn type
understanding unit use user variety version view visit visitor voice wait walk way week weekday weekend while whole
width win wish woman wonder word work world worry year yesterday
january february march april may june july august september october november december
monday tuesday wednesday thursday friday saturday sunday
ounce pound gram kilo kilogram litre liter inch feet foot yard metre meter mile kilometre kilometer cup teaspoon tablespoon
home house picture article blog page website site self net course human physical de le du des el und mr mrs ms dr st nd rd th am pm km kg cm mm ft lb oz http https www com
`);

/** "carry" -> "carried", "carries", "carrying": forms that are never a noun. */
function otherForms(verb) {
  const stem = verb.replace(/e$/, "");
  const doubled = /[^aeiou][aeiou][^aeiouwxy]$/.test(verb)
    ? [`${verb}${verb.at(-1)}ed`, `${verb}${verb.at(-1)}ing`]
    : [];
  const past = /[^aeiou]y$/.test(verb)
    ? [`${verb.slice(0, -1)}ied`, `${verb.slice(0, -1)}ies`]
    : [`${stem}ed`];
  return [`${stem}ing`, `${verb}ing`, ...past, ...doubled];
}

// Forms of the verbs above that name a kind of thing: "shared memory", "mixed
// precision", "managed service", "expected value", "ordered list", "weight sharing".
const KINDS = new Set(list("shared sharing mixed managed expected ordered"));

// These look like "more ..." but are things.
const THINGS = new Set(list("lighter cooler cleaner prettier"));

/** "big" -> "bigger", "biggest": forms that are never a topic either. */
function degrees(word) {
  if (word.length > 7 || !/[a-z]$/.test(word)) return [];
  const stem = /[^aeiou]y$/.test(word)
    ? `${word.slice(0, -1)}i`
    : /[^aeiou][aeiou][^aeiouwxy]$/.test(word)
      ? word + word.at(-1)
      : word.replace(/e$/, "");
  return [`${stem}er`, `${stem}est`];
}

/** Verbs as they are, some also nouns ("call"): no topic alone. */
export const VERBS = new Set(REGULAR.flatMap(v => [v, `${v}s`, `${v}es`]));
/** Never a topic alone, nor at the edge of a phrase. */
export const FILLER = new Set([
  ...REGULAR.flatMap(otherForms).filter(w => !KINDS.has(w)),
  ...IRREGULAR,
  ...DESCRIBING,
  ...DESCRIBING.flatMap(degrees).filter(w => !THINGS.has(w)),
]);
/** Nouns for anything at all: no topic alone, but fine in "world cup". */
export const VAGUE = new Set(NOUNS);

/**
 * Concrete words of a beginner's English course. They can be topics, but say
 * less about one blog than its names and special terms, so they rank lower.
 * Chosen by subject, not from any blog. A word that is also a technical term
 * ("key", "table", "tree") does not belong here.
 */
export const EVERYDAY = new Set(
  list(`
adult aunt baby brother child children cousin daughter father grandfather grandmother husband mum mom dad neighbour
neighbor parent sister son uncle wife
arm back blood body bone brain ear finger hair heart knee leg mouth neck nose shoulder skin stomach tooth teeth
bag belt boot clothes coat dress glasses hat jacket pocket ring shirt shoe skirt sock suit trousers umbrella
bath bathroom bed bedroom blanket carpet ceiling chair clock cupboard curtain desk door drawer floor furniture garage
garden gate kitchen lamp mirror pillow roof shelf shower sofa stair toilet towel wall yard
basket bin bottle bowl can candle dish fork fridge glass jar jug knife lid oven pan plate pot
rope sink slice spoon stove tray
apple banana bean beer bread breakfast butter cake carrot cheese chicken chocolate coffee cream dessert dinner drink
egg fish flour food fruit grape ham ice ingredient juice lemon lunch meal meat milk onion orange pasta pepper pizza
potato recipe rice salad salt sandwich sauce snack soup sugar supper sweets tea tomato vegetable water wine
airport bank bar bridge building bus cafe castle church cinema city college corridor country factory farm flat gym
hall hospital hotel market museum office park pool pub restaurant road room school shop square stadium
station store street theatre theater tower town university village zoo
bicycle bike boat camera car flight fuel guide holiday luggage lorry motorcycle passenger passport
petrol plane seat ship suitcase taxi ticket tour tourist traffic train trip truck vacation van vehicle wheel
air beach bird cat coast cow desert dog earth farm fire flower forest grass hill horse island lake land
moon mountain ocean pig plant rain river rock sand sea sheep sky snow star storm sun valley weather
wind wood
art ball band book camp dance exam film football gift homework lesson magazine movie music newspaper
paint party pen pencil photo photograph present radio song sport story student swim teacher team television toy tv
black blue brown colour color gold green grey gray pink purple red silver white yellow
autumn birthday christmas doctor email fever flu heat job money nurse phone police price queen king shopping
spring summer telephone temperature winter
drive
`)
    // As the extractor cuts plurals: "potatoes", "berries", "knives".
    .flatMap(w => [w, `${w}e`, w.replace(/y$/, "ie"), w.replace(/fe?$/, "ve")])
);
