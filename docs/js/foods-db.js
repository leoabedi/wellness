// Built-in foods: everyday basics plus Armenian, Iranian and wider Middle Eastern dishes.
// Values are typical per 100 g (USDA FoodData Central for single foods; common-recipe estimates
// for mixed dishes, which vary by cook). Every value can be edited before logging.
// Row: [name, other names / spellings, serving label, serving grams, kcal, protein, carbs, fat]
const ROWS = [
  // ---- Protein ----
  ['Chicken breast, cooked', 'grilled chicken', '4 oz', 113, 165, 31, 0, 3.6],
  ['Chicken thigh, cooked, skinless', '', '4 oz', 113, 209, 26, 0, 10.9],
  ['Ground beef 85% lean, cooked', 'hamburger mince', '4 oz', 113, 250, 26, 0, 15],
  ['Sirloin steak, cooked', 'beef steak', '4 oz', 113, 206, 29, 0, 9],
  ['Ground turkey 93% lean, cooked', '', '4 oz', 113, 176, 24, 0, 8.6],
  ['Salmon, cooked', 'fish', '4 oz', 113, 206, 22, 0, 12.4],
  ['Tuna, canned in water, drained', 'fish', '1 can drained', 140, 116, 26, 0, 0.8],
  ['Shrimp, cooked', 'prawns', '4 oz', 113, 99, 24, 0.2, 0.3],
  ['Egg, large', 'eggs whole egg', '1 large egg', 50, 143, 12.6, 0.7, 9.5],
  ['Egg white', 'eggs', '1 large white', 33, 52, 10.9, 0.7, 0.2],
  ['Tofu, firm', '', '½ cup', 126, 144, 17.3, 2.8, 8.7],
  ['Whey protein powder (typical)', 'protein shake scoop', '1 scoop', 30, 400, 80, 10, 5],
  // ---- Dairy ----
  ['Greek yogurt, plain, nonfat', 'yoghurt', '1 container', 170, 59, 10.2, 3.6, 0.4],
  ['Milk, 2%', '', '1 cup', 244, 50, 3.3, 4.8, 2],
  ['Milk, whole', '', '1 cup', 244, 61, 3.2, 4.8, 3.3],
  ['Cottage cheese, 2%', '', '½ cup', 113, 84, 11, 4.3, 2.3],
  ['Cheddar cheese', '', '1 oz', 28, 403, 22.9, 3.1, 33.1],
  ['Mozzarella, part-skim', '', '1 oz', 28, 254, 24.3, 2.8, 15.9],
  ['Butter', '', '1 tbsp', 14, 717, 0.9, 0.1, 81],
  // ---- Grains & starches ----
  ['White rice, cooked', 'basmati jasmine', '1 cup', 158, 130, 2.7, 28.2, 0.3],
  ['Brown rice, cooked', '', '1 cup', 195, 123, 2.7, 25.6, 1],
  ['Pasta, cooked', 'spaghetti noodles', '1 cup', 140, 158, 5.8, 30.9, 0.9],
  ['Oats, dry', 'oatmeal rolled oats', '½ cup', 40, 379, 13.2, 67.7, 6.5],
  ['Bread, whole wheat', 'toast', '1 slice', 32, 252, 12.4, 42.7, 3.5],
  ['Bread, white', 'toast', '1 slice', 28, 266, 8.9, 49.4, 3.3],
  ['Bagel, plain', '', '1 bagel', 105, 257, 10, 50.5, 1.6],
  ['Granola', '', '½ cup', 61, 471, 10, 64, 20],
  ['Potato, baked', '', '1 medium', 173, 93, 2.5, 21.2, 0.1],
  ['Sweet potato, baked', '', '1 medium', 114, 90, 2, 20.7, 0.2],
  ['Popcorn, air-popped', '', '3 cups', 24, 387, 12.9, 77.8, 4.5],
  // ---- Fruit & veg ----
  ['Banana', '', '1 medium', 118, 89, 1.1, 22.8, 0.3],
  ['Apple', '', '1 medium', 182, 52, 0.3, 13.8, 0.2],
  ['Orange', '', '1 medium', 131, 47, 0.9, 11.8, 0.1],
  ['Blueberries', '', '1 cup', 148, 57, 0.7, 14.5, 0.3],
  ['Strawberries', '', '1 cup', 152, 32, 0.7, 7.7, 0.3],
  ['Grapes', '', '1 cup', 151, 69, 0.7, 18.1, 0.2],
  ['Avocado', '', '½ avocado', 75, 160, 2, 8.5, 14.7],
  ['Broccoli, cooked', '', '1 cup', 156, 35, 2.4, 7.2, 0.4],
  ['Spinach, raw', '', '1 cup', 30, 23, 2.9, 3.6, 0.4],
  ['Carrot', '', '1 medium', 61, 41, 0.9, 9.6, 0.2],
  ['Cucumber', '', '1 cup sliced', 104, 15, 0.7, 3.6, 0.1],
  ['Tomato', '', '1 medium', 123, 18, 0.9, 3.9, 0.2],
  ['Orange juice', '', '1 cup', 248, 45, 0.7, 10.4, 0.2],
  // ---- Legumes, nuts, fats, sweets ----
  ['Black beans, cooked', '', '½ cup', 86, 132, 8.9, 23.7, 0.5],
  ['Chickpeas, cooked', 'garbanzo nakhod', '½ cup', 82, 164, 8.9, 27.4, 2.6],
  ['Lentils, cooked', 'adas', '½ cup', 99, 116, 9, 20.1, 0.4],
  ['Peanut butter', '', '2 tbsp', 32, 588, 25, 20, 50],
  ['Almonds', '', '1 oz', 28, 579, 21.2, 21.6, 49.9],
  ['Walnuts', 'gerdoo', '1 oz', 28, 654, 15.2, 13.7, 65.2],
  ['Pistachios', 'pesteh', '1 oz', 28, 560, 20.2, 27.2, 45.3],
  ['Olive oil', '', '1 tbsp', 13.5, 884, 0, 0, 100],
  ['Honey', '', '1 tbsp', 21, 304, 0.3, 82.4, 0],
  ['Dark chocolate 70–85%', '', '1 oz', 28, 598, 7.8, 45.9, 42.6],
  ['Pizza, cheese', '', '1 slice', 107, 266, 11.4, 33, 9.7],

  // ---- Iranian ----
  ['Chelow (Persian steamed rice)', 'chelo polo saffron rice berenj', '1 cup', 160, 160, 3, 30, 3.5],
  ['Tahdig (crispy rice)', 'tah dig tahdeeg', '1 piece', 80, 250, 4, 36, 10],
  ['Kabab koobideh', 'kebab kubideh koobide ground beef lamb skewer', '1 skewer', 100, 260, 18, 2, 20],
  ['Joojeh kabab (saffron chicken)', 'jujeh kebab chicken skewer', '1 skewer', 150, 175, 25, 1.5, 7.5],
  ['Kabab barg', 'kebab barg lamb beef fillet skewer', '1 skewer', 150, 215, 26, 1, 12],
  ['Chelow kabab (rice + 2 koobideh)', 'chelo kebab plate', '1 plate', 500, 200, 9.5, 20, 9],
  ['Ghormeh sabzi', 'khoresh ghormeh sabzi herb stew', '1 cup', 245, 120, 9, 7, 6.5],
  ['Gheymeh (split pea stew)', 'khoresh gheimeh ghaymeh', '1 cup', 240, 140, 9, 11, 6.5],
  ['Fesenjan (walnut pomegranate stew)', 'fesenjoon khoresh fesenjan', '1 cup', 240, 230, 13, 12, 15],
  ['Khoresh bademjan (eggplant stew)', 'khoresht bademjoon', '1 cup', 240, 115, 7, 7, 7],
  ['Ash reshteh (noodle and bean soup)', 'aash reshte', '1 bowl', 300, 95, 4.5, 13, 2.8],
  ['Kashk-e bademjan (eggplant dip)', 'kashke bademjoon', '½ cup', 120, 120, 4, 8, 8],
  ['Mirza ghasemi', 'mirza ghassemi eggplant', '½ cup', 120, 110, 4, 7, 7.5],
  ['Kuku sabzi (herb frittata)', 'kookoo sabzi', '1 slice', 100, 175, 8, 6, 13.5],
  ['Sabzi polo (herb rice)', 'sabzi polow', '1 cup', 160, 165, 3.3, 29, 4],
  ['Zereshk polo ba morgh', 'barberry rice chicken zereshk polow', '1 plate', 400, 165, 10, 22, 4.5],
  ['Adas polo (lentil rice)', 'adas polow', '1 cup', 170, 165, 5, 30, 3],
  ['Lubia polo (green bean rice)', 'loobia polow', '1 cup', 200, 160, 7, 22, 5],
  ['Tahchin', 'tah chin', '1 piece', 200, 190, 10, 24, 6],
  ['Abgoosht (dizi)', 'abgusht dizi', '1 bowl', 400, 115, 8, 9, 5.5],
  ['Mast-o-khiar (yogurt and cucumber)', 'maast o khiar cacik', '½ cup', 120, 60, 3.5, 4.5, 3],
  ['Salad shirazi', 'shirazi salad', '1 cup', 150, 45, 1, 5, 2.5],
  ['Barbari bread', 'nan barbari noon', '1 piece', 100, 275, 9, 53, 3],
  ['Sangak bread', 'nan sangak noon', '1 piece', 100, 260, 9, 52, 1.8],
  ['Doogh / tan / ayran (yogurt drink)', 'dough doogh tahn ayran', '1 cup', 250, 25, 1.5, 2, 1.2],
  ['Sholeh zard (saffron rice pudding)', 'sholezard', '½ cup', 130, 150, 2.5, 32, 1.5],
  ['Bastani (saffron ice cream)', 'bastani sonnati', '½ cup', 75, 230, 4, 26, 12],
  ['Faloodeh', 'paloodeh', '1 cup', 150, 140, 0.3, 35, 0.1],
  ['Gaz (Persian nougat)', '', '1 piece', 15, 410, 7, 75, 10],
  ['Zoolbia / bamieh', 'zulbia bamiyeh', '1 piece', 25, 400, 4, 55, 19],
  ['Dates, medjool', 'khorma', '1 date', 24, 277, 1.8, 75, 0.2],

  // ---- Armenian ----
  ['Khorovats, pork', 'khorovadz armenian bbq skewer', '1 skewer', 150, 240, 25, 0, 15],
  ['Khorovats, lamb', 'khorovadz armenian bbq skewer', '1 skewer', 150, 260, 25, 0, 17.5],
  ['Khorovats, chicken', 'khorovadz armenian bbq skewer', '1 skewer', 150, 190, 27, 0.5, 8.5],
  ['Dolma (meat and rice, grape leaves)', 'tolma sarma derev', '1 piece', 40, 165, 8, 12, 9.5],
  ['Yalanchi (rice-stuffed grape leaves)', 'yalanchi sarma warak enab vegetarian dolma', '1 piece', 30, 150, 2.5, 18, 7.5],
  ['Lahmajun', 'lahmacun lahmajoon armenian pizza', '1 piece', 120, 230, 10, 30, 7.5],
  ['Manti (Armenian baked)', 'mante', '1 cup', 160, 230, 11, 24, 10],
  ['Harissa (wheat and chicken porridge)', 'herisa hareesa', '1 bowl', 300, 110, 9, 10, 3.5],
  ['Khash', 'khashi', '1 bowl', 350, 90, 9, 0.5, 6],
  ['Spas (yogurt soup)', 'tanabur', '1 cup', 245, 70, 3.5, 8, 2.5],
  ['Ishli kufta', 'kufte kibbeh armenian', '1 piece', 70, 260, 13, 18, 15],
  ['Basturma', 'pastirma pastrami', '1 oz', 28, 250, 30, 5, 12],
  ['Sujuk', 'sucuk soujouk sausage', '1 oz', 28, 400, 18, 2, 35],
  ['Armenian string cheese', 'chechil', '1 stick', 28, 330, 24, 2, 25],
  ['Beorek (cheese)', 'borek boereg burek', '1 piece', 100, 320, 10, 26, 20],
  ['Jingalov hats (herb flatbread)', 'zhingyalov hats', '1 piece', 150, 220, 6, 35, 6],
  ['Lavash', 'lavosh flatbread', '1 sheet', 60, 275, 9, 55.5, 1.2],
  ['Matnakash bread', '', '1 piece', 100, 265, 8.5, 52, 2.5],
  ['Bulgur pilaf', 'burghul', '1 cup', 180, 120, 3.5, 21, 3],
  ['Choereg', 'choreg chorek braided sweet bread', '1 piece', 60, 360, 8, 52, 13],
  ['Gata', 'nazook', '1 piece', 70, 420, 6, 55, 20],
  ['Pakhlava / baklava', 'baklawa paklava', '1 piece', 40, 430, 6, 52, 23],

  // ---- Levantine, Arab, Turkish ----
  ['Hummus', 'houmous humus', '¼ cup', 60, 166, 7.9, 14.3, 9.6],
  ['Baba ghanoush', 'baba ganoush moutabal', '¼ cup', 60, 130, 2.5, 8, 10],
  ['Falafel', '', '1 piece', 17, 333, 13.3, 31.8, 17.8],
  ['Chicken shawarma (meat)', 'shawerma', '4 oz', 113, 210, 23, 3, 12],
  ['Chicken shawarma wrap', 'shawerma sandwich', '1 wrap', 300, 220, 13, 22, 9],
  ['Beef or lamb shawarma (meat)', 'shawerma', '4 oz', 113, 260, 20, 3, 19],
  ['Gyro / doner sandwich', 'doner kebab gyros', '1 sandwich', 300, 230, 11, 22, 11],
  ['Shish tawook', 'shish taouk chicken skewer', '1 skewer', 150, 160, 24, 2, 6],
  ['Kofta kebab', 'kefta kufta', '1 skewer', 100, 260, 18, 4, 19],
  ['Lamb shish kebab', 'shish kabob', '1 skewer', 150, 220, 26, 1, 12],
  ['Tabbouleh', 'tabouli tabbouli', '1 cup', 160, 120, 2.5, 10, 8.5],
  ['Fattoush', '', '1 cup', 100, 110, 2, 11, 6.5],
  ['Pita bread, white', 'pitta', '1 large pita', 60, 275, 9.1, 55.7, 1.2],
  ['Pita bread, whole wheat', 'pitta', '1 large pita', 64, 266, 9.8, 55, 2.6],
  ['Labneh', 'labne labaneh', '2 tbsp', 30, 180, 8, 4, 15],
  ['Tahini', 'tahina', '1 tbsp', 15, 595, 17, 21.2, 53.8],
  ['Halloumi', 'hellim', '1 oz', 28, 320, 22, 2, 25],
  ['Feta cheese', 'panir paneer', '1 oz', 28, 264, 14.2, 4.1, 21.3],
  ['Mujaddara', 'mujadara megadarra', '1 cup', 200, 150, 6, 24, 3.8],
  ['Kibbeh (fried)', 'kibbe kubba', '1 piece', 60, 260, 12, 20, 15],
  ['Shakshuka', 'shakshouka', '1 serving', 250, 105, 6, 5, 7],
  ['Ful medames', 'foul mudammas fava', '1 cup', 250, 110, 7, 15, 3],
  ['Manakish za’atar', "manakeesh manoushe zaatar", '1 piece', 120, 330, 7, 45, 14],
  ['Fatayer (spinach)', 'fatayer sabanekh', '1 piece', 70, 270, 6, 32, 13],
  ['Musakhan', 'msakhan', '1 piece', 200, 230, 13, 20, 11],
  ['Mansaf', '', '1 plate', 400, 180, 11, 15, 8.5],
  ['Maqluba', 'maqloubeh makloubeh', '1 cup', 200, 150, 8, 18, 5],
  ['Kabsa (chicken and rice)', 'machboos majboos', '1 plate', 400, 170, 9, 22, 5],
  ['Koshari', 'kushari koshary', '1 bowl', 350, 170, 5.5, 30, 3.5],
  ['Molokhia with chicken', 'mulukhiyah', '1 cup', 245, 70, 6, 4, 3.5],
  ['Lentil soup (shorbat adas)', 'adas soup', '1 bowl', 300, 80, 4.5, 12, 1.8],
  ['Lebanese vermicelli rice', 'riz bi sha’iriyeh', '1 cup', 160, 165, 3, 30, 3.5],
  ['Kunafa', 'knafeh kanafeh kunefe', '1 piece', 120, 350, 6, 40, 18],
  ['Ma’amoul', 'maamoul', '1 piece', 30, 450, 6, 60, 21],
  ['Basbousa', 'revani namoura', '1 piece', 60, 330, 4, 52, 12],
  ['Halva (tahini)', 'halawa helva', '1 oz', 28, 516, 12.5, 60, 23],
  ['Turkish delight', 'lokum rahat', '1 piece', 12, 360, 0.2, 90, 0.2],
];

