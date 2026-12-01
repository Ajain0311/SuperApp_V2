# Rural Store Catalogue — 500 Kirana Items

Human-readable checklist for rural Indian kirana / general-store voice billing UAT.
Source fixture: `tests/fixtures/rural-store-catalogue-500.json` (UPSERT_CATALOGUE_PRODUCT shape; no `sku_code`; no stock fields).

## How to use

1. Owner seeds catalogue from the JSON (or enters items matching this list).
2. During mic tests, speak sample aliases (Hindi / Hinglish / English / local).
3. Price-as-identity examples: Rice **70 wala**, Toor Dal **120 wala**, Surf Excel **Rs10** pouch.
4. Confirm matched catalogue price is billed (spoken price is identity only).
5. Do not include tobacco, beedi, gutka, or alcohol.

## Counts by category

| Category | Count |
| --- | ---: |
| Beverages | 29 |
| Biscuits | 20 |
| Condiments | 16 |
| Confectionery | 16 |
| Dairy | 24 |
| Detergents | 28 |
| Dry Fruits | 12 |
| Fruits | 9 |
| Household | 45 |
| Instant Food | 21 |
| Oils | 24 |
| Personal Care | 42 |
| Pulses | 28 |
| Snacks | 15 |
| Spices | 44 |
| Staples | 84 |
| Stationery | 11 |
| Vegetables | 32 |
| **Total** | **500** |

## Numbered catalogue

1. **Staples / Rice** — Rice · variant `40 wala` · **Rs 40.00/kg**
   - Aliases: chawal [hi]; 40 wala rice [hinglish]; 40 wale chawal [hinglish]; 40 ka chawal [hi]

2. **Staples / Rice** — Rice · variant `45 wala` · **Rs 45.00/kg**
   - Aliases: chawal [hi]; 45 wala rice [hinglish]; 45 wale chawal [hinglish]; 45 ka chawal [hi]

3. **Staples / Rice** — Rice · variant `50 wala` · **Rs 50.00/kg**
   - Aliases: chawal [hi]; 50 wala rice [hinglish]; 50 wale chawal [hinglish]; 50 ka chawal [hi]

4. **Staples / Rice** — Rice · variant `55 wala` · **Rs 55.00/kg**
   - Aliases: chawal [hi]; 55 wala rice [hinglish]; 55 wale chawal [hinglish]; 55 ka chawal [hi]

5. **Staples / Rice** — Rice · variant `60 wala` · **Rs 60.00/kg**
   - Aliases: chawal [hi]; 60 wala rice [hinglish]; 60 wale chawal [hinglish]; 60 ka chawal [hi]

6. **Staples / Rice** — Rice · variant `65 wala` · **Rs 65.00/kg**
   - Aliases: chawal [hi]; 65 wala rice [hinglish]; 65 wale chawal [hinglish]; 65 ka chawal [hi]

7. **Staples / Rice** — Rice · India Gate · variant `70 wala` · **Rs 70.00/kg**
   - Aliases: chawal [hi]; 70 wala rice [hinglish]; 70 wale chawal [hinglish]; 70 ka chawal [hi]

8. **Staples / Rice** — Rice · India Gate · variant `75 wala` · **Rs 75.00/kg**
   - Aliases: chawal [hi]; 75 wala rice [hinglish]; 75 wale chawal [hinglish]; 75 ka chawal [hi]

9. **Staples / Rice** — Rice · Daawat · variant `80 wala` · **Rs 80.00/kg**
   - Aliases: chawal [hi]; 80 wala rice [hinglish]; 80 wale chawal [hinglish]; 80 ka chawal [hi]

10. **Staples / Rice** — Rice · Daawat · variant `85 wala` · **Rs 85.00/kg**
   - Aliases: chawal [hi]; 85 wala rice [hinglish]; 85 wale chawal [hinglish]; 85 ka chawal [hi]

11. **Staples / Rice** — Rice · India Gate · variant `90 wala` · **Rs 90.00/kg**
   - Aliases: chawal [hi]; 90 wala rice [hinglish]; 90 wale chawal [hinglish]; 90 ka chawal [hi]

12. **Staples / Rice** — Rice · Daawat · variant `95 wala` · **Rs 95.00/kg**
   - Aliases: chawal [hi]; 95 wala rice [hinglish]; 95 wale chawal [hinglish]; 95 ka chawal [hi]

13. **Staples / Rice** — Rice · Kohinoor · variant `100 wala` · **Rs 100.00/kg**
   - Aliases: chawal [hi]; 100 wala rice [hinglish]; 100 wale chawal [hinglish]; 100 ka chawal [hi]

14. **Staples / Rice** — Rice · Kohinoor · variant `110 wala` · **Rs 110.00/kg**
   - Aliases: chawal [hi]; 110 wala rice [hinglish]; 110 wale chawal [hinglish]; 110 ka chawal [hi]

15. **Staples / Rice** — Rice · India Gate · variant `120 wala` · **Rs 120.00/kg**
   - Aliases: chawal [hi]; 120 wala rice [hinglish]; 120 wale chawal [hinglish]; 120 ka chawal [hi]

16. **Staples / Rice** — Basmati Rice · Daawat · variant `Rozana` · **Rs 95.00/kg**
   - Aliases: basmati [en]; basmati chawal [hi]; daawat basmati [en]

17. **Staples / Rice** — Basmati Rice · India Gate · variant `Classic` · **Rs 120.00/kg**
   - Aliases: india gate basmati [en]; classic basmati [en]

18. **Staples / Rice** — Basmati Rice · Kohinoor · variant `Charminar` · **Rs 105.00/kg**
   - Aliases: kohinoor basmati [en]; charminar rice [en]

19. **Staples / Rice** — Sona Masoori Rice · variant `Loose` · **Rs 52.00/kg**
   - Aliases: sona masoori [en]; sonamasuri chawal [hinglish]

20. **Staples / Rice** — Sona Masoori Rice · variant `50 wala` · **Rs 50.00/kg**
   - Aliases: 50 wala sona masoori [hinglish]; sasta sona masoori [hinglish]

21. **Staples / Rice** — Kolam Rice · variant `Loose` · **Rs 48.00/kg**
   - Aliases: kolam [en]; kolam chawal [hi]

22. **Staples / Rice** — Kolam Rice · variant `55 wala` · **Rs 55.00/kg**
   - Aliases: 55 wala kolam [hinglish]

23. **Staples / Rice** — Broken Rice · variant `Loose` · **Rs 32.00/kg**
   - Aliases: tukda chawal [hi]; broken rice [en]; kanji chawal [local]

24. **Staples / Rice** — Broken Rice · variant `28 wala` · **Rs 28.00/kg**
   - Aliases: 28 wala tukda [hinglish]; sasta tukda [hi]

25. **Staples / Rice** — Idli Rice · variant `Loose` · **Rs 46.00/kg**
   - Aliases: idli rice [en]; idli chawal [hi]

26. **Staples / Rice** — Jeera Samba Rice · variant `Loose` · **Rs 72.00/kg**
   - Aliases: jeera samba [en]; samba chawal [hi]

27. **Staples / Rice** — Ponni Rice · variant `Loose` · **Rs 58.00/kg**
   - Aliases: ponni [en]; ponni chawal [hi]

28. **Staples / Rice** — Raw Rice · variant `Loose` · **Rs 42.00/kg**
   - Aliases: kacha chawal [hi]; raw rice [en]

29. **Staples / Rice** — Steam Rice · variant `Loose` · **Rs 50.00/kg**
   - Aliases: steam rice [en]; steam chawal [hinglish]

30. **Staples / Rice** — Boiled Rice · variant `Loose` · **Rs 44.00/kg**
   - Aliases: ukda chawal [hi]; boiled rice [en]

31. **Staples / Flour** — Atta · Aashirvaad · variant `Whole Wheat` · **Rs 48.00/kg**
   - Aliases: aata [hi]; gehu ka atta [hi]; wheat flour [en]

32. **Staples / Flour** — Atta · Fortune · variant `Chakki Fresh` · **Rs 45.00/kg**
   - Aliases: fortune atta [en]; chakki atta [hinglish]

33. **Staples / Flour** — Atta · Pillsbury · variant `Chakki Fresh` · **Rs 47.00/kg**
   - Aliases: pillsbury atta [en]; pillsbury aata [hinglish]

34. **Staples / Flour** — Atta · variant `Loose Mill` · **Rs 40.00/kg**
   - Aliases: mill atta [hinglish]; chakki ka aata [hi]; loose atta [en]

35. **Staples / Flour** — Atta · Aashirvaad · variant `Select` · **Rs 52.00/kg**
   - Aliases: aashirvaad select [en]; select atta [en]

36. **Staples / Flour** — Atta · Fortune · variant `5kg pack rate` · **Rs 44.00/kg**
   - Aliases: fortune 5kg atta [hinglish]

37. **Staples / Flour** — Maida · variant `Loose` · **Rs 42.00/kg**
   - Aliases: maida [hi]; refined flour [en]

38. **Staples / Flour** — Maida · Fortune · variant `Premium` · **Rs 46.00/kg**
   - Aliases: fortune maida [en]

39. **Staples / Flour** — Besan · Fortune · variant `Fine` · **Rs 90.00/kg**
   - Aliases: besan [hi]; gram flour [en]; chane ka atta [hi]

40. **Staples / Flour** — Besan · variant `Loose` · **Rs 85.00/kg**
   - Aliases: loose besan [en]; sasta besan [hi]

41. **Staples / Flour** — Besan · Fortune · variant `Coarse` · **Rs 88.00/kg**
   - Aliases: mota besan [hi]; coarse besan [en]

42. **Staples / Flour** — Suji · variant `Loose` · **Rs 48.00/kg**
   - Aliases: suji [hi]; rava [hi]; semolina [en]

43. **Staples / Flour** — Suji · Fortune · variant `Fine` · **Rs 52.00/kg**
   - Aliases: fortune suji [en]; fine rava [hinglish]

44. **Staples / Flour** — Rava · variant `Bombay` · **Rs 50.00/kg**
   - Aliases: bombay rava [en]; bombay suji [hinglish]

45. **Staples / Flour** — Bajra Flour · variant `Loose` · **Rs 38.00/kg**
   - Aliases: bajra atta [hi]; pearl millet flour [en]; bajri ka atta [local]

46. **Staples / Flour** — Bajra · variant `Whole Grain` · **Rs 32.00/kg**
   - Aliases: bajra [hi]; bajri [local]; pearl millet [en]

47. **Staples / Flour** — Jowar Flour · variant `Loose` · **Rs 40.00/kg**
   - Aliases: jowar atta [hi]; sorghum flour [en]; jwari atta [local]

48. **Staples / Flour** — Jowar · variant `Whole Grain` · **Rs 34.00/kg**
   - Aliases: jowar [hi]; jwari [local]; sorghum [en]

49. **Staples / Flour** — Ragi Flour · variant `Loose` · **Rs 55.00/kg**
   - Aliases: ragi atta [hi]; nachni atta [local]; finger millet flour [en]

