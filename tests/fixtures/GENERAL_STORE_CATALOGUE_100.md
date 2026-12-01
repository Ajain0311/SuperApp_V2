# General Store Catalogue — 100 UAT Seed Items

Human-readable checklist for store-owner / worker voice billing UAT.
Source fixture: `tests/fixtures/general-store-catalogue-100.json` (UPSERT_CATALOGUE_PRODUCT shape; no `sku_code`; no stock fields).

## How to use

1. Owner seeds catalogue from the JSON (or enters items matching this list).
2. During mic tests, speak sample aliases (Hindi / Hinglish / English).
3. Price-as-identity examples: Rice **70 wala** vs **80 wala**; Surf Excel **Rs10** vs **Rs20** pouch.
4. Confirm matched catalogue price is billed (spoken price is identity only).

## Counts by category

| Category | Count |
| --- | ---: |
| Bakery | 2 |
| Beverages | 8 |
| Biscuits | 6 |
| Condiments | 4 |
| Dairy | 6 |
| Detergents | 10 |
| Dry Fruits | 3 |
| Fruits | 2 |
| Household | 3 |
| Instant Food | 2 |
| Oils | 5 |
| Personal Care | 9 |
| Pulses | 8 |
| Snacks | 4 |
| Spices | 7 |
| Staples | 14 |
| Stationery | 1 |
| Vegetables | 6 |
| **Total** | **100** |

## Numbered catalogue

1. **Staples / Rice** — Rice · India Gate · variant `70 wala` · **Rs 70.00/kg**
   - Aliases: chawal [hi]; 70 wala rice [hinglish]; 70 wale chawal [hinglish]; sasta chawal [hi]
2. **Staples / Rice** — Rice · India Gate · variant `80 wala` · **Rs 80.00/kg**
   - Aliases: 80 wala rice [hinglish]; 80 wale chawal [hinglish]; achha chawal [hi]
3. **Staples / Rice** — Basmati Rice · Daawat · variant `Rozana` · **Rs 95.00/kg**
   - Aliases: basmati [en]; basmati chawal [hi]
4. **Staples / Rice** — Sona Masoori Rice · (no brand) · variant `Loose` · **Rs 55.00/kg**
   - Aliases: sona masoori [en]; sonamasuri chawal [hinglish]
5. **Staples / Flour** — Atta · Aashirvaad · variant `Whole Wheat 5kg pack rate` · **Rs 48.00/kg**
   - Aliases: aata [hi]; gehu ka atta [hi]; wheat flour [en]
6. **Staples / Flour** — Atta · Fortune · variant `Chakki Fresh` · **Rs 45.00/kg**
   - Aliases: fortune atta [en]; chakki atta [hinglish]
7. **Staples / Flour** — Maida · (no brand) · variant `Loose` · **Rs 42.00/kg**
   - Aliases: maida [hi]; refined flour [en]
8. **Staples / Flour** — Besan · Fortune · variant `Fine` · **Rs 90.00/kg**
   - Aliases: besan [hi]; gram flour [en]; chane ka atta [hi]
9. **Staples / Sugar** — Sugar · (no brand) · variant `White Loose` · **Rs 46.00/kg**
   - Aliases: chini [hi]; shakkar [hi]; cheeni [hinglish]
10. **Staples / Sugar** — Jaggery · (no brand) · variant `Block` · **Rs 60.00/kg**
   - Aliases: gur [hi]; gud [hinglish]
11. **Staples / Salt** — Salt · Tata · variant `Iodized` · **Rs 28.00/kg**
   - Aliases: namak [hi]; tata namak [hinglish]
12. **Staples / Salt** — Rock Salt · Tata · variant `Sendha` · **Rs 40.00/kg**
   - Aliases: sendha namak [hi]; saindha namak [hinglish]
13. **Pulses / Dal** — Toor Dal · (no brand) · variant `Arhar Loose` · **Rs 160.00/kg**
   - Aliases: toor [en]; arhar dal [hi]; tuar dal [hinglish]
14. **Pulses / Dal** — Masoor Dal · (no brand) · variant `Red Loose` · **Rs 110.00/kg**
   - Aliases: masoor [hi]; masoor dal [hi]; red lentil [en]
15. **Pulses / Dal** — Mix Dal · (no brand) · variant `Loose Mix` · **Rs 120.00/kg**
   - Aliases: mix dal [en]; mili juli dal [hi]; mixed dal [hinglish]
