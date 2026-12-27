import { fold } from '@/shared/format/text';
import type { TransactionCategory } from '@/shared/types';

/** Ekstrede sık geçen işyerleri: aranan yazı ve gösterilen ad. Alt çizgi boşluktur. */
const MERCHANTS: Partial<Record<TransactionCategory, string>> = {
  restaurant:
    'getir_yemek:Getir_Yemek trendyol_yemek:Trendyol_Yemek yemeksepeti:Yemeksepeti starbucks:Starbucks burger_king:Burger_King mcdonald:McDonald’s kfc:KFC domino:Domino’s popeyes:Popeyes simit_sarayi:Simit_Sarayı kahve_dunyasi:Kahve_Dünyası espressolab:Espressolab tavuk_dunyasi:Tavuk_Dünyası',
  market:
    'migros:Migros bim:BİM a101:A101 a_101:A101 sok:Şok sok_market:Şok carrefour:CarrefourSA macrocenter:Macrocenter file:File hakmar:Hakmar getir:Getir metro_grosmarket:Metro_Market metro_market:Metro_Market tarim_kredi:Tarım_Kredi onur_market:Onur_Market happy_center:Happy_Center',
  housing:
    'turkcell:Turkcell vodafone:Vodafone turk_telekom:Türk_Telekom ttnet:Türk_Telekom superonline:Superonline turknet:TurkNet enerjisa:Enerjisa ck_enerji:CK_Enerji ck_bogazici:CK_Boğaziçi igdas:İGDAŞ iski:İSKİ aski:ASKİ izsu:İZSU baskentgaz:Başkentgaz ikea:IKEA koctas:Koçtaş bauhaus:Bauhaus',
  transport:
    'istanbulkart:İstanbulkart belbim:İstanbulkart iett:İETT marmaray:Marmaray bitaksi:BiTaksi uber:Uber marti:Martı thy:THY turk_hava_yollari:THY pegasus:Pegasus ajet:AJet obilet:oBilet tcdd:TCDD egokart:Ankarakart izmirim_kart:İzmirim_Kart',
  education: 'd_r:D&R kitapyurdu:Kitapyurdu udemy:Udemy idefix:idefix coursera:Coursera nezih:Nezih',
  entertainment:
    'netflix:Netflix spotify:Spotify youtube:YouTube disney:Disney+ exxen:Exxen blutv:BluTV steam:Steam steamgames:Steam playstation:PlayStation cinemaximum:Cinemaximum paribu_cineverse:Paribu_Cineverse biletix:Biletix passo:Passo mubi:MUBI tivibu:Tivibu',
  health:
    'eczane: ecz: acibadem:Acıbadem medicana:Medicana memorial:Memorial medical_park:Medical_Park atasun:Atasun_Optik optik:',
  clothing:
    'trendyol:Trendyol hepsiburada:Hepsiburada amazon:Amazon n11:n11 lcw:LC_Waikiki lc_waikiki:LC_Waikiki defacto:DeFacto zara:Zara koton:Koton mavi:Mavi boyner:Boyner flo:FLO decathlon:Decathlon h_m:H&M pull_bear:Pull&Bear bershka:Bershka',
  fuel: 'shell:Shell opet:Opet petrol_ofisi:Petrol_Ofisi aytemiz:Aytemiz bp:BP totalenergies:Total total_oil:Total lukoil:Lukoil sunpet:Sunpet trugo:Trugo zes:ZES esarj:Eşarj',
  repair: 'tuvturk:TÜVTÜRK bosch_car:Bosch_Car_Service euromaster:Euromaster oto_yikama:',
  insurance:
    'allianz:Allianz axa_sigorta:AXA_Sigorta aksigorta:Aksigorta anadolu_sigorta:Anadolu_Sigorta sompo:Sompo mapfre:Mapfre hdi_sigorta:HDI_Sigorta',
  tolls: 'ispark:İSPARK hgs:HGS ogs:OGS avrasya_tuneli:Avrasya_Tüneli',
  child: 'toyzz:Toyzz_Shop ebebek:ebebek joker:Joker chicco:Chicco',
  gifts: 'ciceksepeti:Çiçeksepeti cicek_sepeti:Çiçeksepeti',
};

interface Merchant {
  stem: string;
  name: string;
  category: TransactionCategory;
}

const list: readonly Merchant[] = (Object.entries(MERCHANTS) as [TransactionCategory, string][])
  .flatMap(([category, text]) =>
    text.split(' ').map((item) => {
      const [stem, name] = item.replaceAll('_', ' ').split(':');
      return { stem, name, category };
    })
  )
  // "Trendyol Yemek", "Trendyol"dan önce aranır.
  .sort((a, b) => b.stem.length - a.stem.length);

/** Kısa adlar başka sözcüğün içinde kaybolmasın: "BİM" yalnızca tek başına aranır. */
const WHOLE_WORD_LENGTH = 5;

export function knownMerchant(description: string): Merchant | null {
  const words = ` ${fold(description).replace(/[^a-z0-9]+/g, ' ').trim()} `;
  return (
    list.find(({ stem }) => words.includes(stem.length <= WHOLE_WORD_LENGTH ? ` ${stem} ` : ` ${stem}`)) ?? null
  );
}

/** İşyerini tanıtmayan, ekstrenin eklediği sözcükler. */
const NOISE = new Set(
  'a as ltd sti tic san ve ticaret sanayi limited sirketi anonim magazacilik magazalari perakende hizmetleri gida tr tur turkey turkiye istanbul ankara izmir bursa antalya adana kocaeli konya gaziantep eskisehir mersin kayseri samsun pos yurtici yurtdisi alisveris harcama harcamasi islem islemi satis pesin sanal internet kart karti ile no ref iyzico paytr param'.split(
    ' '
  )
);

/** Ekstredeki uzun açıklamadan okunur bir ad: "MIGROS TICARET A.S. ISTANBUL TR" → "Migros". */
export function merchantTitle(description: string): string {
  const known = knownMerchant(description);
  if (known?.name) return known.name;
  const words = description
    .replace(/••••/g, ' ')
    .split(/[\s*/,;:|_]+/)
    .map((word) => word.replace(/^[^\p{L}\d]+|[^\p{L}\d]+$/gu, ''))
    .filter((word) => word !== '' && !/^\d+$/.test(word) && !/\d{4,}/.test(word));
  const useful = words.filter((word) => !NOISE.has(fold(word).replace(/\./g, '')));
  return (useful.length > 0 ? useful : words).slice(0, 5)
    .map((word) => titleCase(word, /[İŞĞÜÖÇ]/.test(description)))
    .join(' ')
    .slice(0, 60);
}

/** Bankalar çoğunlukla Türkçe harfsiz yazar; "MIGROS" küçülünce "mıgros" olmasın. */
function titleCase(word: string, turkish: boolean): string {
  if (word !== word.toLocaleUpperCase('tr') && word !== word.toUpperCase()) return word;
  const [first = '', ...rest] = turkish ? word.toLocaleLowerCase('tr') : fold(word);
  return first.toLocaleUpperCase(turkish ? 'tr' : 'en') + rest.join('');
}

/** Aynı işyerini sonraki ekstrede tanımak için ad. Tanıtacak bir şey kalmadıysa boş. */
export function merchantKey(title: string): string {
  return fold(title)
    .split(/[^a-z0-9]+/)
    .filter((word) => word.length > 1 && !/^\d+$/.test(word))
    .slice(0, 3)
    .join(' ');
}
