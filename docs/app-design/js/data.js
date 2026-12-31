/* NOT VERIFIED: these recipes, times and quantities have not been checked by a cook, and nothing here has been checked for allergens. */

/* ---------- Ingredients: name -> [unit, group, how it is sold, pantry thing it belongs to, grams of one piece] ----------
   unit '' means counted pieces. Quantities in the dishes are for one person. */
const FOOD = (() => {
  const V = 'Vegetables', D = 'Dairy and eggs', M = 'Meat and fish', G = 'Grains and dal', B = 'Masala and basics';
  return {
    'Onion': ['', V, 'weight', , 100], 'Tomato': ['', V, 'weight', , 80], 'Potato': ['', V, 'weight', , 120],
    'Carrot': ['g', V, 'weight'], 'French beans': ['g', V, 'weight'], 'Green peas': ['g', V, 'weight'], 'Cauliflower': ['g', V, 'weight'],
    'Bhindi': ['g', V, 'weight'], 'Palak': ['g', V, 'weight'], 'Ginger': ['g', V, 'small', , 1], 'Green chilli': ['', V, 'small', , 5],
    'Garlic': ['clove', V, 'bulb'], 'Lemon': ['', V, 'count'], 'Curry leaves': ['sprig', V, 'bunch'], 'Coriander leaves': ['tbsp', V, 'bunch'],
    'Paneer': ['g', D, 'step200'], 'Curd': ['g', D, 'step200'], 'Butter': ['g', D, 'step100'], 'Fresh cream': ['ml', D, 'step200'], 'Eggs': ['', D, 'eggs'],
    'Chicken, curry cut': ['g', M, 'weight'], 'Fish steaks': ['g', M, 'weight'],
    'Rice': ['g', G, 'grain', 'rice'], 'Atta': ['g', G, 'grain', 'atta'], 'Toor dal': ['g', G, 'grain', 'dal'], 'Moong dal': ['g', G, 'grain', 'dal'],
    'Rajma': ['g', G, 'grain'], 'Kabuli chana': ['g', G, 'grain'], 'Besan': ['g', G, 'grain'], 'Poha': ['g', G, 'grain'], 'Rava': ['g', G, 'grain'],
    'Urad dal': ['g', G, 'step100'], 'Chana dal': ['g', G, 'step100'], 'Idli dosa batter': ['g', G, 'step500'], 'Bread': ['slice', G, 'loaf'],
    'Oil': ['ml', B, 'step500', 'oil'], 'Salt': ['tsp', B, 'pack', 'masalas'], 'Haldi': ['tsp', B, 'pack', 'masalas'], 'Red chilli powder': ['tsp', B, 'pack', 'masalas'],
    'Dhania powder': ['tsp', B, 'pack', 'masalas'], 'Jeera': ['tsp', B, 'pack', 'masalas'], 'Rai': ['tsp', B, 'pack', 'masalas'], 'Garam masala': ['tsp', B, 'pack', 'masalas'],
    'Hing': ['pinch', B, 'pack', 'masalas'], 'Whole spices': ['tsp', B, 'pack', 'masalas'], 'Dried red chilli': ['', B, 'pack', 'masalas'],
    'Sambar powder': ['tsp', B, 'pack'], 'Rasam powder': ['tsp', B, 'pack'], 'Chole masala': ['tsp', B, 'pack'], 'Kasuri methi': ['tsp', B, 'pack'],
    'Sweet corn': ['g', V, 'weight'], 'Brinjal': ['g', V, 'weight'], 'Pumpkin': ['g', V, 'weight'], 'Methi leaves': ['tbsp', V, 'bunch'], 'Grated coconut': ['tbsp', V, 'pack'],
    'Puffed rice': ['g', G, 'step100'], 'Dried white peas': ['g', G, 'grain'], 'Pav': ['', G, 'count'], 'Pav bhaji masala': ['tsp', B, 'pack'], 'Jaggery': ['tsp', B, 'pack'],
    'Ginger garlic paste': ['tsp', B, 'jar'], 'Tamarind': ['g', B, 'pack'], 'Coconut milk': ['ml', B, 'step200'], 'Peanuts': ['g', B, 'step100'], 'Cashews': ['g', B, 'step100']
  };
})();

/* ---------- Dishes ----------
   A step is 'sentence | what goes in now', or [that, minutes] when it needs a timer. It becomes { t, min, uses: [ingredient names] }.
   An ingredient is listed where it goes in; one that is split over two steps (half the oil, the rest of the salt) is listed in both. */