16. **Pulses / Dal** — Moong Dal · (no brand) · variant `Dhuli` · **Rs 130.00/kg**
   - Aliases: moong [hi]; moong dal [hi]; yellow moong [en]
17. **Pulses / Dal** — Chana Dal · (no brand) · variant `Loose` · **Rs 95.00/kg**
   - Aliases: chana dal [hi]; chane ki dal [hinglish]
18. **Pulses / Dal** — Urad Dal · (no brand) · variant `Dhuli White` · **Rs 140.00/kg**
   - Aliases: urad [hi]; urad dal [hi]; kali dal white [hinglish]
19. **Pulses / Beans** — Rajma · (no brand) · variant `Jammu` · **Rs 150.00/kg**
   - Aliases: rajma [hi]; kidney beans [en]
20. **Pulses / Beans** — Kabuli Chana · (no brand) · variant `Large` · **Rs 100.00/kg**
   - Aliases: chole [hi]; kabuli chana [hi]; chickpeas [en]
21. **Oils / Cooking Oil** — Mustard Oil · Fortune · variant `Kachi Ghani` · **Rs 180.00/l**
   - Aliases: sarson tel [hi]; mustard oil [en]; sarso ka tel [hinglish]
22. **Oils / Cooking Oil** — Sunflower Oil · Fortune · variant `Refined` · **Rs 145.00/l**
   - Aliases: sunflower tel [hinglish]; fortune oil [en]
23. **Oils / Cooking Oil** — Soyabean Oil · Fortune · variant `Refined` · **Rs 135.00/l**
   - Aliases: soya oil [en]; soyabean tel [hinglish]
24. **Oils / Cooking Oil** — Groundnut Oil · Dhara · variant `Filtered` · **Rs 190.00/l**
   - Aliases: moongfali tel [hi]; groundnut oil [en]
25. **Oils / Ghee** — Ghee · Amul · variant `Pure Cow` · **Rs 620.00/kg**
   - Aliases: ghee [hi]; amul ghee [en]; desi ghee [hinglish]
26. **Spices / Powder** — Turmeric Powder · Everest · variant `100g pouch rate` · **Rs 280.00/kg**
   - Aliases: haldi [hi]; haldi powder [hinglish]; turmeric [en]
27. **Spices / Powder** — Red Chilli Powder · Everest · variant `Regular` · **Rs 320.00/kg**
   - Aliases: lal mirch [hi]; mirchi powder [hinglish]; chilli powder [en]
28. **Spices / Powder** — Coriander Powder · Everest · variant `Dhania` · **Rs 220.00/kg**
   - Aliases: dhania powder [hi]; dhaniya [hinglish]
29. **Spices / Blend** — Garam Masala · MDH · variant `Kitchen King style` · **Rs 450.00/kg**
   - Aliases: garam masala [hi]; mdh garam masala [en]
30. **Spices / Whole** — Cumin Seeds · (no brand) · variant `Jeera Loose` · **Rs 380.00/kg**
   - Aliases: jeera [hi]; zeera [hinglish]; cumin [en]
31. **Spices / Whole** — Mustard Seeds · (no brand) · variant `Rai Loose` · **Rs 120.00/kg**
   - Aliases: rai [hi]; sarson dana [hinglish]
32. **Spices / Whole** — Black Pepper · (no brand) · variant `Whole Loose` · **Rs 650.00/kg**
   - Aliases: kali mirch [hi]; black pepper [en]
33. **Beverages / Tea** — Tea · Tata Tea · variant `Gold` · **Rs 480.00/kg**
   - Aliases: chai [hi]; tata chai [hinglish]; tea leaves [en]
34. **Beverages / Tea** — Tea · Red Label · variant `Natural Care` · **Rs 420.00/kg**
   - Aliases: red label [en]; red label chai [hinglish]
35. **Beverages / Coffee** — Coffee · Nescafe · variant `Classic Jar rate` · **Rs 1200.00/kg**
   - Aliases: nescafe [en]; coffee powder [en]
36. **Dairy / Milk** — Milk · Amul · variant `Taaza 500ml` · **Rs 28.00/packet**
   - Aliases: doodh [hi]; amul milk [en]; half litre doodh [hinglish]
37. **Dairy / Milk** — Milk · Amul · variant `Taaza 1L` · **Rs 56.00/packet**
   - Aliases: one litre milk [en]; ek litre doodh [hinglish]