50. **Staples / Flour** — Ragi · variant `Whole Grain` · **Rs 48.00/kg**
   - Aliases: ragi [hi]; nachni [local]; finger millet [en]

51. **Staples / Flour** — Makki Atta · variant `Loose` · **Rs 36.00/kg**
   - Aliases: makki atta [hi]; corn flour rural [en]; makai ka atta [hi]

52. **Staples / Flour** — Multigrain Atta · Aashirvaad · variant `Standard` · **Rs 58.00/kg**
   - Aliases: multigrain atta [en]; multi grain aata [hinglish]

53. **Staples / Flour** — Dalia · variant `Broken Wheat` · **Rs 45.00/kg**
   - Aliases: dalia [hi]; lapsi [hi]; broken wheat [en]

54. **Staples / Flour** — Poha · variant `Thick` · **Rs 50.00/kg**
   - Aliases: poha [hi]; chivda raw [hinglish]; beaten rice [en]

55. **Staples / Flour** — Poha · variant `Thin` · **Rs 52.00/kg**
   - Aliases: patla poha [hi]; thin poha [en]

56. **Staples / Flour** — Poha · Mohun · variant `Medium` · **Rs 55.00/kg**
   - Aliases: mohun poha [en]

57. **Staples / Flour** — Sabudana · variant `Loose` · **Rs 70.00/kg**
   - Aliases: sabudana [hi]; sago [en]; sabudana dana [hinglish]

58. **Staples / Flour** — Wheat Bran · variant `Loose` · **Rs 30.00/kg**
   - Aliases: chokar [hi]; wheat bran [en]

59. **Staples / Sugar** — Sugar · variant `White Loose` · **Rs 46.00/kg**
   - Aliases: chini [hi]; shakkar [hi]; sugar [en]

60. **Staples / Sugar** — Sugar · variant `Mishri` · **Rs 80.00/kg**
   - Aliases: mishri [hi]; rock sugar [en]

61. **Staples / Sugar** — Sugar · Madhur · variant `Crystal` · **Rs 48.00/kg**
   - Aliases: madhur sugar [en]; madhur chini [hinglish]

62. **Staples / Sugar** — Sugar · variant `Bura` · **Rs 50.00/kg**
   - Aliases: bura chini [hi]; powdered sugar [en]

63. **Staples / Jaggery** — Jaggery · variant `Kolhapuri` · **Rs 55.00/kg**
   - Aliases: gur [hi]; gud [hi]; jaggery [en]

64. **Staples / Jaggery** — Jaggery · variant `Organic Block` · **Rs 65.00/kg**
   - Aliases: organic gur [en]; desi gud [hinglish]

65. **Staples / Jaggery** — Jaggery Powder · variant `Loose` · **Rs 70.00/kg**
   - Aliases: gur powder [hinglish]; gud powder [hi]

66. **Staples / Jaggery** — Jaggery · variant `Nolen` · **Rs 90.00/kg**
   - Aliases: nolen gur [hi]; date palm jaggery [en]

67. **Staples / Salt** — Salt · Tata · variant `Iodized` · **Rs 22.00/kg**
   - Aliases: namak [hi]; tata namak [hinglish]; salt [en]

68. **Staples / Salt** — Salt · Tata · variant `Lite` · **Rs 35.00/kg**
   - Aliases: tata lite [en]; low sodium salt [en]

69. **Staples / Salt** — Salt · variant `Sendha` · **Rs 40.00/kg**
   - Aliases: sendha namak [hi]; rock salt [en]

70. **Staples / Salt** — Salt · variant `Kala Namak` · **Rs 60.00/kg**
   - Aliases: kala namak [hi]; black salt [en]

71. **Staples / Salt** — Salt · Catch · variant `Iodized` · **Rs 24.00/kg**
   - Aliases: catch salt [en]; catch namak [hinglish]

72. **Staples / Salt** — Salt · variant `Crystal Loose` · **Rs 18.00/kg**
   - Aliases: moti namak [hi]; crystal salt [en]

73. **Pulses / Dal** — Toor Dal · variant `Loose` · **Rs 140.00/kg**
   - Aliases: arhar dal [hi]; toor dal [en]; tuvar dal [hi]

74. **Pulses / Dal** — Toor Dal · variant `Fatka` · **Rs 155.00/kg**
   - Aliases: fatka arhar [hinglish]; polished toor [en]

75. **Pulses / Dal** — Toor Dal · Tata Sampann · variant `Unpolished` · **Rs 165.00/kg**
   - Aliases: tata toor [en]; sampann arhar [hinglish]

76. **Pulses / Dal** — Toor Dal · variant `120 wala` · **Rs 120.00/kg**
   - Aliases: 120 wala arhar [hinglish]; sasti arhar [hi]

77. **Pulses / Dal** — Moong Dal · variant `Dhuli` · **Rs 130.00/kg**
   - Aliases: moong dal [hi]; yellow moong [en]; dhuli moong [hi]

78. **Pulses / Dal** — Moong Dal · variant `Chilka` · **Rs 120.00/kg**
   - Aliases: chilka moong [hi]; split moong with skin [en]

79. **Pulses / Dal** — Moong Whole · variant `Loose` · **Rs 115.00/kg**
   - Aliases: sabut moong [hi]; whole moong [en]

80. **Pulses / Dal** — Moong Dal · Tata Sampann · variant `Unpolished` · **Rs 145.00/kg**
   - Aliases: tata moong [en]

81. **Pulses / Dal** — Chana Dal · variant `Loose` · **Rs 90.00/kg**
   - Aliases: chana dal [hi]; bengal gram dal [en]

82. **Pulses / Dal** — Chana Dal · variant `80 wala` · **Rs 80.00/kg**
   - Aliases: 80 wala chana dal [hinglish]

83. **Pulses / Dal** — Chana Dal · Tata Sampann · variant `Unpolished` · **Rs 105.00/kg**
   - Aliases: tata chana dal [en]

84. **Pulses / Dal** — Kala Chana · variant `Loose` · **Rs 75.00/kg**
   - Aliases: kala chana [hi]; black chickpea [en]; desi chana [hinglish]

85. **Pulses / Dal** — Kabuli Chana · variant `Loose` · **Rs 95.00/kg**
   - Aliases: kabuli chana [hi]; white chana [en]; chickpea [en]

86. **Pulses / Dal** — Masoor Dal · variant `Dhuli` · **Rs 95.00/kg**
   - Aliases: masoor dal [hi]; red lentil [en]; masar dal [local]

87. **Pulses / Dal** — Masoor Whole · variant `Loose` · **Rs 85.00/kg**
   - Aliases: sabut masoor [hi]; whole masoor [en]

88. **Pulses / Dal** — Masoor Dal · variant `70 wala` · **Rs 70.00/kg**
   - Aliases: 70 wala masoor [hinglish]

89. **Pulses / Dal** — Urad Dal · variant `Dhuli` · **Rs 135.00/kg**
   - Aliases: urad dal [hi]; black gram dal [en]; dhuli urad [hi]

90. **Pulses / Dal** — Urad Dal · variant `Chilka` · **Rs 125.00/kg**
   - Aliases: chilka urad [hi]

91. **Pulses / Dal** — Urad Whole · variant `Loose` · **Rs 120.00/kg**
   - Aliases: sabut urad [hi]; whole urad [en]; maa ki dal [hi]

92. **Pulses / Dal** — Urad Dal · variant `Washer` · **Rs 140.00/kg**
   - Aliases: urad washer [hinglish]; white urad [en]

93. **Pulses / Dal** — Rajma · variant `Jammu` · **Rs 130.00/kg**
   - Aliases: rajma [hi]; kidney beans [en]; jammu rajma [en]

94. **Pulses / Dal** — Rajma · variant `Chitra` · **Rs 120.00/kg**
   - Aliases: chitra rajma [hi]; spotted rajma [en]

95. **Pulses / Dal** — Lobia · variant `Loose` · **Rs 90.00/kg**
   - Aliases: lobia [hi]; chawli [hi]; black eyed beans [en]

96. **Pulses / Dal** — Soybean · variant `Loose` · **Rs 70.00/kg**
   - Aliases: soyabean [en]; soya bean [en]; bhatmas [local]

97. **Pulses / Dal** — Kulthi Dal · variant `Loose` · **Rs 100.00/kg**
   - Aliases: kulthi [hi]; horse gram [en]; kulith [local]

98. **Pulses / Dal** — Mix Dal · variant `Loose` · **Rs 110.00/kg**
   - Aliases: mix dal [en]; panchmel dal [hi]; dal mix [hinglish]

99. **Pulses / Dal** — Green Peas Dry · variant `Loose` · **Rs 100.00/kg**
   - Aliases: sukha matar [hi]; dry green peas [en]

100. **Pulses / Dal** — White Peas · variant `Loose` · **Rs 80.00/kg**
   - Aliases: safed matar [hi]; vatana [hi]; white peas [en]

101. **Oils / Cooking Oil** — Mustard Oil · Fortune · variant `Kachi Ghani 1L` · **Rs 165.00/l**
   - Aliases: sarson tel [hi]; fortune mustard [en]; kachi ghani [hi]

102. **Oils / Cooking Oil** — Mustard Oil · Fortune · variant `Kachi Ghani Loose rate` · **Rs 155.00/l**
   - Aliases: fortune sarson [hinglish]

103. **Oils / Cooking Oil** — Mustard Oil · Engine · variant `Kachi Ghani` · **Rs 150.00/l**
   - Aliases: engine tel [hinglish]; engine mustard [en]

104. **Oils / Cooking Oil** — Mustard Oil · variant `Loose Mill` · **Rs 140.00/l**
   - Aliases: ghani tel [hi]; mill mustard oil [en]; kolhu tel [local]

105. **Oils / Cooking Oil** — Mustard Oil · Emami · variant `Healthy & Tasty` · **Rs 160.00/l**
   - Aliases: emami mustard [en]; emami sarson [hinglish]

106. **Oils / Cooking Oil** — Sunflower Oil · Fortune · variant `Refined 1L` · **Rs 145.00/l**
   - Aliases: fortune sunflower [en]; surajmukhi tel [hi]

107. **Oils / Cooking Oil** — Sunflower Oil · Saffola · variant `Gold` · **Rs 175.00/l**
   - Aliases: saffola gold [en]; saffola tel [hinglish]

108. **Oils / Cooking Oil** — Sunflower Oil · Gemini · variant `Refined` · **Rs 140.00/l**
   - Aliases: gemini oil [en]; gemini tel [hinglish]

109. **Oils / Cooking Oil** — Sunflower Oil · variant `Loose` · **Rs 130.00/l**
   - Aliases: loose sunflower [en]; sasta surajmukhi [hi]

110. **Oils / Cooking Oil** — Groundnut Oil · Fortune · variant `Refined` · **Rs 170.00/l**
   - Aliases: mungfali tel [hi]; groundnut oil [en]; peanut oil [en]