const DISHES = (() => {
  const all = {};
  const dish = (id, name, diet, region, main, meals, vibes, time, equip, ingredients, steps, prep) => {
    all[id] = { id, name, diet, region, main, meals: meals.split(' '), vibes: vibes.split(' '), time, equip: equip ? equip.split(' ') : [],
      ingredients: ingredients.split('; ').map(s => {
        const [, item, qty] = s.match(/^(.+) ([\d.]+)$/), f = FOOD[item];
        return { item, qty: +qty, unit: f[0], group: f[1], pantry: f[3] };
      }),
      steps: steps.map(s => { const [t, uses] = (Array.isArray(s) ? s[0] : s).split(' | ');
        return { t, ...(Array.isArray(s) ? { min: s[1] } : {}), uses: uses ? uses.split('; ') : [] }; }) };
    if (prep) all[id].prep = prep;
  };
  const BATTER = 'Keep idli dosa batter ready for tomorrow.';

  /* ----- Vegan ----- */
  dish('poha', 'Poha', 'vegan', 'both', 'poha', 'breakfast snack', 'quick light one_pot ghar_jaisa', 20, '',
    'Poha 75; Onion 0.5; Peanuts 10; Green chilli 1; Curry leaves 0.5; Lemon 0.25; Coriander leaves 1; Rai 0.25; Haldi 0.125; Salt 0.5; Oil 10',
    [['Rinse thick poha in a sieve, then leave it to drain and soften. | Poha', 5],
     ['Fry the peanuts in hot oil on low heat until golden, then lift them out. | Peanuts; Oil', 3],
     'Add rai to the same oil. When it crackles, add curry leaves and chopped green chilli. | Rai; Curry leaves; Green chilli',
     ['Add sliced onion and cook until soft. | Onion', 4],
     'Gently mix in the haldi, salt, peanuts and softened poha. | Haldi; Salt',
     ['Cover and steam on low heat.', 3],
     'Turn off the heat and finish with lemon juice and coriander leaves. | Lemon; Coriander leaves']);
  dish('idli_sambar', 'Idli and sambar', 'vegan', 'south', 'sambar', 'breakfast dinner', 'light ghar_jaisa', 55, 'cooker',
    'Idli dosa batter 200; Toor dal 30; Carrot 40; French beans 25; Tomato 0.5; Tamarind 5; Sambar powder 1; Curry leaves 0.5; Rai 0.25; Haldi 0.125; Hing 0.5; Salt 0.5; Oil 8',
    [['Pressure cook the washed toor dal with haldi and three times its volume of water until soft. | Toor dal; Haldi', 15],
     'While it cooks, soak the tamarind in hot water for 10 minutes, then squeeze out the juice. | Tamarind',
     ['Boil chopped carrot, beans and tomato with sambar powder, salt and water until tender. | Carrot; French beans; Tomato; Sambar powder; Salt', 12],
     ['Open the cooker once the pressure drops. Mash the dal, stir it into the vegetables with the tamarind juice, and simmer.', 8],
     'Heat oil, crackle the rai, add curry leaves and hing, and pour over the sambar. | Oil; Rai; Curry leaves; Hing',
     ['Fill greased idli moulds with batter and steam them. If you use a cooker, take the whistle off. | Idli dosa batter', 12],
     ['Rest the idlis, then unmould and serve with hot sambar.', 2]], BATTER);
  dish('besan_chilla', 'Besan chilla', 'vegan', 'north', 'besan', 'breakfast snack dinner', 'light ghar_jaisa', 30, '',
    'Besan 60; Onion 0.5; Tomato 0.5; Green chilli 0.5; Coriander leaves 1; Jeera 0.25; Haldi 0.125; Salt 0.5; Oil 10',
    ['Whisk the besan, haldi, jeera and salt with water into a smooth, pourable batter. | Besan; Haldi; Jeera; Salt',
     'Stir in finely chopped onion, tomato, green chilli and coriander leaves. | Onion; Tomato; Green chilli; Coriander leaves',
     ['Rest the batter.', 5],
     'Spread a ladle of batter into a thin circle on a hot, oiled tawa. | Oil',
     ['Cook on medium heat until the edges lift and the base is golden.', 3],
     ['Flip and cook the other side.', 2],
     'Repeat with the rest of the batter, oiling the tawa each time, and serve hot.']);
  dish('rajma_chawal', 'Rajma chawal', 'vegan', 'north', 'rajma', 'lunch dinner', 'ghar_jaisa cook_once_eat_twice', 60, 'cooker',
    'Rajma 60; Rice 75; Onion 0.5; Tomato 1; Ginger garlic paste 1; Jeera 0.25; Haldi 0.125; Red chilli powder 0.25; Garam masala 0.5; Salt 0.5; Oil 12',
    [['Drain the soaked rajma and pressure cook in fresh salted water until completely soft. | Rajma; Salt', 30],
     ['Meanwhile, wash the rice and cook it covered in twice its volume of water. | Rice', 15],
     ['Heat oil, crackle the jeera, then fry chopped onion until golden brown. | Oil; Jeera; Onion', 8],
     ['Add ginger garlic paste, chopped tomato and the ground masalas, and cook until oil separates. | Ginger garlic paste; Tomato; Haldi; Red chilli powder; Garam masala', 8],
     ['Open the cooker once the pressure drops, then add the rajma with its water and simmer until thick.', 12],
     'Mash a few beans into the gravy and serve over the rice.'], 'Soak the rajma tonight.');
  dish('dal_tadka_rice', 'Dal tadka and rice', 'vegan', 'both', 'dal', 'lunch dinner', 'ghar_jaisa cook_once_eat_twice', 35, 'cooker',
    'Toor dal 50; Rice 75; Tomato 0.5; Garlic 3; Dried red chilli 1; Jeera 0.5; Haldi 0.125; Red chilli powder 0.25; Salt 0.5; Oil 10',
    [['Pressure cook the washed toor dal with chopped tomato, haldi and three times its volume of water. | Toor dal; Tomato; Haldi', 15],
     ['Meanwhile, wash the rice and cook it covered in twice its volume of water. | Rice', 15],
     'Open the cooker once the pressure drops, then whisk the dal smooth with salt. | Salt',
     ['Simmer the dal, adding hot water if it is too thick.', 5],
     ['Heat oil and fry the jeera, sliced garlic and dried red chilli until the garlic is golden. | Oil; Jeera; Garlic; Dried red chilli', 2],
     'Turn off the heat, add the red chilli powder and pour the tadka over the dal. | Red chilli powder',
     'Serve hot with the rice.']);
  dish('chana_masala_roti', 'Chana masala and roti', 'vegan', 'north', 'chana', 'lunch dinner', 'ghar_jaisa cook_once_eat_twice restaurant_style', 60, 'cooker',
    'Kabuli chana 60; Atta 75; Onion 0.5; Tomato 1; Ginger garlic paste 1; Chole masala 1; Jeera 0.25; Haldi 0.125; Red chilli powder 0.25; Salt 0.5; Oil 12',
    [['Drain the soaked chana and pressure cook in fresh salted water until soft. | Kabuli chana; Salt', 30],
     ['Meanwhile, knead the atta with water into a soft dough and rest it covered. | Atta', 10],
     ['Heat oil, crackle the jeera, then fry chopped onion until golden brown. | Oil; Jeera; Onion', 8],
     ['Add ginger garlic paste, chopped tomato, haldi, red chilli powder and chole masala, and cook until oil separates. | Ginger garlic paste; Tomato; Haldi; Red chilli powder; Chole masala', 8],
     ['Open the cooker once the pressure drops, then add the chana with some of its water and simmer until thick.', 10],
     'Roll the dough into thin rotis.',
     'Cook each roti on a hot tawa until both sides have brown spots, then serve.'], 'Soak the chana tonight.');
  dish('aloo_gobi_roti', 'Aloo gobi and roti', 'vegan', 'north', 'gobi', 'lunch dinner', 'ghar_jaisa', 45, '',
    'Potato 1; Cauliflower 125; Atta 75; Tomato 0.5; Ginger 3; Jeera 0.5; Haldi 0.25; Dhania powder 0.5; Red chilli powder 0.25; Salt 0.5; Oil 12',
    [['Knead the atta with water into a soft dough and rest it covered. | Atta', 10],
     ['Heat oil, crackle the jeera, then fry small potato cubes until lightly golden. | Oil; Jeera; Potato', 5],
     ['Add chopped ginger, tomato, salt and the ground masalas, and cook until soft. | Ginger; Tomato; Salt; Haldi; Dhania powder; Red chilli powder', 4],
     ['Add the cauliflower florets and a splash of water. Cover and cook on low heat until tender, stirring now and then. | Cauliflower', 15],
     'Roll the dough into thin rotis.',
     'Cook each roti on a hot tawa until both sides have brown spots, then serve.']);
  dish('veg_pulao', 'Veg pulao', 'vegan', 'both', 'pulao', 'lunch dinner', 'one_pot', 40, '',
    'Rice 75; Carrot 40; French beans 25; Green peas 30; Onion 0.5; Green chilli 0.5; Ginger garlic paste 0.5; Whole spices 0.5; Salt 0.5; Oil 12',
    [['Wash the rice and soak it. | Rice', 10],
     ['Fry the whole spices and sliced onion in hot oil in a heavy pot until golden. | Whole spices; Onion; Oil', 7],
     ['Add ginger garlic paste, green chilli, chopped carrot, beans and peas, and stir. | Ginger garlic paste; Green chilli; Carrot; French beans; Green peas', 3],
     'Add the drained rice, salt and just under twice its volume of water, and boil. | Salt',
     ['Cover and cook on the lowest heat until the water is gone.', 12],
     ['Rest the pulao covered, off the heat.', 5],
     'Fluff with a fork and serve.']);
  dish('moong_khichdi', 'Moong dal khichdi', 'vegan', 'both', 'dal', 'lunch dinner', 'one_pot light ghar_jaisa', 40, '',
    'Rice 45; Moong dal 45; Tomato 0.5; Green peas 25; Ginger 3; Jeera 0.5; Haldi 0.25; Hing 0.5; Salt 0.5; Oil 10',
    ['Wash the rice and moong dal together until the water runs clear. | Rice; Moong dal',
     'Heat oil in a deep pot and crackle the jeera and hing. | Oil; Jeera; Hing',
     ['Add chopped ginger, tomato and peas, and cook until soft. | Ginger; Tomato; Green peas', 4],
     'Add the rice, dal, haldi, salt and six times their volume of water, and boil. | Haldi; Salt',
     ['Cover partly and simmer on low heat, stirring often, until soft.', 28],
     'Loosen with hot water if needed and serve hot.']);
  dish('sambar_rice', 'Sambar rice', 'vegan', 'south', 'sambar', 'lunch dinner', 'ghar_jaisa cook_once_eat_twice', 45, 'cooker',
    'Rice 75; Toor dal 35; Carrot 50; French beans 30; Tomato 0.5; Tamarind 5; Sambar powder 1.5; Curry leaves 0.5; Rai 0.25; Haldi 0.125; Hing 0.5; Salt 0.75; Oil 10',
    [['Pressure cook the washed toor dal with haldi and three times its volume of water until soft. | Toor dal; Haldi', 15],
     ['Meanwhile, wash the rice and cook it covered in twice its volume of water. | Rice', 15],
     'While both cook, soak the tamarind in hot water for 10 minutes, then squeeze out the juice. | Tamarind',
     ['Boil chopped carrot, beans and tomato with sambar powder, salt and water until tender. | Carrot; French beans; Tomato; Sambar powder; Salt', 12],
     ['Open the cooker once the pressure drops. Mash the dal, stir it into the vegetables with the tamarind juice, and simmer.', 8],
     'Heat oil, crackle the rai, add curry leaves and hing, and pour over the sambar. | Oil; Rai; Curry leaves; Hing',
     'Mix the hot sambar into the rice and serve.']);
  dish('lemon_rice', 'Lemon rice', 'vegan', 'south', 'rice', 'breakfast lunch dinner', 'quick', 25, '',
    'Rice 75; Lemon 0.5; Peanuts 15; Chana dal 4; Urad dal 4; Green chilli 0.5; Dried red chilli 1; Curry leaves 0.5; Rai 0.25; Haldi 0.25; Salt 0.5; Oil 12',
    [['Wash the rice and cook it covered in just under twice its volume of water. | Rice', 15],
     ['Spread the rice on a wide plate so the grains cool and stay separate.', 5],
     ['Heat oil and crackle the rai, then fry the peanuts, chana dal and urad dal on low heat until golden. | Oil; Rai; Peanuts; Chana dal; Urad dal', 4],
     'Add both chillies and the curry leaves, and let them crackle. | Green chilli; Dried red chilli; Curry leaves',
     'Turn off the heat and stir in the haldi, salt and lemon juice. | Haldi; Salt; Lemon',
     'Fold the rice in gently until it is evenly yellow.']);
  dish('masala_dosa', 'Masala dosa', 'vegan', 'south', 'dosa', 'breakfast dinner', 'restaurant_style', 50, '',
    'Idli dosa batter 200; Potato 1.5; Onion 0.5; Green chilli 1; Ginger 3; Curry leaves 0.5; Rai 0.25; Haldi 0.125; Salt 0.5; Oil 15',
    [['Peel and cut the potato, boil it until soft, then drain and mash roughly. | Potato', 15],
     'Heat half the oil and crackle the rai, then add curry leaves, chopped green chilli and ginger. | Oil; Rai; Curry leaves; Green chilli; Ginger',
     ['Add sliced onion, haldi and salt, and cook until soft. | Onion; Haldi; Salt', 5],
     ['Mix in the potato with a splash of water and cook.', 3],
     'Spread a ladle of batter thinly on a hot tawa and drizzle a little oil around it. | Idli dosa batter; Oil',
     ['Cook without flipping until crisp and golden underneath.', 3],
     'Add potato filling, fold, and repeat with the rest of the batter.'], BATTER);
  dish('tomato_rasam_rice', 'Tomato rasam and rice', 'vegan', 'south', 'rasam', 'lunch dinner', 'light ghar_jaisa', 30, '',
    'Rice 75; Tomato 1.5; Tamarind 5; Rasam powder 1; Curry leaves 0.5; Rai 0.25; Haldi 0.125; Hing 0.5; Salt 0.5; Oil 6',
    [['Wash the rice and cook it covered in twice its volume of water. | Rice', 15],
     'Meanwhile, soak the tamarind in hot water for 10 minutes and squeeze out the juice. | Tamarind',
     ['Boil the chopped tomato, tamarind juice, haldi, salt and a little water until the tomato is mushy. | Tomato; Haldi; Salt', 10],
     ['Add the rasam powder and a cup of water for each person, and heat until frothy. | Rasam powder', 4],
     'Heat oil, crackle the rai, add curry leaves and hing, and pour over the rasam. | Oil; Rai; Curry leaves; Hing',
     'Serve the hot rasam with the rice.']);
  dish('bhindi_roti', 'Bhindi and roti', 'vegan', 'north', 'bhindi', 'lunch dinner', 'ghar_jaisa', 40, '',
    'Bhindi 125; Atta 75; Onion 0.5; Jeera 0.25; Haldi 0.125; Dhania powder 0.5; Red chilli powder 0.25; Salt 0.5; Oil 12',
    [['Knead the atta with water into a soft dough and rest it covered. | Atta', 10],
     'Wash the bhindi, dry it fully, then slice it. | Bhindi',
     ['Heat oil, crackle the jeera, then cook sliced onion until soft. | Oil; Jeera; Onion', 4],
     ['Add the bhindi and cook uncovered, stirring now and then, until no longer sticky.', 12],
     ['Stir in the salt and ground masalas and cook. | Salt; Haldi; Dhania powder; Red chilli powder', 3],
     'Roll the dough into thin rotis.',
     'Cook each roti on a hot tawa until both sides have brown spots, then serve.']);
  dish('upma', 'Upma', 'vegan', 'south', 'rava', 'breakfast snack dinner', 'quick light one_pot', 25, '',
    'Rava 60; Onion 0.5; Green peas 20; Green chilli 0.5; Ginger 2; Curry leaves 0.5; Urad dal 4; Lemon 0.25; Rai 0.25; Salt 0.5; Oil 12',
    [['Dry roast the rava on low heat until it smells nutty, then set it aside. | Rava', 5],
     'Heat oil in the same pan, crackle the rai, fry the urad dal until golden, then add curry leaves. | Oil; Rai; Urad dal; Curry leaves',
     ['Add chopped onion, green chilli, ginger and peas, and cook until soft. | Onion; Green chilli; Ginger; Green peas', 5],
     'Add salt and three times as much water as rava, and bring to a boil. | Salt',
     'Pour in the rava slowly, stirring all the time so no lumps form.',
     ['Cover and cook on low heat.', 3],
     'Stir in the lemon juice and serve hot. | Lemon']);

  /* ----- Vegetarian, with dairy ----- */
  dish('curd_rice', 'Curd rice', 'veg', 'south', 'rice', 'lunch dinner', 'quick light ghar_jaisa', 25, '',
    'Rice 60; Curd 150; Green chilli 0.5; Ginger 2; Curry leaves 0.5; Urad dal 4; Rai 0.25; Salt 0.5; Oil 6',
    [['Wash the rice and cook it covered in three times its volume of water until very soft. | Rice', 15],
     ['Mash the rice lightly and let it cool until just warm.', 5],
     'Stir in the curd and salt, adding a little water until soft and loose. | Curd; Salt',
     ['Heat oil and crackle the rai, then fry the urad dal until golden. | Oil; Rai; Urad dal', 1],
     'Add curry leaves, chopped ginger and green chilli, and let them crackle. | Curry leaves; Ginger; Green chilli',
     'Mix the tempering into the curd rice and serve.']);
  dish('palak_paneer_roti', 'Palak paneer and roti', 'veg', 'north', 'paneer', 'lunch dinner', 'restaurant_style', 45, 'mixer',
    'Palak 150; Paneer 100; Atta 75; Onion 0.5; Garlic 3; Ginger 3; Green chilli 0.5; Jeera 0.25; Garam masala 0.25; Salt 0.5; Oil 12',
    [['Knead the atta with water into a soft dough and rest it covered. | Atta', 10],
     ['Boil the washed palak, then cool it in cold water and drain. | Palak', 2],
     'Blend the palak with green chilli and ginger until smooth. | Green chilli; Ginger',
     ['Heat oil, crackle the jeera and fry chopped onion until golden, adding chopped garlic near the end. | Oil; Jeera; Onion; Garlic', 7],
     ['Add the palak puree and salt, and simmer. | Salt', 5],
     ['Add paneer cubes and garam masala, and warm through. | Paneer; Garam masala', 3],
     'Roll the dough and cook each roti on a hot tawa until both sides have brown spots.']);
  dish('paneer_butter_masala', 'Paneer butter masala', 'veg', 'north', 'paneer', 'lunch dinner', 'restaurant_style', 50, 'mixer',
    'Paneer 100; Tomato 1.5; Atta 75; Onion 0.5; Cashews 8; Butter 15; Fresh cream 20; Ginger garlic paste 1; Red chilli powder 0.25; Garam masala 0.25; Kasuri methi 0.5; Salt 0.5',
    [['Knead the atta with water into a soft dough and rest it covered. | Atta', 10],
     ['Simmer chopped tomato, onion and cashews in a little water until soft. | Tomato; Onion; Cashews', 10],
     'Cool the mixture, then blend it completely smooth.',
     ['Melt the butter on low heat and fry the ginger garlic paste and red chilli powder. | Butter; Ginger garlic paste; Red chilli powder', 1],
     ['Add the puree and salt, and cook until thick and glossy. | Salt', 8],
     ['Stir in paneer cubes, cream, garam masala and crushed kasuri methi. | Paneer; Fresh cream; Garam masala; Kasuri methi', 3],
     'Roll the dough and cook each roti on a hot tawa until both sides have brown spots.']);

  /* ----- With egg ----- */
  dish('masala_omelette', 'Masala omelette', 'egg', 'both', 'egg', 'breakfast snack', 'quick', 15, '',
    'Eggs 2; Bread 2; Onion 0.25; Tomato 0.25; Green chilli 0.5; Coriander leaves 1; Haldi 0.125; Salt 0.25; Oil 8',
    ['Beat the eggs with the haldi and salt until frothy. | Eggs; Haldi; Salt',
     'Stir in finely chopped onion, tomato, green chilli and coriander leaves. | Onion; Tomato; Green chilli; Coriander leaves',
     'Pour a two-egg portion into a hot, oiled pan and spread it evenly. | Oil',
     ['Cook on medium heat until the base is golden and the top is nearly set.', 2],
     ['Flip and cook until the egg is fully set. Repeat for each person.', 1],
     'Toast the bread in the same pan and serve together. | Bread']);
  dish('egg_bhurji_roti', 'Egg bhurji and roti', 'egg', 'north', 'egg', 'breakfast lunch dinner', 'ghar_jaisa', 35, '',
    'Eggs 2; Atta 75; Onion 0.5; Tomato 0.5; Green chilli 0.5; Coriander leaves 1; Haldi 0.125; Red chilli powder 0.25; Salt 0.5; Oil 12',
    [['Knead the atta with water into a soft dough and rest it covered. | Atta', 10],
     ['Fry chopped onion and green chilli in hot oil until soft. | Onion; Green chilli; Oil', 5],
     ['Add chopped tomato, haldi, red chilli powder and salt, and cook until soft. Turn off the heat. | Tomato; Haldi; Red chilli powder; Salt', 4],
     'Roll the dough into thin rotis.',
     'Cook each roti on a hot tawa until both sides have brown spots.',
     ['Heat the masala again, break in the eggs and stir until fully set. | Eggs', 3],
     'Top with coriander leaves and serve with the rotis. | Coriander leaves']);
  dish('egg_curry_rice', 'Egg curry and rice', 'egg', 'both', 'egg', 'lunch dinner', 'ghar_jaisa', 45, '',
    'Eggs 2; Rice 75; Onion 0.5; Tomato 1; Ginger garlic paste 1; Haldi 0.125; Red chilli powder 0.25; Dhania powder 0.5; Garam masala 0.25; Salt 0.5; Oil 12',
    [['Boil the eggs, then cool, peel and halve them. | Eggs', 10],
     ['Meanwhile, wash the rice and cook it covered in twice its volume of water. | Rice', 15],
     ['Fry finely chopped onion in hot oil until golden brown. | Onion; Oil', 8],
     ['Add ginger garlic paste, chopped tomato, salt and the ground masalas, and cook until oil separates. | Ginger garlic paste; Tomato; Salt; Haldi; Red chilli powder; Dhania powder; Garam masala', 8],
     ['Add half a cup of hot water for each person and simmer.', 6],
     ['Add the eggs to the gravy and warm through.', 3],
     'Serve hot with the rice.']);

  /* ----- With chicken or fish ----- */
  dish('chicken_curry_rice', 'Chicken curry and rice', 'non_veg', 'both', 'chicken', 'lunch dinner', 'ghar_jaisa cook_once_eat_twice', 60, '',
    'Chicken, curry cut 200; Rice 75; Onion 1; Tomato 1; Ginger garlic paste 1.5; Haldi 0.25; Red chilli powder 0.5; Dhania powder 1; Garam masala 0.5; Salt 0.75; Oil 15',
    [['Fry sliced onion in hot oil until deep golden. | Onion; Oil', 10],
     ['Add ginger garlic paste, chopped tomato, salt and the ground masalas, and cook until oil separates. | Ginger garlic paste; Tomato; Salt; Haldi; Red chilli powder; Dhania powder; Garam masala', 8],
     ['Add the chicken and stir on high heat until no pink shows outside. | Chicken, curry cut', 6],
     ['Add half a cup of hot water for each person, cover and simmer until the chicken is cooked through.', 25],
     ['Meanwhile, wash the rice and cook it covered in twice its volume of water. | Rice', 15],
     'Check that no pink remains near the bone, then serve with the rice.'], 'If the chicken is frozen, thaw it in the fridge tonight.');
  dish('chicken_pulao', 'Chicken pulao', 'non_veg', 'both', 'chicken', 'lunch dinner', 'one_pot', 60, '',
    'Chicken, curry cut 175; Rice 75; Onion 0.5; Curd 30; Green chilli 1; Ginger garlic paste 1; Coriander leaves 1; Whole spices 0.75; Salt 0.75; Oil 12',
    [['Fry the whole spices and sliced onion in hot oil in a heavy pot until deep golden. | Whole spices; Onion; Oil', 10],
     ['Add ginger garlic paste, slit green chilli and the chicken, and stir on high heat. | Ginger garlic paste; Green chilli; Chicken, curry cut', 5],
     ['Lower the heat, stir in the curd and salt, then cover and cook. | Curd; Salt', 12],
     'Add washed rice and just under twice its volume of hot water, and boil. | Rice',
     ['Cover and cook on the lowest heat until the water is gone.', 15],
     ['Rest the pulao covered, off the heat.', 5],
     'Check that no pink remains near the bone, then top with coriander leaves. | Coriander leaves'], 'If the chicken is frozen, thaw it in the fridge tonight.');
  dish('fish_curry_rice', 'Fish curry and rice', 'non_veg', 'south', 'fish', 'lunch dinner', 'ghar_jaisa', 45, '',
    'Fish steaks 150; Rice 75; Coconut milk 100; Onion 0.5; Tomato 0.5; Tamarind 5; Ginger garlic paste 1; Curry leaves 0.5; Rai 0.25; Haldi 0.25; Red chilli powder 0.5; Dhania powder 0.5; Salt 0.5; Oil 12',
    ['Rub the fish with half the haldi and salt, and soak the tamarind in hot water. | Fish steaks; Haldi; Salt; Tamarind',
     ['Wash the rice and cook it covered in twice its volume of water. | Rice', 15],
     ['Heat oil, crackle the rai and curry leaves, then fry chopped onion until golden. | Oil; Rai; Curry leaves; Onion', 7],
     ['Add ginger garlic paste, tomato, red chilli powder, dhania powder and the rest of the haldi and salt. Cook until soft. | Ginger garlic paste; Tomato; Red chilli powder; Dhania powder; Haldi; Salt', 5],
     ['Squeeze in the tamarind juice, add half a cup of water for each person, and simmer.', 5],
     ['Slide in the fish and cook gently until it flakes easily.', 8],
     ['Pour in the coconut milk, warm without boiling, and serve with rice. | Coconut milk', 2]], 'If the fish is frozen, thaw it in the fridge tonight.');
  /* ----- Evening snacks ----- */
  dish('kanda_bhaji', 'Kanda bhaji', 'vegan', 'west', 'besan', 'snack', 'quick restaurant_style', 25, '',
    'Onion 1; Besan 35; Green chilli 0.5; Coriander leaves 1; Red chilli powder 0.25; Haldi 0.125; Salt 0.25; Oil 30',
    ['Slice the onion thinly, rub in the salt and pull the slices apart. | Onion; Salt',
     ['Leave it until the onion lets out its water.', 5],
     'Mix in the besan, chopped green chilli, coriander leaves, haldi and red chilli powder. Add only a spoon of water if it stays dry. | Besan; Green chilli; Coriander leaves; Haldi; Red chilli powder',
     ['Drop small loose clumps into hot oil and fry on medium heat until deep golden, turning once. | Oil', 8],
     'Drain well and serve hot.']);
  dish('masala_corn', 'Masala corn', 'vegan', 'both', 'corn', 'snack', 'quick light one_pot', 15, '',
    'Sweet corn 100; Onion 0.25; Lemon 0.25; Coriander leaves 1; Red chilli powder 0.25; Jeera 0.25; Salt 0.25; Oil 5',
    [['Boil the corn in water until tender, then drain. | Sweet corn', 6],
     'Heat the oil in the same pan and crackle the jeera. | Oil; Jeera',
     ['Toss the corn in it with red chilli powder and salt. | Red chilli powder; Salt', 2],
     'Take it off the heat and mix in chopped onion, lemon juice and coriander leaves. | Onion; Lemon; Coriander leaves']);
  dish('jhal_muri', 'Jhal muri', 'vegan', 'east', 'puffed', 'snack', 'quick light', 10, '',
    'Puffed rice 30; Peanuts 10; Onion 0.25; Tomato 0.5; Potato 0.5; Green chilli 0.5; Lemon 0.25; Coriander leaves 1; Salt 0.125; Oil 5',
    [['Boil the potato in small cubes until soft, then drain and cool. | Potato', 6],
     'Chop the onion, tomato and green chilli finely. | Onion; Tomato; Green chilli',
     'Mix the puffed rice, peanuts, potato and the chopped vegetables with the oil and salt. | Puffed rice; Peanuts; Oil; Salt',
     'Add lemon juice and coriander leaves, toss once and eat at once, while it is crisp. | Lemon; Coriander leaves']);
  dish('sundal', 'Coconut sundal', 'vegan', 'south', 'chana', 'snack', 'light ghar_jaisa', 40, 'cooker',
    'Kabuli chana 40; Grated coconut 2; Curry leaves 0.5; Dried red chilli 1; Rai 0.25; Hing 0.5; Lemon 0.25; Salt 0.25; Oil 5',
    [['Drain the soaked chana and pressure cook in fresh salted water until soft. | Kabuli chana; Salt', 25],
     'Heat the oil and crackle the rai, then add curry leaves, the dried red chilli and hing. | Oil; Rai; Curry leaves; Dried red chilli; Hing',
     ['Add the drained chana and toss until dry.', 3],
     'Turn off the heat and mix in the coconut and lemon juice. | Grated coconut; Lemon'], 'Soak the kabuli chana tonight.');
  dish('aloo_tikki', 'Aloo tikki', 'vegan', 'north', 'potato', 'snack', 'restaurant_style', 40, '',
    'Potato 1.5; Besan 15; Green chilli 0.5; Ginger 3; Coriander leaves 1; Jeera 0.25; Garam masala 0.25; Salt 0.25; Oil 12',
    [['Boil the potatoes until soft, then peel and mash them while warm. | Potato', 20],
     'Mix in the besan, chopped green chilli, grated ginger, coriander leaves, jeera, garam masala and salt. | Besan; Green chilli; Ginger; Coriander leaves; Jeera; Garam masala; Salt',
     'Shape into flat round patties.',
     ['Shallow fry on medium heat until the base is crisp and brown. | Oil', 5],
     ['Turn and fry the other side.', 5]]);
  dish('ghugni', 'Ghugni', 'vegan', 'east', 'peas', 'breakfast snack', 'ghar_jaisa one_pot', 45, 'cooker',
    'Dried white peas 45; Potato 0.5; Onion 0.5; Tomato 0.5; Ginger garlic paste 0.5; Haldi 0.125; Jeera 0.25; Garam masala 0.25; Lemon 0.25; Coriander leaves 1; Salt 0.5; Oil 8',
    [['Drain the soaked peas and pressure cook with haldi, salt and fresh water until soft but whole. | Dried white peas; Haldi; Salt', 20],
     ['Heat the oil, crackle the jeera, and fry chopped onion and small potato cubes until golden. | Oil; Jeera; Onion; Potato', 8],
     ['Add ginger garlic paste and tomato and cook until soft. | Ginger garlic paste; Tomato', 5],
     ['Pour in the peas with their water and simmer until thick. | Garam masala', 8],
     'Top with lemon juice and coriander leaves. | Lemon; Coriander leaves'], 'Soak the dried white peas tonight.');

  /* ----- West India ----- */
  dish('pav_bhaji', 'Pav bhaji', 'veg', 'west', 'bhaji', 'snack dinner', 'restaurant_style', 45, 'cooker',
    'Potato 1; Cauliflower 60; Green peas 30; Onion 0.5; Tomato 1.5; Ginger garlic paste 1; Pav bhaji masala 1; Red chilli powder 0.25; Butter 15; Pav 2; Lemon 0.25; Coriander leaves 1; Salt 0.5',
    [['Pressure cook the potato, cauliflower and peas with a little water until very soft. | Potato; Cauliflower; Green peas', 12],
     ['Melt half the butter and fry chopped onion until soft. | Butter; Onion', 5],
     ['Add ginger garlic paste, chopped tomato, pav bhaji masala, red chilli powder and salt, and cook until pulpy. | Ginger garlic paste; Tomato; Pav bhaji masala; Red chilli powder; Salt', 8],
     ['Add the vegetables, mash everything together and simmer with a splash of water.', 8],
     ['Split the pav and toast them on a hot tawa with the rest of the butter. | Pav; Butter', 2],
     'Finish the bhaji with lemon juice and coriander leaves, and serve with the pav. | Lemon; Coriander leaves']);
  dish('varan_bhaat', 'Varan bhaat', 'vegan', 'west', 'dal', 'lunch dinner', 'ghar_jaisa light', 35, 'cooker',
    'Toor dal 50; Rice 75; Tomato 0.5; Green chilli 0.5; Curry leaves 0.5; Rai 0.25; Jeera 0.25; Hing 0.5; Haldi 0.125; Jaggery 0.5; Lemon 0.25; Salt 0.5; Oil 8',
    [['Pressure cook the washed toor dal with haldi and three times its volume of water until soft. | Toor dal; Haldi', 15],
     ['Meanwhile, wash the rice and cook it covered in twice its volume of water. | Rice', 15],
     'Heat the oil and crackle the rai and jeera, then add hing, curry leaves and slit green chilli. | Oil; Rai; Jeera; Hing; Curry leaves; Green chilli',
     ['Add chopped tomato and cook until soft. | Tomato', 3],
     ['Whisk in the dal, jaggery and salt with some hot water, and simmer. | Jaggery; Salt', 6],
     'Serve over the rice with a squeeze of lemon. | Lemon']);
  dish('methi_thepla', 'Methi thepla and curd', 'veg', 'west', 'thepla', 'breakfast lunch', 'light ghar_jaisa', 35, '',
    'Atta 70; Besan 10; Methi leaves 4; Curd 80; Ginger 3; Green chilli 0.5; Haldi 0.125; Red chilli powder 0.25; Salt 0.5; Oil 10',
    ['Mix the atta, besan, chopped methi leaves, grated ginger, chopped green chilli, haldi, red chilli powder and salt. | Atta; Besan; Methi leaves; Ginger; Green chilli; Haldi; Red chilli powder; Salt',
     'Add two spoons of the curd and enough water to make a soft dough. | Curd',
     ['Cover the dough and rest it.', 10],
     'Roll into thin rounds, dusting with a little atta.',
     ['Cook each one on a hot tawa with a little oil until brown spots show on both sides. | Oil', 10],
     'Serve warm with the rest of the curd. | Curd']);
  dish('dal_dhokli', 'Dal dhokli', 'vegan', 'west', 'dal', 'lunch dinner', 'one_pot ghar_jaisa', 50, 'cooker',
    'Toor dal 45; Atta 50; Peanuts 8; Tomato 0.5; Green chilli 0.5; Curry leaves 0.5; Rai 0.25; Hing 0.5; Haldi 0.25; Red chilli powder 0.25; Jaggery 1; Lemon 0.25; Coriander leaves 1; Salt 0.5; Oil 10',
    [['Pressure cook the washed toor dal with half the haldi and plenty of water until soft, then whisk it thin. | Toor dal; Haldi', 15],
     'Knead the atta with the rest of the haldi, half the salt, a little oil and water into a firm dough. | Atta; Haldi; Salt; Oil',
     'Roll it thin and cut it into diamonds.',
     'Heat the rest of the oil in a pot and crackle the rai, then add hing, curry leaves, green chilli, peanuts and tomato. | Oil; Rai; Hing; Curry leaves; Green chilli; Peanuts; Tomato',
     ['Pour in the dal with red chilli powder, jaggery and the rest of the salt, and bring it to a boil. | Red chilli powder; Jaggery; Salt', 5],
     ['Drop in the diamonds one by one and simmer, stirring gently, until they are cooked through.', 12],
     'Finish with lemon juice and coriander leaves. | Lemon; Coriander leaves']);
  dish('chicken_kolhapuri', 'Chicken kolhapuri and rice', 'non_veg', 'west', 'chicken', 'lunch dinner', 'restaurant_style', 55, 'mixer',
    'Chicken, curry cut 175; Rice 75; Onion 1; Tomato 0.5; Grated coconut 2; Dried red chilli 2; Ginger garlic paste 1; Whole spices 0.5; Dhania powder 0.5; Haldi 0.125; Coriander leaves 1; Salt 0.75; Oil 15',
    [['Roast the whole spices, dried red chilli and coconut in a dry pan until brown. | Whole spices; Dried red chilli; Grated coconut', 4],
     'Grind them with a little water into a smooth paste.',
     ['Fry chopped onion in the oil until deep brown. | Onion; Oil', 10],
     ['Add ginger garlic paste, tomato, dhania powder and haldi, then the ground paste, and cook until oil separates. | Ginger garlic paste; Tomato; Dhania powder; Haldi', 7],
     ['Add the chicken and salt with half a cup of hot water for each person, cover and simmer. | Chicken, curry cut; Salt', 25],
     ['Meanwhile, wash the rice and cook it covered in twice its volume of water. | Rice', 15],
     'Check that no pink remains near the bone, then top with coriander leaves and serve with the rice. | Coriander leaves'], 'If the chicken is frozen, thaw it in the fridge tonight.');

  /* ----- East India ----- */
  dish('khichuri', 'Bengali khichuri', 'vegan', 'east', 'moong', 'lunch dinner', 'one_pot ghar_jaisa', 45, '',
    'Moong dal 45; Rice 50; Potato 0.5; Cauliflower 50; Green peas 25; Tomato 0.5; Ginger 5; Green chilli 1; Whole spices 0.5; Jeera 0.25; Haldi 0.25; Salt 0.75; Oil 10',
    [['Roast the moong dal in a dry pot until it smells nutty, then wash it with the rice. | Moong dal; Rice', 5],
     ['Heat the oil, add the whole spices and jeera, then fry potato and cauliflower pieces until golden. | Oil; Whole spices; Jeera; Potato; Cauliflower', 7],
     ['Add grated ginger, tomato and haldi and cook until soft. | Ginger; Tomato; Haldi', 4],
     'Add the dal and rice, peas, slit green chilli, salt and five times their volume of hot water. | Green peas; Green chilli; Salt',
     ['Cover and simmer, stirring now and then, until everything is soft.', 25]]);
  dish('alur_dom_roti', 'Alur dom and roti', 'vegan', 'east', 'potato', 'breakfast lunch dinner', 'ghar_jaisa', 45, '',
    'Potato 2; Atta 60; Onion 0.5; Tomato 1; Ginger 5; Green chilli 0.5; Jeera 0.25; Haldi 0.125; Red chilli powder 0.25; Garam masala 0.25; Salt 0.5; Oil 15',
    [['Boil the potatoes until just tender, then peel them. | Potato', 15],
     ['Meanwhile, knead the atta with water into a soft dough and rest it. | Atta', 10],
     ['Fry the potatoes in the oil until golden, then lift them out. | Oil', 6],
     ['In the same oil crackle the jeera, then cook onion, ginger, tomato, haldi, red chilli powder and salt until pulpy. | Jeera; Onion; Ginger; Tomato; Haldi; Red chilli powder; Salt', 8],
     ['Add the potatoes, slit green chilli and a cup of water for each person, and simmer until thick. | Green chilli; Garam masala', 8],
     ['Roll the dough into rotis and cook them on a hot tawa.', 10]]);
  dish('dalma_rice', 'Dalma and rice', 'vegan', 'east', 'dal', 'lunch dinner', 'light ghar_jaisa', 45, 'cooker',
    'Toor dal 45; Rice 75; Pumpkin 60; Brinjal 40; Potato 0.5; Grated coconut 1; Ginger 5; Jeera 0.5; Dried red chilli 1; Haldi 0.125; Hing 0.5; Salt 0.5; Oil 8',
    [['Pressure cook the washed toor dal with the pumpkin, potato, haldi, salt and three times its volume of water. | Toor dal; Pumpkin; Potato; Haldi; Salt', 12],
     ['Meanwhile, wash the rice and cook it covered in twice its volume of water. | Rice', 15],
     ['Open the cooker once the pressure drops, add brinjal pieces and grated ginger, and simmer until soft. | Brinjal; Ginger', 8],
     'Heat the oil and crackle the jeera with the dried red chilli and hing, then pour it over. | Oil; Jeera; Dried red chilli; Hing',
     'Top with coconut and serve with the rice. | Grated coconut']);
  dish('egg_jhol_rice', 'Egg jhol and rice', 'egg', 'east', 'egg', 'lunch dinner', 'ghar_jaisa', 40, '',
    'Eggs 2; Rice 75; Potato 1; Onion 0.5; Tomato 0.5; Ginger garlic paste 1; Jeera 0.25; Haldi 0.25; Red chilli powder 0.25; Garam masala 0.25; Salt 0.5; Oil 12',
    [['Boil the eggs, cool them in water and peel them. | Eggs', 10],
     ['Meanwhile, wash the rice and cook it covered in twice its volume of water. | Rice', 15],
     ['Rub the eggs with half the haldi and fry them lightly in the oil with potato wedges, then lift both out. | Haldi; Oil; Potato', 6],
     ['Crackle the jeera, fry the onion golden, then add ginger garlic paste, tomato, red chilli powder, salt and the rest of the haldi. | Jeera; Onion; Ginger garlic paste; Tomato; Red chilli powder; Salt; Haldi', 8],
     ['Return the potatoes with a cup of water for each person and simmer until tender.', 10],
     ['Add the eggs and garam masala and simmer. | Garam masala', 3]]);
  dish('macher_jhol_rice', 'Macher jhol and rice', 'non_veg', 'east', 'fish', 'lunch dinner', 'light ghar_jaisa', 40, '',
    'Fish steaks 150; Rice 75; Potato 0.5; Tomato 0.5; Ginger 5; Green chilli 1; Jeera 0.25; Haldi 0.25; Red chilli powder 0.25; Dhania powder 0.5; Coriander leaves 1; Salt 0.5; Oil 15',
    ['Rub the fish with half the haldi and salt. | Fish steaks; Haldi; Salt',
     ['Wash the rice and cook it covered in twice its volume of water. | Rice', 15],
     ['Fry the fish in the oil until lightly golden on both sides, then lift it out. | Oil', 5],
     ['Fry potato wedges in the same oil, then add jeera, grated ginger, tomato, dhania powder, red chilli powder and the rest of the haldi and salt. | Potato; Jeera; Ginger; Tomato; Dhania powder; Red chilli powder; Haldi; Salt', 6],
     ['Add a cup and a half of water for each person and simmer until the potatoes are tender.', 10],
     ['Slide in the fish with slit green chilli and simmer until it flakes easily. | Green chilli', 6],
     'Top with coriander leaves and serve with the rice. | Coriander leaves'], 'If the fish is frozen, thaw it in the fridge tonight.');
  return all;
})();