38. **Dairy / Curd** — Curd · Amul · variant `Masti Cup 400g` · **Rs 30.00/pc**
   - Aliases: dahi [hi]; curd [en]; amul dahi [hinglish]
39. **Dairy / Butter** — Butter · Amul · variant `100g` · **Rs 58.00/pc**
   - Aliases: makkhan [hi]; amul butter [en]
40. **Dairy / Paneer** — Paneer · Amul · variant `200g` · **Rs 90.00/pc**
   - Aliases: paneer [hi]; cottage cheese [en]
41. **Dairy / Eggs** — Eggs · (no brand) · variant `Farm Fresh` · **Rs 7.00/pc**
   - Aliases: anda [hi]; ande [hi]; egg [en]
42. **Bakery / Bread** — Bread · Britannia · variant `Regular White` · **Rs 40.00/pc**
   - Aliases: double roti [hi]; bread [en]
43. **Bakery / Bread** — Pav · (no brand) · variant `Soft Pack of 6` · **Rs 25.00/packet**
   - Aliases: pav [hi]; bun [en]
44. **Biscuits / Sweet** — Marie Gold · Britannia · variant `Standard Pack` · **Rs 30.00/packet**
   - Aliases: marie [en]; marie biscuit [hinglish]
45. **Biscuits / Sweet** — Good Day · Britannia · variant `Butter Cookies` · **Rs 35.00/packet**
   - Aliases: good day [en]; goodday biscuit [hinglish]
46. **Biscuits / Sweet** — Parle-G · Parle · variant `Glucose Large` · **Rs 10.00/packet**
   - Aliases: parle g [en]; parleji [hinglish]; glucose biscuit [en]
47. **Biscuits / Chocolate** — Hide and Seek · Parle · variant `Standard` · **Rs 30.00/packet**
   - Aliases: hide and seek [en]; chocolate biscuit [en]
48. **Biscuits / Chocolate** — Bourbon · Britannia · variant `Cream` · **Rs 40.00/packet**
   - Aliases: bourbon [en]; bourbon biscuit [en]
49. **Biscuits / Salty** — Monaco · Parle · variant `Classic` · **Rs 20.00/packet**
   - Aliases: monaco [en]; salty biscuit [en]
50. **Snacks / Chips** — Lays Classic · Lays · variant `Salted Rs20` · **Rs 20.00/packet**
   - Aliases: lays [en]; chips [en]; aloo chips [hinglish]
51. **Snacks / Namkeen** — Kurkure · Kurkure · variant `Masala Munch Rs20` · **Rs 20.00/packet**
   - Aliases: kurkure [en]; masala kurkure [hinglish]
52. **Snacks / Namkeen** — Haldiram Bhujia · Haldiram · variant `Aloo Bhujia 200g` · **Rs 55.00/packet**
   - Aliases: bhujia [hi]; aloo bhujia [hi]; haldiram namkeen [hinglish]
53. **Snacks / Namkeen** — Mixture · Haldiram · variant `Navratan 200g` · **Rs 60.00/packet**
   - Aliases: mixture [en]; navratan mixture [hinglish]
54. **Instant Food / Noodles** — Maggi Noodles · Maggi · variant `Masala 2-Minute` · **Rs 14.00/packet**
   - Aliases: maggi [en]; maggi noodles [en]; 2 minute maggi [hinglish]
55. **Instant Food / Noodles** — Yippee Noodles · Sunfeast · variant `Magic Masala` · **Rs 12.00/packet**
   - Aliases: yippee [en]; yippee noodles [en]
56. **Staples / Breakfast** — Poha · (no brand) · variant `Thick Loose` · **Rs 50.00/kg**
   - Aliases: poha [hi]; chivda rice [hinglish]; flattened rice [en]
57. **Staples / Breakfast** — Sooji · (no brand) · variant `Rava Loose` · **Rs 48.00/kg**
   - Aliases: sooji [hi]; rava [hi]; semolina [en]
58. **Detergents / Detergent** — Surf Excel · Surf Excel · variant `Rs10 Pouch` · **Rs 10.00/pouch**
   - Aliases: surf excel 10 [en]; das rupaye wala surf [hinglish]; surf 10 wala [hinglish]