111. **Oils / Cooking Oil** — Groundnut Oil · variant `Cold Pressed` · **Rs 185.00/l**
   - Aliases: kolhu mungfali [local]; cold pressed groundnut [en]

112. **Oils / Cooking Oil** — Soyabean Oil · Fortune · variant `Refined` · **Rs 135.00/l**
   - Aliases: soya tel [hinglish]; soyabean oil [en]

113. **Oils / Cooking Oil** — Soyabean Oil · Fortune · variant `130 wala` · **Rs 130.00/l**
   - Aliases: 130 wala soya [hinglish]

114. **Oils / Cooking Oil** — Rice Bran Oil · Fortune · variant `Refined` · **Rs 150.00/l**
   - Aliases: rice bran oil [en]; chawal ki bhusi tel [hi]

115. **Oils / Cooking Oil** — Coconut Oil · Parachute · variant `Edible` · **Rs 280.00/l**
   - Aliases: nariyal tel [hi]; coconut oil [en]; parachute edible [en]

116. **Oils / Cooking Oil** — Coconut Oil · variant `Loose Edible` · **Rs 250.00/l**
   - Aliases: loose nariyal tel [hinglish]

117. **Oils / Cooking Oil** — Palm Oil · variant `Refined Loose` · **Rs 110.00/l**
   - Aliases: palm oil [en]; palm tel [hinglish]

118. **Oils / Cooking Oil** — Til Oil · variant `Sesame` · **Rs 320.00/l**
   - Aliases: til tel [hi]; sesame oil [en]; gingelly oil [en]

119. **Oils / Cooking Oil** — Vanaspati · Dalda · variant `Ghee substitute` · **Rs 140.00/kg**
   - Aliases: dalda [en]; vanaspati [hi]; vegetable ghee [en]

120. **Oils / Cooking Oil** — Vanaspati · Rath · variant `Standard` · **Rs 135.00/kg**
   - Aliases: rath vanaspati [en]; rath ghee [hinglish]

121. **Dairy / Ghee** — Ghee · Amul · variant `1L Tin rate` · **Rs 560.00/l**
   - Aliases: amul ghee [en]; desi ghee amul [hinglish]

122. **Dairy / Ghee** — Ghee · Amul · variant `500ml pack rate` · **Rs 580.00/l**
   - Aliases: amul ghee half [hinglish]

123. **Dairy / Ghee** — Ghee · Mother Dairy · variant `Standard` · **Rs 550.00/l**
   - Aliases: mother dairy ghee [en]

124. **Dairy / Ghee** — Ghee · Gowardhan · variant `Pure` · **Rs 540.00/l**
   - Aliases: gowardhan ghee [en]; gowardhan desi ghee [hinglish]

125. **Dairy / Ghee** — Ghee · variant `Desi Loose` · **Rs 480.00/kg**
   - Aliases: desi ghee [hi]; bilona ghee [hi]; home ghee [en]

126. **Dairy / Ghee** — Ghee · variant `450 wala` · **Rs 450.00/kg**
   - Aliases: 450 wala ghee [hinglish]; sasta ghee [hi]

127. **Dairy / Ghee** — Ghee · Patanjali · variant `Danedar` · **Rs 520.00/kg**
   - Aliases: patanjali ghee [en]; danedar ghee [hi]

128. **Dairy / Ghee** — Butter · Amul · variant `Pasteurized` · **Rs 560.00/kg**
   - Aliases: makkhan [hi]; amul butter [en]; butter [en]

129. **Dairy / Ghee** — Butter · Amul · variant `100g pack rate` · **Rs 58.00/pc**
   - Aliases: amul butter 100g [en]; chhota butter [hinglish]

130. **Dairy / Ghee** — White Butter · variant `Desi` · **Rs 400.00/kg**
   - Aliases: safed makkhan [hi]; white butter [en]; desi makkhan [hi]

131. **Dairy / Milk** — Milk · Amul · variant `Toned 1L` · **Rs 58.00/l**
   - Aliases: amul doodh [hi]; toned milk [en]; amul milk [en]

132. **Dairy / Milk** — Milk · Amul · variant `Full Cream 1L` · **Rs 68.00/l**
   - Aliases: full cream milk [en]; amul gold [en]; mota doodh [hi]

133. **Dairy / Milk** — Milk · Mother Dairy · variant `Toned 1L` · **Rs 56.00/l**
   - Aliases: mother dairy milk [en]; mother dairy doodh [hinglish]

134. **Dairy / Milk** — Milk · variant `Loose Dairy` · **Rs 50.00/l**
   - Aliases: loose milk [en]; dudh [hi]; dairy doodh [hinglish]

135. **Dairy / Milk** — Curd · Amul · variant `400g cup` · **Rs 30.00/pc**
   - Aliases: dahi [hi]; amul dahi [hinglish]; curd [en]

136. **Dairy / Milk** — Curd · Mother Dairy · variant `400g` · **Rs 28.00/pc**
   - Aliases: mother dairy dahi [hinglish]

137. **Dairy / Milk** — Curd · variant `Loose` · **Rs 60.00/kg**
   - Aliases: loose dahi [en]; matka dahi [hi]

138. **Dairy / Milk** — Paneer · Amul · variant `200g` · **Rs 85.00/pc**
   - Aliases: paneer [hi]; amul paneer [en]; cottage cheese [en]

139. **Dairy / Milk** — Paneer · variant `Loose Fresh` · **Rs 320.00/kg**
   - Aliases: fresh paneer [en]; local paneer [hinglish]

140. **Dairy / Milk** — Buttermilk · Amul · variant `200ml` · **Rs 12.00/pc**
   - Aliases: chaas [hi]; chhach [hi]; buttermilk [en]

141. **Dairy / Milk** — Lassi · Amul · variant `Sweet 200ml` · **Rs 20.00/pc**
   - Aliases: lassi [hi]; amul lassi [en]

142. **Dairy / Milk** — Cream · Amul · variant `Fresh 250ml` · **Rs 65.00/pc**
   - Aliases: malai [hi]; amul cream [en]

143. **Dairy / Milk** — Milk Powder · Amulya · variant `500g` · **Rs 210.00/pc**
   - Aliases: amulya [en]; milk powder [en]; doodh powder [hi]

144. **Dairy / Milk** — Condensed Milk · Amul Mithai Mate · variant `190g` · **Rs 60.00/pc**
   - Aliases: mithai mate [en]; condensed milk [en]

145. **Spices / Masala** — Turmeric Powder · Everest · variant `100g` · **Rs 38.00/pc**
   - Aliases: haldi [hi]; haldi powder [hi]; turmeric [en]

146. **Spices / Masala** — Turmeric Powder · MDH · variant `100g` · **Rs 40.00/pc**
   - Aliases: mdh haldi [hinglish]

147. **Spices / Masala** — Turmeric Powder · variant `Loose` · **Rs 220.00/kg**
   - Aliases: loose haldi [en]; haldi powder kilo [hinglish]

148. **Spices / Masala** — Red Chilli Powder · Everest · variant `100g` · **Rs 45.00/pc**
   - Aliases: lal mirch [hi]; mirchi powder [hi]; chilli powder [en]

149. **Spices / Masala** — Red Chilli Powder · MDH · variant `100g` · **Rs 48.00/pc**
   - Aliases: mdh mirch [hinglish]

150. **Spices / Masala** — Red Chilli Powder · variant `Loose` · **Rs 280.00/kg**
   - Aliases: loose mirchi [hi]; tikhi mirch [hi]

151. **Spices / Masala** — Coriander Powder · Everest · variant `100g` · **Rs 35.00/pc**
   - Aliases: dhania powder [hi]; coriander powder [en]

152. **Spices / Masala** — Coriander Powder · variant `Loose` · **Rs 180.00/kg**
   - Aliases: loose dhania [hi]

153. **Spices / Masala** — Cumin · variant `Whole Loose` · **Rs 420.00/kg**
   - Aliases: jeera [hi]; cumin [en]; safed jeera [hi]

154. **Spices / Masala** — Cumin Powder · Everest · variant `100g` · **Rs 55.00/pc**
   - Aliases: jeera powder [hi]; cumin powder [en]

155. **Spices / Masala** — Mustard Seeds · variant `Rai Loose` · **Rs 120.00/kg**
   - Aliases: rai [hi]; sarson dana [hi]; mustard seeds [en]

156. **Spices / Masala** — Mustard Seeds · variant `Sarson Black` · **Rs 110.00/kg**
   - Aliases: kali sarson [hi]; black mustard [en]

157. **Spices / Masala** — Fenugreek · variant `Methi Loose` · **Rs 90.00/kg**
   - Aliases: methi dana [hi]; fenugreek seeds [en]

158. **Spices / Masala** — Fennel · variant `Saunf Loose` · **Rs 280.00/kg**
   - Aliases: saunf [hi]; fennel [en]; lucknowi saunf [local]

159. **Spices / Masala** — Carom Seeds · variant `Ajwain Loose` · **Rs 320.00/kg**
   - Aliases: ajwain [hi]; carom [en]

160. **Spices / Masala** — Black Pepper · variant `Kali Mirch Loose` · **Rs 650.00/kg**
   - Aliases: kali mirch [hi]; black pepper [en]

161. **Spices / Masala** — Clove · variant `Laung Loose` · **Rs 1200.00/kg**
   - Aliases: laung [hi]; clove [en]

162. **Spices / Masala** — Cardamom · variant `Elaichi Green` · **Rs 2800.00/kg**
   - Aliases: elaichi [hi]; green cardamom [en]; chhoti elaichi [hi]

163. **Spices / Masala** — Cardamom · variant `Badi Elaichi` · **Rs 900.00/kg**
   - Aliases: badi elaichi [hi]; black cardamom [en]

164. **Spices / Masala** — Cinnamon · variant `Dalchini Loose` · **Rs 700.00/kg**
   - Aliases: dalchini [hi]; cinnamon [en]

165. **Spices / Masala** — Bay Leaf · variant `Tej Patta` · **Rs 400.00/kg**
   - Aliases: tej patta [hi]; bay leaf [en]

166. **Spices / Masala** — Asafoetida · LG · variant `50g` · **Rs 90.00/pc**
   - Aliases: hing [hi]; asafoetida [en]; lg hing [en]

167. **Spices / Masala** — Asafoetida · LG · variant `Compound 25g` · **Rs 45.00/pc**
   - Aliases: lg hing chhota [hinglish]

168. **Spices / Masala** — Garam Masala · Everest · variant `100g` · **Rs 70.00/pc**
   - Aliases: garam masala [hi]; everest garam masala [en]

169. **Spices / Masala** — Garam Masala · MDH · variant `100g` · **Rs 72.00/pc**
   - Aliases: mdh garam masala [en]

170. **Spices / Masala** — Kitchen King · MDH · variant `100g` · **Rs 68.00/pc**
   - Aliases: kitchen king [en]; mdh kitchen king [en]

171. **Spices / Masala** — Chana Masala · MDH · variant `100g` · **Rs 65.00/pc**
   - Aliases: chana masala [hi]; mdh chana [hinglish]

