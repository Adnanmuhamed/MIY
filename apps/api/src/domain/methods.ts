/**
 * Main-ingredient swaps that are cooked differently, written out in full so they are safe to follow.
 * Amounts are for the recipe's own number of servings. Other combinations are left to AI.
 */
export interface Method {
  from: string;
  to: string;
  name: string;
  quantity: string;
  grams: number;
  activeMin: number;
  steps: string[];
}

const BOIL = 'Boil the eggs for 10 minutes, cool them in water, peel and halve.';
const egg = (name: string, activeMin: number, steps: string[]): Method[] => [
  { from: 'chicken', to: 'egg', name, quantity: '3', grams: 150, activeMin, steps },
];

export const METHODS: Record<string, Method[]> = {
  R09A: egg('Pan-Grilled Egg Rice Bowl', 25, [
    BOIL,
    'Mix the curd, ginger-garlic, spices and salt and coat the eggs with it.',
    'Heat the oil on medium and pan-fry the eggs for 2–3 minutes, turning once, until golden.',
    'Add the capsicum and onion to the same pan and toss 2 minutes.',
    'Serve over the rice.',
  ]),
  R11A: egg('Egg Kathi Roll', 18, [
    'Beat the eggs with the salt. Heat the oil in a pan on medium, pour in the eggs and scramble until fully set.',
    'Add the onion, capsicum and chaat masala and toss 2 minutes.',
    'Mix the curd and green chutney and spread on warm chapatis.',
    'Add the filling, roll tight, and toast on the tawa for 1 minute.',
  ]),
  R14A: egg('Simple Egg Curry & Ghee Rice', 35, [
    BOIL,
    'Heat the oil and fry the onion and ginger-garlic until brown.',
    'Add the tomato, spices and salt and cook until soft.',
    'Add ½ cup water, cover, and simmer 5 minutes. Add the eggs for 2 minutes.',
    'Fry the cashews in the ghee and toss with the hot rice.',
    'Serve the curry with the ghee rice.',
  ]),
  R17A: egg('Garlic-Soy Egg Stir-Fry', 15, [
    'Beat the eggs. Heat half the oil, scramble the eggs until fully set, and set aside.',
    'Add the remaining oil and stir-fry the garlic, broccoli and carrot for 3 minutes.',
    'Return the eggs with the soy sauce, chili sauce and pepper and toss 1 minute.',
    'Taste before adding any salt, as soy sauce is already salty.',
  ]),
  R24A: egg('One-Pot Egg Biryani', 40, [
    BOIL,
    'Heat the ghee in a cooker and fry the onion until deep brown.',
    'Add the ginger-garlic, curd, spices and salt. Cook 2 minutes, then gently mix in the eggs.',
    'Add the drained rice, mint, coriander and ¾ cup water.',
    'Cook for 2 whistles on medium. Rest 10 minutes without opening, then fluff and serve.',
  ]),
  R38A: egg('Mangalore-Style Egg Sukka', 30, [
    BOIL,
    'Heat the coconut oil and fry the onion, curry leaves and ginger-garlic until golden.',
    'Add the spices, salt and 2–3 tbsp water and stir 1 minute.',
    'Add the coconut and roast uncovered for 3 minutes until dry and aromatic.',
    'Add the eggs and turn them gently in the masala for 2 minutes.',
  ]),
  R19A: egg('Egg Tikka Salad', 25, [
    BOIL,
    'Coat the eggs with 1 tbsp curd, garam masala, half the lemon juice and salt.',
    'Mix the remaining curd with the mint and a pinch of salt for the dressing.',
    'Heat the oil on a tawa and roast the eggs for 2–3 minutes until golden.',
    'Toss with the vegetables, corn, chaat masala, remaining lemon juice and dressing.',
  ]),
};
