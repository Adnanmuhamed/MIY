import { ALLERGIES, DAYS, GOALS, KITCHEN, MAX_PEOPLE, MEALS, VIBES, type Day } from '@miy/shared';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { Platform, Pressable, TextInput, View } from 'react-native';
import Svg, { Circle, G } from 'react-native-svg';
import { useTranslation } from 'react-i18next';
import type { IconName } from '@/art/icons';
import { Cell, Drawing, Icon, Link, RoundButton, Tick, Txt } from '@/components/ui';
import { BALANCED, type Draft, type Split, type Style } from '@/stores/draft-store';
import { color, face, radius } from '@/theme';
import {
  ArtTile,
  BandTile,
  Grid,
  PhotoTile,
  RowTile,
  toggle,
  TypeOwn,
  useAllergyNote,
  Words,
} from './parts';

export interface BodyProps {
  a: Draft;
  set: (change: Partial<Draft>) => void;
  /** Goes on by itself after a single choice. */
}
const buzz = () => {
  if (Platform.OS !== 'web') void Haptics.selectionAsync();
};

const LOGOS = {
  instamart: require('../../assets/shops/instamart.png'),
  zepto: require('../../assets/shops/zepto.png'),
  blinkit: require('../../assets/shops/blinkit.png'),
  bigbasket: require('../../assets/shops/bigbasket.png'),
};
const BAG: number = require('../../assets/groceries-bag.webp');

export const SHOPS = [...Object.keys(LOGOS), 'local_market'];
export const INDIAN = [
  'karnataka',
  'tamil',
  'andhra',
  'kerala',
  'north',
  'punjabi',
  'maharashtra',
  'gujarati',
  'bengali',
  'mix',
];
export const WORLD = [
  'indo_chinese',
  'tibetan',
  'italian',
  'american',
  'mexican',
  'japanese',
  'thai',
  'middle_eastern',
  'continental',
];
export const DISLIKES = [
  'Brinjal',
  'Karela (bitter gourd)',
  'Lauki (bottle gourd)',
  'Mushroom',
  'Paneer',
  'Coriander leaves',
];
export const PANTRY = ['rice', 'atta', 'dal', 'oil', 'masalas'];

const useOpt = () => {
  const { t } = useTranslation();
  return (id: string) => t(`q.opt.${id}`);
};

function Goals({ a, set }: BodyProps) {
  const opt = useOpt();
  return (
    <View style={{ gap: 8 }}>
      {GOALS.map((id) => (
        <RowTile
          key={id}
          on={!!a.goals?.includes(id)}
          onPress={() => set({ goals: toggle(a.goals, id) })}
          label={opt(id)}
          art={id}
        />
      ))}
    </View>
  );
}

function Stores({ a, set }: BodyProps) {
  const opt = useOpt();
  const on = (id: string) => !!a.stores?.includes(id);
  const pick = (id: string) => set({ stores: toggle(a.stores, id) });
  return (
    <View style={{ gap: 8 }}>
      <Grid columns={2}>
        {Object.entries(LOGOS).map(([id, logo]) => (
          <Cell
            key={id}
            on={on(id)}
            onPress={() => pick(id)}
            label={opt(id)}
            style={{ padding: 12, gap: 12 }}
          >
            <Image
              source={logo}
              style={{ width: 66, height: 66, borderRadius: 16 }}
              contentFit="contain"
            />
            <Txt as="name">{opt(id)}</Txt>
            <View style={{ position: 'absolute', top: 8, right: 8 }}>
              <Tick on={on(id)} />
            </View>
          </Cell>
        ))}
      </Grid>
      <BandTile
        on={on('local_market')}
        onPress={() => pick('local_market')}
        label={opt('local_market')}
        image={BAG}
      />
      <TypeOwn
        field="stores"
        fold={{ title: opt('storeMore'), sub: opt('storeMoreSub') }}
        label={opt('storeField')}
        placeholder={opt('storeEg')}
        own={(a.stores ?? []).filter((s) => !SHOPS.includes(s))}
        onAdd={(words) => set({ stores: [...new Set([...(a.stores ?? []), ...words])] })}
        onRemove={pick}
        alias={{
          instamart: 'instamart',
          zepto: 'zepto',
          blinkit: 'blinkit',
          bigbasket: 'bigbasket',
          swiggy: 'instamart',
          swiggyinstamart: 'instamart',
          grofers: 'blinkit',
          bbnow: 'bigbasket',
          bb: 'bigbasket',
          supermarket: 'local_market',
          market: 'local_market',
          localmarket: 'local_market',
          localshop: 'local_market',
          kirana: 'local_market',
        }}
      />
    </View>
  );
}