172. **Spices / Masala** — Pav Bhaji Masala · Everest · variant `100g` · **Rs 60.00/pc**
   - Aliases: pav bhaji masala [en]

173. **Spices / Masala** — Sambar Masala · MTR · variant `100g` · **Rs 55.00/pc**
   - Aliases: sambar powder [en]; sambar masala [hi]

174. **Spices / Masala** — Rasam Powder · MTR · variant `100g` · **Rs 55.00/pc**
   - Aliases: rasam powder [en]

175. **Spices / Masala** — Meat Masala · Everest · variant `100g` · **Rs 65.00/pc**
   - Aliases: meat masala [en]; gosht masala [hi]

176. **Spices / Masala** — Chicken Masala · MDH · variant `100g` · **Rs 62.00/pc**
   - Aliases: chicken masala [en]

177. **Spices / Masala** — Biryani Masala · Everest · variant `50g` · **Rs 50.00/pc**
   - Aliases: biryani masala [en]

178. **Spices / Masala** — Chat Masala · Everest · variant `100g` · **Rs 55.00/pc**
   - Aliases: chaat masala [hi]; chat masala [en]

179. **Spices / Masala** — Jaljeera · Everest · variant `100g` · **Rs 50.00/pc**
   - Aliases: jaljeera [hi]; jal jeera [hinglish]

180. **Spices / Masala** — Kasuri Methi · Everest · variant `50g` · **Rs 40.00/pc**
   - Aliases: kasuri methi [hi]; dried fenugreek [en]

181. **Spices / Masala** — Sesame Seeds · variant `Til White` · **Rs 180.00/kg**
   - Aliases: safed til [hi]; sesame seeds [en]

182. **Spices / Masala** — Sesame Seeds · variant `Til Black` · **Rs 200.00/kg**
   - Aliases: kale til [hi]; black sesame [en]

183. **Spices / Masala** — Poppy Seeds · variant `Khus Khus` · **Rs 900.00/kg**
   - Aliases: khus khus [hi]; post dana [local]; poppy seeds [en]

184. **Spices / Masala** — Flax Seeds · variant `Alsi` · **Rs 160.00/kg**
   - Aliases: alsi [hi]; flax seeds [en]

185. **Spices / Masala** — Dry Ginger · variant `Saunth` · **Rs 450.00/kg**
   - Aliases: saunth [hi]; dry ginger [en]

186. **Spices / Masala** — Tamarind · variant `Imli Block` · **Rs 120.00/kg**
   - Aliases: imli [hi]; tamarind [en]

187. **Spices / Masala** — Amchur · variant `Dry Mango Powder` · **Rs 280.00/kg**
   - Aliases: amchur [hi]; dry mango powder [en]

188. **Spices / Masala** — Anardana · variant `Loose` · **Rs 350.00/kg**
   - Aliases: anardana [hi]; pomegranate seeds [en]

189. **Beverages / Hot Drinks** — Tea · Tata Tea Premium · variant `250g` · **Rs 145.00/pc**
   - Aliases: chai [hi]; tata tea [en]; chai patti [hi]

190. **Beverages / Hot Drinks** — Tea · Tata Tea Gold · variant `250g` · **Rs 165.00/pc**
   - Aliases: tata gold [en]; tata tea gold [en]

191. **Beverages / Hot Drinks** — Tea · Red Label · variant `250g` · **Rs 140.00/pc**
   - Aliases: red label [en]; lal label chai [hinglish]

192. **Beverages / Hot Drinks** — Tea · Taj Mahal · variant `250g` · **Rs 180.00/pc**
   - Aliases: taj mahal tea [en]; taj chai [hinglish]

193. **Beverages / Hot Drinks** — Tea · Wagh Bakri · variant `250g` · **Rs 150.00/pc**
   - Aliases: wagh bakri [en]; wagh bakri chai [hinglish]

194. **Beverages / Hot Drinks** — Tea · Society · variant `250g` · **Rs 155.00/pc**
   - Aliases: society tea [en]; society chai [hinglish]

195. **Beverages / Hot Drinks** — Tea · variant `Loose Leaf` · **Rs 320.00/kg**
   - Aliases: loose chai [hinglish]; pati wali chai [hi]; chilone chai [local]

196. **Beverages / Hot Drinks** — Tea · variant `200 wala` · **Rs 200.00/kg**
   - Aliases: 200 wala chai [hinglish]; sasti chai patti [hi]

197. **Beverages / Hot Drinks** — Tea · Girnar · variant `Desi Chai 250g` · **Rs 130.00/pc**
   - Aliases: girnar chai [hinglish]

198. **Beverages / Hot Drinks** — Green Tea · Tetley · variant `25 bags` · **Rs 120.00/pc**
   - Aliases: green tea [en]; hari chai [hi]

199. **Beverages / Hot Drinks** — Coffee · Nescafe · variant `Classic 50g` · **Rs 145.00/pc**
   - Aliases: nescafe [en]; coffee [en]; nescafe classic [en]

200. **Beverages / Hot Drinks** — Coffee · BRU · variant `Instant 50g` · **Rs 110.00/pc**
   - Aliases: bru coffee [en]; bru [en]

201. **Beverages / Hot Drinks** — Coffee · Filter · variant `Powder 200g` · **Rs 160.00/pc**
   - Aliases: filter coffee [en]; south indian coffee [en]

202. **Beverages / Cold Drinks** — Bournvita · Cadbury · variant `500g` · **Rs 240.00/pc**
   - Aliases: bournvita [en]; bornvita [hinglish]

203. **Beverages / Cold Drinks** — Horlicks · Horlicks · variant `500g` · **Rs 250.00/pc**
   - Aliases: horlicks [en]; horliks [hinglish]

204. **Beverages / Cold Drinks** — Complan · Complan · variant `500g` · **Rs 260.00/pc**
   - Aliases: complan [en]

205. **Beverages / Cold Drinks** — Rasna · Rasna · variant `Powder Sachet Box` · **Rs 55.00/pc**
   - Aliases: rasna [en]; sharbat powder [hinglish]

206. **Beverages / Cold Drinks** — Rooh Afza · Hamdard · variant `750ml` · **Rs 130.00/pc**
   - Aliases: rooh afza [en]; ruh afza [hinglish]; sharbat [hi]

207. **Beverages / Cold Drinks** — Tang · Tang · variant `Orange 500g` · **Rs 145.00/pc**
   - Aliases: tang [en]; tang orange [en]

208. **Beverages / Cold Drinks** — Glucon-D · Glucon-D · variant `Regular 200g` · **Rs 75.00/pc**
   - Aliases: glucon d [en]; glucose powder [en]

209. **Beverages / Cold Drinks** — Electral · Electral · variant `ORS Sachet` · **Rs 25.00/pc**
   - Aliases: ors [en]; electral [en]; nimbu pani powder [hinglish]

210. **Beverages / Cold Drinks** — Soft Drink · Thums Up · variant `750ml` · **Rs 40.00/pc**
   - Aliases: thums up [en]; thumbs up [hinglish]

211. **Beverages / Cold Drinks** — Soft Drink · Sprite · variant `750ml` · **Rs 40.00/pc**
   - Aliases: sprite [en]

212. **Beverages / Cold Drinks** — Soft Drink · Coca Cola · variant `750ml` · **Rs 40.00/pc**
   - Aliases: coke [en]; coca cola [en]; cola [en]

213. **Beverages / Cold Drinks** — Soft Drink · Limca · variant `750ml` · **Rs 40.00/pc**
   - Aliases: limca [en]

214. **Beverages / Cold Drinks** — Soft Drink · Fanta · variant `750ml` · **Rs 40.00/pc**
   - Aliases: fanta [en]; orange drink [en]

215. **Beverages / Cold Drinks** — Water · Bisleri · variant `1L` · **Rs 20.00/pc**
   - Aliases: bisleri [en]; bottle pani [hinglish]

216. **Beverages / Cold Drinks** — Water · Kinley · variant `1L` · **Rs 20.00/pc**
   - Aliases: kinley [en]

217. **Beverages / Cold Drinks** — Soda · Kinley · variant `750ml` · **Rs 20.00/pc**
   - Aliases: soda [en]; soda pani [hinglish]

218. **Biscuits** — Biscuit · Parle-G · variant `Gold Large` · **Rs 30.00/packet**
   - Aliases: parle g [en]; parleji [hinglish]; glucose biscuit [en]

219. **Biscuits** — Biscuit · Parle-G · variant `Rs5 pack` · **Rs 5.00/packet**
   - Aliases: 5 rupaye parle [hinglish]; chhota parle g [hi]

220. **Biscuits** — Biscuit · Parle-G · variant `Rs10 pack` · **Rs 10.00/packet**
   - Aliases: 10 ka parle [hinglish]

221. **Biscuits** — Biscuit · Monaco · variant `Salted` · **Rs 20.00/packet**
   - Aliases: monaco [en]; namkeen biscuit [hi]

222. **Biscuits** — Biscuit · Krackjack · variant `Sweet Salty` · **Rs 20.00/packet**
   - Aliases: krackjack [en]; crackjack [hinglish]

223. **Biscuits** — Biscuit · Good Day · variant `Butter` · **Rs 30.00/packet**
   - Aliases: good day [en]; goodday [hinglish]

224. **Biscuits** — Biscuit · Good Day · variant `Cashew` · **Rs 35.00/packet**
   - Aliases: good day cashew [en]

225. **Biscuits** — Biscuit · Hide & Seek · variant `Chocolate` · **Rs 30.00/packet**
   - Aliases: hide and seek [en]; hide seek [hinglish]

226. **Biscuits** — Biscuit · Bourbon · variant `Cream` · **Rs 30.00/packet**
   - Aliases: bourbon [en]; borbon [hinglish]

227. **Biscuits** — Biscuit · Oreo · variant `Original` · **Rs 30.00/packet**
   - Aliases: oreo [en]

228. **Biscuits** — Biscuit · Marie Gold · variant `Britannia` · **Rs 35.00/packet**
   - Aliases: marie [en]; marie gold [en]; britannia marie [en]

229. **Biscuits** — Biscuit · Tiger · variant `Glucose` · **Rs 10.00/packet**
   - Aliases: tiger biscuit [en]; tiger [en]

230. **Biscuits** — Biscuit · 50-50 · variant `Sweet Salty` · **Rs 20.00/packet**
   - Aliases: 50 50 [en]; fifty fifty [en]

231. **Biscuits** — Biscuit · Jim Jam · variant `Britannia` · **Rs 30.00/packet**
   - Aliases: jim jam [en]

232. **Biscuits** — Biscuit · Treat · variant `Britannia Orange` · **Rs 25.00/packet**
   - Aliases: treat biscuit [en]

233. **Biscuits** — Biscuit · Nice · variant `Britannia` · **Rs 25.00/packet**
   - Aliases: nice biscuit [en]

234. **Biscuits** — Biscuit · Dark Fantasy · variant `Choco Fills` · **Rs 40.00/packet**
   - Aliases: dark fantasy [en]

