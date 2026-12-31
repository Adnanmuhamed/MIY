/**
 * The ingredient facts the app relies on. Allergens are for the food itself; "unsure" lists what a
 * packaged version can hide, which rules it out for anyone with that allergy.
 *
 * Nutrition is rounded, per 100 g as it is used, and only estimates how a changed recipe differs.
 */
import type { FoodKind, Ingredient, Scaling } from '../src/domain/types';

interface Extra {
  names?: string[];
  kind?: FoodKind;
  has?: string[];
  unsure?: string[];
  mix?: boolean;
  scaling?: Scaling;
  small?: boolean;
  piece?: number;
  buy?: [string, number];
  pantry?: string;
  words?: string[];
  search?: string;
}

const make = (
  key: string,
  label: string,
  aisle: string,
  per100: [number, number, number, number],
  x: Extra = {},
): Ingredient => ({
  key,
  label,
  names: [label.toLowerCase(), ...(x.names ?? [])],
  aisle,
  kind: x.kind ?? 'plant',
  allergens: x.has ?? [],
  unsure: x.unsure ?? [],
  compound: x.mix ?? false,
  scaling: x.scaling ?? 'linear',
  small: x.small ?? false,
  per100,
  piece: x.piece ?? null,
  buy: x.buy ? { key: x.buy[0], factor: x.buy[1] } : null,
  pantry: x.pantry ?? null,
  words: x.words ?? [label.toLowerCase()],
  search: x.search ?? label.toLowerCase(),
  verified: true,
});

const VEG = 'Vegetables';
const FRUIT = 'Fruit';
const DAIRY = 'Dairy and eggs';
const MEAT = 'Meat and fish';
const GRAIN = 'Grains and dal';
const MASALA = 'Masala and basics';
const PACKED = 'Packets and sauces';

const single: Extra = { scaling: 'spice', pantry: 'masalas' };
/** Ready-mixed masalas often hold hing (made with wheat flour) and share lines with nuts and mustard. */
const blend: Extra = {
  scaling: 'spice',
  pantry: 'masalas',
  mix: true,
  unsure: ['gluten', 'mustard', 'peanuts', 'tree_nuts', 'sesame', 'soy'],
};
const NUTTY = ['peanuts', 'tree_nuts'];

