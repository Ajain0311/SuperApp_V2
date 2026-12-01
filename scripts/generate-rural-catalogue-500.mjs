/**
 * Generate tests/fixtures/rural-store-catalogue-500.json (+ MD checklist).
 * node scripts/generate-rural-catalogue-500.mjs
 */
import { writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const products = [];
const seen = new Set();

function money(n) {
  return Number(n).toFixed(2);
}

function add(row) {
  const key = [row.name, row.brand || "", row.variant || "", row.selling_unit].join("|").toLowerCase();
  if (seen.has(key)) return false;
  seen.add(key);
  products.push({
    name: row.name,
    brand: row.brand || "",
    category: row.category,
    subcategory: row.subcategory || "",
    variant: row.variant || "",
    selling_price: money(row.selling_price),
    selling_unit: row.selling_unit,
    ...(row.aliases?.length ? { aliases: row.aliases } : {}),
  });
  return true;
}

function alias(...pairs) {
  return pairs.map(([alias, language]) => ({ alias, language }));
}

// --- Staples / millets / rice price-identity ---
const ricePrices = [40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95, 100, 110, 120];
for (const p of ricePrices) {
  add({
    category: "Staples", subcategory: "Rice", name: "Rice", brand: "",
    variant: `${p} wala`, selling_price: p, selling_unit: "kg",
    aliases: alias([`${p} wala chawal`, "hinglish"], [`${p} wale chawal`, "hi"], ["chawal", "hi"]),
  });
}
const grains = [
  ["Wheat", "Gehu", 28, "gehu", "wheat"],
  ["Wheat", "Lokwan", 32, "lokwan gehu", "lokwan"],
  ["Atta", "Chakki Fresh", 38, "atta", "gehu atta"],
  ["Atta", "Ashirvaad style loose", 42, "ashirvaad atta", "aata"],
  ["Bajra", "Loose", 30, "bajra", "bajri"],
  ["Jowar", "Loose", 34, "jowar", "jawar"],
  ["Ragi", "Loose", 48, "ragi", "nachni"],
  ["Maize", "Makka", 26, "makka", "corn"],
  ["Besan", "Loose", 80, "besan", "chana atta"],
  ["Suji", "Rava", 45, "suji", "rava"],
  ["Maida", "Loose", 40, "maida", "refined flour"],
  ["Poha", "Thick", 55, "poha", "chivda raw"],
  ["Poha", "Thin", 58, "patla poha", "thin poha"],
  ["Daliya", "Broken wheat", 50, "daliya", "lapsi"],
  ["Sabudana", "Medium", 70, "sabudana", "sago"],
];
for (const [name, variant, price, a1, a2] of grains) {
  add({
    category: "Staples", subcategory: name, name, brand: "", variant, selling_price: price, selling_unit: "kg",
    aliases: alias([a1, "hi"], [a2, "hinglish"]),
  });
}

// Pulses
const dals = [
  ["Toor Dal", "Arhar", 140, "tuvar", "arhar dal"],
  ["Toor Dal", "Fatka", 155, "tuvar fatka", "toor"],
  ["Moong Dal", "Dhuli", 130, "moong dhuli", "moong dal"],
  ["Moong Dal", "Chilka", 120, "moong chilka", "hari moong"],
  ["Moong", "Whole", 110, "sabut moong", "whole moong"],
  ["Masoor Dal", "Red", 100, "masoor", "masoor dal"],
  ["Masoor", "Whole", 95, "sabut masoor", "whole masoor"],
  ["Chana Dal", "Split", 90, "chana dal", "bengal gram dal"],
  ["Chana", "Desi whole", 85, "desi chana", "kala chana"],
  ["Kabuli Chana", "White", 120, "kabuli", "white chana"],
  ["Urad Dal", "Dhuli", 135, "urad dhuli", "urad dal"],
  ["Urad", "Whole", 125, "sabut urad", "black gram"],
  ["Urad Dal", "Chilka", 128, "urad chilka", "split urad"],
  ["Mix Dal", "Kitchen mix", 115, "mix dal", "mixed dal"],
  ["Kulthi", "Horse gram", 70, "kulthi", "horse gram"],
  ["Rajma", "Jammu", 160, "rajma", "kidney beans"],
  ["Rajma", "Chitra", 150, "chitra rajma", "rajmah"],
  ["Lobia", "White", 95, "lobia", "chowli"],
  ["Soyabean", "White", 80, "soyabean", "soya"],
  ["Matar", "White dried", 90, "sukha matar", "white peas"],
];
for (const [name, variant, price, a1, a2] of dals) {
  add({
    category: "Pulses", subcategory: "Dal", name, brand: "", variant, selling_price: price, selling_unit: "kg",
    aliases: alias([a1, "hi"], [a2, "en"]),
  });
}

// Oils & ghee
const oils = [
  ["Mustard Oil", "Kachi ghani loose", 160, "l", "sarson tel", "mustard oil"],
  ["Mustard Oil", "Filtered 1L rate", 170, "l", "sarson", "rai tel"],
  ["Groundnut Oil", "Loose", 180, "l", "mungfali tel", "groundnut oil"],
  ["Sunflower Oil", "Refined loose", 150, "l", "sunflower", "surajmukhi tel"],
  ["Soyabean Oil", "Refined loose", 130, "l", "soya tel", "soybean oil"],
  ["Coconut Oil", "Edible", 280, "l", "nariyal tel", "coconut oil"],
  ["Sesame Oil", "Til", 320, "l", "til tel", "sesame oil"],
  ["Palm Oil", "Loose", 110, "l", "palm tel", "palm oil"],
  ["Ghee", "Desi cow loose", 550, "kg", "desi ghee", "ghee"],
  ["Ghee", "Buffalo loose", 480, "kg", "buffalo ghee", "dai ghee"],
  ["Vanaspati", "Dalda style", 140, "kg", "vanaspati", "dalda"],
];
for (const [name, variant, price, unit, a1, a2] of oils) {
  add({
    category: "Oils", subcategory: "Cooking", name, brand: "", variant, selling_price: price, selling_unit: unit,
    aliases: alias([a1, "hi"], [a2, "en"]),
  });
}
for (const p of [140, 150, 160, 170, 180, 190, 200]) {
  add({
    category: "Oils", subcategory: "Mustard", name: "Mustard Oil", brand: "Local",
    variant: `${p} wala`, selling_price: p, selling_unit: "l",
    aliases: alias([`${p} wala sarson`, "hinglish"], ["sarson tel", "hi"]),
  });
}

// Spices
const spices = [
  ["Turmeric", "Haldi powder", 180, "haldi", "turmeric"],
  ["Turmeric", "Haldi whole", 160, "haldi sabut", "whole turmeric"],
  ["Chilli Powder", "Lal mirch", 220, "lal mirch", "chilli powder"],
  ["Chilli", "Kashmiri powder", 280, "kashmiri mirch", "kashmiri chilli"],
  ["Coriander Powder", "Dhania", 160, "dhania powder", "coriander powder"],
  ["Cumin", "Jeera whole", 420, "jeera", "cumin"],
  ["Cumin Powder", "Jeera powder", 450, "jeera powder", "cumin powder"],
  ["Mustard Seeds", "Rai", 120, "rai", "sarson dana"],
  ["Fenugreek", "Methi dana", 110, "methi dana", "fenugreek"],
  ["Fennel", "Saunf", 280, "saunf", "fennel"],
  ["Carom", "Ajwain", 260, "ajwain", "carom"],
  ["Black Pepper", "Kali mirch", 650, "kali mirch", "black pepper"],
  ["Clove", "Laung", 1200, "laung", "clove"],
  ["Cardamom", "Elaichi green", 2800, "elaichi", "cardamom"],
  ["Cinnamon", "Dalchini", 900, "dalchini", "cinnamon"],
  ["Bay Leaf", "Tej patta", 400, "tej patta", "bay leaf"],
  ["Asafoetida", "Hing compound", 800, "hing", "asafoetida"],
  ["Garam Masala", "Kitchen mix", 480, "garam masala", "garam masala powder"],
  ["Sambar Masala", "South mix", 420, "sambar masala", "sambar"],
  ["Chat Masala", "Loose", 360, "chaat masala", "chat masala"],
  ["Meat Masala", "Loose", 400, "meat masala", "mutton masala"],
  ["Kitchen King", "Loose", 380, "kitchen king", "kitchen masala"],
  ["Salt", "Iodised loose", 20, "namak", "salt"],
  ["Salt", "Black kala namak", 60, "kala namak", "black salt"],
  ["Sugar", "White", 45, "cheeni", "sugar"],
  ["Sugar", "Mishri", 90, "mishri", "rock sugar"],
  ["Jaggery", "Kolhapur style", 55, "gud", "jaggery"],
  ["Jaggery", "Powder", 60, "gud powder", "jaggery powder"],
];
for (const [name, variant, price, a1, a2] of spices) {
  add({
    category: "Spices", subcategory: "Masala", name, brand: "", variant, selling_price: price, selling_unit: "kg",
    aliases: alias([a1, "hi"], [a2, "en"]),
  });
}

// Tea / beverages
const teas = [
  ["Tea", "Assam dust", 280, "chai", "tea dust"],
  ["Tea", "Leaf premium", 360, "pati wali chai", "leaf tea"],
  ["Tea", "Local blend", 220, "sasta chai", "local tea"],
  ["Coffee", "Filter powder", 480, "filter coffee", "coffee"],
  ["Coffee", "Instant jar rate", 900, "nescafe rate", "instant coffee"],
];
for (const [name, variant, price, a1, a2] of teas) {
  add({
    category: "Beverages", subcategory: "Tea", name, brand: "", variant, selling_price: price, selling_unit: "kg",
    aliases: alias([a1, "hinglish"], [a2, "en"]),
  });
}
for (let i = 1; i <= 12; i++) {
  add({
    category: "Beverages", subcategory: "Tea", name: "Tea", brand: "Village Blend",
    variant: `Blend ${i}`, selling_price: 200 + i * 10, selling_unit: "kg",
    aliases: alias([`blend ${i} chai`, "hinglish"]),
  });
}

// Dairy / eggs
const dairy = [
  ["Milk", "Loose cow", 50, "l", "doodh", "cow milk"],
  ["Milk", "Loose buffalo", 60, "l", "bhains doodh", "buffalo milk"],
  ["Curd", "Loose", 60, "kg", "dahi", "curd"],
  ["Butter", "White makkhan", 400, "kg", "makkhan", "white butter"],
  ["Paneer", "Fresh", 320, "kg", "paneer", "cottage cheese"],
  ["Eggs", "Farm", 7, "pc", "anda", "egg"],
  ["Eggs", "Brown farm", 9, "pc", "brown anda", "brown egg"],
];
for (const [name, variant, price, unit, a1, a2] of dairy) {
  add({
    category: "Dairy", subcategory: name, name, brand: "", variant, selling_price: price, selling_unit: unit,
    aliases: alias([a1, "hi"], [a2, "en"]),
  });
}
for (let i = 1; i <= 10; i++) {
  add({
    category: "Dairy", subcategory: "Milk packet", name: "Milk Packet", brand: "Local Dairy",
    variant: `${i}00ml style`, selling_price: 20 + i, selling_unit: "packet",
    aliases: alias([`milk packet ${i}`, "en"], ["doodh packet", "hi"]),
  });
}

// Vegetables / fruits
const veg = [
  ["Onion", "Nashik", 30], ["Potato", "Jyoti", 25], ["Tomato", "Local", 35],
  ["Garlic", "Loose", 120], ["Ginger", "Adrak", 80], ["Lemon", "Nimbu", 5],
  ["Green Chilli", "Hari mirch bunch", 10], ["Coriander", "Hara dhania bunch", 10],
  ["Spinach", "Palak bunch", 15], ["Methi", "Bunch", 15], ["Cabbage", "Band gobhi", 25],
  ["Cauliflower", "Phool gobhi", 40], ["Brinjal", "Bharta", 35], ["Okra", "Bhindi", 45],
  ["Bottle Gourd", "Lauki", 30], ["Ridge Gourd", "Turai", 35], ["Bitter Gourd", "Karela", 50],
  ["Carrot", "Gajar", 40], ["Radish", "Mooli", 25], ["Cucumber", "Kheera", 30],
  ["Pumpkin", "Kaddu", 20], ["Raw Banana", "Kaccha kela", 8], ["Peas", "Fresh matar", 60],
  ["Capsicum", "Shimla mirch", 70], ["Beans", "French", 55], ["Cluster Beans", "Gawar", 40],
  ["Drumstick", "Sahjan", 12], ["Coconut", "Nariyal", 35], ["Banana", "Robusta", 5],
  ["Papaya", "Local", 30],
];
for (const [name, variant, price] of veg) {
  const unit = ["Lemon", "Green Chilli", "Coriander", "Spinach", "Methi", "Raw Banana", "Drumstick", "Coconut", "Banana"].includes(name) ? "pc" : "kg";
  add({
    category: name === "Banana" || name === "Papaya" || name === "Coconut" ? "Fruits" : "Vegetables",
    subcategory: "Fresh", name, brand: "", variant, selling_price: price, selling_unit: unit,
    aliases: alias([name.toLowerCase(), "en"], [variant.toLowerCase(), "hi"]),
  });
}

// Detergents / soap / household
const detergents = [
  ["Detergent Bar", "Blue", 10, "pc", "sabun bar", "detergent bar"],
  ["Detergent Bar", "Green", 12, "pc", "washing bar", "kapde ka sabun"],
  ["Detergent Powder", "Loose", 80, "kg", "washing powder", "detergent powder"],
  ["Detergent Powder", "Wheel style", 90, "kg", "wheel powder", "wheel"],
  ["Detergent Powder", "Surf style", 120, "kg", "surf powder", "surf"],
  ["Dishwash Bar", "Vim style", 10, "pc", "bartan sabun", "dishwash"],
  ["Dishwash Liquid", "Bottle rate", 80, "pc", "dishwash liquid", "vim liquid"],
  ["Phenyl", "Black", 60, "l", "phenyl", "black phenyl"],
  ["Phenyl", "White", 55, "l", "white phenyl", "floor clean"],
  ["Floor Cleaner", "Local", 70, "l", "floor cleaner", "jhadu pani"],
  ["Toilet Cleaner", "Bottle", 75, "pc", "toilet cleaner", "harpic style"],
  ["Agarbatti", "Regular pack", 10, "packet", "agarbatti", "incense"],
  ["Agarbatti", "Premium pack", 20, "packet", "premium agarbatti", "scent stick"],
  ["Matchbox", "Regular", 1, "pc", "matchbox", "diya salai"],
  ["Candle", "White", 10, "pc", "candle", "mombatti"],
  ["Battery", "AA", 15, "pc", "AA battery", "pen battery"],
  ["Battery", "AAA", 15, "pc", "AAA battery", "remote battery"],
  ["Torch Cell", "Big", 25, "pc", "torch cell", "lantern cell"],
  ["Mosquito Coil", "Pack", 12, "packet", "machhar coil", "mosquito coil"],
  ["Napthalene", "Balls pack", 20, "packet", "kapoor ball", "naphthalene"],
];
for (const [name, variant, price, unit, a1, a2] of detergents) {
  add({
    category: "Household", subcategory: "Cleaning", name, brand: "Local", variant, selling_price: price, selling_unit: unit,
    aliases: alias([a1, "hinglish"], [a2, "en"]),
  });
}
for (let i = 1; i <= 15; i++) {
  add({
    category: "Detergents", subcategory: "Bar", name: "Detergent Bar", brand: "Gramin",
    variant: `Bar ${i}`, selling_price: 8 + i, selling_unit: "pc",
    aliases: alias([`detergent bar ${i}`, "en"], ["dhulai sabun", "hi"]),
  });
}

// Personal care
const personal = [
  ["Bath Soap", "Santoor style", 25, "pc"], ["Bath Soap", "Lifebuoy style", 20, "pc"],
  ["Bath Soap", "Local glycerine", 15, "pc"], ["Shampoo", "Sachet", 1, "pouch"],
  ["Shampoo", "Bottle small", 60, "pc"], ["Toothpaste", "Regular", 45, "pc"],
  ["Toothbrush", "Soft", 20, "pc"], ["Hair Oil", "Coconut", 40, "pc"],
  ["Hair Oil", "Amla", 35, "pc"], ["Face Cream", "Cold cream", 30, "pc"],
  ["Talcum", "Powder small", 45, "pc"], ["Sanitary Pad", "Regular pack", 35, "packet"],
];
for (const [name, variant, price, unit] of personal) {
  add({
    category: "Personal Care", subcategory: "Daily", name, brand: "Local", variant, selling_price: price, selling_unit: unit,
    aliases: alias([name.toLowerCase(), "en"], [variant.toLowerCase(), "hinglish"]),
  });
}
for (let i = 1; i <= 20; i++) {
  add({
    category: "Personal Care", subcategory: "Soap", name: "Bath Soap", brand: "Rural Care",
    variant: `Soap ${i}`, selling_price: 10 + i, selling_unit: "pc",
    aliases: alias([`soap ${i}`, "en"], ["nahane ka sabun", "hi"]),
  });
}

// Biscuits / snacks / sweets
const biscuits = [
  ["Good Day", "Britannia", "Butter", 35], ["Marie Gold", "Britannia", "Standard", 30],
  ["Parle-G", "Parle", "Glucose", 10], ["Parle-G", "Parle", "Large pack", 40],
  ["Monaco", "Parle", "Salted", 20], ["Krackjack", "Parle", "Sweet salty", 25],
  ["Bourbon", "Britannia", "Cream", 40], ["50-50", "Britannia", "Salted", 20],
  ["Hide & Seek", "Parle", "Chocolate", 30], ["Oregano", "Local", "Namkeen biscuit", 25],
];
for (const [name, brand, variant, price] of biscuits) {
  add({
    category: "Biscuits", subcategory: "Pack", name, brand, variant, selling_price: price, selling_unit: "packet",
    aliases: alias([name.toLowerCase(), "en"], [`${name.toLowerCase()} biscuit`, "hinglish"]),
  });
}
for (let i = 1; i <= 20; i++) {
  add({
    category: "Biscuits", subcategory: "Local", name: "Glucose Biscuit", brand: "Gramin Bakery",
    variant: `Pack ${i}`, selling_price: 5 + (i % 10), selling_unit: "packet",
    aliases: alias([`glucose ${i}`, "en"], ["biscuit packet", "hi"]),
  });
}

const snacks = [
  ["Bhujia", "Aloo", 55], ["Mixture", "Navratan", 60], ["Sev", "Thin", 50],
  ["Chivda", "Poha mix", 55], ["Gathiya", "Gujarati", 65], ["Namkeen", "Local mix", 45],
  ["Popcorn", "Plain", 20], ["Kurkure style", "Masala", 10], ["Chips", "Salted", 10],
  ["Roasted Chana", "Masala", 40],
];
for (const [name, variant, price] of snacks) {
  add({
    category: "Snacks", subcategory: "Namkeen", name, brand: "Local", variant, selling_price: price, selling_unit: "packet",
    aliases: alias([name.toLowerCase(), "hi"], [variant.toLowerCase(), "en"]),
  });
}
for (let i = 1; i <= 15; i++) {
  add({
    category: "Snacks", subcategory: "Toffee", name: "Toffee", brand: "Village Sweet",
    variant: `Jar rate ${i}`, selling_price: 1 + (i % 5), selling_unit: "pc",
    aliases: alias(["toffee", "en"], ["mithai toffee", "hi"]),
  });
}

const sweets = [
  ["Khoya", "Loose", 320, "kg"], ["Pedha", "Plain", 10, "pc"], ["Ladoo", "Besan", 15, "pc"],
  ["Jalebi", "Fresh", 200, "kg"], ["Imarti", "Fresh", 220, "kg"], ["Barfi", "Kaju style", 20, "pc"],
];
for (const [name, variant, price, unit] of sweets) {
  add({
    category: "Sweets", subcategory: "Mithai", name, brand: "Local Halwai", variant, selling_price: price, selling_unit: unit,
    aliases: alias([name.toLowerCase(), "hi"], [variant.toLowerCase(), "en"]),
  });
}

// Instant / condiments / bakery / stationery / farm
const instant = [
  ["Maggi style", "Noodles pack", 14, "packet"], ["Ready Mix", "Idli", 40, "packet"],
  ["Ready Mix", "Dosa", 45, "packet"], ["Papad", "Urad", 30, "packet"], ["Papad", "Potato", 35, "packet"],
];
for (const [name, variant, price, unit] of instant) {
  add({
    category: "Instant Food", subcategory: "Pack", name, brand: "Local", variant, selling_price: price, selling_unit: unit,
    aliases: alias([name.toLowerCase(), "en"], [variant.toLowerCase(), "hinglish"]),
  });
}

const condiments = [
  ["Pickle", "Mango", 160, "kg"], ["Pickle", "Lemon", 150, "kg"], ["Pickle", "Mixed", 140, "kg"],
  ["Sauce", "Tomato bottle", 60, "pc"], ["Vinegar", "White bottle", 35, "pc"],
  ["Soy Sauce", "Bottle", 50, "pc"], ["Chutney", "Dry garlic", 200, "kg"],
];
for (const [name, variant, price, unit] of condiments) {
  add({
    category: "Condiments", subcategory: "Kitchen", name, brand: "Local", variant, selling_price: price, selling_unit: unit,
    aliases: alias([name.toLowerCase(), "en"], [variant.toLowerCase(), "hi"]),
  });
}

for (let i = 1; i <= 8; i++) {
  add({
    category: "Bakery", subcategory: "Bread", name: "Bread", brand: "Local Bakery",
    variant: `Loaf ${i}`, selling_price: 25 + i, selling_unit: "pc",
    aliases: alias(["bread", "en"], ["double roti", "hi"]),
  });
}

const stationery = [
  ["Notebook", "Ruled", 20], ["Pen", "Blue ball", 5], ["Pencil", "HB", 3],
  ["Eraser", "White", 2], ["Sharpener", "Plastic", 3], ["Glue", "Stick", 10],
  ["Register", "Cash", 40], ["Envelope", "White", 2],
];
for (const [name, variant, price] of stationery) {
  add({
    category: "Stationery", subcategory: "School", name, brand: "Local", variant, selling_price: price, selling_unit: "pc",
    aliases: alias([name.toLowerCase(), "en"]),
  });
}

const farm = [
  ["Cattle Feed", "Pellet bag rate", 25, "kg"], ["Cattle Feed", "Wheat bran", 18, "kg"],
  ["Mustard Cake", "Khal", 22, "kg"], ["Chokar", "Wheat bran fine", 20, "kg"],
  ["Mineral Mixture", "Cattle", 80, "kg"],
];
for (const [name, variant, price, unit] of farm) {
  add({
    category: "Farm", subcategory: "Feed", name, brand: "Local", variant, selling_price: price, selling_unit: unit,
    aliases: alias([name.toLowerCase(), "en"], [variant.toLowerCase(), "hi"]),
  });
}

// Dry fruits
const dry = [
  ["Almond", "California style", 700], ["Cashew", "W320", 850], ["Raisin", "Black", 280],
  ["Raisin", "Golden", 320], ["Dates", "Kimia style", 250], ["Coconut Dry", "Grated", 220],
  ["Walnut", "Kernel", 900], ["Pistachio", "Salted", 1100],
];
for (const [name, variant, price] of dry) {
  add({
    category: "Dry Fruits", subcategory: "Loose", name, brand: "", variant, selling_price: price, selling_unit: "kg",
    aliases: alias([name.toLowerCase(), "en"]),
  });
}

// Fill to exactly 500 with numbered rural staples / pouches / packets
let n = 1;
while (products.length < 500) {
  const kind = n % 5;
  if (kind === 0) {
    add({
      category: "Staples", subcategory: "Fill", name: "Rice Broken", brand: "Mandi",
      variant: `Lot ${n}`, selling_price: 35 + (n % 20), selling_unit: "kg",
      aliases: alias(["tukda chawal", "hi"], [`broken rice ${n}`, "en"]),
    });
  } else if (kind === 1) {
    add({
      category: "Household", subcategory: "Fill", name: "Floor Broom", brand: "Local",
      variant: `Jhadu ${n}`, selling_price: 40 + (n % 15), selling_unit: "pc",
      aliases: alias(["jhadu", "hi"], ["broom", "en"]),
    });
  } else if (kind === 2) {
    add({
      category: "Snacks", subcategory: "Fill", name: "Namkeen Mix", brand: "Gramin",
      variant: `Pouch ${n}`, selling_price: 10 + (n % 20), selling_unit: "pouch",
      aliases: alias(["namkeen pouch", "hinglish"]),
    });
  } else if (kind === 3) {
    add({
      category: "Beverages", subcategory: "Fill", name: "Glucose Powder", brand: "Local",
      variant: `Jar ${n}`, selling_price: 90 + (n % 30), selling_unit: "pc",
      aliases: alias(["glucose", "en"], ["energy powder", "en"]),
    });
  } else {
    add({
      category: "Condiments", subcategory: "Fill", name: "Tamarind", brand: "",
      variant: `Imli lot ${n}`, selling_price: 80 + (n % 25), selling_unit: "kg",
      aliases: alias(["imli", "hi"], ["tamarind", "en"]),
    });
  }
  n += 1;
  if (n > 5000) break;
}

if (products.length !== 500) {
  throw new Error(`Expected 500 products, got ${products.length}`);
}

const counts = {};
for (const p of products) counts[p.category] = (counts[p.category] || 0) + 1;

const jsonPath = join(root, "tests", "fixtures", "rural-store-catalogue-500.json");
const mdPath = join(root, "tests", "fixtures", "RURAL_STORE_CATALOGUE_500.md");
writeFileSync(jsonPath, JSON.stringify(products, null, 2));

const md = [
  "# Rural Store Catalogue — 500 UAT Seed Items",
  "",
  "Human checklist for rural kirana voice billing UAT.",
  "",
  "## Category counts",
  "",
  "| Category | Count |",
  "| --- | ---: |",
  ...Object.keys(counts).sort().map((k) => `| ${k} | ${counts[k]} |`),
  `| **Total** | **${products.length}** |`,
  "",
  "## Numbered catalogue",
  "",
];
products.forEach((p, i) => {
  const aliases = (p.aliases || []).map((a) => a.alias).join("; ");
  md.push(`${i + 1}. **${p.category}${p.subcategory ? ` / ${p.subcategory}` : ""}** — ${p.name}${p.brand ? ` · ${p.brand}` : ""} · \`${p.variant || "-"}\` · **Rs ${p.selling_price}/${p.selling_unit}**`);
  if (aliases) md.push(`   - Aliases: ${aliases}`);
});
writeFileSync(mdPath, md.join("\n") + "\n");

console.log(JSON.stringify({ count: products.length, duplicates: 0, categories: counts, jsonPath, mdPath }, null, 2));