235. **Biscuits** — Biscuit · NutriChoice · variant `Digestive` · **Rs 40.00/packet**
   - Aliases: nutrichoice [en]; digestive biscuit [en]

236. **Biscuits** — Biscuit · Parle Happy Happy · variant `Chocolate` · **Rs 10.00/packet**
   - Aliases: happy happy [en]

237. **Biscuits** — Biscuit · Magix · variant `Parle` · **Rs 10.00/packet**
   - Aliases: magix [en]

238. **Snacks** — Namkeen · Haldiram · variant `Aloo Bhujia 200g` · **Rs 50.00/packet**
   - Aliases: aloo bhujia [hi]; bhujia [hi]; haldiram bhujia [en]

239. **Snacks** — Namkeen · Haldiram · variant `Navratan Mix 200g` · **Rs 55.00/packet**
   - Aliases: navratan mix [hi]; mixture [en]

240. **Snacks** — Namkeen · Haldiram · variant `Moong Dal 200g` · **Rs 55.00/packet**
   - Aliases: moong dal namkeen [hi]

241. **Snacks** — Namkeen · Bikaji · variant `Bhujia 200g` · **Rs 48.00/packet**
   - Aliases: bikaji bhujia [en]

242. **Snacks** — Namkeen · Balaji · variant `Wafers Salted` · **Rs 20.00/packet**
   - Aliases: balaji wafers [en]; balaji chips [hinglish]

243. **Snacks** — Namkeen · Balaji · variant `Sev Bhujia` · **Rs 20.00/packet**
   - Aliases: balaji sev [en]

244. **Snacks** — Namkeen · variant `Loose Mixture` · **Rs 200.00/kg**
   - Aliases: loose namkeen [en]; mixure [local]; tikha mixture [hi]

245. **Snacks** — Namkeen · variant `Loose Bhujia` · **Rs 220.00/kg**
   - Aliases: loose bhujia [en]; sasti bhujia [hi]

246. **Snacks** — Namkeen · variant `Chana Jor Garam` · **Rs 180.00/kg**
   - Aliases: chana jor [hi]; jor garam [hinglish]

247. **Snacks** — Chips · Lays · variant `Classic Salted` · **Rs 20.00/packet**
   - Aliases: lays [en]; lays chips [en]

248. **Snacks** — Chips · Lays · variant `Magic Masala` · **Rs 20.00/packet**
   - Aliases: magic masala [en]; lays masala [hinglish]

249. **Snacks** — Chips · Kurkure · variant `Masala Munch` · **Rs 20.00/packet**
   - Aliases: kurkure [en]

250. **Snacks** — Chips · Uncle Chipps · variant `Spiced` · **Rs 20.00/packet**
   - Aliases: uncle chips [en]; uncle chipps [en]

251. **Snacks** — Chips · Bingo · variant `Mad Angles` · **Rs 20.00/packet**
   - Aliases: bingo [en]; mad angles [en]

252. **Snacks** — Popcorn · Act II · variant `Butter` · **Rs 25.00/packet**
   - Aliases: popcorn [en]; act two [en]

253. **Instant Food** — Noodles · Maggi · variant `Masala 2-min` · **Rs 14.00/packet**
   - Aliases: maggi [en]; maggi noodles [en]; 2 minute maggi [hinglish]

254. **Instant Food** — Noodles · Maggi · variant `Pack of 4` · **Rs 56.00/packet**
   - Aliases: maggi 4 pack [en]

255. **Instant Food** — Noodles · Top Ramen · variant `Curry` · **Rs 12.00/packet**
   - Aliases: top ramen [en]; ramen [en]

256. **Instant Food** — Noodles · Yippee · variant `Magic Masala` · **Rs 12.00/packet**
   - Aliases: yippee [en]; yipee [hinglish]

257. **Instant Food** — Pasta · Maggi · variant `Masala Penne` · **Rs 30.00/packet**
   - Aliases: maggi pasta [en]

258. **Confectionery** — Toffee · Alpenliebe · variant `Jar loose rate` · **Rs 1.00/pc**
   - Aliases: alpenliebe [en]; toffee [en]; candy [en]

259. **Confectionery** — Toffee · Pulse · variant `Kaccha Aam` · **Rs 1.00/pc**
   - Aliases: pulse candy [en]; kaccha aam candy [hinglish]

260. **Confectionery** — Toffee · Melody · variant `Chocolate` · **Rs 1.00/pc**
   - Aliases: melody [en]

261. **Confectionery** — Toffee · Mango Bite · variant `Parle` · **Rs 1.00/pc**
   - Aliases: mango bite [en]

262. **Confectionery** — Toffee · Kismi · variant `Bar` · **Rs 2.00/pc**
   - Aliases: kismi [en]; kismy [hinglish]

263. **Confectionery** — Toffee · Center Fresh · variant `Mint` · **Rs 1.00/pc**
   - Aliases: center fresh [en]; centre fresh [en]

264. **Confectionery** — Chocolate · Dairy Milk · variant `Rs10` · **Rs 10.00/pc**
   - Aliases: dairy milk [en]; cadbury [en]; dairymilk [hinglish]

265. **Confectionery** — Chocolate · Dairy Milk · variant `Rs20` · **Rs 20.00/pc**
   - Aliases: dairy milk 20 [en]

266. **Confectionery** — Chocolate · 5 Star · variant `Rs10` · **Rs 10.00/pc**
   - Aliases: 5 star [en]; five star [en]

267. **Confectionery** — Chocolate · Perk · variant `Rs5` · **Rs 5.00/pc**
   - Aliases: perk [en]

268. **Confectionery** — Chocolate · Munch · variant `Rs5` · **Rs 5.00/pc**
   - Aliases: munch [en]

269. **Confectionery** — Chocolate · KitKat · variant `Rs20` · **Rs 20.00/pc**
   - Aliases: kitkat [en]; kit kat [en]

270. **Confectionery** — Chocolate · Gems · variant `Rs5` · **Rs 5.00/pc**
   - Aliases: gems [en]; cadbury gems [en]

271. **Confectionery** — Eclair · Coffee Bite · variant `Rs1` · **Rs 1.00/pc**
   - Aliases: coffee bite [en]; eclair [en]

272. **Confectionery** — Chewing Gum · Boomer · variant `Rs2` · **Rs 2.00/pc**
   - Aliases: boomer [en]; gum [en]

273. **Confectionery** — Mouth Freshener · Pass Pass · variant `Rs5` · **Rs 5.00/pc**
   - Aliases: pass pass [en]; saunf mix [hi]

274. **Personal Care** — Soap · Lifebuoy · variant `Total 125g` · **Rs 30.00/pc**
   - Aliases: lifebuoy [en]; lifeboy [hinglish]; lal sabun [hi]

275. **Personal Care** — Soap · Lifebuoy · variant `Rs10 mini` · **Rs 10.00/pc**
   - Aliases: lifebuoy 10 [en]; chhota lifebuoy [hi]

276. **Personal Care** — Soap · Lux · variant `Rose 100g` · **Rs 35.00/pc**
   - Aliases: lux [en]; lux sabun [hinglish]

277. **Personal Care** — Soap · Dove · variant `Cream Beauty 100g` · **Rs 55.00/pc**
   - Aliases: dove [en]; dove soap [en]

278. **Personal Care** — Soap · Dettol · variant `Original 125g` · **Rs 40.00/pc**
   - Aliases: dettol soap [en]; dettol sabun [hinglish]

279. **Personal Care** — Soap · Santoor · variant `Classic 100g` · **Rs 32.00/pc**
   - Aliases: santoor [en]; santoor sabun [hinglish]

280. **Personal Care** — Soap · Cinthol · variant `Original` · **Rs 35.00/pc**
   - Aliases: cinthol [en]

281. **Personal Care** — Soap · Pears · variant `Pure Transparent` · **Rs 50.00/pc**
   - Aliases: pears [en]; pears soap [en]

282. **Personal Care** — Soap · Hamam · variant `Neem` · **Rs 30.00/pc**
   - Aliases: hamam [en]; hamam sabun [hinglish]

283. **Personal Care** — Soap · Medimix · variant `Ayurvedic` · **Rs 38.00/pc**
   - Aliases: medimix [en]

284. **Personal Care** — Soap · Patanjali · variant `Multani Mitti` · **Rs 25.00/pc**
   - Aliases: patanjali soap [en]; multani mitti sabun [hi]

285. **Personal Care** — Soap · Godrej No.1 · variant `Lime` · **Rs 28.00/pc**
   - Aliases: godrej no 1 [en]; godrej sabun [hinglish]

286. **Personal Care** — Soap · Rexona · variant `Soap` · **Rs 30.00/pc**
   - Aliases: rexona soap [en]

287. **Personal Care** — Soap · Vivel · variant `Cell Renew` · **Rs 32.00/pc**
   - Aliases: vivel [en]

288. **Personal Care** — Soap · variant `Nirma Bath` · **Rs 15.00/pc**
   - Aliases: nirma sabun [hinglish]; sasta sabun [hi]

289. **Personal Care** — Handwash · Dettol · variant `200ml refill` · **Rs 99.00/pc**
   - Aliases: dettol handwash [en]; hand wash [en]

290. **Personal Care** — Handwash · Lifebuoy · variant `200ml` · **Rs 90.00/pc**
   - Aliases: lifebuoy handwash [en]

291. **Personal Care** — Shampoo · Clinic Plus · variant `Sachets pack` · **Rs 1.00/pouch**
   - Aliases: clinic plus [en]; shampoo sachet [en]

292. **Personal Care** — Shampoo · Clinic Plus · variant `100ml` · **Rs 85.00/pc**
   - Aliases: clinic plus bottle [en]

293. **Personal Care** — Shampoo · Sunsilk · variant `Black Shine Sachet` · **Rs 1.00/pouch**
   - Aliases: sunsilk [en]; sunsilk sachet [en]

294. **Personal Care** — Shampoo · Head & Shoulders · variant `Anti Dandruff Sachet` · **Rs 2.00/pouch**
   - Aliases: head and shoulders [en]; h and s [hinglish]

295. **Personal Care** — Shampoo · Dove · variant `Daily Shine Sachet` · **Rs 2.00/pouch**
   - Aliases: dove shampoo sachet [en]

296. **Personal Care** — Toothpaste · Colgate · variant `Strong Teeth 100g` · **Rs 55.00/pc**
   - Aliases: colgate [en]; toothpaste [en]; datun paste [hinglish]

297. **Personal Care** — Toothpaste · Colgate · variant `Rs10 mini` · **Rs 10.00/pc**
   - Aliases: colgate 10 [en]

298. **Personal Care** — Toothpaste · Closeup · variant `Red Hot 80g` · **Rs 50.00/pc**
   - Aliases: closeup [en]; close up [en]

299. **Personal Care** — Toothpaste · Pepsodent · variant `Germicheck` · **Rs 52.00/pc**
   - Aliases: pepsodent [en]

