Build Meal It Yourself, a mobile app for Bengaluru that plans a week of home-cooked meals and shows the estimated grocery budget.

Use this repo and these two:
- docs/recipes.pdf: our 62 recipes. These are the only recipes to use.
- docs/app-design: the final design, with the 15 questions and the screens after them. Open index.html to see it. Match its look, questions and wording. Its sample dishes and budget numbers are only examples, so don't use them.
- Where this prompt and the design differ, follow this prompt.

LOCATION
- The app detects the user's location like Zepto and shows their area at the top.
- They can change it by searching or moving a map pin.
- It never asks for a pincode.
- It works across all of Bengaluru.

QUESTIONS
- The same 15 questions and design as docs/app-design.
- All the stores stay, with an option to type one that isn't listed.
- No sign-in.

MEALS FIRST, HIDDEN
- After question 14, AI creates the week's meals from our recipes, based on the user's answers.
- The user does not see the menu yet. The meals are created only to work out the budget.
- Meals always follow their diet, veg-only days, allergies, dislikes, kitchen items, number of people, meals and cooking days.
- Meals also suit their favourite food, food vibe, goals and calorie target.

NUMBER OF PEOPLE
- Most recipes are written for 1 person and some for 2. Every recipe changes to the number of people chosen in question 3.
- This changes the ingredient quantities, the grocery list and the budget.
- The recipe steps also match, including any amounts in the steps, the pan or cooker size, cooking in batches and the cooking time.
- Salt, spices, oil and water are adjusted sensibly, not just multiplied.
- Quantities are easy to use in a kitchen, such as "2 onions", not "1.7 onions".
- Calories and nutrition stay per person.
- If the number of people changes later, everything updates.

MORE RECIPES LATER
- We start with 62 recipes and will add many more after the app is built.
- New recipes can be added without changing the app, and they are used in menus straight away.
- When a new recipe has a new ingredient, it is matched to a Blinkit product and priced before it is used.

FIX THE RECIPE BEFORE DROPPING IT
- If a recipe doesn't suit the user, AI first tries to make it fit by removing or swapping a few ingredients.
- Small ingredients can be removed, such as coriander or cashews on top.
- Main ingredients are swapped, such as tofu instead of paneer, or egg instead of chicken.
- This covers diet, veg-only days, allergies, dislikes, kitchen items and budget.
- A recipe is dropped only when the dish no longer works without that ingredient.
- The app checks every changed recipe against the user's diet, allergies and dislikes before using it.
- For allergies, it also checks ingredients inside packaged items, such as wheat in soy sauce. If it can't be sure, the recipe is dropped.
- Changed recipes are saved and used again for other users with the same needs.

BUDGET AT QUESTION 15
- Question 15 shows only the estimated weekly budget for those hidden meals. No menu and no dish names.
- The budget uses Blinkit prices only and is always marked "Estimated".
- It counts full packs and leaves out what they already have at home.
- The user can keep the budget, lower it or raise it.
- If it is too low, the app shows the lowest amount possible.

WHEN THE BUDGET CHANGES
- AI changes the hidden meals to fit the new budget.
- First, it changes ingredients inside a recipe where the dish still works, such as egg instead of chicken.
- If that doesn't work for a dish, it swaps in a different recipe from our list.
- If the budget goes up, it can do the opposite, such as chicken instead of egg.
- A changed recipe gets the right name, ingredients, quantities, steps, cooking time, allergens, estimated nutrition and price.
- Every change still follows their diet, veg-only days, allergies and dislikes.

MENU AFTER QUESTION 15
- Once they accept the budget, the app shows the week's menu for the first time, made for that budget.
- They can swap or change any meal and see how much more or less it costs.
- They can lock meals they want to keep.
- If they change the budget later, the app shows what changed in each meal and the money saved, with Undo.
- The budget and grocery list update after every change.

PRICES
- Blinkit prices come from Apify, for areas across Bengaluru.
- They are stored in our database and refreshed every 2 weeks.
- If a price is missing, the last good price is used.
- More stores can be added later.

AI
- Creates the week's meals from our recipes.
- Removes or swaps ingredients so more of our recipes suit each user.
- Changes ingredients, or swaps the recipe, when the budget changes or the user asks.
- Gives a short reason for each meal.
- Understands answers the user types.
- Matches our ingredients to Blinkit products.
- Never invents a new dish or a price, and never says a dish is safe for an allergy.

SCREENS
- Location, the 15 questions, this week, recipe with steps, swap a meal, grocery list, change budget, next week and You.
- A floating bottom bar with 5 items: Week, Cook, Groceries, Next week and You.

NOT NOW
- Phone login, payments, ordering, other cities, notifications, and prices from other stores.