const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’'`]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const slug = (s) => norm(s).replace(/ /g, '-');

const FOODS = ROWS.map(([name, aka, label, g, kcal, p, c, f]) => {
  const per100 = { kcal, p, c, f };
  return {
    food: {
      id: 'db:' + slug(name), name, brand: '', servingLabel: `${label} (${g} g)`, servingGrams: g, per100,
      perServing: { kcal: kcal * g / 100, p: p * g / 100, c: c * g / 100, f: f * g / 100 }, source: 'db',
    },
    nameKey: norm(name),
    hay: norm(name + ' ' + aka),
  };
});

// Every word of the query has to start a word in the name or its other spellings.
export function searchBuiltIn(q, limit = 12) {
  const words = norm(q).split(' ').filter(Boolean);
  if (!words.length) return [];
  const hits = [];
  for (const x of FOODS) {
    const toks = x.hay.split(' ');
    if (!words.every((w) => toks.some((t) => t.startsWith(w)))) continue;
    const score = (x.nameKey.startsWith(words.join(' ')) ? 0 : 2) + (x.nameKey.split(' ').some((t) => t.startsWith(words[0])) ? 0 : 1);
    hits.push([score, x.food]);
  }
  return hits.sort((a, b) => a[0] - b[0]).slice(0, limit).map((x) => x[1]);
}