300. **Personal Care** — Toothpaste · Dabur Red · variant `Ayurvedic` · **Rs 45.00/pc**
   - Aliases: dabur red [en]; lal toothpaste [hi]

301. **Personal Care** — Toothpaste · Patanjali · variant `Dant Kanti` · **Rs 50.00/pc**
   - Aliases: dant kanti [hi]; patanjali toothpaste [en]

302. **Personal Care** — Toothbrush · Colgate · variant `Zig Zag` · **Rs 25.00/pc**
   - Aliases: toothbrush [en]; datun brush [hinglish]; brush [en]

303. **Personal Care** — Toothbrush · Oral-B · variant `Basic` · **Rs 30.00/pc**
   - Aliases: oral b [en]; oralb brush [hinglish]

304. **Personal Care** — Hair Oil · Parachute · variant `Coconut 100ml` · **Rs 45.00/pc**
   - Aliases: parachute oil [en]; nariyal tel hair [hi]

305. **Personal Care** — Hair Oil · Parachute · variant `Coconut 200ml` · **Rs 85.00/pc**
   - Aliases: parachute 200 [en]

306. **Personal Care** — Hair Oil · Dabur Amla · variant `100ml` · **Rs 50.00/pc**
   - Aliases: amla oil [en]; dabur amla [en]

307. **Personal Care** — Hair Oil · Navratna · variant `Cool 100ml` · **Rs 55.00/pc**
   - Aliases: navratna [en]; navratna tel [hinglish]

308. **Personal Care** — Hair Oil · Himani Navratna · variant `50ml` · **Rs 30.00/pc**
   - Aliases: himani navratna [en]

309. **Personal Care** — Talcum · Pond's · variant `Sandal 100g` · **Rs 55.00/pc**
   - Aliases: ponds [en]; ponds powder [en]; face powder [en]

310. **Personal Care** — Talcum · Nycil · variant `Prickly Heat` · **Rs 50.00/pc**
   - Aliases: nycil [en]; ghamori powder [hi]

311. **Personal Care** — Cream · Fair & Lovely · variant `25g` · **Rs 40.00/pc**
   - Aliases: fair lovely [en]; glow lovely [en]

312. **Personal Care** — Cream · Vicco Turmeric · variant `30g` · **Rs 45.00/pc**
   - Aliases: vicco [en]; vicco turmeric [en]

313. **Personal Care** — Cream · Boroline · variant `40g` · **Rs 40.00/pc**
   - Aliases: boroline [en]; boro line [hinglish]

314. **Personal Care** — Cream · Himani Fast Relief · variant `25g` · **Rs 35.00/pc**
   - Aliases: fast relief [en]; dard cream [hi]

315. **Personal Care** — Vaseline · Vaseline · variant `Petroleum Jelly 50ml` · **Rs 45.00/pc**
   - Aliases: vaseline [en]; petroleum jelly [en]

316. **Detergents** — Detergent · Surf Excel · variant `Easy Wash 1kg` · **Rs 130.00/kg**
   - Aliases: surf excel [en]; surf [en]; washing powder [en]

317. **Detergents** — Detergent · Surf Excel · variant `Rs10 pouch` · **Rs 10.00/pouch**
   - Aliases: surf 10 [en]; 10 ka surf [hinglish]

318. **Detergents** — Detergent · Surf Excel · variant `Rs20 pouch` · **Rs 20.00/pouch**
   - Aliases: surf 20 [en]; 20 ka surf [hinglish]

319. **Detergents** — Detergent · Tide · variant `Plus 1kg` · **Rs 120.00/kg**
   - Aliases: tide [en]; tide powder [en]

320. **Detergents** — Detergent · Tide · variant `Rs10 pouch` · **Rs 10.00/pouch**
   - Aliases: tide 10 [en]

321. **Detergents** — Detergent · Ariel · variant `Oodles 1kg` · **Rs 140.00/kg**
   - Aliases: ariel [en]; ariel powder [en]

322. **Detergents** — Detergent · Ariel · variant `Rs10 pouch` · **Rs 10.00/pouch**
   - Aliases: ariel 10 [en]

323. **Detergents** — Detergent · Ghadi · variant `1kg` · **Rs 70.00/kg**
   - Aliases: ghadi [hi]; ghadi powder [hinglish]; ghadi detergent [en]

324. **Detergents** — Detergent · Ghadi · variant `Rs10 pouch` · **Rs 10.00/pouch**
   - Aliases: ghadi 10 [hinglish]

325. **Detergents** — Detergent · Nirma · variant `1kg` · **Rs 55.00/kg**
   - Aliases: nirma [en]; nirma powder [hinglish]

326. **Detergents** — Detergent · Nirma · variant `Rs5 pouch` · **Rs 5.00/pouch**
   - Aliases: nirma 5 [hinglish]; sasta nirma [hi]

327. **Detergents** — Detergent · Rin · variant `1kg` · **Rs 90.00/kg**
   - Aliases: rin [en]; rin powder [en]

328. **Detergents** — Detergent · Rin · variant `Rs10 pouch` · **Rs 10.00/pouch**
   - Aliases: rin 10 [en]

329. **Detergents** — Detergent · Wheel · variant `Active 1kg` · **Rs 65.00/kg**
   - Aliases: wheel [en]; wheel powder [en]

330. **Detergents** — Detergent · Wheel · variant `Rs10 pouch` · **Rs 10.00/pouch**
   - Aliases: wheel 10 [en]

331. **Detergents** — Detergent Bar · Rin · variant `250g` · **Rs 25.00/pc**
   - Aliases: rin bar [en]; sabun bar wash [hinglish]

332. **Detergents** — Detergent Bar · Surf Excel · variant `250g` · **Rs 30.00/pc**
   - Aliases: surf bar [en]

333. **Detergents** — Detergent Bar · Ghadi · variant `250g` · **Rs 15.00/pc**
   - Aliases: ghadi bar [hi]

334. **Detergents** — Detergent Bar · Wheel · variant `250g` · **Rs 18.00/pc**
   - Aliases: wheel bar [en]

335. **Detergents** — Liquid Detergent · Surf Excel · variant `500ml` · **Rs 120.00/pc**
   - Aliases: surf liquid [en]; liquid surf [hinglish]

336. **Detergents** — Dishwash · Vim · variant `Bar 300g` · **Rs 30.00/pc**
   - Aliases: vim [en]; vim bar [en]; bartan sabun [hi]

337. **Detergents** — Dishwash · Vim · variant `Liquid 500ml` · **Rs 110.00/pc**
   - Aliases: vim liquid [en]; vim gel [en]

338. **Detergents** — Dishwash · Vim · variant `Rs10 pouch` · **Rs 10.00/pouch**
   - Aliases: vim 10 [en]; 10 ka vim [hinglish]

339. **Detergents** — Dishwash · Exo · variant `Bar` · **Rs 25.00/pc**
   - Aliases: exo [en]; exo bar [en]

340. **Detergents** — Dishwash · Pril · variant `Liquid 425ml` · **Rs 99.00/pc**
   - Aliases: pril [en]

341. **Detergents** — Fabric Whitener · Ranipal · variant `50g` · **Rs 20.00/pc**
   - Aliases: ranipal [en]; neel [hi]; blue whitener [en]

342. **Detergents** — Fabric Whitener · Ujala · variant `75ml` · **Rs 30.00/pc**
   - Aliases: ujala [en]; ujala supreme [en]

343. **Detergents** — Bleach · Henko · variant `Stain Remover` · **Rs 45.00/pc**
   - Aliases: henko [en]; bleach [en]

344. **Household** — Phenyl · Lizol · variant `Citrus 500ml` · **Rs 95.00/pc**
   - Aliases: lizol [en]; floor cleaner [en]; phenyl [en]

345. **Household** — Phenyl · Lizol · variant `Floral 500ml` · **Rs 95.00/pc**
   - Aliases: lizol floral [en]

346. **Household** — Phenyl · variant `Black Loose` · **Rs 40.00/l**
   - Aliases: kala phenyl [hi]; black phenyl [en]; sasta phenyl [hi]

347. **Household** — Phenyl · variant `White Loose` · **Rs 50.00/l**
   - Aliases: safed phenyl [hi]; white phenyl [en]

348. **Household** — Phenyl · Doctor · variant `500ml` · **Rs 60.00/pc**
   - Aliases: doctor phenyl [en]

349. **Household** — Phenyl · Trishul · variant `1L` · **Rs 70.00/pc**
   - Aliases: trishul phenyl [en]

350. **Household** — Toilet Cleaner · Harpic · variant `500ml` · **Rs 90.00/pc**
   - Aliases: harpic [en]; toilet cleaner [en]

351. **Household** — Toilet Cleaner · Harpic · variant `1L` · **Rs 160.00/pc**
   - Aliases: harpic 1 litre [en]

352. **Household** — Toilet Cleaner · Domex · variant `500ml` · **Rs 85.00/pc**
   - Aliases: domex [en]

353. **Household** — Glass Cleaner · Colin · variant `500ml` · **Rs 90.00/pc**
   - Aliases: colin [en]; glass cleaner [en]

354. **Household** — Floor Cleaner · Mr. Muscle · variant `500ml` · **Rs 100.00/pc**
   - Aliases: mr muscle [en]

355. **Household** — Agarbatti · Cycle · variant `Three In One` · **Rs 50.00/packet**
   - Aliases: agarbatti [hi]; cycle agarbatti [en]; incense [en]

356. **Household** — Agarbatti · Cycle · variant `Flora` · **Rs 40.00/packet**
   - Aliases: cycle flora [en]

357. **Household** — Agarbatti · Mangaldeep · variant `Temple` · **Rs 45.00/packet**
   - Aliases: mangaldeep [en]; mangal deep [hinglish]

358. **Household** — Agarbatti · Zed Black · variant `Win` · **Rs 30.00/packet**
   - Aliases: zed black [en]

359. **Household** — Agarbatti · variant `Loose Bundle` · **Rs 20.00/packet**
   - Aliases: sasti agarbatti [hi]; loose agarbatti [en]

360. **Household** — Dhoop · Cycle · variant `Stick` · **Rs 35.00/packet**
   - Aliases: dhoop [hi]; dhoop batti [hi]

361. **Household** — Dhoop · Mangaldeep · variant `Cone` · **Rs 40.00/packet**
   - Aliases: dhoop cone [en]; dhoopbatti [hinglish]

362. **Household** — Camphor · variant `Kapur Tablet pack` · **Rs 30.00/packet**
   - Aliases: kapur [hi]; camphor [en]; kapoor [hi]

363. **Household** — Candle · variant `White Stick pack of 6` · **Rs 30.00/packet**
   - Aliases: candle [en]; mombatti [hi]; mom batti [hinglish]

364. **Household** — Candle · variant `Emergency Thick` · **Rs 15.00/pc**
   - Aliases: moti candle [hi]; thick candle [en]

365. **Household** — Candle · variant `Birthday Pack` · **Rs 40.00/packet**
   - Aliases: birthday candle [en]; cake candle [en]