const SAID = ['', 'Just me', 'Two of us', 'Three of us', 'Four of us', 'Five of us'];
function People({ a, set }: BodyProps) {
  const { t } = useTranslation();
  const n = a.people ?? 2;
  const change = (by: number) => {
    buzz();
    set({ people: Math.min(MAX_PEOPLE, Math.max(1, n + by)) });
  };
  const r = n > 8 ? 27 : 32;
  const reach = 156 - r - 8;
  return (
    <View style={{ alignItems: 'center', gap: 20, flexGrow: 1, justifyContent: 'center' }}>
      <View style={{ width: 290, height: 290, alignItems: 'center', justifyContent: 'center' }}>
        <Svg width={290} height={290} viewBox="0 0 320 320" style={{ position: 'absolute' }}>
          <Circle cx={160} cy={160} r={156} fill={color.mint} />
          {Array.from({ length: n }, (_, i) => {
            const turn = ((i / n) * 360 - 90) * (Math.PI / 180);
            return (
              <G key={i} x={160 + reach * Math.cos(turn)} y={160 + reach * Math.sin(turn)}>
                <Circle r={r} fill={color.white} />
                <Circle r={r * 0.74} fill="#EEF1EE" />
                <Circle cx={-r * 0.24} cy={-r * 0.16} r={r * 0.3} fill={color.yellow} />
                <Circle cx={r * 0.28} cy={-r * 0.06} r={r * 0.22} fill={color.green} />
                <Circle cx={-r * 0.02} cy={r * 0.34} r={r * 0.24} fill="#FA7B17" />
              </G>
            );
          })}
        </Svg>
        <Txt
          as="poster"
          tone={color.go}
          style={{ fontSize: 76, lineHeight: 84 }}
          accessibilityLiveRegion="polite"
        >
          {n}
        </Txt>
        <Txt as="strong">{SAID[n] ?? `${n} of us`}</Txt>
      </View>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <RoundButton
          icon="minus"
          label={t('q.3.fewer')}
          onPress={() => change(-1)}
          disabled={n === 1}
          fill={color.mint}
          tone={color.deep}
          size={64}
        />
        <RoundButton
          icon="plus"
          label={t('q.3.more')}
          onPress={() => change(1)}
          disabled={n === MAX_PEOPLE}
          fill={color.mint}
          tone={color.deep}
          size={64}
        />
      </View>
    </View>
  );
}

const MEAL_PHOTO = {
  breakfast: 'idli_sambar',
  lunch: 'rajma_chawal',
  snack: 'poha',
  dinner: 'palak_paneer_roti',
};
function Meals({ a, set }: BodyProps) {
  const opt = useOpt();
  return (
    <View style={{ gap: 8 }}>
      {MEALS.map((id) => (
        <BandTile
          key={id}
          on={!!a.meals?.includes(id)}
          onPress={() => set({ meals: toggle(a.meals, id) })}
          label={opt(id)}
          sub={opt(`${id}Sub`)}
          photo={MEAL_PHOTO[id]}
        />
      ))}
    </View>
  );
}