59. **Detergents / Detergent** — Surf Excel · Surf Excel · variant `Rs20 Pouch` · **Rs 20.00/pouch**
   - Aliases: surf excel 20 [en]; bees rupaye wala surf [hinglish]; surf 20 wala [hinglish]
60. **Detergents / Detergent** — Surf Excel Easy Wash · Surf Excel · variant `1kg Pack` · **Rs 145.00/pc**
   - Aliases: surf excel kilo [hinglish]; detergent powder [en]
61. **Detergents / Detergent** — Tide · Tide · variant `Jasmine Rose Rs10` · **Rs 10.00/pouch**
   - Aliases: tide 10 [en]; tide pouch [en]
62. **Detergents / Bar** — Rin · Rin · variant `Advanced Bar` · **Rs 15.00/pc**
   - Aliases: rin [en]; rin sabun [hinglish]
63. **Detergents / Dishwash** — Vim Bar · Vim · variant `Lemon` · **Rs 20.00/pc**
   - Aliases: vim [en]; bartan sabun [hi]; dishwash bar [en]
64. **Detergents / Dishwash** — Vim Liquid · Vim · variant `500ml` · **Rs 110.00/pc**
   - Aliases: vim liquid [en]; dishwash liquid [en]
65. **Detergents / Toilet Cleaner** — Harpic · Harpic · variant `Original 500ml` · **Rs 95.00/pc**
   - Aliases: harpic [en]; toilet cleaner [en]
66. **Detergents / Floor Cleaner** — Lizol · Lizol · variant `Citrus 500ml` · **Rs 99.00/pc**
   - Aliases: lizol [en]; floor cleaner [en]
67. **Personal Care / Soap** — Lifebuoy Soap · Lifebuoy · variant `Total 125g` · **Rs 30.00/pc**
   - Aliases: lifebuoy [en]; lifebuoy sabun [hinglish]
68. **Personal Care / Soap** — Lux Soap · Lux · variant `Velvet Touch` · **Rs 35.00/pc**
   - Aliases: lux [en]; lux sabun [hinglish]
69. **Personal Care / Soap** — Dove Soap · Dove · variant `Cream Beauty Bar` · **Rs 55.00/pc**
   - Aliases: dove [en]; dove sabun [hinglish]
70. **Personal Care / Soap** — Dettol Soap · Dettol · variant `Original` · **Rs 40.00/pc**
   - Aliases: dettol sabun [hinglish]; dettol soap [en]
71. **Personal Care / Hair** — Clinic Plus Shampoo · Clinic Plus · variant `Rs3 Sachet` · **Rs 3.00/pouch**
   - Aliases: clinic plus [en]; shampoo sachet [en]
72. **Personal Care / Hair** — Sunsilk Shampoo · Sunsilk · variant `Black Shine 180ml` · **Rs 120.00/pc**
   - Aliases: sunsilk [en]; shampoo bottle [en]
73. **Personal Care / Oral Care** — Colgate Toothpaste · Colgate · variant `Strong Teeth 100g` · **Rs 62.00/pc**
   - Aliases: colgate [en]; toothpaste [en]; dant manjan paste [hinglish]
74. **Personal Care / Oral Care** — Colgate Toothbrush · Colgate · variant `Zig Zag Soft` · **Rs 25.00/pc**
   - Aliases: toothbrush [en]; brush [en]
75. **Personal Care / Soap** — Nirma Beauty Soap · Nirma · variant `75g` · **Rs 12.00/pc**
   - Aliases: nirma sabun [hinglish]; nirma soap [en]
76. **Detergents / Detergent** — Ghadi Detergent · Ghadi · variant `1kg` · **Rs 68.00/pc**
   - Aliases: ghadi [hi]; ghadi powder [hinglish]
77. **Vegetables / Fresh** — Onion · (no brand) · variant `Local` · **Rs 30.00/kg**
   - Aliases: pyaz [hi]; pyaaz [hinglish]; onion [en]
78. **Vegetables / Fresh** — Potato · (no brand) · variant `Local` · **Rs 25.00/kg**
   - Aliases: aloo [hi]; alu [hinglish]; potato [en]
79. **Vegetables / Fresh** — Tomato · (no brand) · variant `Local` · **Rs 40.00/kg**
   - Aliases: tamatar [hi]; tomato [en]
80. **Vegetables / Fresh** — Green Chilli · (no brand) · variant `Local` · **Rs 60.00/kg**
   - Aliases: hari mirch [hi]; mirchi [hi]