366. **Household** — Matchbox · Ship · variant `Pack of 10` · **Rs 10.00/packet**
   - Aliases: matchbox [en]; diyai [hi]; matches [en]; mashal [local]

367. **Household** — Matchbox · Home · variant `Pack of 10` · **Rs 10.00/packet**
   - Aliases: home matches [en]

368. **Household** — Matchbox · variant `Single Box` · **Rs 1.00/pc**
   - Aliases: ek diyai [hi]; one matchbox [en]

369. **Household** — Battery · Eveready · variant `AA pair` · **Rs 30.00/pc**
   - Aliases: battery [en]; eveready [en]; pen cell [hinglish]

370. **Household** — Battery · Eveready · variant `AAA pair` · **Rs 30.00/pc**
   - Aliases: aaa battery [en]; chhoti battery [hi]

371. **Household** — Battery · Duracell · variant `AA pair` · **Rs 90.00/pc**
   - Aliases: duracell [en]

372. **Household** — Battery · Eveready · variant `9V` · **Rs 150.00/pc**
   - Aliases: 9 volt battery [en]; square battery [en]

373. **Household** — Battery · Nippo · variant `AA pair` · **Rs 25.00/pc**
   - Aliases: nippo [en]; nippo battery [en]

374. **Household** — Torch · Eveready · variant `LED Basic` · **Rs 150.00/pc**
   - Aliases: torch [en]; torch light [en]; battery wali torch [hinglish]

375. **Household** — Bulb · Philips · variant `LED 9W` · **Rs 120.00/pc**
   - Aliases: led bulb [en]; bijli bulb [hi]

376. **Household** — Bulb · Syska · variant `LED 9W` · **Rs 110.00/pc**
   - Aliases: syska bulb [en]

377. **Household** — Bulb · variant `Incandescent 60W` · **Rs 20.00/pc**
   - Aliases: purana bulb [hi]; filament bulb [en]

378. **Household** — Tube Light · Philips · variant `LED T5` · **Rs 250.00/pc**
   - Aliases: tube light [en]; tubelight [hinglish]

379. **Household** — Mosquito Coil · Good Knight · variant `Jumbo` · **Rs 40.00/packet**
   - Aliases: good knight [en]; mosquito coil [en]; machhar coil [hi]

380. **Household** — Mosquito Liquid · Good Knight · variant `Refill` · **Rs 85.00/pc**
   - Aliases: good knight liquid [en]; machine refill [hinglish]

381. **Household** — Mosquito Liquid · All Out · variant `Refill` · **Rs 80.00/pc**
   - Aliases: all out [en]; allout [hinglish]

382. **Household** — Mosquito Cream · Odomos · variant `50g` · **Rs 50.00/pc**
   - Aliases: odomos [en]; machhar cream [hi]

383. **Household** — Napthalene · variant `Balls 100g` · **Rs 30.00/packet**
   - Aliases: kapur goli [hi]; naphthalene [en]; moth balls [en]

384. **Household** — Garbage Bag · variant `Medium Roll` · **Rs 40.00/packet**
   - Aliases: garbage bag [en]; kachra thaili [hi]

385. **Household** — Paper Plate · variant `Pack of 25` · **Rs 40.00/packet**
   - Aliases: paper plate [en]; katta plate [hinglish]

386. **Household** — Paper Cup · variant `Pack of 50` · **Rs 50.00/packet**
   - Aliases: paper cup [en]; kulhad paper [hinglish]

387. **Household** — Aluminium Foil · Freshwrap · variant `Small` · **Rs 45.00/pc**
   - Aliases: aluminium foil [en]; foil paper [en]

388. **Household** — Cling Wrap · variant `Small` · **Rs 40.00/pc**
   - Aliases: cling film [en]; food wrap [en]

389. **Vegetables** — Onion · variant `Loose` · **Rs 30.00/kg**
   - Aliases: pyaz [hi]; kanda [local]; onion [en]

390. **Vegetables** — Onion · variant `Nashik` · **Rs 35.00/kg**
   - Aliases: nashik pyaz [hinglish]; quality onion [en]

391. **Vegetables** — Potato · variant `Loose` · **Rs 25.00/kg**
   - Aliases: aloo [hi]; batata [local]; potato [en]

392. **Vegetables** — Potato · variant `Chip Quality` · **Rs 30.00/kg**
   - Aliases: chip aloo [hinglish]; bakers potato [en]

393. **Vegetables** — Tomato · variant `Loose` · **Rs 40.00/kg**
   - Aliases: tamatar [hi]; tomato [en]

394. **Vegetables** — Tomato · variant `Desi` · **Rs 45.00/kg**
   - Aliases: desi tamatar [hi]; local tomato [en]

395. **Vegetables** — Green Chilli · variant `Loose` · **Rs 5.00/pc**
   - Aliases: hari mirch [hi]; green chilli [en]; mirchi [hi]

396. **Vegetables** — Green Chilli · variant `Loose kg` · **Rs 80.00/kg**
   - Aliases: hari mirch kilo [hinglish]

397. **Vegetables** — Coriander · variant `Bunch` · **Rs 10.00/pc**
   - Aliases: dhania patta [hi]; kothimbir [local]; coriander leaves [en]; hara dhania [hi]

398. **Vegetables** — Coriander · variant `Loose kg` · **Rs 60.00/kg**
   - Aliases: dhania kilo [hinglish]

399. **Vegetables** — Ginger · variant `Loose` · **Rs 120.00/kg**
   - Aliases: adrak [hi]; ginger [en]

400. **Vegetables** — Garlic · variant `Loose` · **Rs 140.00/kg**
   - Aliases: lehsun [hi]; lasun [hi]; garlic [en]

401. **Vegetables** — Lemon · variant `Loose` · **Rs 5.00/pc**
   - Aliases: nimbu [hi]; lemon [en]; limbu [local]

402. **Vegetables** — Lemon · variant `Loose kg` · **Rs 80.00/kg**
   - Aliases: nimbu kilo [hinglish]

403. **Vegetables** — Cucumber · variant `Loose` · **Rs 30.00/kg**
   - Aliases: kheera [hi]; kakdi [hi]; cucumber [en]

404. **Vegetables** — Bottle Gourd · variant `Loose` · **Rs 25.00/kg**
   - Aliases: lauki [hi]; doodhi [local]; bottle gourd [en]

405. **Vegetables** — Bitter Gourd · variant `Loose` · **Rs 50.00/kg**
   - Aliases: karela [hi]; bitter gourd [en]

406. **Vegetables** — Okra · variant `Loose` · **Rs 60.00/kg**
   - Aliases: bhindi [hi]; lady finger [en]; okra [en]

407. **Vegetables** — Brinjal · variant `Loose` · **Rs 40.00/kg**
   - Aliases: baingan [hi]; brinjal [en]; eggplant [en]

408. **Vegetables** — Cauliflower · variant `Loose` · **Rs 40.00/kg**
   - Aliases: gobhi [hi]; phool gobhi [hi]; cauliflower [en]

409. **Vegetables** — Cabbage · variant `Loose` · **Rs 30.00/kg**
   - Aliases: patta gobhi [hi]; cabbage [en]; bandh gobhi [hi]

410. **Vegetables** — Spinach · variant `Bunch` · **Rs 15.00/pc**
   - Aliases: palak [hi]; spinach [en]

411. **Vegetables** — Fenugreek Leaves · variant `Bunch` · **Rs 15.00/pc**
   - Aliases: methi bhaji [hi]; fresh methi [en]

412. **Vegetables** — Peas · variant `Fresh` · **Rs 80.00/kg**
   - Aliases: matar [hi]; fresh peas [en]

413. **Vegetables** — Carrot · variant `Loose` · **Rs 50.00/kg**
   - Aliases: gajar [hi]; carrot [en]

414. **Vegetables** — Radish · variant `Loose` · **Rs 30.00/kg**
   - Aliases: mooli [hi]; radish [en]

415. **Vegetables** — Beetroot · variant `Loose` · **Rs 45.00/kg**
   - Aliases: chukandar [hi]; beetroot [en]

416. **Vegetables** — Sweet Potato · variant `Loose` · **Rs 40.00/kg**
   - Aliases: shakarkand [hi]; sweet potato [en]

417. **Vegetables** — Pumpkin · variant `Loose` · **Rs 20.00/kg**
   - Aliases: kaddu [hi]; sitaphal veg [local]; pumpkin [en]

418. **Vegetables** — Ridge Gourd · variant `Loose` · **Rs 40.00/kg**
   - Aliases: turai [hi]; tori [hi]; ridge gourd [en]

419. **Vegetables** — Snake Gourd · variant `Loose` · **Rs 35.00/kg**
   - Aliases: chichinda [hi]; snake gourd [en]

420. **Vegetables** — Drumstick · variant `Loose` · **Rs 80.00/kg**
   - Aliases: sahjan [hi]; drumstick [en]; moringa [en]

421. **Fruits** — Banana · variant `Robusta dozen rate` · **Rs 50.00/pc**
   - Aliases: kela [hi]; banana [en]; kela dozen [hinglish]

422. **Fruits** — Banana · variant `Elaichi` · **Rs 60.00/pc**
   - Aliases: elaichi kela [hi]; small banana [en]

423. **Fruits** — Apple · variant `Economy` · **Rs 120.00/kg**
   - Aliases: seb [hi]; apple [en]

424. **Fruits** — Orange · variant `Loose` · **Rs 80.00/kg**
   - Aliases: santra [hi]; orange [en]; narangi [hi]

425. **Fruits** — Papaya · variant `Loose` · **Rs 30.00/kg**
   - Aliases: papita [hi]; papaya [en]

426. **Fruits** — Guava · variant `Loose` · **Rs 60.00/kg**
   - Aliases: amrud [hi]; guava [en]

427. **Fruits** — Pomegranate · variant `Loose` · **Rs 160.00/kg**
   - Aliases: anar [hi]; pomegranate [en]

428. **Fruits** — Grapes · variant `Loose` · **Rs 100.00/kg**
   - Aliases: angoor [hi]; grapes [en]

429. **Fruits** — Mango · variant `Seasonal Loose` · **Rs 80.00/kg**
   - Aliases: aam [hi]; mango [en]

430. **Condiments** — Pickle · Mother's Recipe · variant `Mango 500g` · **Rs 120.00/pc**
   - Aliases: achar [hi]; mango pickle [en]; aam ka achar [hi]

431. **Condiments** — Pickle · Mother's Recipe · variant `Mixed 500g` · **Rs 110.00/pc**
   - Aliases: mixed achar [hinglish]; mix pickle [en]

432. **Condiments** — Pickle · variant `Home Style Mango` · **Rs 160.00/kg**
   - Aliases: ghar ka achar [hi]; desi achar [hinglish]

433. **Condiments** — Pickle · Priya · variant `Gongura 300g` · **Rs 95.00/pc**
   - Aliases: priya pickle [en]; gongura achar [hi]

434. **Condiments** — Papad · Lijjat · variant `Udad 200g` · **Rs 55.00/packet**
   - Aliases: papad [hi]; lijjat papad [en]; appalam [local]