export const INGREDIENTS: Ingredient[] = [
  // Vegetables and herbs
  make('onion', 'Onion', VEG, [40, 1.1, 9, 0.1], {
    piece: 100,
    words: ['onion', 'onions', 'pyaz'],
  }),
  make('tomato', 'Tomato', VEG, [18, 0.9, 3.9, 0.2], { piece: 100, words: ['tomato', 'tomatoes'] }),
  make('potato', 'Potato', VEG, [77, 2, 17, 0.1], {
    piece: 125,
    words: ['potato', 'potatoes', 'aloo'],
  }),
  make('carrot', 'Carrot', VEG, [41, 0.9, 10, 0.2], {
    piece: 80,
    words: ['carrot', 'carrots', 'gajar'],
  }),
  make('beans', 'French beans', VEG, [31, 1.8, 7, 0.2], {
    names: ['beans'],
    words: ['beans', 'french beans'],
  }),
  make('peas', 'Green peas', VEG, [81, 5.4, 14, 0.4], { words: ['peas', 'green peas', 'matar'] }),
  make('capsicum', 'Capsicum', VEG, [26, 1, 6, 0.2], {
    piece: 110,
    words: ['capsicum', 'bell pepper', 'shimla mirch'],
  }),
  make('cabbage', 'Cabbage', VEG, [25, 1.3, 6, 0.1], { piece: 700 }),
  make('cauliflower', 'Cauliflower', VEG, [25, 1.9, 5, 0.3], {
    piece: 500,
    words: ['cauliflower', 'gobi', 'florets'],
  }),
  make('broccoli', 'Broccoli', VEG, [34, 2.8, 7, 0.4], { piece: 300 }),
  make('brinjal', 'Brinjal', VEG, [25, 1, 6, 0.2], {
    piece: 80,
    words: ['brinjal', 'baingan', 'eggplant', 'aubergine'],
  }),
  make('okra', 'Okra', VEG, [33, 1.9, 7, 0.2], {
    names: ['okra / bhindi'],
    words: ['okra', 'bhindi'],
    search: 'bhindi okra',
  }),
  make('cucumber', 'Cucumber', VEG, [15, 0.7, 3.6, 0.1], {
    piece: 180,
    words: ['cucumber', 'kheera'],
  }),
  make('corn', 'Sweet corn', VEG, [86, 3.3, 19, 1.4], {
    names: ['sweet corn, boiled'],
    words: ['corn', 'sweet corn'],
    search: 'sweet corn kernels',
  }),
  make('drumstick', 'Drumstick', VEG, [37, 2.1, 8.5, 0.2], {
    small: true,
    piece: 60,
    words: ['drumstick', 'moringa'],
    search: 'drumstick vegetable',
  }),
  make('methi', 'Methi leaves', VEG, [49, 4.4, 6, 0.9], {
    words: ['methi', 'fenugreek leaves'],
    search: 'methi leaves',
    piece: 200,
  }),
  make('ginger', 'Ginger', VEG, [80, 1.8, 18, 0.8], {
    scaling: 'spice',
    words: ['ginger', 'adrak'],
  }),
  make('garlic', 'Garlic', VEG, [149, 6.4, 33, 0.5], {
    scaling: 'spice',
    piece: 3,
    words: ['garlic', 'lehsun'],
  }),
  make('green_chili', 'Green chilli', VEG, [40, 2, 9, 0.2], {
    names: ['green chili'],
    scaling: 'spice',
    small: true,
    piece: 4,
    words: ['green chili', 'green chilli', 'chili', 'chilli'],
  }),
  make('curry_leaves', 'Curry leaves', VEG, [108, 6, 18, 1], {
    scaling: 'spice',
    small: true,
    piece: 25,
    words: ['curry leaves', 'kadi patta'],
  }),
  make('coriander', 'Coriander leaves', VEG, [23, 2.1, 3.7, 0.5], {
    small: true,
    piece: 100,
    words: ['coriander', 'coriander leaves', 'dhania', 'cilantro'],
  }),
  make('mint', 'Mint leaves', VEG, [44, 3.3, 8, 0.7], {
    small: true,
    piece: 100,
    words: ['mint', 'pudina'],
  }),
  make('coconut', 'Fresh coconut, grated', VEG, [354, 3.3, 15, 33], {
    has: ['coconut'],
    small: false,
    piece: 200,
    words: ['coconut', 'nariyal'],
    search: 'grated coconut',
  }),
  make('moong_sprouts', 'Moong sprouts', VEG, [30, 3, 6, 0.2], {
    words: ['sprouts', 'moong sprouts'],
    search: 'moong sprouts',
  }),
  make('mixed_sprouts', 'Mixed sprouts', VEG, [60, 5, 10, 0.5], {
    words: ['sprouts', 'mixed sprouts'],
    search: 'mixed sprouts',
  }),
  // Fruit
  make('lemon', 'Lemon', FRUIT, [22, 0.4, 7, 0.2], {
    names: ['lemon juice'],
    piece: 30,
    words: ['lemon juice', 'lemon', 'nimbu', 'lime'],
    search: 'lemon',
  }),
  make('banana', 'Banana', FRUIT, [89, 1.1, 23, 0.3], { piece: 100, words: ['banana', 'kela'] }),
  make('apple', 'Apple', FRUIT, [52, 0.3, 14, 0.2], { piece: 170, small: true }),
  // Dairy and eggs
  make('egg', 'Egg', DAIRY, [143, 12.6, 0.7, 9.5], {
    kind: 'egg',
    has: ['eggs'],
    piece: 50,
    words: ['egg', 'eggs', 'anda'],
    search: 'eggs',
  }),
  make('paneer', 'Paneer', DAIRY, [296, 18, 4, 23], { kind: 'dairy', has: ['dairy'] }),
  make('curd', 'Curd', DAIRY, [62, 3.3, 4.7, 3.3], {
    kind: 'dairy',
    has: ['dairy'],
    words: ['curd', 'dahi', 'yogurt', 'yoghurt'],
  }),
  make('hung_curd', 'Greek yogurt', DAIRY, [97, 9, 4, 5], {
    names: ['hung curd / greek yogurt'],
    kind: 'dairy',
    has: ['dairy'],
    words: ['hung curd', 'greek yogurt'],
  }),
  make('milk', 'Milk', DAIRY, [58, 3.2, 4.8, 3], {
    names: ['milk, toned'],
    kind: 'dairy',
    has: ['dairy'],
    words: ['milk', 'doodh'],
    search: 'toned milk',
  }),
  make('cheese', 'Cheese', DAIRY, [313, 20, 2, 25], {
    names: ['cheese (optional)'],
    kind: 'dairy',
    has: ['dairy'],
    small: true,
    piece: 20,
    search: 'cheese slices',
  }),
  make('butter', 'Butter', DAIRY, [720, 0.6, 0.6, 80], {
    kind: 'dairy',
    has: ['dairy'],
    scaling: 'fat',
    words: ['butter', 'makhan'],
    search: 'salted butter',
  }),
  make('ghee', 'Ghee', DAIRY, [897, 0, 0, 99.7], { kind: 'dairy', has: ['dairy'], scaling: 'fat' }),
  make('soy_milk', 'Soy milk', DAIRY, [45, 3, 4, 1.8], {
    has: ['soy'],
    mix: true,
    unsure: ['tree_nuts'],
    search: 'unsweetened soy milk',
  }),
  make('tofu', 'Tofu', DAIRY, [120, 13, 3, 7], { names: ['tofu, firm'], has: ['soy'] }),
  // Meat and fish
  make('chicken', 'Chicken breast', MEAT, [120, 22.5, 0, 2.6], {
    names: ['chicken breast, boneless (raw)'],
    kind: 'meat',
    words: ['chicken'],
    search: 'chicken breast boneless',
  }),
  make('chicken_cooked', 'Cooked chicken breast', MEAT, [165, 31, 0, 3.6], {
    names: ['chicken breast, cooked'],
    kind: 'meat',
    buy: ['chicken', 1.35],
    words: ['chicken'],
  }),
  make('seer', 'Seer fish', MEAT, [134, 20, 0, 6], {
    names: ['seer fish / anjal (raw)'],
    kind: 'fish',
    has: ['fish'],
    words: ['fish', 'seer fish', 'anjal'],
    search: 'seer fish',
  }),
  make('sardine', 'Sardines', MEAT, [208, 20, 0, 13], {
    names: ['sardine / mathi (raw, cleaned)'],
    kind: 'fish',
    has: ['fish'],
    words: ['sardines', 'sardine', 'mathi'],
    search: 'sardine fish',
  }),
  make('mackerel', 'Mackerel', MEAT, [205, 19, 0, 14], {
    names: ['mackerel / bangda (raw, cleaned)'],
    kind: 'fish',
    has: ['fish'],
    piece: 90,
    words: ['mackerel', 'bangda', 'fish'],
    search: 'mackerel bangda',
  }),
  make('tuna', 'Canned tuna', MEAT, [116, 26, 0, 1], {
    names: ['tuna, canned in water (drained)'],
    kind: 'fish',
    has: ['fish'],
    mix: true,
    unsure: ['soy'],
    piece: 120,
    words: ['tuna'],
    search: 'canned tuna',
  }),
  // Grains, dal, nuts
  make('rice', 'Rice', GRAIN, [350, 7, 78, 0.6], {
    names: ['rice, raw'],
    pantry: 'rice',
    words: ['rice', 'chawal'],
    search: 'sona masoori rice',
  }),
  make('rice_cooked', 'Cooked rice', GRAIN, [130, 2.6, 28, 0.3], {
    names: ['rice, cooked'],
    buy: ['rice', 0.36],
    words: ['rice'],
  }),
  make('basmati', 'Basmati rice', GRAIN, [350, 8, 77, 0.6], {
    names: ['basmati rice, raw'],
    pantry: 'rice',
    words: ['rice', 'basmati'],
    search: 'basmati rice',
  }),
  make('atta', 'Atta', GRAIN, [340, 12, 71, 1.7], {
    has: ['gluten'],
    pantry: 'atta',
    words: ['atta', 'wheat', 'wheat flour'],
    search: 'whole wheat atta',
  }),
  make('chapati', 'Chapati', GRAIN, [250, 8, 50, 2], {
    names: ['chapati / phulka'],
    has: ['gluten'],
    buy: ['atta', 0.7],
    piece: 40,
    words: ['chapati', 'chapatis', 'phulkas', 'phulka', 'roti'],
  }),
  make('jowar_roti', 'Jowar roti', GRAIN, [230, 7, 48, 2], {
    buy: ['jowar', 0.65],
    piece: 40,
    words: ['jowar roti', 'jowar rotis'],
  }),
  make('jowar', 'Jowar flour', GRAIN, [349, 10.4, 73, 1.9], {
    words: ['jowar flour', 'jowar', 'sorghum'],
  }),
  make('maida', 'Maida', GRAIN, [348, 11, 74, 0.9], { has: ['gluten'] }),
  make('rava', 'Rava', GRAIN, [348, 10.4, 74, 0.8], {
    has: ['gluten'],
    words: ['rava', 'sooji', 'semolina'],
    search: 'sooji rava',
  }),
  make('rice_flour', 'Rice flour', GRAIN, [360, 6, 80, 1.4], {}),
  make('poha', 'Poha', GRAIN, [350, 7, 77, 1.2], { names: ['poha, thick'], search: 'thick poha' }),
  make('oats', 'Rolled oats', GRAIN, [380, 13, 66, 7], { has: ['gluten'], words: ['oats'] }),
  make('batter', 'Idli dosa batter', GRAIN, [165, 5, 34, 0.5], {
    names: ['idli / dosa batter'],
    mix: true,
    unsure: ['gluten'],
    words: ['batter', 'idli batter', 'dosa batter'],
  }),
  make('bread', 'Bread', GRAIN, [260, 9, 49, 3], {
    has: ['gluten'],
    mix: true,
    unsure: ['soy', 'dairy', 'sesame'],
    piece: 30,
  }),
  make('multigrain', 'Multigrain bread', GRAIN, [250, 11, 43, 4], {
    has: ['gluten'],
    mix: true,
    unsure: ['soy', 'dairy', 'sesame', ...NUTTY],
    piece: 30,
    words: ['bread', 'multigrain bread'],
  }),
  make('pav', 'Pav', GRAIN, [280, 8, 53, 4], {
    has: ['gluten'],
    mix: true,
    unsure: ['soy', 'dairy', 'eggs'],
    piece: 40,
    search: 'pav buns',
  }),
  make('noodles', 'Hakka noodles', GRAIN, [350, 11, 73, 1.5], {
    names: ['hakka noodles, dry'],
    has: ['gluten'],
    mix: true,
    unsure: ['eggs', 'soy'],
    words: ['noodles'],
  }),
  make('noodles_boiled', 'Boiled hakka noodles', GRAIN, [140, 4.5, 29, 0.6], {
    names: ['hakka noodles, boiled'],
    has: ['gluten'],
    mix: true,
    unsure: ['eggs', 'soy'],
    buy: ['noodles', 0.42],
    words: ['noodles'],
  }),
  make('pasta', 'Penne pasta', GRAIN, [355, 12.5, 72, 1.5], {
    names: ['penne pasta, dry'],
    has: ['gluten'],
    mix: true,
    unsure: ['eggs', 'soy'],
    words: ['pasta'],
  }),
  make('toor', 'Toor dal', GRAIN, [343, 22, 62, 1.5], {
    pantry: 'dal',
    words: ['dal', 'toor dal', 'arhar'],
  }),
  make('toor_cooked', 'Cooked toor dal', GRAIN, [120, 7, 21, 0.5], {
    names: ['toor dal, cooked'],
    buy: ['toor', 0.35],
    words: ['dal'],
  }),
  make('moong', 'Moong dal', GRAIN, [348, 24, 60, 1.2], {
    names: ['yellow moong dal'],
    pantry: 'dal',
    words: ['dal', 'moong dal'],
    search: 'yellow moong dal',
  }),
  make('chana_dal', 'Chana dal', GRAIN, [360, 21, 60, 5], {
    pantry: 'dal',
    small: true,
    scaling: 'spice',
  }),
  make('urad_dal', 'Urad dal', GRAIN, [341, 25, 59, 1.6], {
    pantry: 'dal',
    small: true,
    scaling: 'spice',
  }),
  make('roasted_chana', 'Roasted chana dal', GRAIN, [370, 22, 58, 5], {
    search: 'roasted chana dal pottukadalai',
    words: ['roasted chana dal', 'pottukadalai'],
  }),
  make('rajma', 'Rajma', GRAIN, [333, 24, 60, 0.8], {
    names: ['rajma, dry'],
    words: ['rajma', 'kidney beans'],
  }),
  make('rajma_boiled', 'Boiled rajma', GRAIN, [127, 8.7, 23, 0.5], {
    names: ['rajma, boiled'],
    buy: ['rajma', 0.42],
    words: ['rajma'],
  }),
  make('chickpeas_boiled', 'Boiled chickpeas', GRAIN, [164, 9, 27, 2.6], {
    names: ['chickpeas, boiled'],
    buy: ['chickpeas', 0.42],
    words: ['chickpeas', 'chole'],
  }),
  make('chickpeas', 'Kabuli chana', GRAIN, [364, 19, 61, 6], {
    words: ['chickpeas', 'kabuli chana'],
  }),
  make('soya', 'Soya chunks', GRAIN, [345, 52, 33, 0.5], {
    names: ['soya chunks, dry'],
    has: ['soy'],
    mix: true,
    unsure: ['gluten'],
    words: ['soya', 'soya chunks'],
  }),
  make('peanuts', 'Peanuts', GRAIN, [567, 26, 16, 49], {
    has: ['peanuts'],
    small: true,
    piece: 1,
    words: ['peanuts', 'peanut', 'groundnut', 'moongphali'],
    search: 'raw peanuts',
  }),
  make('cashews', 'Cashews', GRAIN, [553, 18, 30, 44], {
    has: ['tree_nuts'],
    small: true,
    piece: 1.6,
    words: ['cashews', 'cashew', 'kaju'],
  }),
  make('walnuts', 'Walnuts', GRAIN, [654, 15, 14, 65], {
    has: ['tree_nuts'],
    small: true,
    piece: 2,
    words: ['walnuts', 'walnut', 'akhrot'],
  }),
  make('makhana', 'Makhana', GRAIN, [350, 9.7, 77, 0.1], {
    words: ['makhana', 'fox nuts', 'phool makhana'],
  }),
  make('chia', 'Chia seeds', GRAIN, [486, 17, 42, 31], {
    names: ['chia seeds (optional)'],
    small: true,
    words: ['chia seeds', 'chia', 'seeds'],
  }),
  make('flax', 'Flax seeds', GRAIN, [534, 18, 29, 42], {
    small: true,
    words: ['flax seeds', 'flax', 'seeds'],
  }),
  make('sesame', 'Sesame seeds', GRAIN, [573, 18, 23, 50], {
    has: ['sesame'],
    small: true,
    words: ['sesame seeds', 'sesame', 'til'],
    search: 'white sesame seeds til',
  }),
  // Packets and sauces
  make('coconut_milk', 'Coconut milk', PACKED, [180, 1.8, 3, 18], { has: ['coconut'] }),
  make('soy_sauce', 'Soy sauce', PACKED, [55, 6, 6, 0.1], {
    has: ['soy', 'gluten'],
    mix: true,
    scaling: 'spice',
    words: ['soy sauce'],
  }),
  make('chili_sauce', 'Chilli sauce', PACKED, [100, 1, 24, 0.3], {
    names: ['chili sauce'],
    mix: true,
    scaling: 'spice',
    small: true,
    unsure: ['soy', 'gluten'],
    words: ['chili sauce', 'chilli sauce'],
    search: 'red chilli sauce',
  }),
  make('vinegar', 'Vinegar', PACKED, [18, 0, 0.1, 0], {
    scaling: 'spice',
    small: true,
    search: 'white vinegar',
  }),
  make('ketchup', 'Tomato ketchup', PACKED, [110, 1.2, 26, 0.2], {
    mix: true,
    unsure: ['gluten', 'mustard'],
    words: ['ketchup', 'tomato ketchup'],
  }),
  make('mayo', 'Mayonnaise', PACKED, [650, 1, 3, 70], {
    kind: 'egg',
    has: ['eggs'],
    mix: true,
    unsure: ['mustard', 'soy', 'dairy', 'gluten'],
    words: ['mayonnaise', 'mayo'],
  }),
  make('green_chutney', 'Green chutney', PACKED, [60, 2, 8, 2], {
    mix: true,
    unsure: ['gluten', 'dairy', 'soy', ...NUTTY],
    words: ['green chutney', 'chutney'],
    search: 'mint coriander chutney',
  }),
  make('peanut_butter', 'Peanut butter', PACKED, [600, 25, 20, 50], {
    has: ['peanuts'],
    mix: true,
    unsure: ['tree_nuts', 'soy'],
  }),
  make('almond_butter', 'Almond butter', PACKED, [614, 21, 19, 55], {
    has: ['tree_nuts'],
    mix: true,
    unsure: ['peanuts', 'soy'],
  }),
  make('cornflour', 'Cornflour', PACKED, [360, 0.5, 88, 0.1], {
    words: ['cornflour', 'cornstarch'],
  }),
  make('coffee', 'Filter coffee powder', PACKED, [2, 0.2, 0, 0], {
    names: ['filter coffee decoction'],
    piece: 1,
    words: ['decoction', 'coffee powder', 'coffee'],
    search: 'filter coffee powder',
  }),
  make('tea', 'Tea powder', PACKED, [0, 0, 0, 0], { words: ['tea powder', 'tea'] }),
  make('sugar', 'Sugar', PACKED, [387, 0, 100, 0], { small: true }),
  make('gg_paste', 'Ginger-garlic paste', PACKED, [80, 2, 16, 0.6], {
    scaling: 'spice',
    words: ['ginger-garlic', 'ginger garlic paste'],
  }),
  make('tamarind', 'Tamarind paste', PACKED, [150, 1.5, 38, 0.3], {
    scaling: 'spice',
    words: ['tamarind', 'imli'],
  }),
  // Oil, salt, spices
  make('oil', 'Oil', MASALA, [884, 0, 0, 100], {
    scaling: 'fat',
    pantry: 'oil',
    search: 'sunflower oil',
  }),
  make('coconut_oil', 'Coconut oil', MASALA, [892, 0, 0, 99], {
    scaling: 'fat',
    has: ['coconut'],
    words: ['coconut oil'],
    search: 'edible coconut oil',
  }),
  make('salt', 'Salt', MASALA, [0, 0, 0, 0], {
    scaling: 'salt',
    pantry: 'masalas',
    search: 'iodised salt',
  }),
  make('turmeric', 'Turmeric powder', MASALA, [312, 10, 67, 3], {
    ...single,
    words: ['turmeric', 'haldi'],
  }),
  make('chili_powder', 'Red chilli powder', MASALA, [282, 13, 50, 14], {
    ...single,
    names: ['red chili powder'],
    words: ['chili powder', 'red chili powder', 'red chilli powder'],
  }),
  make('chili_flakes', 'Chilli flakes', MASALA, [282, 13, 50, 14], {
    ...single,
    small: true,
    names: ['chili flakes'],
    words: ['chili flakes', 'chilli flakes'],
  }),
  make('dried_chili', 'Dried red chilli', MASALA, [324, 11, 70, 6], {
    ...single,
    small: true,
    piece: 1,
    names: ['dried red chili'],
    words: ['red chilies', 'red chili', 'dried red chilli'],
  }),
  make('coriander_powder', 'Coriander powder', MASALA, [298, 12, 55, 18], {
    ...single,
    words: ['coriander powder', 'dhania powder'],
  }),
  make('cumin', 'Cumin seeds', MASALA, [375, 18, 44, 22], {
    ...single,
    words: ['cumin', 'jeera', 'cumin seeds'],
  }),
  make('cumin_powder', 'Cumin powder', MASALA, [375, 18, 44, 22], {
    ...single,
    words: ['cumin', 'cumin powder', 'jeera powder'],
  }),
  make('mustard', 'Mustard seeds', MASALA, [508, 26, 28, 36], {
    ...single,
    has: ['mustard'],
    small: true,
    words: ['mustard seeds', 'mustard', 'rai'],
  }),
  make('pepper', 'Black pepper', MASALA, [251, 10, 64, 3], {
    ...single,
    small: true,
    words: ['pepper', 'black pepper'],
    search: 'black pepper powder',
  }),
  make('amchur', 'Amchur', MASALA, [320, 3, 78, 1], {
    ...single,
    small: true,
    search: 'amchur powder',
  }),
  make('kasuri_methi', 'Kasuri methi', MASALA, [300, 20, 50, 6], {
    ...single,
    small: true,
    words: ['kasuri methi'],
  }),
  make('oregano', 'Oregano', MASALA, [265, 9, 69, 4], { ...single, small: true }),
  make('cinnamon', 'Cinnamon', MASALA, [247, 4, 81, 1], {
    ...single,
    small: true,
    search: 'cinnamon powder',
  }),
  make('cardamom', 'Cardamom', MASALA, [311, 11, 68, 7], {
    ...single,
    small: true,
    piece: 0.3,
    words: ['cardamom', 'elaichi'],
  }),
  make('cloves', 'Cloves', MASALA, [274, 6, 66, 13], { ...single, small: true, piece: 0.1 }),
  make('bay_leaf', 'Bay leaf', MASALA, [313, 8, 75, 8], {
    ...single,
    small: true,
    piece: 0.3,
    words: ['bay leaf', 'tej patta'],
  }),
  make('garam_masala', 'Garam masala', MASALA, [379, 14, 45, 15], {
    ...blend,
    words: ['garam masala'],
  }),
  make('chaat_masala', 'Chaat masala', MASALA, [250, 8, 45, 5], {
    ...blend,
    small: true,
    words: ['chaat masala'],
  }),
  make('biryani_masala', 'Biryani masala', MASALA, [320, 12, 50, 12], blend),
  make('chole_masala', 'Chole masala', MASALA, [320, 12, 50, 12], blend),
  make('pav_bhaji_masala', 'Pav bhaji masala', MASALA, [320, 12, 50, 12], blend),
  make('sambar_powder', 'Sambar powder', MASALA, [320, 14, 52, 9], blend),
  make('rasam_powder', 'Rasam powder', MASALA, [320, 14, 52, 9], blend),
  make('vangi_powder', 'Vangi bath powder', MASALA, [330, 13, 48, 12], {
    ...blend,
    words: ['vangi bath powder'],
  }),
  make('bisi_powder', 'Bisi bele bath powder', MASALA, [330, 13, 48, 12], {
    ...blend,
    unsure: [...blend.unsure!, 'coconut'],
    words: ['bisi bele bath powder'],
  }),
];