81. **Vegetables / Fresh** — Lemon · (no brand) · variant `Loose` · **Rs 5.00/pc**
   - Aliases: nimbu [hi]; lemon [en]
82. **Vegetables / Fresh** — Coriander Leaves · (no brand) · variant `Bunch` · **Rs 10.00/pc**
   - Aliases: dhaniya patta [hi]; hara dhania [hinglish]
83. **Fruits / Fresh** — Bananas · (no brand) · variant `Robusta Dozen rate each` · **Rs 5.00/pc**
   - Aliases: kela [hi]; kele [hi]; banana [en]
84. **Fruits / Fresh** — Apples · (no brand) · variant `Shimla` · **Rs 180.00/kg**
   - Aliases: seb [hi]; apple [en]
85. **Beverages / Soft Drink** — Coca Cola · Coca Cola · variant `750ml PET` · **Rs 40.00/pc**
   - Aliases: coke [en]; cola [en]; coca cola [en]
86. **Beverages / Soft Drink** — Thums Up · Thums Up · variant `750ml PET` · **Rs 40.00/pc**
   - Aliases: thums up [en]; thumsup [en]
87. **Beverages / Soft Drink** — Sprite · Sprite · variant `750ml PET` · **Rs 40.00/pc**
   - Aliases: sprite [en]; lemon soda [en]
88. **Beverages / Water** — Bisleri Water · Bisleri · variant `1L` · **Rs 20.00/pc**
   - Aliases: bisleri [en]; mineral water [en]; paani bottle [hinglish]
89. **Beverages / Juice** — Real Juice · Real · variant `Mixed Fruit 1L` · **Rs 110.00/pc**
   - Aliases: real juice [en]; mixed fruit juice [en]
90. **Condiments / Sauce** — Ketchup · Kissan · variant `Tomato 500g` · **Rs 95.00/pc**
   - Aliases: ketchup [en]; tomato sauce [en]; kissan sauce [hinglish]
91. **Condiments / Pickle** — Pickle · Mother's Recipe · variant `Mango 400g` · **Rs 120.00/pc**
   - Aliases: achar [hi]; aam ka achar [hi]; mango pickle [en]
92. **Condiments / Spread** — Jam · Kissan · variant `Mixed Fruit 500g` · **Rs 145.00/pc**
   - Aliases: jam [en]; kissan jam [en]
93. **Condiments / Sweetener** — Honey · Dabur · variant `250g` · **Rs 140.00/pc**
   - Aliases: shahad [hi]; honey [en]; dabur honey [en]
94. **Dry Fruits / Nuts** — Cashew · (no brand) · variant `W320 Loose` · **Rs 850.00/kg**
   - Aliases: kaju [hi]; cashew [en]
95. **Dry Fruits / Nuts** — Almonds · (no brand) · variant `California` · **Rs 780.00/kg**
   - Aliases: badam [hi]; almond [en]
96. **Dry Fruits / Nuts** — Raisins · (no brand) · variant `Black Loose` · **Rs 320.00/kg**
   - Aliases: kishmish [hi]; raisin [en]
97. **Household / Puja** — Agarbatti · Cycle · variant `Three In One` · **Rs 35.00/packet**
   - Aliases: agarbatti [hi]; incense [en]; agarbatti stick [hinglish]
98. **Household / Utility** — Matchbox · Homelites · variant `Standard` · **Rs 2.00/pc**
   - Aliases: matchbox [en]; diya salai [hi]; matches [en]
99. **Household / Utility** — Candle · (no brand) · variant `White Pack of 6` · **Rs 30.00/packet**
   - Aliases: candle [en]; mombatti [hi]
100. **Stationery / Books** — Notebook · Classmate · variant `172 Pages Single Line` · **Rs 50.00/pc**
   - Aliases: copy [en]; notebook [en]; classmate copy [hinglish]

## Voice mic focus set (sample phrases)

- `do kilo 70 wale chawal`
- `ek kilo 80 wala rice`
- `aadha kilo toor dal` / `masoor` / `mix dal`
- `surf excel das rupaye wala` and `surf 20 wala`
- `ek litre sarson tel` / `fortune oil`
- `do kilo aata` / `chini` / `tata namak`
- `amul doodh half litre` / `ek dozen anda`
- `parle g` / `maggi` / `lays`
- `haldi` / `lal mirch` / `jeera`