435. **Condiments** — Papad · Lijjat · variant `Moong 200g` · **Rs 55.00/packet**
   - Aliases: moong papad [hi]

436. **Condiments** — Papad · variant `Punjabi Loose` · **Rs 200.00/kg**
   - Aliases: punjabi papad [en]; loose papad [en]

437. **Condiments** — Sauce · Kissan · variant `Tomato 200g` · **Rs 70.00/pc**
   - Aliases: kissan sauce [en]; tomato sauce [en]; ketchup [en]

438. **Condiments** — Sauce · Maggi · variant `Tomato 500g` · **Rs 95.00/pc**
   - Aliases: maggi sauce [en]; maggi ketchup [en]

439. **Condiments** — Sauce · Ching's · variant `Schezwan 250g` · **Rs 85.00/pc**
   - Aliases: schezwan sauce [en]; chings sauce [en]

440. **Condiments** — Chutney · Mother's Recipe · variant `Green 200g` · **Rs 60.00/pc**
   - Aliases: green chutney [en]; hari chutney [hi]

441. **Condiments** — Vinegar · Tops · variant `Synthetic 500ml` · **Rs 40.00/pc**
   - Aliases: sirka [hi]; vinegar [en]

442. **Condiments** — Soy Sauce · Ching's · variant `140ml` · **Rs 55.00/pc**
   - Aliases: soy sauce [en]; soya sauce [en]

443. **Condiments** — Jam · Kissan · variant `Mixed Fruit 200g` · **Rs 85.00/pc**
   - Aliases: jam [en]; kissan jam [en]

444. **Condiments** — Honey · Dabur · variant `250g` · **Rs 140.00/pc**
   - Aliases: shahad [hi]; honey [en]; dabur honey [en]

445. **Condiments** — Honey · variant `Local Forest` · **Rs 300.00/kg**
   - Aliases: desi shahad [hi]; jungle honey [en]

446. **Dry Fruits** — Almond · variant `Loose` · **Rs 700.00/kg**
   - Aliases: badam [hi]; almond [en]

447. **Dry Fruits** — Cashew · variant `Loose` · **Rs 750.00/kg**
   - Aliases: kaju [hi]; cashew [en]

448. **Dry Fruits** — Raisin · variant `Black` · **Rs 280.00/kg**
   - Aliases: kishmish [hi]; raisin [en]; black raisin [en]

449. **Dry Fruits** — Raisin · variant `Golden` · **Rs 320.00/kg**
   - Aliases: golden kishmish [hinglish]

450. **Dry Fruits** — Walnut · variant `Kernel` · **Rs 900.00/kg**
   - Aliases: akhrot [hi]; walnut [en]

451. **Dry Fruits** — Pistachio · variant `Loose` · **Rs 1200.00/kg**
   - Aliases: pista [hi]; pistachio [en]

452. **Dry Fruits** — Dates · variant `Seedless` · **Rs 250.00/kg**
   - Aliases: khajoor [hi]; dates [en]

453. **Dry Fruits** — Dates · Lion · variant `Pack 500g` · **Rs 180.00/pc**
   - Aliases: lion dates [en]; lion khajoor [hinglish]

454. **Dry Fruits** — Coconut Dry · variant `Copra` · **Rs 280.00/kg**
   - Aliases: sukha nariyal [hi]; copra [en]

455. **Dry Fruits** — Peanut · variant `Raw With Shell` · **Rs 90.00/kg**
   - Aliases: mungfali [hi]; shengdana [local]; groundnut [en]

456. **Dry Fruits** — Peanut · variant `Roasted` · **Rs 140.00/kg**
   - Aliases: bhuni mungfali [hi]; roasted peanut [en]

457. **Dry Fruits** — Chirongi · variant `Loose` · **Rs 1400.00/kg**
   - Aliases: chironji [hi]; charoli [local]

458. **Instant Food** — Poha Mix · MTR · variant `Breakfast 160g` · **Rs 45.00/packet**
   - Aliases: mtr poha [en]; poha mix [en]

459. **Instant Food** — Upma Mix · MTR · variant `160g` · **Rs 45.00/packet**
   - Aliases: upma mix [en]; mtr upma [en]

460. **Instant Food** — Idli Mix · MTR · variant `500g` · **Rs 90.00/packet**
   - Aliases: idli mix [en]; idli batter mix [en]

461. **Instant Food** — Dosa Mix · MTR · variant `500g` · **Rs 95.00/packet**
   - Aliases: dosa mix [en]

462. **Instant Food** — Soup · Knorr · variant `Tomato Sachet` · **Rs 15.00/packet**
   - Aliases: soup [en]; knorr soup [en]; tomato soup [en]

463. **Instant Food** — Soup · Knorr · variant `Sweet Corn` · **Rs 15.00/packet**
   - Aliases: sweet corn soup [en]

464. **Instant Food** — Vermicelli · MTR · variant `Roasted 400g` · **Rs 55.00/packet**
   - Aliases: seviyan [hi]; vermicelli [en]; semiya [local]

465. **Instant Food** — Vermicelli · Bombay · variant `Roasted` · **Rs 50.00/packet**
   - Aliases: bombay vermicelli [en]

466. **Instant Food** — Custard Powder · Brown & Polson · variant `100g` · **Rs 45.00/pc**
   - Aliases: custard [en]; custard powder [en]

467. **Instant Food** — Cornflour · Brown & Polson · variant `100g` · **Rs 30.00/pc**
   - Aliases: cornflour [en]; corn flour [en]

468. **Instant Food** — Baking Soda · variant `50g` · **Rs 15.00/pc**
   - Aliases: baking soda [en]; meetha soda [hi]

469. **Instant Food** — Baking Powder · Weikfield · variant `50g` · **Rs 25.00/pc**
   - Aliases: baking powder [en]

470. **Instant Food** — Yeast · variant `Dry 25g` · **Rs 30.00/pc**
   - Aliases: yeast [en]; khimir [hi]

471. **Instant Food** — Gelatin · variant `20g` · **Rs 35.00/pc**
   - Aliases: gelatin [en]

472. **Instant Food** — Food Color · variant `Orange Sachet` · **Rs 5.00/pc**
   - Aliases: food colour [en]; rang [hi]

473. **Instant Food** — Essence · variant `Vanilla 20ml` · **Rs 25.00/pc**
   - Aliases: vanilla essence [en]; essence [en]

474. **Stationery** — Notebook · Classmate · variant `Ruled 172pg` · **Rs 50.00/pc**
   - Aliases: notebook [en]; copy [en]; classmate copy [en]

475. **Stationery** — Pen · Reynolds · variant `045 pack` · **Rs 10.00/pc**
   - Aliases: pen [en]; reynolds [en]; ball pen [en]

476. **Stationery** — Pencil · Apsara · variant `Pack of 10` · **Rs 30.00/packet**
   - Aliases: pencil [en]; apsara [en]; pencil pack [en]

477. **Stationery** — Eraser · Apsara · variant `Non dust` · **Rs 5.00/pc**
   - Aliases: eraser [en]; rubber [en]

478. **Stationery** — Envelope · variant `Pack of 10` · **Rs 20.00/packet**
   - Aliases: envelope [en]; lifafa [hi]

479. **Stationery** — Register · variant `Hardcover 200pg` · **Rs 80.00/pc**
   - Aliases: register [en]; bahi [hi]

480. **Stationery** — Fevicol · Pidilite · variant `20g` · **Rs 15.00/pc**
   - Aliases: fevicol [en]; gum [hinglish]

481. **Stationery** — Tape · variant `Brown Packing` · **Rs 25.00/pc**
   - Aliases: packing tape [en]; sellotape [en]

482. **Stationery** — Rope · variant `Plastic 1 bundle` · **Rs 30.00/pc**
   - Aliases: rassi [hi]; plastic rope [en]

483. **Stationery** — Carry Bag · variant `Plastic Medium` · **Rs 2.00/pc**
   - Aliases: thaila [hi]; plastic bag [en]; carry bag [en]

484. **Stationery** — Carry Bag · variant `Cloth Reusable` · **Rs 15.00/pc**
   - Aliases: kapda thaila [hi]; cloth bag [en]

485. **Staples / Grain** — Wheat · variant `Lokwan` · **Rs 28.00/kg**
   - Aliases: gehu [hi]; wheat [en]; lokwan gehu [hinglish]

486. **Staples / Grain** — Wheat · variant `Sharbati` · **Rs 32.00/kg**
   - Aliases: sharbati gehu [hi]; sharbati wheat [en]

487. **Staples / Grain** — Wheat · variant `Loose Mill` · **Rs 26.00/kg**
   - Aliases: sasta gehu [hi]; mill wheat [en]

488. **Staples / Grain** — Rice Bran · variant `Loose` · **Rs 18.00/kg**
   - Aliases: chawal ki bhusi [hi]; rice bran [en]

489. **Staples / Grain** — Barley · variant `Jau` · **Rs 30.00/kg**
   - Aliases: jau [hi]; barley [en]

490. **Staples / Grain** — Makka · variant `Whole Corn` · **Rs 28.00/kg**
   - Aliases: makka [hi]; makai [hi]; corn [en]

491. **Staples / Flour** — Sattu · variant `Chana Sattu` · **Rs 90.00/kg**
   - Aliases: sattu [hi]; sattu powder [en]; chane ka sattu [hi]

492. **Staples / Flour** — Sattu · variant `Jau Sattu` · **Rs 70.00/kg**
   - Aliases: jau sattu [hi]; barley sattu [en]

493. **Staples / Flour** — Atta · Shakti Bhog · variant `Whole Wheat` · **Rs 46.00/kg**
   - Aliases: shakti bhog atta [en]; shaktibhog aata [hinglish]

494. **Staples / Flour** — Atta · Annapurna · variant `Whole Wheat` · **Rs 45.00/kg**
   - Aliases: annapurna atta [en]

495. **Staples / Rice** — Rice · India Gate · variant `Mini Mogra` · **Rs 60.00/kg**
   - Aliases: mogra rice [en]; mini mogra [en]

496. **Staples / Rice** — Rice · Daawat · variant `Dubar` · **Rs 85.00/kg**
   - Aliases: dubar rice [en]; daawat dubar [en]

497. **Oils / Cooking Oil** — Mustard Oil · Patanjali · variant `Kachi Ghani` · **Rs 155.00/l**
   - Aliases: patanjali sarson [hinglish]; patanjali mustard [en]

498. **Oils / Cooking Oil** — Mustard Oil · Kanodia · variant `Kachi Ghani` · **Rs 148.00/l**
   - Aliases: kanodia tel [hinglish]; kanodia mustard [en]

499. **Oils / Cooking Oil** — Sunflower Oil · Fortune · variant `Xpert Pro` · **Rs 160.00/l**
   - Aliases: fortune xpert [en]

500. **Oils / Cooking Oil** — Olive Oil · Figaro · variant `Extra Virgin small` · **Rs 450.00/l**
   - Aliases: olive oil [en]; figaro [en]

