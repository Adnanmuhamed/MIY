/* Which dishes have a photo: id -> what is visible (used as alt text). Files: img/food/<id>.webp (720) and img/food/s/<id>.webp (320).
   Written by work/lead/photos_js.py from docs/v3/photo-credits.md. PHOTO_BY: photographers, for the Terms sheet. */
const PHOTOS = {
  "poha": "Yellow poha with peanuts, curry leaves, coriander and a lime wedge on a white plate",
  "idli_sambar": "Five idlis beside a bowl of sambar on a flowered white plate",
  "besan_chilla": "A yellow-brown savoury pancake with onion, chilli and herb bits on a white plate",
  "masala_omelette": "A folded omelette with red chilli and fresh green herbs on top",
  "veg_pulao": "Rice with peas, carrot, beans and raisins in a steel bowl",
  "moong_khichdi": "Soft yellow dal khichdi with cumin and a sprig of coriander",
  "sambar_rice": "Rice topped with sambar, carrot and other vegetables",
  "lemon_rice": "Yellow lemon rice with peanuts, curry leaf, red chilli and a slice of lime",
  "curd_rice": "Creamy white curd rice with mustard seeds, curry leaves and dried red chillies in a white bowl",
  "masala_dosa": "A golden dosa folded over spiced potato filling",
  "tomato_rasam_rice": "Orange-red rasam with curry leaves, mustard seeds, tomato bits and a dried red chilli in a white bowl",
  "upma": "Upma with diced carrot, onion and curry leaves",
  "dal_tadka_rice": "Smooth yellow dal with dried red chillies, chopped coriander and spots of red oil",
  "rajma_chawal": "Red kidney beans in gravy, white rice and a chopped tomato and radish salad on a white plate",
  "chana_masala_roti": "Chickpeas in orange-brown gravy with green chilli and coriander in a steel pan",
  "palak_paneer_roti": "Browned paneer cubes in thick green spinach gravy in a white bowl",
  "paneer_butter_masala": "Two large pieces of paneer in smooth orange gravy with herbs in a steel bowl",
  "bhindi_roti": "Cut okra fried with onion and green chilli",
  "egg_curry_rice": "Two boiled eggs in brown gravy with coriander",
  "chicken_curry_rice": "Chicken drumsticks in brown gravy with coriander leaves",
  "fish_curry_rice": "Three pieces of fish in orange gravy with curry leaves in a brown bowl",
  "egg_bhurji_roti": "Spiced scrambled egg with onion and tomato",
  "chicken_pulao": "Pale brown rice with a chicken drumstick, green chillies and fried onion"
};
const PHOTO_BY = ["aksinfo7 universe", "Jacob Vathikulam", "Harish .P", "Saveurs Secretes", "Ahmad No More", "Mario Raj", "jason roy", "Milton Das", "Deep Dasgupta", "Anil Sharma", "I Own My Food Art", "Nosh Caterers", "Kanwardeep Kaur", "Prabal Pratap Singh", "Zoshua Colah", "Vinitha V", "Clickout pixel", "Circle Digital Marketing Agency"];