/* ---------- Words people use for foods they don't like ----------
   Each line is one food. A typed or picked word matches a dish when both mention the same food. */
const FOOD_WORDS = [
  'brinjal|baingan|baigan|eggplant|aubergine|vangi|kathirikai|बैंगन', 'karela|bitter gourd|bitter melon|pavakkai|करेला', 'lauki|bottle gourd|doodhi|dudhi|ghiya|sorakaya|लौकी',
  'tinda|apple gourd', 'turai|tori|ridge gourd|beerakaya', 'kaddu|pumpkin|कद्दू', 'mushroom|khumb|मशरूम', 'beetroot|chukandar', 'mooli|radish|मूली', 'cabbage|patta gobi|band gobi',
  'capsicum|shimla mirch|bell pepper', 'soya|soya chunks|soybean', 'tofu',
  'coriander leaves|coriander leaf|fresh coriander|dhania leaves|dhania patta|hara dhania|cilantro|kothmir|kothamalli|हरा धनिया', 'coriander powder|dhania powder|dhaniya powder|coriander seeds',
  'bhindi|okra|lady finger|ladies finger|ladyfinger|vendakkai|भिंडी', 'onion|pyaz|pyaaz|kanda|shallot|sambar onion|प्याज', 'garlic|lahsun|lehsun|lasun|लहसुन', 'ginger|adrak|अदरक',
  'curd|dahi|yogurt|yoghurt|दही', 'paneer|cottage cheese|पनीर', 'butter|makhan', 'cream|malai',
  'tomato|tamatar|टमाटर', 'potato|aloo|alu|आलू', 'cauliflower|gobi|gobhi|phool gobi|फूलगोभी|गोभी', 'carrot|gajar|गाजर', 'french beans|beans|green beans', 'peas|matar|mutter|green peas|मटर',
  'palak|spinach|पालक', 'lemon|nimbu|lime|नींबू', 'curry leaves|curry leaf|kadi patta|curry patta', 'green chilli|green chili|hari mirch', 'red chilli|red chilli powder|dried red chilli|lal mirch|red chili',
  'rajma|kidney beans|राजमा', 'chana|kabuli chana|chole|chickpea|chickpeas|chana masala|छोले', 'toor dal|tur dal|arhar|arhar dal|tuvar dal', 'moong dal|moong|mung', 'urad dal|urad', 'chana dal',
  'besan|gram flour', 'poha|flattened rice|aval|chivda', 'rava|suji|sooji|semolina|rawa', 'rice|chawal|चावल', 'atta|wheat|gehu|wheat flour', 'idli dosa batter|batter', 'bread|pav',
  'corn|sweet corn|makka|bhutta', 'puffed rice|murmura|muri|kurmura', 'jaggery|gud|gur', 'peanuts|peanut|moongphali|mungfali|groundnut|groundnuts|मूंगफली', 'cashews|cashew|kaju|काजू', 'coconut|coconut milk|nariyal|नारियल', 'tamarind|imli|इमली',
  'jeera|cumin', 'rai|mustard|mustard seeds|sarson', 'haldi|turmeric', 'hing|asafoetida|heeng', 'methi|kasuri methi|fenugreek|मेथी', 'garam masala', 'oil|tel',
  'eggs|egg|anda|ande|अंडा', 'chicken|murgh|murga|चिकन', 'fish|machli|machhli|meen|मछली'].map(l => l.split('|'));