/** Seven plates set out as on a table: 2, 3, 2. */
export function DayPlates({ days, onPick }: { days: Day[]; onPick: (day: Day) => void }) {
  const { t } = useTranslation();
  return (
    <View style={{ alignItems: 'center', gap: 4, paddingVertical: 20 }}>
      {[DAYS.slice(0, 2), DAYS.slice(2, 5), DAYS.slice(5)].map((row) => (
        <View key={row[0]} style={{ flexDirection: 'row', gap: 6, marginTop: -6 }}>
          {row.map((day) => {
            const on = days.includes(day);
            return (
              <Pressable
                key={day}
                accessibilityRole="checkbox"
                accessibilityLabel={t(`day.${day}`)}
                aria-checked={on}
                onPress={() => {
                  buzz();
                  onPick(day);
                }}
                style={{
                  width: 100,
                  height: 100,
                  borderRadius: 50,
                  backgroundColor: on ? color.go : color.mist,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {on ? <Icon name="check" size={22} tone={color.white} /> : null}
                <Txt
                  as="section"
                  tone={on ? color.white : color.ink}
                  style={{ fontSize: 20, lineHeight: 25 }}
                >
                  {day}
                </Txt>
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

function CookingDays({ a, set }: BodyProps) {
  const { t } = useTranslation();
  const days = a.days ?? [];
  const quick: [string, Day[]][] = [
    [t('q.5.weekdays'), DAYS.slice(0, 5)],
    [t('q.5.every'), [...DAYS]],
  ];
  return (
    <View>
      <Grid columns={2}>
        {quick.map(([label, set7]) => {
          const on = days.length === set7.length && set7.every((d) => days.includes(d));
          return (
            <Cell
              key={label}
              on={on}
              onPress={() => set({ days: on ? [] : set7 })}
              label={label}
              style={{ flexDirection: 'row', alignItems: 'center', padding: 12, minHeight: 58 }}
            >
              <Txt as="name" style={{ flex: 1, fontSize: 16 }}>
                {label}
              </Txt>
              <Tick on={on} />
            </Cell>
          );
        })}
      </Grid>
      <DayPlates
        days={days}
        onPick={(d) => set({ days: DAYS.filter((x) => toggle(days, d).includes(x)) })}
      />
    </View>
  );
}

const DIET = [
  ['vegan', 'chana_masala_roti'],
  ['veg', 'paneer_butter_masala'],
  ['egg', 'egg_curry_rice'],
  ['non_veg', 'chicken_curry_rice'],
] as const;
function DietChoice({ a, set }: BodyProps) {
  const opt = useOpt();
  return (
    <Grid columns={2}>
      {DIET.map(([id, photo]) => (
        <PhotoTile
          key={id}
          role="radio"
          on={a.diet === id}
          onPress={() => {
            set({ diet: id });
          }}
          label={opt(id)}
          sub={opt(`${id}Sub`)}
          photo={photo}
          height={150}
        />
      ))}
    </Grid>
  );
}

function VegDays({ a, set }: BodyProps) {
  const { t } = useTranslation();
  const veg = a.veg ?? { days: [], none: false };
  return (
    <View style={{ flexGrow: 1, justifyContent: 'space-between' }}>
      <DayPlates
        days={veg.days}
        onPick={(d) =>
          set({ veg: { days: DAYS.filter((x) => toggle(veg.days, d).includes(x)), none: false } })
        }
      />
      <Cell
        on={veg.none}
        onPress={() => set({ veg: { days: [], none: !veg.none } })}
        label={t('q.7.none')}
        style={{ flexDirection: 'row', alignItems: 'center', padding: 14, minHeight: 60 }}
      >
        <Txt as="name" style={{ flex: 1 }}>
          {t('q.7.none')}
        </Txt>
        <Tick on={veg.none} />
      </Cell>
    </View>
  );
}

function Allergies({ a, set }: BodyProps) {
  const { t } = useTranslation();
  const opt = useOpt();
  const now = a.allergies ?? { none: false, items: [], other: false, otherText: '' };
  const unknown = useAllergyNote(now.other ? now.otherText : '');
  const row = (label: string, icon: IconName, on: boolean, onPress: () => void) => (
    <Cell
      key={label}
      on={on}
      onPress={onPress}
      label={label}
      style={{
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        padding: 10,
        minHeight: 68,
      }}
    >
      <Icon name={icon} tone={color.deep} size={22} />
      <Txt as="name" style={{ flex: 1, fontSize: 15, lineHeight: 19 }}>
        {label}
      </Txt>
      <Tick on={on} size={24} />
    </Cell>
  );
  return (
    <View style={{ gap: 8 }}>
      <Cell
        on={now.none}
        onPress={() =>
          set({ allergies: { none: !now.none, items: [], other: false, otherText: '' } })
        }
        label={t('q.8.none')}
        style={{ flexDirection: 'row', alignItems: 'center', padding: 14, minHeight: 64 }}
      >
        <Txt as="name" style={{ flex: 1 }}>
          {t('q.8.none')}
        </Txt>
        <Tick on={now.none} />
      </Cell>
      <Grid columns={2}>
        {[
          ...ALLERGIES.map((id) =>
            row(opt(id), `allergy_${id}` as IconName, now.items.includes(id), () =>
              set({ allergies: { ...now, none: false, items: toggle(now.items, id) } }),
            ),
          ),
          row(t('q.8.other'), 'edit', now.other, () =>
            set({ allergies: { ...now, none: false, other: !now.other } }),
          ),
        ]}
      </Grid>
      {now.other ? (
        <TextInput
          value={now.otherText}
          onChangeText={(otherText) => set({ allergies: { ...now, otherText } })}
          accessibilityLabel={t('q.8.field')}
          placeholder={t('q.8.eg')}
          placeholderTextColor={color.ink2}
          maxLength={200}
          style={{
            minHeight: 54,
            borderWidth: 1.5,
            borderColor: '#8A958E',
            borderRadius: 18,
            paddingHorizontal: 16,
            fontFamily: face.text,
            fontSize: 17,
            color: color.ink,
          }}
        />
      ) : null}
      {unknown.length ? (
        <Txt as="small" accessibilityLiveRegion="polite">
          {t('q.strangeAllergy', { words: unknown.join(', ') })}
        </Txt>
      ) : null}
      {!now.none ? <Note text={t('q.8.note')} /> : null}
    </View>
  );
}

export const Note = ({ text }: { text: string }) => (
  <View style={{ flexDirection: 'row', gap: 12, marginTop: 10 }}>
    <Icon name="info" size={22} tone={color.ink2} />
    <Txt as="small" style={{ flex: 1 }}>
      {text}
    </Txt>
  </View>
);

const DISLIKE_ART = ['brinjal', 'karela', 'lauki', 'mushroom', 'paneer', 'coriander'];
const DISLIKE_ALIAS: Record<string, string> = {
  brinjal: DISLIKES[0]!,
  baingan: DISLIKES[0]!,
  eggplant: DISLIKES[0]!,
  aubergine: DISLIKES[0]!,
  karela: DISLIKES[1]!,
  bittergourd: DISLIKES[1]!,
  lauki: DISLIKES[2]!,
  bottlegourd: DISLIKES[2]!,
  mushroom: DISLIKES[3]!,
  mushrooms: DISLIKES[3]!,
  paneer: DISLIKES[4]!,
  coriander: DISLIKES[5]!,
  corianderleaves: DISLIKES[5]!,
  dhania: DISLIKES[5]!,
};
function Dislikes({ a, set }: BodyProps) {
  const { t } = useTranslation();
  const pick = (id: string) => set({ dislikes: toggle(a.dislikes, id) });
  return (
    <View style={{ gap: 8 }}>
      <Grid columns={2}>
        {DISLIKES.map((item, i) => {
          const on = !!a.dislikes?.includes(item);
          const [name, more] = item.replace(')', '').split(' (');
          return (
            <Cell
              key={item}
              on={on}
              onPress={() => pick(item)}
              label={item}
              style={{ flex: 1, padding: 12, minHeight: 122 }}
            >
              <View style={{ paddingRight: 28 }}>
                <Words label={name!} sub={more} />
              </View>
              <View style={{ position: 'absolute', right: 10, bottom: 10 }}>
                <Drawing id={DISLIKE_ART[i]!} size={50} />
              </View>
              <View style={{ position: 'absolute', top: 8, right: 8 }}>
                <Tick on={on} />
              </View>
            </Cell>
          );
        })}
      </Grid>
      <TypeOwn
        field="dislikes"
        label={t('q.9.own')}
        placeholder={t('q.9.eg')}
        own={(a.dislikes ?? []).filter((x) => !DISLIKES.includes(x))}
        alias={DISLIKE_ALIAS}
        onAdd={(words) => set({ dislikes: [...new Set([...(a.dislikes ?? []), ...words])] })}
        onRemove={pick}
      />
    </View>
  );
}

function Cuisines({ a, set }: BodyProps) {
  const { t } = useTranslation();
  const opt = useOpt();
  const meat = a.diet === 'non_veg';
  const photo: Record<string, string> = {
    karnataka: 'masala_dosa',
    tamil: 'idli_sambar',
    andhra: meat ? 'chicken_pulao' : 'lemon_rice',
    kerala: meat ? 'fish_curry_rice' : 'tomato_rasam_rice',
    north: 'dal_tadka_rice',
    punjabi: 'rajma_chawal',
    maharashtra: 'poha',
    gujarati: 'besan_chilla',
    bengali: 'moong_khichdi',
    mix: 'veg_pulao',
  };
  const sub = (id: string) =>
    id === 'punjabi' && a.diet === 'vegan'
      ? opt('punjabiVegan')
      : meat && (id === 'kerala' || id === 'bengali')
        ? opt(`${id}Meat`)
        : opt(`${id}Sub`);
  const on = (id: string) => !!a.cuisines?.includes(id);
  const pick = (id: string) => set({ cuisines: toggle(a.cuisines, id) });
  return (
    <View style={{ gap: 10 }}>
      <Txt as="name">{t('q.10.india')}</Txt>
      <Grid columns={2}>
        {INDIAN.map((id) => (
          <PhotoTile
            key={id}
            on={on(id)}
            onPress={() => pick(id)}
            label={opt(id)}
            sub={sub(id)}
            photo={photo[id]!}
            height={84}
          />
        ))}
      </Grid>
      <Txt as="name" style={{ marginTop: 14 }}>
        {t('q.10.world')}
      </Txt>
      <Txt as="small">{t('q.10.worldHelp')}</Txt>
      <Grid columns={3}>
        {WORLD.map((id) => (
          <ArtTile key={id} centre on={on(id)} onPress={() => pick(id)} label={opt(id)} art={id} />
        ))}
      </Grid>
      <TypeOwn
        field="cuisines"
        fold={{ title: t('q.10.more'), sub: t('q.10.moreSub') }}
        label={t('q.10.field')}
        placeholder={t('q.10.eg')}
        own={(a.cuisines ?? []).filter((c) => !INDIAN.includes(c) && !WORLD.includes(c))}
        onAdd={(words) => set({ cuisines: [...new Set([...(a.cuisines ?? []), ...words])] })}
        onRemove={pick}
        alias={{
          karnataka: 'karnataka',
          kannada: 'karnataka',
          tamil: 'tamil',
          tamilnadu: 'tamil',
          andhra: 'andhra',
          telangana: 'andhra',
          hyderabadi: 'andhra',
          kerala: 'kerala',
          malayali: 'kerala',
          north: 'north',
          northindian: 'north',
          punjab: 'punjabi',
          punjabi: 'punjabi',
          maharashtra: 'maharashtra',
          marathi: 'maharashtra',
          gujarati: 'gujarati',
          gujarat: 'gujarati',
          rajasthani: 'gujarati',
          bengal: 'bengali',
          bengali: 'bengali',
          chinese: 'indo_chinese',
          momos: 'tibetan',
          momo: 'tibetan',
          pizza: 'italian',
          pasta: 'italian',
          italian: 'italian',
          burger: 'american',
          burgers: 'american',
          mexican: 'mexican',
          korean: 'japanese',
          japanese: 'japanese',
          sushi: 'japanese',
          ramen: 'japanese',
          thai: 'thai',
          arabic: 'middle_eastern',
          lebanese: 'middle_eastern',
          continental: 'continental',
        }}
      />
    </View>
  );
}

function Vibes({ a, set }: BodyProps) {
  const opt = useOpt();
  const photo = {
    quick: 'lemon_rice',
    one_pot: 'veg_pulao',
    cook_once_eat_twice: 'rajma_chawal',
    ghar_jaisa: 'moong_khichdi',
    light: 'idli_sambar',
    restaurant_style: a.diet === 'vegan' ? 'chana_masala_roti' : 'paneer_butter_masala',
  };
  const vibes = a.vibes ?? [];
  return (
    <Grid columns={2}>
      {VIBES.map((id) => (
        <PhotoTile
          key={id}
          on={vibes.includes(id)}
          onPress={() =>
            vibes.length < 3 || vibes.includes(id) ? set({ vibes: toggle(vibes, id) }) : undefined
          }
          label={opt(id)}
          sub={opt(`${id}Sub`)}
          photo={photo[id]}
          height={84}
        />
      ))}
    </Grid>
  );
}

function Kitchen({ a, set }: BodyProps) {
  const opt = useOpt();
  return (
    <Grid columns={2}>
      {KITCHEN.map((id) => (
        <ArtTile
          key={id}
          on={!!a.kitchen?.includes(id)}
          onPress={() => set({ kitchen: toggle(a.kitchen, id) })}
          label={opt(id)}
          art={id}
        />
      ))}
    </Grid>
  );
}

export const noAtta = (a: Draft) =>
  !!a.allergies &&
  (a.allergies.items.includes('gluten') ||
    (a.allergies.other && /gluten|wheat|atta|maida/i.test(a.allergies.otherText)));
function Pantry({ a, set }: BodyProps) {
  const { t } = useTranslation();
  const opt = useOpt();
  const hide = noAtta(a);
  const pick = (id: string) => set({ pantry: toggle(a.pantry, id) });
  return (
    <View style={{ gap: 8 }}>
      {PANTRY.filter((id) => !hide || id !== 'atta').map((id) => (
        <RowTile
          key={id}
          on={!!a.pantry?.includes(id)}
          onPress={() => pick(id)}
          label={opt(id)}
          sub={opt(`${id}Sub`)}
          art={id}
        />
      ))}
      <TypeOwn
        field="pantry"
        fold={{ title: t('q.13.more'), sub: t('q.13.moreSub') }}
        label={t('q.13.field')}
        placeholder={t('q.13.eg')}
        own={(a.pantry ?? []).filter((x) => !PANTRY.includes(x))}
        onAdd={(words) =>
          set({
            pantry: [
              ...new Set([...(a.pantry ?? []), ...words.filter((w) => !hide || w !== 'atta')]),
            ],
          })
        }
        onRemove={pick}
        alias={{
          rice: 'rice',
          chawal: 'rice',
          atta: 'atta',
          wheatflour: 'atta',
          dal: 'dal',
          daal: 'dal',
          lentils: 'dal',
          oil: 'oil',
          cookingoil: 'oil',
          masala: 'masalas',
          masalas: 'masalas',
          spices: 'masalas',
        }}
      />
      {hide ? <Note text={t('q.13.noAtta')} /> : null}
    </View>
  );
}

const MACROS = [
  { id: 'protein', kcal: 4, min: 10, max: 50, tone: color.go },
  { id: 'carbs', kcal: 4, min: 10, max: 70, tone: color.yellow },
  { id: 'fat', kcal: 9, min: 15, max: 60, tone: '#FA7B17' },
] as const;
const STYLES: Record<Exclude<Style, 'custom'>, Split> = {
  balanced: BALANCED,
  high_protein: { protein: 30, carbs: 40, fat: 30 },
  low_carb: { protein: 30, carbs: 25, fat: 45 },
};
export const splitSum = (s: Split) => s.protein + s.carbs + s.fat;
export const kcalOk = (c: string) => Number(c) >= 1200 && Number(c) <= 4000;

function Target({ a, set }: BodyProps) {
  const { t } = useTranslation();
  const opt = useOpt();
  const target = a.target;
  const fresh = { calories: '2000', free: false, style: 'balanced' as Style, split: BALANCED };
  const now = { ...fresh, ...target };
  const custom = target?.mode === 'custom';
  const save = (change: Partial<typeof fresh>) =>
    set({ target: { ...now, ...change, mode: 'custom' } });
  const kcal = Number(now.calories);
  const ok = kcalOk(now.calories);
  const byKcal = (by: number) =>
    save({ calories: String(Math.min(4000, Math.max(1200, (kcal || 2000) + by))) });
  const card = (id: 'simple' | 'custom', art: string, onPress: () => void) => (
    <Cell
      role="radio"
      on={target?.mode === id}
      onPress={onPress}
      label={opt(id)}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, minHeight: 116 }}
    >
      <View style={{ flex: 1 }}>
        <Words label={opt(id)} sub={opt(`${id}Sub`)} />
      </View>
      <Drawing id={art} size={92} />
      <Tick on={target?.mode === id} />
    </Cell>
  );
  const total = splitSum(now.split);
  return (
    <View style={{ gap: 8 }}>
      {card('simple', 'keep_simple', () => {
        set({ target: { ...now, mode: 'simple' } });
      })}
      {card('custom', 'calorie_target', () => save({}))}
      {custom ? (
        <View style={{ gap: 12, marginTop: 14 }}>
          <Txt as="name">{t('q.14.daily')}</Txt>
          <View
            style={{
              backgroundColor: color.mist,
              borderRadius: radius.card,
              padding: 18,
              alignItems: 'center',
              gap: 6,
            }}
          >
            {now.free ? (
              <Txt as="section">{t('q.14.noNumber')}</Txt>
            ) : (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
                <RoundButton
                  icon="minus"
                  label={t('q.14.less')}
                  onPress={() => byKcal(-50)}
                  disabled={kcal <= 1200}
                />
                <View style={{ alignItems: 'center' }}>
                  <TextInput
                    value={now.calories}
                    onChangeText={(v) => save({ calories: v.replace(/\D/g, '').slice(0, 5) })}
                    keyboardType="number-pad"
                    accessibilityLabel={t('q.14.daily')}
                    style={{
                      fontFamily: face.display,
                      fontSize: 42,
                      color: color.go,
                      textAlign: 'center',
                      width: 150,
                      padding: 0,
                    }}
                  />
                  <Txt as="small">{t('q.14.perDay')}</Txt>
                </View>
                <RoundButton
                  icon="plus"
                  label={t('q.14.more')}
                  onPress={() => byKcal(50)}
                  disabled={kcal >= 4000}
                />
              </View>
            )}
            {!now.free && !ok ? (
              <Txt as="small" tone={color.red} accessibilityLiveRegion="polite">
                {!now.calories ? t('q.14.enter') : kcal < 1200 ? t('q.14.low') : t('q.14.high')}
              </Txt>
            ) : null}
            <Link
              label={now.free ? t('q.14.setNumber') : t('q.14.noNumber')}
              onPress={() => save({ free: !now.free })}
            />
          </View>
          <Txt as="name">{t('q.14.macros')}</Txt>
          <View
            style={{ backgroundColor: color.mist, borderRadius: radius.card, padding: 14, gap: 12 }}
          >
            <Grid columns={2}>
              {(['balanced', 'high_protein', 'low_carb', 'custom'] as const).map((id) => (
                <Pressable
                  key={id}
                  accessibilityRole="radio"
                  aria-checked={now.style === id}
                  onPress={() =>
                    save({ style: id, split: id === 'custom' ? now.split : STYLES[id] })
                  }
                  style={{
                    minHeight: 48,
                    borderRadius: radius.full,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: now.style === id ? color.go : color.white,
                  }}
                >
                  <Txt as="strong" tone={now.style === id ? color.white : color.ink}>
                    {t(`q.14.style.${id}`)}
                  </Txt>
                </Pressable>
              ))}
            </Grid>
            {MACROS.map((m) => {
              const share = now.split[m.id];
              const change = (by: number) =>
                save({
                  style: 'custom',
                  split: { ...now.split, [m.id]: Math.min(m.max, Math.max(m.min, share + by)) },
                });
              const name = t(`q.14.${m.id}`);
              return (
                <View key={m.id} style={{ gap: 6 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Txt as="name" style={{ flex: 1 }}>
                      {name}
                    </Txt>
                    <Txt as="strong">
                      {!now.free && ok ? `${Math.round((kcal * share) / 100 / m.kcal)} g  ` : ''}
                      {share}%
                    </Txt>
                    <RoundButton
                      icon="minus"
                      size={44}
                      label={t('q.14.lessOf', { name })}
                      onPress={() => change(-5)}
                      disabled={share <= m.min}
                    />
                    <RoundButton
                      icon="plus"
                      size={44}
                      label={t('q.14.moreOf', { name })}
                      onPress={() => change(5)}
                      disabled={share >= m.max}
                    />
                  </View>
                  <View style={{ height: 8, borderRadius: 4, backgroundColor: color.line }}>
                    <View
                      style={{
                        height: 8,
                        borderRadius: 4,
                        width: `${share}%`,
                        backgroundColor: m.tone,
                      }}
                    />
                  </View>
                </View>
              );
            })}
            <Txt
              as="strong"
              tone={total === 100 ? color.deep : color.red}
              accessibilityLiveRegion="polite"
            >
              {t(total === 100 ? 'q.14.total' : 'q.14.off', { n: total })}
            </Txt>
          </View>
        </View>
      ) : null}
      <Note text={t('q.14.note')} />
    </View>
  );
}

export const BODIES = [
  Goals,
  Stores,
  People,
  Meals,
  CookingDays,
  DietChoice,
  VegDays,
  Allergies,
  Dislikes,
  Cuisines,
  Vibes,
  Kitchen,
  Pantry,
  Target,
];