/* Wider words that stand for several foods */
const FOOD_WIDE = { 'coriander': ['coriander leaves', 'dhania powder'], 'dhania': ['coriander leaves', 'dhania powder'], 'dhaniya': ['coriander leaves', 'dhania powder'], 'धनिया': ['coriander leaves', 'dhania powder'],
  'chilli': ['green chilli', 'red chilli'], 'chili': ['green chilli', 'red chilli'], 'chillies': ['green chilli', 'red chilli'], 'mirch': ['green chilli', 'red chilli'], 'mirchi': ['green chilli', 'red chilli'],
  'dal': ['toor dal', 'moong dal', 'urad dal', 'chana dal'], 'daal': ['toor dal', 'moong dal', 'urad dal', 'chana dal'], 'lentils': ['toor dal', 'moong dal', 'urad dal', 'chana dal'],
  'dairy': ['curd', 'paneer', 'butter', 'cream'], 'milk': ['curd', 'paneer', 'butter', 'cream'], 'meat': ['chicken', 'fish'], 'non veg': ['chicken', 'fish', 'egg'], 'seafood': ['fish'],
  'nuts': ['peanuts', 'cashews'], 'idli': ['batter'], 'dosa': ['batter'], 'roti': ['atta'], 'chapati': ['atta'], 'gourd': ['karela', 'lauki', 'tinda', 'turai'] };

/* ---------- The planner ---------- */
const Plan = (() => {
  const IDS = Object.keys(DISHES), MEALS = ['breakfast', 'lunch', 'snack', 'dinner'], RANK = { vegan: 0, veg: 1, egg: 2, non_veg: 3 };
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o || {}, k);
  const list = v => Array.isArray(v) ? v : [];
  const people = a => Math.max(1, parseInt(a.q3, 10) || 1);

  /* ----- Dislikes ----- */
  const words = s => String(s).toLowerCase().normalize('NFC').replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();
  const PHRASES = [
    ...FOOD_WORDS.flatMap((l, i) => l.map(w => [words(w), [i]])),
    ...Object.entries(FOOD_WIDE).map(([w, to]) => [words(w), to.map(t => FOOD_WORDS.findIndex(l => l.includes(t)))])
  ].sort((x, y) => y[0].length - x[0].length);
  const forms = w => [w, w + 's', w + 'es', w.replace(/s$/, '')];
  /* Longest names first, and each word is used once, so "coriander leaves" never also means coriander powder. */
  const foodsIn = text => {
    let t = ' ' + words(text) + ' '; const found = new Set();
    PHRASES.forEach(([w, ids]) => forms(w).forEach(f => { if (f.length > 1 && t.includes(' ' + f + ' ')) { ids.forEach(i => found.add(i)); t = t.split(' ' + f + ' ').join(' | '); } }));
    return { found, rest: t.split(' ').filter(w => w.length > 2 && w !== '|') };
  };
  const near = (a, b) => {                                   /* one letter wrong, missing or extra */
    if (Math.abs(a.length - b.length) > 1 || a === b) return a === b;
    let i = 0; while (i < a.length && a[i] === b[i]) i++;
    return a.slice(i + 1) === b.slice(i + 1) || a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i);
  };
  /* A misspelt food: one letter out from the name of exactly one food ("Garlc") */
  const typo = w => { if (w.length < 5) return []; const hit = PHRASES.filter(([p]) => p.length > 4 && near(w, p)).map(x => x[1]); return new Set(hit.map(x => x.join())).size === 1 ? hit[0] : []; };
  const PLAIN = new Set('and the too much any all with not raw fresh leaves leaf food items item powder no dont like hate paste whole spices spicy dried green red curry cut steaks masala veg dish dishes sabzi sabji'.split(' '));
  const inDish = Object.fromEntries(IDS.map(id => {
    const names = [DISHES[id].name, ...DISHES[id].ingredients.map(i => i.item)], foods = new Set(), own = new Set();
    names.forEach(n => { foodsIn(n).found.forEach(f => foods.add(f)); words(n).split(' ').forEach(w => own.add(w)); });
    return [id, { foods, own }];
  }));
  const disliked = q9 => {
    const out = new Set();
    list(q9).forEach(d => {
      const { found, rest } = foodsIn(d), odd = rest.filter(w => !PLAIN.has(w));
      if (!found.size) odd.forEach(w => typo(w).forEach(i => found.add(i)));
      IDS.forEach(id => { const x = inDish[id]; if ([...found].some(f => x.foods.has(f)) || odd.some(w => forms(w).some(f => x.own.has(f)))) out.add(id); });
    });
    return out;
  };

  /* Typed dislikes that match no food we know and nothing in our dishes, so the app can say so instead of nodding */
  const unknown = q9 => list(q9).filter(d => { const { found, rest } = foodsIn(d), odd = rest.filter(w => !PLAIN.has(w)); return !found.size && !odd.some(w => typo(w).length || IDS.some(id => forms(w).some(f => inDish[id].own.has(f)))); });

  /* The food name we think a typed word stands for ("garlc" -> "Garlic"), or '' when it is a food we know, or nothing is close. */
  const steps = (a, b) => {                                  /* letters wrong, missing, extra or swapped round */
    const d = [...Array(a.length + 1)].map((_, i) => [i]); for (let j = 1; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) { d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1); }
    return d[a.length][b.length];
  };
  const NOTFOOD = new Set(['oats', 'ragi', 'milk', 'ghee', 'kiwi', 'mango', 'mutton', 'prawn', 'prawns', 'beans', 'honey', 'cheese', 'coffee', 'tea', 'pasta', 'maggi', 'maida', 'sugar']);   /* real words that only look like a slip */
  const closest = text => {
    const { found, rest } = foodsIn(text), odd = rest.filter(w => !PLAIN.has(w) && !NOTFOOD.has(w) && !IDS.some(id => forms(w).some(f => inDish[id].own.has(f)))); if (found.size) return '';
    for (const w of [words(text), ...odd]) { if (w.length < 4 || !odd.length) continue;
      const hit = PHRASES.map(([p, ids]) => [p.length < 4 ? 9 : steps(w, p), p, ids.join()]).filter(x => x[0] <= (w.length > 6 ? 2 : 1)).sort((x, y) => x[0] - y[0]);
      if (hit.length && new Set(hit.filter(x => x[0] === hit[0][0]).map(x => x[2])).size === 1) return cap(hit[0][1]); }
    return '';
  };

  /* ----- What the budget does -----
     Our own judgement, not a price claim: it only decides which dishes come first and never leaves one out.
     Rupees for one person's meal, up to 75: dal, beans, vegetables and eggs come before paneer, chicken and fish. Above 180: the other way round.
     A breakfast or a snack counts as half a meal, and a short week counts as ten meals, because the packets of dal, oil and masala cost the same. */
  const LOW = 75, HIGH = 180;
  const budgetLevel = a => {
    a = a || {}; const days = sortDays(a.q5).length, meals = list(a.q4).reduce((n, m) => n + (m === 'breakfast' || m === 'snack' ? .5 : 1), 0) * days, money = Number(a.q15);
    if (!(money > 0) || !meals) return 'mid';
    const each = money / people({ q3: a.budgetFor || a.q3 }) / Math.max(10, meals);          /* judged by the number of people the budget was chosen for */
    return each <= LOW ? 'low' : each > HIGH ? 'high' : 'mid';
  };
  /* What a dish usually costs beside the others: 2 paneer, chicken and fish; 1 ready batter and bought vegetables; 0 dal, beans, rice and eggs */
  const COSTS = { bhaji: 1, paneer: 2, chicken: 2, fish: 2, dosa: 1, gobi: 1, bhindi: 1, pulao: 1 };
  const LEAN = { low: [2, 0, -14], mid: [0, 0, 0], high: [-2, 2, 11] };

  /* ----- What the answers allow ----- */
  const held = a => { const v = (a || {}).q8 || {}; return list(v.items).some(x => x !== 'none') || !!String(v.otherText || '').trim(); };
  const vegDays = a => ['egg', 'non_veg'].includes(a.q6) && a.q7 && !a.q7.none ? list(a.q7.days) : [];
  let seen = {};
  const memo = (key, make) => { if (has(seen, key)) return seen[key]; if (Object.keys(seen).length > 40) seen = {}; return seen[key] = make(); };
  const ctx = a => memo('c' + JSON.stringify([a.q1, a.q6, a.q7, a.q9, a.q10, a.q11, a.q12, budgetLevel(a)]), () => {
    const no = disliked(a.q9), rank = has(RANK, a.q6) ? RANK[a.q6] : 0, veg = vegDays(a), kit = a.q12 === undefined ? null : list(a.q12), vibes = list(a.q11), goals = list(a.q1);
    const base = IDS.filter(id => RANK[DISHES[id].diet] <= rank && !no.has(id) && (!kit || DISHES[id].equip.every(e => kit.includes(e))));
    return { base, veg, vibes, goals, regions: regionsOf(a), even: allIndia(a) ? REGIONS : regionsOf(a), known: new Set(picksOf(a).flatMap(x => KITCHENS[x][1].split(' '))), diet: a.q6, budget: budgetLevel(a) };
  });
  /* ----- Question 10: which kitchens the dishes lean towards -----
     A state leans the week to its region, and a little more to the dishes it is known for. Kitchens from outside India are kept
     as an answer, but there are no recipes for them yet, so they never move the plan. */
  const KITCHENS = { karnataka: ['south', 'masala_dosa idli_sambar upma lemon_rice curd_rice'], tamil: ['south', 'idli_sambar sambar_rice tomato_rasam_rice curd_rice sundal'],
    andhra: ['south', 'lemon_rice tomato_rasam_rice upma masala_dosa'], kerala: ['south', 'fish_curry_rice sambar_rice sundal'],
    north: ['north', 'aloo_gobi_roti bhindi_roti aloo_tikki egg_bhurji_roti'], punjabi: ['north', 'rajma_chawal chana_masala_roti paneer_butter_masala palak_paneer_roti'],
    maharashtra: ['west', 'pav_bhaji varan_bhaat kanda_bhaji chicken_kolhapuri'], gujarati: ['west', 'methi_thepla dal_dhokli'],
    bengali: ['east', 'macher_jhol_rice khichuri dalma_rice alur_dom_roti egg_jhol_rice ghugni jhal_muri'] };
  const REGIONS = ['south', 'north', 'west', 'east'], picksOf = a => list((a || {}).q10).filter(x => has(KITCHENS, x)), allIndia = a => list((a || {}).q10).includes('mix');
  const regionsOf = a => allIndia(a) ? [] : REGIONS.filter(r => picksOf(a).some(x => KITCHENS[x][0] === r));       /* [] when no region leads */
  const soaks = id => /^Soak/.test(DISHES[id].prep || ''), batter = id => /batter/.test(DISHES[id].prep || '');      /* needs the night before; needs ready batter */
  const startOf = st => { const f = /^\d{4}-\d\d-\d\d$/.test((st || {}).weekFrom || '') ? new Date(st.weekFrom + 'T12:00Z') : null; return f ? (f.getUTCDay() + 6) % 7 : -1; };   /* 0 Monday, -1 not started */
  const place = (day, start) => (DAYS.indexOf(day) - Math.max(0, start) + 7) % 7;       /* where a day falls in the week as it runs */
  const fits = (c, id, meal, day) => c.base.includes(id) && DISHES[id].meals.includes(meal) && (!c.veg.includes(day) || RANK[DISHES[id].diet] <= 1);
  const pool = (c, meal, day) => c.base.filter(id => fits(c, id, meal, day));

  /* ----- How well a dish suits these answers ----- */
  const spin = s => { let h = 2166136261; for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return ((h ^ h >>> 13) >>> 0) % 1000 / 1000; };
  const score = (c, id, meal, day) => {
    const d = DISHES[id]; let n = 3 * spin(id + day + meal);
    n += c.regions.length ? (c.regions.includes(d.region) ? 24 : d.region === 'both' ? 9 : 0) : 6;
    if (c.known.has(id)) n += 5;
    n += 7 * c.vibes.filter(v => d.vibes.includes(v)).length;
    if (c.diet === 'non_veg') n += { non_veg: 6, egg: 3 }[d.diet] || 0; else if (c.diet === 'egg' && d.diet === 'egg') n += 5;
    if (c.goals.includes('save_time') && d.time <= 25) n += 3;
    if (c.goals.includes('eat_healthier') && d.vibes.includes('light')) n += 2;
    if (c.goals.includes('save_money') && ['paneer', 'fish'].includes(d.main)) n -= 2;
    n += LEAN[c.budget][COSTS[d.main] || 0];
    if (meal === 'dinner' && d.meals.includes('breakfast') || meal === 'lunch' && d.meals.includes('breakfast')) n -= 5;   /* a full meal first */
    if ((meal === 'breakfast' || meal === 'snack') && d.time > 30 && !['Sat', 'Sun'].includes(day)) n -= 3;
    if (d.time > 45 && !['Sat', 'Sun'].includes(day)) n -= 2;
    if (c.vibes.includes('quick') && d.time > 25) n -= (d.time - 25) * (c.vibes.length === 1 ? .8 : .35);    /* someone who asked for quick */
    return n;
  };

  /* ----- The week before the person changes anything ----- */
  const slotsOf = (a, start = -1) => sortDays(a.q5).flatMap(day => MEALS.filter(m => list(a.q4).includes(m)).map(meal => ({ slot: day + '-' + meal, day, meal, at: place(day, start) }))).sort((x, y) => x.at - y.at || MEALS.indexOf(x.meal) - MEALS.indexOf(y.meal));
  /* The first meal that is due: the first of the week that was not already over when the week began. Null before a week starts. */
  const leadOf = (a, st) => { const start = startOf(st), auto = (st || {}).auto || {}; return start < 0 ? null : slotsOf(a, start).find(s => !auto[s.slot]) || null; };
  const usual = (a, start = -1, lead = null) => memo('w' + start + (lead ? lead.slot : '') + JSON.stringify([a.q1, a.q4, a.q5, a.q6, a.q7, a.q9, a.q10, a.q11, a.q12, budgetLevel(a)]), () => {
    const c = ctx(a), S = slotsOf(a, start), N = S.length, first = s => !!lead && s.at === lead.at, need = lead ? S.filter(s => first(s) && MEALS.indexOf(s.meal) >= MEALS.indexOf(lead.meal)).length : 0;
    /* The first day can always be cooked: nothing to soak, and no ready batter unless little else fits. The very first dish takes 30 minutes or less if any does, and over 45 only when nothing else is left. */
    const can = S.map(s => {
      const all = pool(c, s.meal, s.day); if (!first(s)) return all;
      const dry = all.filter(id => !soaks(id)), easy = dry.filter(id => !batter(id)), l = easy.length >= need ? easy : dry; if (s.slot !== lead.slot) return l;
      return [30, 45, 999].map(t => l.filter(id => DISHES[id].time <= t)).find(x => x.length) || l;
    });
    const pts = S.map((s, i) => Object.fromEntries(can[i].map(id => [id, score(c, id, s.meal, s.day) - (first(s) ? Math.max(0, DISHES[id].time - 35) * .5 : 0)])));   /* an easy first day */
    can.forEach((l, i) => l.sort((x, y) => pts[i][y] - pts[i][x]));
    const own = c.diet === 'non_veg' || c.diet === 'egg' ? c.diet : '';
    const ownPossible = own && can.some(l => l.some(id => DISHES[id].diet === own));
    /* Lower is better. Rules first (empty slots, repeats, vibes, same main two days running), then taste. */
    const cost = (P, pair) => {
      let n = 0, mine = !ownPossible; const count = {}, vib = new Set(), from = Object.fromEntries(c.even.map(r => [r, 0]));
      for (let i = 0; i < N; i++) {
        const id = P[i]; if (!id) { n += 1e6; continue; }
        const d = DISHES[id], second = pair.some(p => p[1] === i);
        n -= pts[i][id] || 0; if (!second) { const k = count[id] = (count[id] || 0) + 1; n += 1e4 * (k - 1); }
        for (let v = 0; v < c.vibes.length; v++) if (d.vibes.includes(c.vibes[v])) vib.add(c.vibes[v]);
        if (d.region in from) from[d.region]++;
        if (d.diet === own) mine = true;
        for (let j = i - 1; j >= 0 && S[i].at - S[j].at <= 1; j--) {
          const e = P[j]; if (!e) continue;
          if (S[i].at === S[j].at) { if (e === id) n += 1e7; else if (DISHES[e].main === d.main) n += 200; }
          else if (DISHES[e].main === d.main && !pair.some(p => p[0] === j && p[1] === i)) n += e === id ? 1800 : 300;
        }
      }
      n += 3000 * c.vibes.filter(v => !vib.has(v)).length + (mine ? 0 : 150);
      const each = Object.values(from); return each.length > 1 ? n + 4 * (Math.max(...each) - Math.min(...each)) : n;       /* a bit of every region picked */
    };
    const solve = pair => {
      const P = Array(N).fill(null), locked = new Set(pair.flatMap(p => [p[0], p[1]])), owner = {};
      pair.forEach(([i, j, id]) => { P[i] = P[j] = id; owner[id] = -1; });
      /* Give as many slots as possible a dish of their own */
      const seat = (i, tried) => can[i].some(id => {
        if (tried.has(id) || owner[id] === -1) return false; tried.add(id);
        if (owner[id] === undefined || seat(owner[id], tried)) { owner[id] = i; P[i] = id; return true; } return false; });
      S.map((_, i) => i).filter(i => !locked.has(i)).sort((x, y) => can[x].length - can[y].length || x - y).forEach(i => seat(i, new Set()));
      let best = cost(P, pair);
      const tryIt = (Q) => { const n = cost(Q, pair); if (n < best - 1e-6) { best = n; Q.forEach((v, i) => P[i] = v); return true; } return false; };
      const put = (o) => { const Q = P.slice(); Object.keys(o).forEach(i => Q[i] = o[i]); return Q; };
      for (let round = 0, moved = true; moved && round < 30; round++) {
        moved = false;
        for (let i = 0; i < N; i++) if (!locked.has(i)) for (const id of can[i]) if (id !== P[i] && tryIt(put({ [i]: id }))) moved = true;
        for (let i = 0; i < N; i++) if (!locked.has(i)) for (let j = i + 1; j < N; j++)
          if (!locked.has(j) && P[i] !== P[j] && (!P[j] || can[i].includes(P[j])) && (!P[i] || can[j].includes(P[i])) && tryIt(put({ [i]: P[j], [j]: P[i] }))) moved = true;
        /* An empty slot may take a dish from the same day if that slot can eat something else */
        for (let i = 0; i < N; i++) if (!P[i]) for (const id of can[i]) for (let j = 0; j < N; j++)
          if (P[j] === id && !locked.has(j) && S[j].at === S[i].at) for (const e of can[j]) if (e !== id && tryIt(put({ [i]: id, [j]: e }))) moved = true;
        /* In a short week, covering every vibe can need two meals to change together */
        if (!moved && N <= 8) for (const v of c.vibes) for (let i = 0; i < N; i++) {
          if (locked.has(i) || P.some(id => id && DISHES[id].vibes.includes(v))) continue;
          for (const id of can[i]) if (DISHES[id].vibes.includes(v)) for (let j = 0; j < N; j++) if (j !== i && !locked.has(j)) for (const e of can[j]) if (tryIt(put({ [i]: id, [j]: e }))) moved = true;
        }
      }
      return { P, pair, n: best };
    };
    let win = solve([]);
    /* Cook once, eat twice: a big batch at dinner, again at lunch the very next day. */
    if (c.vibes.includes('cook_once_eat_twice')) {
      const spots = [];
      S.forEach((s, i) => { if (s.meal === 'dinner') S.forEach((t, j) => { if (t.meal === 'lunch' && t.at === s.at + 1) spots.push([i, j]); }); });
      const chosen = [], want = sortDays(a.q5).length >= 5 ? 2 : 1;
      for (const [i, j] of spots) {
        if (chosen.length === want) break;
        if (chosen.some(p => S[i].at - S[p[0]].at < 3)) continue;
        const id = can[i].filter(x => can[j].includes(x) && DISHES[x].vibes.includes('cook_once_eat_twice') && !chosen.some(p => DISHES[p[2]].main === DISHES[x].main))
          .sort((x, y) => pts[i][y] + pts[j][y] - pts[i][x] - pts[j][x])[0];
        if (!id) continue;
        const t = solve([...chosen, [i, j, id]]);
        if (t.P.filter(x => !x).length <= win.P.filter(x => !x).length) { chosen.push([i, j, id]); win = t; }
      }
    }
    return S.map((s, i) => ({ ...s, dish: win.P[i], big: win.pair.some(p => p[0] === i), again: win.pair.some(p => p[1] === i) ? S[win.pair.find(p => p[1] === i)[0]].slot : '' }));
  });

  /* ----- The week as it stands: cooked, dropped, kept, moved, swapped and skipped on top. Untouched meals stay where they were.
     st.cookedAs[slot]: what was really cooked. That is a record, so no later answer changes it.
     st.pairs { second: first }: which meals are second servings, when the week was saved with its own dishes; otherwise the usual week says.
     st.batch { first: second or '' }: written when a dish is cooked: the meal its double portion is for, or '' when no double was made. ----- */
  const week = (a, st) => {
    const c = ctx(a), dropped = list(st.dropped), kept = list(st.kept).filter(id => has(DISHES, id) && !dropped.includes(id)), wants = st.swaps || {}, cooked = st.cooked || {}, as = st.cookedAs || {}, batch = st.batch || {}, start = startOf(st), lead = leadOf(a, st);
    const W = usual(a, start, lead).map(m => ({ ...m, was: m.dish, home: m.day }));
    /* A meal already cooked stays on the week, even when its day or meal is no longer planned */
    Object.keys(cooked).forEach(slot => { const [day, meal] = slot.split('-'); if (cooked[slot] && has(as, slot) && DAYS.includes(day) && MEALS.includes(meal) && !W.some(m => m.slot === slot)) W.push({ slot, day, meal, at: place(day, start), dish: null, big: false, again: '', was: null, home: day }); });
    if (st.pairs) W.forEach(m => { m.again = W.some(x => x.slot === st.pairs[m.slot]) ? st.pairs[m.slot] : ''; m.big = W.some(x => st.pairs[x.slot] === m.slot); });
    W.forEach(m => { const to = (st.moved || {})[m.slot]; if (DAYS.includes(to)) { m.day = to; m.at = place(to, start); } });
    /* 0. What was cooked is fixed first, and the second serving made with it has the same dish. Someone who then swaps it, or whose diet or veg-only day no longer allows it, gets a meal of its own. */
    W.forEach(m => { if (!cooked[m.slot]) return; if (has(as, m.slot)) { m.dish = has(DISHES, as[m.slot]) ? as[m.slot] : null; m.set = true; } });
    W.forEach(m => { const f = !cooked[m.slot] && W.find(x => cooked[x.slot] && x.dish && x.set && (has(batch, x.slot) ? batch[x.slot] === m.slot : m.again === x.slot)); if (m.again && has(batch, m.again) && cooked[m.again]) m.again = ''; if (!f) return;
      const said = has(batch, f.slot), d = DISHES[f.dish], swapped = has(wants, m.slot) && wants[m.slot] !== f.dish;
      const allowed = RANK[d.diet] <= (has(RANK, a.q6) ? RANK[a.q6] : 0) && (!c.veg.includes(m.day) || RANK[d.diet] <= 1);
      if (allowed && !swapped && (said || d.vibes.includes('cook_once_eat_twice') && m.at === f.at + 1 && (!has(wants, f.slot) || has(wants, m.slot)))) { m.again = f.slot; m.dish = f.dish; m.set = m.ready = true; } else m.again = '';
    });
    const ok = (id, m) => !dropped.includes(id) && fits(c, id, m.meal, m.day), onFirst = m => !!lead && m.at <= lead.at, tooSoon = (id, m) => onFirst(m) && soaks(id);
    const together = m => W.filter(x => x !== m && x.day === m.day && x.dish);
    const isPair = (x, m) => m.again === x.slot || x.again === m.slot;
    const rate = (id, m) => {                                /* lower is better */
      const others = W.filter(x => x !== m && x.dish), vib = new Set(others.flatMap(x => DISHES[x.dish].vibes));
      return 1000 * others.filter(x => x.dish === id).length + others.reduce((n, x) => n + (Math.abs(x.at - m.at) === 1 ? (x.dish === id ? 500 : DISHES[x.dish].main === DISHES[id].main ? 60 : 0) : 0), 0)
        - 60 * c.vibes.filter(v => !vib.has(v) && DISHES[id].vibes.includes(v)).length - score(c, id, m.meal, m.home) - (kept.includes(id) ? 4 : 0)
        + (onFirst(m) && batter(id) ? 400 : 0) + (lead && m.slot === lead.slot ? DISHES[id].time > 45 ? 300 : DISHES[id].time > 30 ? 150 : 0 : 0);
    };
    const choicesFor = m => pool(c, m.meal, m.day).filter(id => !dropped.includes(id) && !tooSoon(id, m) && !together(m).some(x => x.dish === id)).map(id => [rate(id, m), id]).sort((x, y) => x[0] - y[0]).map(x => x[1]);
    /* 1. Swaps the person asked for, while they still fit the answers */
    W.forEach(m => { const id = wants[m.slot]; if (!m.set && id && has(DISHES, id) && (cooked[m.slot] || ok(id, m))) { m.dish = id; m.swapped = true; } });
    /* 2. Anything dropped, no longer allowed on its new day, or twice in one day is picked again. A meal already cooked is a record, so it stays. */
    const fixed = m => m.set || m.swapped || cooked[m.slot];
    W.forEach(m => { if (m.dish && !m.set && !m.swapped && !(cooked[m.slot] && m.day === m.home) && !ok(m.dish, m)) m.dish = null; });
    W.forEach(m => { if (m.dish) together(m).filter(x => x.dish === m.dish).forEach(x => { const lose = x.set || fixed(x) && !fixed(m) ? m : x; if (m.dish && !lose.set) lose.dish = null, lose.swapped = false; }); });
    W.forEach(m => {
      if (m.dish || m.set) return;
      const l = choicesFor(m), used = id => W.some(x => x !== m && x.dish === id);
      m.dish = l[0] || null;
      if (l[0] && !used(l[0])) return;
      /* Nothing new fits here: trade with a meal that can take something new instead */
      for (const t of W) {
        if (t === m || !t.dish || fixed(t) || t.again || t.big || !ok(t.dish, m) || tooSoon(t.dish, m) || together(m).some(x => x !== t && x.dish === t.dish)) continue;
        const mine = m.dish, his = t.dish; m.dish = his; t.dish = null;
        const f = choicesFor(t)[0];
        if (f && !W.some(x => x.dish === f)) { t.dish = f; return; }
        t.dish = f && !mine ? f : his; if (t.dish !== his) return; m.dish = mine;
      }
    });
    /* 3. A kept dish that is missing comes in where it suits nearly as well as what is there */
    kept.forEach(id => {
      if (W.some(m => m.dish === id) || W.some(m => m.was === id)) return;
      const best = W.filter(m => m.dish && !fixed(m) && !m.big && !m.again && !kept.includes(m.dish) && ok(id, m) && !tooSoon(id, m) && !together(m).some(x => x.dish === id))
        .map(m => [rate(m.dish, m) - rate(id, m), m]).sort((x, y) => y[0] - x[0])[0];
      if (best && best[0] > 0) best[1].dish = id;
    });
    W.forEach(m => {
      m.skipped = !!(st.skipped || {})[m.slot];
    });
    W.forEach(m => {
      if (m.ready) return;
      const from = m.again && W.find(x => x.slot === m.again);
      m.again = from && from.dish && from.dish === m.dish && !from.skipped && m.at === from.at + 1 ? from.slot : '';
    });
    W.sort((x, y) => DAYS.indexOf(x.day) - DAYS.indexOf(y.day) || MEALS.indexOf(x.meal) - MEALS.indexOf(y.meal) || (x.day === x.home ? 0 : 1) - (y.day === y.home ? 0 : 1));
    return W;
  };
  const view = (a, st) => memo('v' + JSON.stringify([a, st.swaps, st.moved, st.skipped, st.dropped, st.kept, st.cooked, st.cookedAs, st.batch, st.pairs, st.auto, startOf(st)]), () => week(a, st));

  /* ----- Amounts ----- */
  const FR = { 0.25: '¼', 0.5: '½', 0.75: '¾' };
  const frac = n => { const q = Math.round(n * 4) / 4, w = Math.floor(q); return (w || '') + (FR[q - w] || '') || '¼'; };
  const metric = (n, u) => n < 1000 ? n + ' ' + u : +(n / 1000).toFixed(2) + (u === 'g' ? ' kg' : n === 1000 ? ' litre' : ' litres');
  const up = (n, step) => Math.max(step, Math.ceil(n / step - 1e-9) * step);
  const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);
  /* For a recipe: amount(ingredient, people) -> '150 g', '1½', '¼ tsp', '3 cloves' */
  const amount = (i, n) => {
    const q = i.qty * n;
    if (i.unit === 'g' || i.unit === 'ml') return metric(q < 20 ? Math.max(1, Math.round(q)) : Math.round(q / 5) * 5, i.unit);
    if (i.unit === '') return frac(q);
    if (i.unit === 'tsp' && q < .2 || i.unit === 'pinch' && q <= 1) return 'a pinch';
    if (i.unit === 'tsp' || i.unit === 'tbsp') return frac(q) + ' ' + i.unit;
    const k = Math.max(1, Math.ceil(q)); return plural(k, i.unit, i.unit + (i.unit === 'pinch' ? 'es' : 's'));
  };
  /* For the shop: what you would really ask for */
  const shop = (item, q) => {
    const [u, , how, , each] = FOOD[item], g = q * (each || 1);
    if (how === 'weight') return metric(g <= 100 ? 100 : up(g, 250), 'g');
    if (how === 'small') return metric(up(g, 50), 'g');
    if (how === 'grain') return metric(g <= 1000 ? up(g, 250) : up(g, 500), 'g');
    if (how.startsWith('step')) return metric(up(g, +how.slice(4)), u);
    if (how === 'eggs') return String(up(q, 6));
    if (how === 'count') return String(up(q, 1));
    if (how === 'bulb') return plural(up(q, 10) / 10, 'bulb', 'bulbs');
    if (how === 'bunch') return plural(up(q, 8) / 8, 'small bunch', 'small bunches');
    if (how === 'loaf') return plural(up(q, 10) / 10, 'small loaf', 'small loaves');
    return how === 'jar' ? '1 small jar' : '1 small pack';
  };
  /* For something already at home: roughly how much the week uses */
  const need = (item, q) => { const [u] = FOOD[item]; return u === 'g' || u === 'ml' ? metric(up(q, q < 50 ? 10 : 50), u) : 'A little'; };

  /* What was typed under "Something else" on Question 13. Only a clear match for one food counts, so nothing is left off the list by mistake. */
  const typedHome = q13 => {
    const own = list(q13).map(words), spot = new Set(own.flatMap(t => FOOD_WORDS.flatMap((l, i) => l.some(w => forms(words(w)).includes(t)) ? [i] : [])));
    return item => { const w = words(item), f = [...foodsIn(item).found]; return own.some(t => forms(w).includes(t) || forms(t).includes(w)) || (f.length === 1 && spot.has(f[0])); };
  };
  const API = {
    regions: regionsOf,
    /* Extra fields on a meal: skipped (true when skipped, and it is still listed), moved (true when on another day),
       again (the dinner slot this is a second serving of, or ''). A day with nothing left on it is not listed. */
    build(a, st) {
      a = a || {}; st = st || {};
      const h = held(a), veg = vegDays(a), W = view(a, h ? { moved: st.moved, skipped: st.skipped, weekFrom: st.weekFrom, cooked: st.cooked, cookedAs: st.cookedAs } : st), out = [], seenDish = new Set();
      let short = false;
      W.forEach(m => {
        let d = out.find(x => x.day === m.day); if (!d) out.push(d = { day: m.day, veg: veg.includes(m.day), meals: [] });
        d.meals.push({ slot: m.slot, meal: m.meal, dish: h ? null : m.dish, skipped: m.skipped, moved: m.day !== m.home, again: h ? '' : m.again });
        if (!m.dish && !m.set || m.dish && seenDish.has(m.dish) && !m.again && !m.swapped) short = true;
        if (m.dish) seenDish.add(m.dish);
      });
      return { held: h, short: !h && short, days: out };
    },
    options(slot, a, st) {
      a = a || {}; st = st || {}; if (held(a)) return [];
      const c = ctx(a), W = view(a, st), m = W.find(x => x.slot === slot); if (!m) return [];
      const rest = W.filter(x => x !== m && !x.skipped && x.dish), vib = new Set(rest.flatMap(x => DISHES[x.dish].vibes)), kept = list(st.kept), dropped = list(st.dropped), lead = leadOf(a, st), day1 = !!lead && m.at <= lead.at;
      return pool(c, m.meal, m.day).filter(id => id !== m.dish && !dropped.includes(id) && !(day1 && soaks(id)) && !rest.some(x => x.day === m.day && x.dish === id)).map(id => {
        const also = rest.filter(x => x.dish === id), close = rest.some(x => Math.abs(x.at - m.at) === 1 && DISHES[x.dish].main === DISHES[id].main);
        const n = score(c, id, m.meal, m.home) + (kept.includes(id) ? 4 : 0) + 7 * c.vibes.filter(v => !vib.has(v) && DISHES[id].vibes.includes(v)).length - (close ? 8 : 0) - 100 * also.length - (day1 && batter(id) ? 60 : 0);
        return { id, why: also.length ? 'Also on ' + andList(sortDays(also.map(x => x.day)).map(d => DAYNAME[d])) : API.reason(id, a), n };
      }).sort((x, y) => y.n - x.n).map(({ id, why }) => ({ id, why }));
    },
    reason(id, a) {
      const d = has(DISHES, id) && DISHES[id]; a = a || {}; if (!d || held(a)) return '';
      const V = { quick: 'quick', one_pot: 'one pot', cook_once_eat_twice: 'good for two meals', ghar_jaisa: 'home style', light: 'light', restaurant_style: 'restaurant style' };
      const hit = list(a.q11).find(v => d.vibes.includes(v)), end = hit ? V[hit] : d.time <= 25 ? 'quick' : 'ready in ' + d.time + ' minutes';
      return cap(d.region === 'both' ? end : cap(d.region) + ' Indian, ' + end);
    },
    groceries(a, st) {
      a = a || {}; st = st || {}; if (held(a)) return [];
      const n = people(a), home = list(a.q13), mine = typedHome(home), sum = {};
      view(a, st).filter(m => m.dish && !m.skipped).forEach(m => DISHES[m.dish].ingredients.forEach(i => {
        const x = sum[i.item] || (sum[i.item] = { i, q: 0, days: [] }); x.q += i.qty * n; if (!x.days.includes(m.day)) x.days.push(m.day); }));
      const groups = ['Vegetables', 'Dairy and eggs', 'Meat and fish', 'Grains and dal', 'Masala and basics', 'Already at home'].map(name => ({ name, items: [] }));
      Object.keys(FOOD).forEach(item => {
        const x = sum[item]; if (!x) return; const h = (!!x.i.pantry && home.includes(x.i.pantry)) || mine(item);
        groups.find(g => g.name === (h ? 'Already at home' : x.i.group)).items.push({ key: words(item).replace(/ /g, '_'), item, qty: h ? need(item, x.q) : shop(item, x.q), need: x.q, days: sortDays(x.days), home: h });
      });
      return groups.filter(g => g.items.length);
    },
    budgetLevel, unknown, closest, held,
    /* The slot of the first meal due in a week that has started, or '' */
    lead: (a, st) => (leadOf(a || {}, st) || {}).slot || '',
    mealCount: a => slotsOf(a || {}).length,
    perMeal: a => { const n = API.mealCount(a); return n ? Math.round((Number(a.q15) || 0) / n) : 0; },
    taste(a, n = 3) {
      a = a || {}; if (held(a)) return [];
      const c = ctx(a), meals = list(a.q4).length ? a.q4 : MEALS, left = c.base.filter(id => meals.some(m => DISHES[id].meals.includes(m)));
      const top = id => Math.max(...meals.filter(m => DISHES[id].meals.includes(m)).map(m => score(c, id, m, 'Sat'))), out = [];
      left.sort((x, y) => top(y) - top(x));
      while (out.length < n && left.length) {                /* a different main each time while there is one */
        const i = Math.max(0, left.findIndex(id => !out.some(o => DISHES[o].main === DISHES[id].main))); out.push(left.splice(i, 1)[0]);
      }
      return out;
    },
    /* '10 meals for 2 people, Monday to Friday' */
    summary(a) {
      a = a || {}; const n = API.mealCount(a), p = people(a) === 1 ? '1 person' : people(a) + ' people';
      return plural(n, 'meal', 'meals') + ' for ' + p + (list(a.q5).length ? ', ' + dayText(a.q5, true) : '');
    },
    amount
  };
  return API;
})();
