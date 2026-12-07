(function () {
  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function normalizeLookup(table) {
    for (const [key, value] of Object.entries(table)) {
      table[key.normalize("NFD")] = value;
    }
    return table;
  }

  function replaceKh(value) {
    return value.replace(/Kh/g, "Ch").replace(/kh/g, "ch");
  }

  function replaceModernMarks(value, separator, mappiqHeh) {
    return value.replace(/·/g, separator).replace(/ḣ/g, mappiqHeh);
  }

  function mapValues(table, mapper) {
    return Object.fromEntries(
      Object.entries(table).map(([key, value]) => [key, mapper(value)])
    );
  }

  const niqqudless = {
    "יי": "Adonai",
    "יהוה": "Adonai",
    "ויהוה": "Vadonai",
    "ה׳": "Adonai",
    "ה'": "Adonai",
    "ה’": "Adonai",
    "שיהוה": "she·Adonai",
    "ליהוה": "Ladonai",
    "ביהוה": "Badonai",
    "כיהוה": "Kadonai",
    "מיהוה": "me·Adonai",
    "ומיהוה": "ume·Adonai",
    "וביהוה": "uvadonai",
    "וכיהוה": "ukhadonai",
    "וליהוה": "veladonai",
    "היהוה": "ha·Adonai",
    "טוב": "tov",
    "עושה": "oseh",
    "בו": "bo",
    "או": "o",
    "אור": "or",
    "הוד": "hod",
    "סוף": "sof",
    "אדני": "Adonai",
    "אלהינו": "Eloheinu",
    "אלהי": "Elohei",
    "גדל": "godel",
    "הכל": "hakol",
    "יעקב": "yaakov"
  };

  const exactWords = {
    "יְיָ": "Adonai",
    "אֲדֹנָי": "Adonai",
    "אֲדנָי": "Adonai",
    "אֱלֹהִים": "Elohim",
    "אֱלהִים": "Elohim",
    "אֱלֹהֵי": "Elohei",
    "אֱלהֵי": "Elohei",
    "אֱלֹהָי": "Elohai",
    "אֱלהָי": "Elohai",
    "אֱלֹהַי": "Elohai",
    "אֱלהַי": "Elohai",
    "אֱלֹהֵינוּ": "Eloheinu",
    "אֱלהֵינוּ": "Eloheinu",
    "לֵאלהֵינוּ": "leloheinu",
    "וֵאלהֵי": "ve·elohei",
    "אֱלֹהֶיךָ": "Elohekha",
    "אֱלהֶיךָ": "Elohekha",
    "אֱלֹהֵיכֶם": "Eloheikhem",
    "אֱלהֵיכֶם": "Eloheikhem",
    "אֱלֹהֵיכֶן": "Eloheikhen",
    "אֱלהֵיכֶן": "Eloheikhen",
    "אֱלֹהֶיהָ": "Eloheha",
    "אֱלהֶיהָ": "Eloheha",
    "אֱלֹהֵיהֶם": "Eloheihem",
    "אֱלהֵיהֶם": "Eloheihem",
    "אֱלֹהֵיהֶן": "Eloheihen",
    "אֱלהֵיהֶן": "Eloheihen",
    "אֵל": "El",
    "אֱלוֹהַּ": "Eloah",
    "אֱלוֹהַי": "Elohai",
    "אֱלֹהָיו": "Elohav",
    "אֲדֹנֵינוּ": "Adoneinu",
    "שֶׁיְהֹוָה": "she·Adonai",
    "יִשָּׂשכָר": "Yissakhar",
    "לָיְלָה": "lailah",
    "לַיהֹוָה": "Ladonai",
    "לַיהוָֹה": "Ladonai",
    "לַייָ": "Ladonai",
    "בַּיהֹוָה": "Badonai",
    "בַדֹנָי": "Vadonai",
    "כַּיהֹוָה": "Kadonai",
    "כֵּאלֹהֵינוּ": "Keloheinu",
    "כַּאדוֹנֵינוּ": "Kadoneinu",
    "כַּאדֹנֵינוּ": "Kadoneinu",
    "הִוא": "hi",
    "הֽוּא": "hu",
    "הַהִוא": "hahi",
    "הָיְתָה": "hayetah",
    "שְׁתַּיִם": "shtayim",
    "שְׁתֵּי": "shtei",
    "יִשרָאֵל": "yisrael",
    "בְּיִשרָאֵל": "beyisrael",
    "גדֶל": "godel",
    "גּדֶל": "godel",
    "שפָתַי": "sefatay",
    "הַכּל": "hakol",
    "בְּעָלְמָא": "be·alma",
    "וּלְעָלְמֵי": "ul·almei",
    "עָלְמַיָּא": "almaya",
    "עָלְ֒מַיָּא": "alemaya",
    "עָרְבָה": "arvah",
    "וְעָרְבָה": "ve·arvah",
    "דְכָל": "dekhol",
    "וַיְהִי": "vayehi",
    "מִשְׁנֶה": "mishneh",
    "מִשְׂגָּב": "misgav",
    "מִקְדָּשׁ": "mikdash",
    "מִצְוֹתָי": "mitzvotay",
    "כּל": "kol",
    "כל": "khol",
    "לא": "lo",
    "לו": "lo",
    "וְלא": "velo",
    "ולו": "velo",
    "וכל": "vekhol",
    "וכּל": "vekol",
    "וְכָל": "vekhol",
    "כְּכָל": "kekhol",
    "מִן": "min",
    "לָךְ": "lakh"
  };

  const silentInitialPrefixSheva = {
    "מִקְוֵה": true, // construct of the nouns for “gathering” and “hope”
    "מִנְהֶם": true, // Job 11:20, מִן plus the suffix for “them”
    "בִנְיָמִן": true,
    "בִנְיָמִין": true,
    "לַחְמָם": true,
    "מִזְבֵּחַ": true,
    "מִזְבְּחוֹת": true,
    "מִנְחָה": true,
    "מִנְחוֹת": true,
    "מִצְרַיִם": true,
    "מִקְנֶה": true,
    "מִקְנִים": true,
    "מִשְׁנֶה": true,
    "מִשְׁנָה": true,
    "מִשְׁנִים": true,
    "מִשְׁנָיוֹת": true,
    "מִשְׁתֶּה": true,
    "מִשְׁתִּים": true,
    "מִשְׁגֶּה": true,
    "מִשְׁגִּים": true,
    "מִשְׂגָּב": true,
    "מִשְׂגַּבִּים": true,
    "מִצְוָה": true,
    "מִצְוֹת": true,
    // Lexical/hifil forms in Lev Shalem: the initial he is not the article.
    "הַזְכָּרַת": true,
    "הַגְבָּהַת": true,
    "הַכְנָסַת": true,
    "הַשְׁכִּיבֵנוּ": true,
    "הַשְׁתָּא": true,
    "הַנְחִילֵנוּ": true,
    "הַסְתִּירֵם": true,
    // Reviewed Lev Shalem lexical/assimilated forms. Preserve the general
    // hiriq-prefix rule for forms such as מִשְׁמַנֵּי.
    "מִתְנַשְּׂאִים": true,
    "מִשְׁאֲלוֹת": true,
    "מִשְׁאֲלוֹתֵינוּ": true,
    "מִשְׁאֲלִין": true,
    "מִשְׁלוֹחַ": true, // Isaiah 11:14; the mem belongs to the noun.
    "מִשְׁלֹחַ": true,
    "מִשְׁפְּחוֹתֵיהֶם": true,
    "מִשְׁפַּחְתָּהּ": true,
    "מִשְׁפַּתְתָּהּ": true,
    "מִשְׁפַּתְתּוֹ": true,
    "מִשְׂגַּבֵּנוּ": true,
    "מִתְפַּלְלִים": true,
    "מִשְׁכְּבוֹתֵיהֶם": true,
    "מִתְעַנִּין": true,
    "מִתְיַחֲדִין": true,
    "מִתְעַבְּרִין": true,
    "מִתְעַטְּרִין": true,
    "מִתְעַטֵּף": true,
    "מִקְצֵה": true,
    "בִמְנוּחָתֵנוּ": true,
    "בִשְׁמַיָּא": true,
    "בִרְצוֹנְךָ": true,
    "בִגְדֵיהֶם": true,
    "בִשְׁמֶךָ": true,
    "בִנְדִיבִים": true,
    "בִגְבוּרַת": true,
    "בִגְבוּרֹתָיו": true,
    "בִמְצוֹלֹת": true,
    "בִלְתּוֹ": true,
    "בִטְנְךָ": true,
    "בִפְתִילַת": true,
    "בִרְכָתֶךָ": true,
    "בִשְׁמוֹ": true,
    "בִשְׁמִי": true
  };
  Object.assign(silentInitialPrefixSheva, window.HebrewMorphhbSilentInitialMemSheva || {});
  Object.assign(silentInitialPrefixSheva, window.HebrewWikidataSilentInitialMemSheva || {});
  Object.assign(silentInitialPrefixSheva, window.HebrewOtherPrefixSilentInitialSheva || {});
  // The undotted bet belongs to the stem. Retain its pointing so בִגְדִי
  // “my garment” does not change the prefixed בִּגְדִי “with a kid”.
  for (const word of `
בִגְדִי בִלְהָן בִלְהָה בִרְזָיִת בִנְךָ בִגְדוֹ בִגְדֵיכֶם בִגְדֵי בִקְשׁוּ בִקְשָׁה
בִדְקֵך בִדְקֵךְ בִצְעָם בִרְיָה בִגְוָי בִנְיָנָא בִגְוַי בִקְעָה בִקְשֻׁהוּ
בִטְנָם בִקְשֻׁנִי בִטְנִי בִרְכָּיִם בִטְנוֹ בִלְגַּי בִטְנָהּ בִלְעָם בִרְכַּת
  `.trim().split(/\s+/u)) silentInitialPrefixSheva[word] = true;
  const lexicalInitialShe = normalizeLookup({
    ...window.HebrewLexicalInitialShe,
    "שֶׁב": true, "שֶׁלֶם": true, "שֶׁצֶף": true
  });
  const forcedKamatzGadol = normalizeLookup(window.HebrewMamForcedKamatzGadol || {});
  const levShalemForcedKamatzGadol = normalizeLookup(
    window.HebrewLevShalemForcedKamatzGadol || {}
  );
  const forcedKamatzKatan = normalizeLookup(
    window.HebrewLevShalemForcedKamatzKatan || {}
  );
  // Infinitive with possessive suffix, e.g. 1 Kings 14:21.
  for (const prefix of ["", "בְּ", "בְ", "כְ", "לְ"]) {
    forcedKamatzKatan[(prefix + "מָלְכוֹ").normalize("NFD")] = [prefix ? 1 : 0];
  }
  // MAM spellings encode the affected vowel position directly. Plain entries
  // agree across the reviewed Tanakh and Lev Shalem material. Where readings
  // differ, retain the locating marks in the lookup key.
  const mamKatanSpellings = `
אֱמׇר אֲכׇלְךָ אֲכׇלְכֶם אֲמׇרְךָ אֲמׇרְכֶם אֶזְכׇּרְךָ אֶעֱבׇדְךָ אֶעֱזׇבְךָ
אֶצׇּרְךָ אֶרְחׇמְךָ אֶשְׁמׇר אׇבְדֶךָ אׇבְדָם בְּאׇבְדַן בְּאׇהֳלֵיהֶם בְּאׇזְנֵינוּ
בְּבׇרְחוֹ בְּזׇכְרֵנוּ בְּחׇכְמָה בְּיׇטְבָתָה בְּיׇסְדוֹ בְּכׇרְתִי בְּכׇתְבוֹ בְּלׇמְדִי
בְּמׇשְׁכוֹ בְּעׇזְבָם בְּעׇמְדָם בְּעׇמְדוֹ בְּרׇדְפָם בְּשׇׁכְבְּךָ בְּשׇׁמְעֲךָ בְּשׇׁמְעוֹ
בְּשׇׁמְרָם בְשׇׁכְבוֹ בֶּאֱמׇרְכֶם בַּאֲכׇלְכֶם בַּעֲזׇבְכֶם גְּדׇל הֲמׇנְכֶם הַדׇּרְבָן
הַלְהׇרְגֵנִי הַקׇּרְבָן וְאֶצׇּרְךָ וְאׇזְנֶךָ וְאׇזְנָיו וְגׇרְנְךָ וְחׇכְמָה וְחׇרְבוֹת
וְחׇרְבוֹתֶיהָ וְיׇקְדְעָם וְיׇקְתְאֵל וְלׇכְדָהּ וְנׇכְרִי וְעׇבְדֵהוּ וְרׇדְפֵהוּ וְשׇׁרָשָׁיו
וַיָּמׇת וּבְאׇבְדָם וּבְעׇמְדָם וּבְקׇרְבָתָם וּכְעׇמְדוֹ וּלְהׇפְכָהּ וּלְחׇרְבוֹת וּפׇקְדֵנִי
חׇקְךָ חׇקְכֶם חׇרְבֹתַיִךְ טְהׇר יְשׇׁדְדֵם יִסְגׇּד יִפׇּל יִצְנׇפְךָ
יִקְצׇר יִשְׁמׇרְךָ יִתׇּצְךָ יַעֲבׇר יׇטְבָתָה יׇקְתְאֵל כְּקָרׇבְכֶם כְּשׇׁמְעֲךָ
כִּקְסׇם כׇתְבָהּ לְהׇדְפָהּ לְהׇרְגֵנוּ לְהׇרְגֶךָ לְהׇרְגוֹ לְחׇרְבוֹת לְלׇכְדֵנִי
לְלׇכְדָהּ לְמׇחֳרַת לְמׇרְדֳּכַי לְעׇבְדָהּ לְעׇבְדָם לְעׇבְדוֹ לְעׇזְבֵךְ לְעׇמְדָהּ
לְקׇרְבָה לְשׇׂרְפוֹ לִגְאׇל לִמְרׇדְכֶם לִרְדׇפְךָ לִשְׁאׇל לִשְׁמׇרְךָ לֶאֱסׇרְךָ
לַעֲבׇר מִיׇּטְבָתָה מִשׇּׁרָשֶׁיהָ מִשׇּׁרָשָׁיו מֵחׇרְבוֹתֵיהֶם מֵעׇבְדֵנוּ מׇלְכִי מׇלְכָה
מׇשְׁכֵנִי מׇשְׁכוּ נֶאֱסׇרְךָ נׇקְבָה סׇבָאִים סׇמְכֵנִי עׇבְדֶךָ עׇזְבֵךְ
עׇזְבָה עׇמְדִי עׇרְבֵנִי פׇּקְדִי צׇרְפָה קׇדָמָי קׇדָשִׁים קׇדָשַׁי
קׇדָשָׁי שׇׁפְכָה שׇׁרְרֵךְ שׇׁרָשֶׁיהָ שׇׁרָשָׁיו
`.trim().split(/\s+/u);
  // These forms have competing readings. Their attested accents are part of the key.
  const accentedKatanSpellings = `
בׇּאֳנִיּ֑וֹת בׇּאֳנִיּוֹת֒ הׇרְגֵ֤נִי וְאׇכְלָה֙ וְשׇׁדְד֖וּ וַיָּ֛מׇד וַיָּ֜מׇד וַיָּ֣מׇד
וַיָּ֣קׇץ וַיָּ֤מׇד וַיָּ֥מׇד וַיָּ֧מׇד וַיָּ֨מׇד וַתָּ֙לׇשׁ֙ וַתָּ֨לׇשׁ֙ חׇרְב֥וּ
כׇּנְיָ֔הוּ כׇּנְיָ֤הוּ כׇּרְתָ֤ה קׇרְבָ֣ה שׇׂבְעָ֔ה
`.trim().split(/\s+/u);
  for (const printed of [...mamKatanSpellings, ...accentedKatanSpellings]) {
    const letters = printed.normalize("NFD").match(/[א-ת]\p{M}*/gu);
    const index = letters.findIndex(letter => letter.includes("ׇ"));
    forcedKamatzKatan[letters.join("").replace("ׇ", "ָ")] = [index];
  }
  // Siddur Aramaic not present in the Tanakh-derived MAM table.
  forcedKamatzGadol["עָלְמִין".normalize("NFD")] = [0];
  forcedKamatzGadol["וָיָּשַׂר".normalize("NFD")] = [0]; // Hosea 12:5, WLC
  // Ha Lachma Anya reads hashata even when the shin carries a dagesh.
  forcedKamatzGadol["הָשַּׁתָּא".normalize("NFD")] = [0];
  // Psalm 104:3 and 147:14 retain the participle's a even before maqaf.
  forcedKamatzGadol["הַשָּׂם".normalize("NFD")] = [1];
  // Yam and am retain their broad kamatz even when a maqaf carries the
  // group stress into the next word (Numbers 34:3, Jeremiah 4:11).
  // Include the pointed singular forms attested with prefixes in MorphHB.
  for (const word of `
    יָם וְיָם הֲיָם הַיָּם וְהַיָּם בַּיָּם בַיָּם כַּיָּם לַיָּם מִיָּם וּמִיָּם מֵהַיָּם
    עָם וְעָם וָעָם הָעָם וְהָעָם בָּעָם בָעָם כָעָם לָעָם לָּעָם וְלָעָם לְעָם לְּעָם לְהָעָם מֵעָם מֵהָעָם
  `.trim().split(/\s+/u)) {
    const stemIndex = word.match(/[א-ת]/gu).length - 2;
    forcedKamatzGadol[word.normalize("NFD")] = [stemIndex];
  }
  // Siddurim can omit the conjunction from the MAM-attested
  // וְיִכָּלְמוּ while retaining the same pointed stem.
  forcedKamatzGadol["יִכָּלְמוּ".normalize("NFD")] = [1];

  // Some Sefaria Tanakh forms omit the meteg that would explicitly mark a
  // kamatz as gadol before a vocal sh'va. Keep this list narrow so genuine
  // kamatz-katan forms such as חָכְמָה continue to follow the general rule.
  const missingMetegKamatzSheva = {
    // Reviewed אמרו family: vocal sh'va is a separate decision from the
    // MAM gadol-only table. Do not inherit this map through arbitrary prefixes.
    "אָמְרוּ": true,
    "שֶׁאָמְרוּ": true,
    "וְשֶׁאָמְרוּ": true,
    // Prayer quotations of Proverbs 31:13 and Lamentations 5:8, and the
    // corresponding open syllables in the Kapparot and Tanach readings.
    "דָּרְשָׁה": true,
    "מָשְׁלוּ": true,
    "תִּכָּנְסִי": true,
    "יִנָּתְנוּ": true,
    "עָוְתָה": true,
    "וְרָוְתָה": true,
    "שָׁרְצוּ": true,
    "נָפְלוּ": true,
    "גָּבְרוּ": true,
    "יָצְאוּ": true,
    "יָזְמוּ": true,
    "וְאָמְרוּ": true,
    "יִמָּצְאוּן": true,
    "גָּזְלוּ": true,
    "וַיִּשָּׁבְעוּ": true,
    "מָלְאוּ": true,
    "נָסְעוּ": true,
    "מָכְרוּ": true,
    "לָקְחוּ": true,
    "יִקָּרְאוּ": true,
    "הִקָּבְצוּ": true,
    "קָבְרוּ": true,
    // Whole-Tanakh MAM/WLC cross-edition audit: MAM omits the meteg at
    // one or more occurrences while the matching WLC occurrence supplies it.
    "וָמָתְנוּ": true,
    "פָּשְׁטוּ": true,
    "יָרְאָה": true,
    "נָבְלָה": true,
    "שָׁכְנָה": true,
    "בָּרְחוּ": true,
    "הַדָּבְרַת": true,
    "הָרְמָחִים": true,
    "וּבָרְמָחִים": true,
    "וְהָרְעָלוֹת": true,
    "וַיִּנָּגְעוּ": true,
    "וְנִוָּכְחָה": true,
    "חָנְטָה": true,
    "כָּפְנָה": true,
    "לָרְוָיָה": true,
    "סָגְרוּ": true,
    "עָתְקָה": true,
    "פָּתְחוּ": true,
    "שָׁבְרָה": true,
    "שָׁכְרוּ": true,
    "תֵּחָלְצוּ": true,
    // Supplied Lev Shalem volumes print these as qamatz gadol followed by
    // sh'va na even where the source text lacks a meteg.
    "דְּעָסְקִין": true,
    "דְעָלְמָא": true,
    "וְיִכָּנְסוּ": true,
    "וּפָתְחוּ": true,
    "וְשֶׁנִּתְפָּרְשׁוּ": true,
    "וְתִתְפָּרְקוּן": true,
    "יָקְרוּ": true,
    "צָדְקוּ": true,
    "קָפְאוּ": true,
    "שֶׁיִּכָּנְסוּ": true,
    "שֶׁיִּמָּלְאוּ": true,
    "שֶׁמָּסְרוּ": true,
    "תִכָּלְמִי": true,
    "יֵחָלְצוּן": true,
    "מָלְאָה": true,
    "נָשְׂאוּ": true,
    "גָּדְלוּ": true,
    "הָרְשָׁעִים": true,
    "הִשָּׁמְרוּ": true,
    "עָמְקוּ": true,
    "כָשְׁלוּ": true,
    "לָרְעֵבִים": true,
    "שָׁמְרוּ": true,
    "וְשָׁמְרוּ": true,
    "הָרְחוֹקִים": true,
    "בָּרְחוֹב": true,
    "וְהִנָּשְׂאוּ": true,
    "וַיְגָרְשֵׁהוּ": true,
    "חָפְרוּ": true,
    "יָדְעוּ": true,
    "לָבְשׁוּ": true,
    "שֶׁבָּטְחוּ": true,
    "שָׁמְעָה": true,
    "שָׁמְעוּ": true
  };

  // Lexical defaults record the stressed Hebrew letter (marked here with ole).
  // The site consults these only when the word has no locating accent.
  const lexicalStressLetter = Object.create(null);
  for (const marked of `
הָ֫לְאָה חָפָ֫צְנוּ שָׂמָ֫תְהוּ הַיָּ֫מָּה
תֶּחֱזֶ֫ינָה וּלְיֶ֫תֶר וַתָּ֫לׇשׁ נָפֹ֫שׁוּ קַרְנַ֫יִן וְקַרְנַ֫יִן רַגְלַ֫יִן
וָיָּ֫שַׂר וַיָּ֫שַׂר
וַיָּ֫מׇד וַיָּ֫קׇץ וַיָּ֫גׇז וַתָּ֫גׇר וַיָּ֫הׇם וַתָּ֫חׇס וַיָּ֫חׇם וַיָּ֫מׇל
וַתָּ֫רׇץ וַיָּ֫עׇף וַתָּ֫עׇז וַיָּ֫צׇם וַיָּ֫רׇם

אָבִ֫יהוּ אֲבִינֹ֫עַם בֶ֫זֶק אוֹפִ֫ירָה אֲחִינֹ֫עַם אָ֫נֶה וָאָ֫נָה וַיֵּאָ֫סֶף אֲצַלְיָ֫הוּ אֵ֫צֶר
פַּדֶּ֫נָה אַשּׁוּ֫רָה אֵתָ֫יוּ הֵתָ֫יוּ בֶּ֫דֶק בֹּ֫הֶן וַיָּבֹ֫זּוּ יָבֹ֫זּוּ בֵּ֫יתָה וְאַבְלִ֫יגָה
וַתִּ֫בֶן וּבָנִ֫יתָ בֶּ֫צֶר בֹּ֫שֶׂם גִּלְעָ֫דָה מִדְבַּ֫רָה מִדְבָּ֫רָה דֹּ֫מּוּ וַיָּ֫דֶק אֶדְרֶ֫עִי
וַיֹּ֫לֶךְ לֶ֫כֶת תֵּ֫לֶךְ נָזֹ֫לּוּ יָזֹ֫קּוּ מִזְרָ֫חָה צָפוֹ֫נָה יִזְרְעֶ֫אלָה יֶחְדְּיָ֫הוּ הַחַ֫דְרָה
הֶחֱזִ֫יקָה הֶחֱזַ֫קְתִּי יְחִזְקִיָּ֫הוּ וְחָלִ֫יתִי וַיָּחֵ֫לּוּ חָמִ֫יהָ מַחְמֶ֫צֶת וְחָנִ֫יתִי חֲנַנְיָ֫הוּ חֲצַרְמָ֫וֶת
הַחֲרִ֫ישׁוּ בַּחֹ֫רְשָׁה חֵ֫שֶׁב חֵ֫שֶׁק מַ֫חַת וַיָּ֫טֶל וַיּוֹ֫אֶל יָגַ֫עַתְּ הֶ֫רֶף וְיָדַ֫עַתְּ
יֹדַ֫עַת יַ֫הְצָה יֹלֶ֫דֶת לֶ֫דֶת הֵילִ֫ילִי הֵילִ֫ילוּ וְהֵילִ֫ילוּ תֵּימָ֫נָה מֵינֶ֫קֶת וַיּוֹ֫סֶף
יָסַ֫פְתָּ יוֹעִ֫לוּ וַתֵּצֶ֫אנָה הָעַ֫יְנָה וַתֵּ֫רֶד וַתֹּ֫רֶד עַזָּ֫תָה תֵּ֫רֶד הַיַּרְדֵּ֫נָה כֶּ֫שֶׂב
וַיָּ֫כֶן וְכִ֫חֶשׁ כִּנֶּ֫רֶת כַּשְׂדִּ֫ימָה לוּ֫זָה לָכִ֫ישָׁה מִקַּ֫חַת מִתְלַקַּ֫חַת וַיָּ֫מֶת מֵ֫תוּ
רִבְלָ֫תָה תִּמְנָ֫תָה סֶ֫רַח מַצֶּ֫בֶת מֶ֫תֶג נֹ֫בֶה מִנֶּ֫גֶב נֹגַ֫עַת הַגִּ֫ישָׁה הַגִּ֫ישׁוּ
הִדַּ֫חְתִּי הַנִּ֫יחָה וַתָּ֫נַח נֻ֫סוּ הֵנִ֫יעָה וַיָּ֫נֶף הִנְחַ֫לְתִּי תַּנְחֻ֫מֶת נָטַ֫עְתִּי נִ֫ירוּ
וַיַּכֵּ֫הוּ יַכֶּ֫נּוּ יַכִּירֶ֫נּוּ נֹפֶ֫לֶת תִּפֹּ֫לְנָה וְהִשִּׂ֫יאוּ נְתַנְיָ֫הוּ מַתַּנְיָ֫הוּ הֵסַ֫בּוּ וַיַּסֵּ֫בּוּ
וַיָּסֹ֫בּוּ יִסַּ֫בּוּ סְדֹ֫מָה יִסֹּ֫גוּ נָסֹ֫גוּ וַיָּ֫סֶךְ יָסִ֫ירוּ וַיָּסֹ֫לּוּ סֵ֫מֶל יַעַבְדֶ֫נּוּ
עֹבַדְיָ֫הוּ יַעַבְרֶ֫נּוּ וַיָּ֫עַר וַיַּ֫עַט וְיַ֫עַל עָלֶ֫מֶת עֵ֫רֶב הִתְעָ֫רֶב וַיָּ֫פֶץ פִּילֶ֫גֶשׁ
וַנֵּ֫פֶן וָאֵ֫פֶן צְדָ֫דָה לְצַ֫חֶק צֶ֫לַע צִ֫נָה צֹ֫עַר צַפַּ֫חַת הַצָּפוֹ֫נָה צָרֶ֫בֶת
מְצֹרַ֫עַת וַתֵּ֫צֶר קָדִ֫ימָה קָדִ֫מָה קָדֵ֫שָׁה וַיָּ֫קֶם קִ֫ירָה קֶ֫סֶם קָצֵ֫הוּ יִ֫רֶב
וַיָּ֫רֶב רְמַלְיָ֫הוּ וָאֶשָּׁ֫בַע אֲשַׁלְּחֶ֫ךָּ תִּשְׁלַ֫חְנָה שֶׁ֫לַח נָשַׁ֫מּוּ שְׁמַ֫עְנָה שֹׁמְרוֹ֫נָה וַיָּשֹׁ֫סּוּ
מִשְׁפַּ֫חַת מַשְׁקֵ֫הוּ וַיְשָׁ֫רֶת תָּאַ֫בְתִּי פִּלְנְאֶ֫סֶר הֵתַ֫לְתָּ אֲמַ֫רְנָא בָּנַ֫יִן גֹּ֫דּוּ חֲזַ֫יְתָ
חָזַ֫יִן לְהוֹדָעֻתַ֫נִי הַרְגִּ֫שׁוּ שְׁבֻ֫קוּ שְׁלַ֫חוּ
  `.normalize("NFD").trim().split(/\s+/u)) {
    const letter = marked.slice(0, marked.indexOf("֫")).match(/[א-ת]/gu).length - 1;
    const word = marked.replace("֫", "");
    lexicalStressLetter[word] = letter;
    lexicalStressLetter[word.replaceAll("ׇ", "ָ")] = letter;
  }
  // Job 22:28. An ordinary kamatz becomes this reading in the quoted phrase.
  lexicalStressLetter["וְיָקׇם".normalize("NFD")] = 1;

  const silentShevaByWord = {
    // Joshua 3:13,16: the first lamed closes mil even though mi is a prefix.
    "מִלְמַעְלָה": [1],
    "מִלְמָעְלָה": [1],
    // Same mem as בִּמְשִׁיחָי in the printed Hodu (Lev Shalem, morning p. 29).
    "בִמְשִׁיחָי": [1],
    // Narrow morphological/lexical exceptions. A broad suffix rule changes
    // many valid sh'va-na forms after long vowels.
    "אוּקִימְנָא": [4],
    "אֹהַבְךָ": [2],
    "חִיָּתְנִי": [2],
    "תַּחְגֹּרְנָה": [3],
    "נַחֲלַתְכֶם": [3],
    "יִשָּׂאוּנְךָ": [4],
    "לַחְפֹּר": [1],
    "לַשְׁמִעַ": [1], // Contracted infinitive in Psalm 26:7.
    "וַיְזַבֵּחַ": [1], // The yod closes vay in II Kings 16:4 and II Chronicles 28:4.
    "בַּרְתּוֹתָא": [1],
    // Lev Shalem explicitly prints qamatz qatan plus silent sh'va here.
    "וּפָקְדֵנוּ": [2]
  };

  const lexicalInitialHey = {
    // Daniel 5:7,16,29: Aramaic noun, not Hebrew article + mem.
    // Preserve existing pronunciation pending a separate Aramaic review.
    "הַמְנִיכָא": true,
    // These pointed spellings can also be verbs (Genesis 43:3, Psalm 35:23).
    // Keep the neutral vowel separator when the spelling alone is ambiguous.
    "הָעֵד": true,
    "הָעִירָה": true
  };

  // WLC attests these spellings only with a written article before heh or resh.
  // Mixed forms such as הָרֵעַ require context.
  const qamatzArticles = Object.fromEntries(`
הָהֵם הָהֵמָּה הָהֵנָּה הָהָר הָהָרָה הָרְאֻיוֹת הָרְבִיעִי הָרְבִיעִית הָרְבִיעִת הָרְבִעִי
הָרְבִעִית הָרְהָטִים הָרְוָחָה הָרְחֵלִים הָרְחָבָה הָרְחֹבוֹת הָרְחֹקִים הָרְחֹקֹת הָרְחֹקוֹת
הָרְחוֹב הָרְחוֹקִים הָרְכֻשׁ הָרְכוּשׁ הָרְמָחִים הָרְפָאִים הָרְשָׁעִים הָרְשָׁעָה הָרֲכוּשׁ
הָרִאשֹׁן הָרִאשֹׁנִים הָרִאשֹׁנִית הָרִאשֹׁנָה הָרִאשֹׁנוֹת הָרִאשׁוֹן הָרִאשׁוֹנִים
הָרִאשׁוֹנָה הָרִבְלָה הָרִיב הָרִיפוֹת הָרִמֹּנִים הָרִמּוֹן הָרִמּוֹנִים הָרִנָּה הָרִפוֹת
הָרִצְפָה הָרִקְמָה הָרִשְׁעָה הָרֵחָיִם הָרֵכָבִים הָרֵקִים הָרֵקוֹת הָרֶכֶב הָרֶכֶשׁ הָרֶמֶשׂ
הָרֶקַח הָרֶשֶׁת הָרֶשַׁע הָרַב הָרַבִּים הָרַגְלָיִם הָרַחְצָה הָרַחֲמִים הָרַךְ הָרַכָּה
הָרַמִּים הָרַמָּכִים הָרַע הָרַעַשׁ הָרַקָּחִים הָרַקּוֹת הָרַתּוֹק הָרֹאִים הָרֹאֹת הָרֹאוֹת
הָרֹאשָׁה הָרֹאשׁ הָרֹבֵץ הָרֹדְפִים הָרֹדִים הָרֹכְלִים הָרֹמֵשׂ הָרֹמֶשֶׂת הָרֹעֶה הָרֹפְאִים
הָרֹפֵא הָרֹצְצוֹת הָרֹצֵחַ הָרֻאוּבֵנִי הָרֻחוֹת הָראוּבֵנִי הָרוֹדֵד הָרוֹדֵף הָרוֹעִים
הָרוֹצֵחַ הָרוּחַ הָרוּחֹת
  `.normalize("NFD").trim().split(/\s+/u).map(word => [word, true]));

  const stressOverrides = {
    "לָיְלָה": { vowelFromEnd: 2, unaccentedOnly: true },
    "שְׁתַּיִם": { vowelFromEnd: 2, unaccentedOnly: true },
    "אֱלֹהֵינוּ": { vowelFromEnd: 2 },
    "אֱלהֵינוּ": { vowelFromEnd: 2 },
    "כֵּאלֹהֵינוּ": { vowelFromEnd: 2, unaccentedOnly: true },
    "לֵאלהֵינוּ": { vowelFromEnd: 2, unaccentedOnly: true },
    "כַּאדוֹנֵינוּ": { vowelFromEnd: 2, unaccentedOnly: true },
    "כַּאדֹנֵינוּ": { vowelFromEnd: 2, unaccentedOnly: true },
    "אֱלֹהֶיךָ": { vowelFromEnd: 2 },
    "אֱלהֶיךָ": { vowelFromEnd: 2 }
  };

  const stressRuleWords = {
    "וַיְהִי": true
  };

  // Fallback for unaccented siddur text and lone dehi. The listed dehi spellings
  // also occur with a locating accent in at least three separate MAM verses,
  // unanimously penultimate. Includes the common segolate חֶסֶד and its controls.
  const penultimateStress = Object.fromEntries(`
אֱלֹהֵינוּ אֱלֹהֶיךָ אֲבֹתֶיךָ אֲנַחְנוּ אִוֶּלֶת אֵבוֹשָׁה אֵלֶּה אֵלֶיךָ אֵפֶר
אֶבֶן אֶרֶץ אַחֲרֶיהָ אַיִן אַפַּיִם אָהַבְתִּי אָוֶן אָמַרְתִּי אָנִי
אֹזֶן אֹכֶל אֹמֶר אׇזְנַיִם אוֹיְבֶיךָ בְּלִיַּעַל בְּמִצְרַיִם בְּצֶדֶק בַּבֹּקֶר
בַּסֵּתֶר בַּקַּיִץ בַּשָּׁמַיִם בָּאָרֶץ בָּנֶיךָ בָּעֶרֶב בָנֶיהָ בֹּאוּ בֹּקֶר
גֶּבֶר גֶּפֶן דִּבַּרְתִּי דֶּשֶׁא הֲבִינֵנִי הֲיָדַעְתָּ הִגַּדְתִּי הִשָּׁמֶר הֵמָּה
הֵנָּה הַגֶּבֶר הַדֶּלֶת הַדֶּרֶךְ הַוּוֹת הַיַּיִן הַכֶּסֶף הַלְלוּהוּ הַמֶּלֶךְ
הַצִּילֵנִי הַשֶּׁמֶשׁ הַשָּׁמַיִם הָאֵלֶּה הָאָרֶץ הָיִיתִי הָיִיתָ הוֹשִׁיעֵנִי וְאֵלֶּה
וְאֶפְרַיִם וְהֵמָּה וְהָיִיתָ וְחֶרֶב וְלַיְלָה וְצַלְמָוֶת וַיַּגִּידוּ וַיַּעַן וַתֹּאמֶר
וָאֶבֶן וָאַיִן וָחֶסֶד וָשֶׁמֶן וּבְדַעַת וּמַיִם זֶרַע חֶסֶד חֶרֶב
חַיִל חַתּוּ חָטָאתִי חָסִיתִי חֹשֶׁךְ טֶרֶף יְרוּשָׁלִַם יִתְּנֵנִי יֵבֹשׁוּ
יַחַד יָבֹאוּ יָדֵינוּ יָדֶיהָ יָדַעְתִּי יָדַעְתָּ יָלִינוּ יָמֵינוּ יָשׁוּבוּ
יוֹעִילוּ כַּמַּיִם לְאֵבֶל לְאָבִיךָ לְמַעַן לְפָנֶיךָ לְרֵעֵהוּ לֶחֶם לַיְלָה
לַיִשׁ לַכֶּסֶף לַנַּעַר לָאָרֶץ לָבֶטַח לָמָּה לָנֶצַח לָנוּ לָקַחַת
מִלְּפָנֶיךָ מִמֶּנִּי מִנֶּגֶד מִנַּחַל מִצְוֺתֶיךָ מִצְרַיִם מִשְׁפָּטֶיךָ מִשָּׁמַיִם מִתַּחַת
מֵחֶרֶב מֵרֶחֶם מֶלֶךְ מַיִם מָצָאתִי נֶפֶשׁ נַפְשֵׁנוּ סְבָבוּנִי סֶלַע
עֲבָדֶיךָ עֲנֵנִי עֵדֹתֶיךָ עֵזֶר עֵינֶיךָ עֵינַיִם עֶבֶד עַיִן עָלֵינוּ
עָלֶיהָ עָלֶיךָ עָשִׂיתִי עָשִׂיתָ עוּרָה פִּיהָ פִּיךָ פִקּוּדֶיךָ פֶּרֶץ
פֶּשַׁע פֶרֶץ פֶשַׁע פָּנֶיךָ פָּעַלְתָּ פָנֶיךָ צִוִּיתָ צֶדֶק צַלְמָוֶת
קְרָאתִיךָ קִוִּיתִי קִנֵּאתִי קָרָאתִי קֹדֶשׁ קֹרַח רֶמֶשׂ רֶשֶׁת רַגְלֶיהָ
רָאִיתִי רָאִיתָ שְׂפָתַיִם שִׁבְעָתַיִם שֶׁבֶר שֶׁקֶר שַׂמְתָּ שָׁמַיִם שָׁמַעְנוּ
שָׁמַעְתִּי שָׁמַעְתָּ שָׁמַרְתִּי שָׁמָּה שָׂנֵאתִי שֹׁמַעַת שׇׁמְרֵנִי תַּחַת תָּשֻׁבוּ
  `.normalize("NFD").trim().split(/\s+/u).map(word => [word, true]));

  // Prayer spellings with stress attested in MAM or parallel siddur editions.
  // Use as a fallback when the source supplies no locating accent.
  const prayerPenultimateStress = Object.fromEntries(`
וַיָּרׇץ וַיָּקׇץ
וַיְזָתָא
מַתִּתְיָהוּ חִזְקִיָּהוּ לְחִזְקִיָּהוּ בְּנָיָהוּ
יָמָּה יָדָעְתִּי וְשָׁמָּה מִלְמָעְלָה
הָיִינוּ קִוִּינוּ דִּבַּרְנוּ שֶׁהֶחֱיָנוּ וְקִיְּמָנוּ וְהִגִּיעָנוּ
זֵכֶר הַגֶּפֶן שֶׁקֶל עֶשֶׂר בְּקֶרֶב
וַיֹּאמֶר סֹלֶת קְטֹרֶת לַחֹדֶשׁ יֹאבֵדוּ בַבֹּקֶר הַבֹּקֶר בְּאֹהֶל יֹאחֲזֵמוֹ נָמֹגוּ בְּאֹרַח
יֹאמֵרוּ יְשַׂבֵּרוּ הַכֶּבֶשׂ אַשְׂבִּיעֵהוּ יְהַלְלֶךָּ חָשַׂכְתָּ מֹאזְנַיִם רֹקַח
נֵבֶל בְּנֵבֶל בְּתֵקַע בְתֵקַע
גָּזַלְנוּ חָמַסְנוּ סַרְנוּ סָלַחְתִּי פֶּסַח שֶׁמֶן פֶּרֶק נֵצַח נֶגֶב תֹּאַר
אֲדוֹנֵינוּ אֲדֹנֵינוּ לַאֲדוֹנֵינוּ לַאֲדֹנֵינוּ וַאֲדֹנֵינוּ כַּאדוֹנֵינוּ לַאדוֹנֵינוּ
אֱלִיעֶזֶר אֱלֹהַיִךְ אֱלֹהָיִךְ אֲבוֹתֵינוּ אֲמָתֶךָ אֲנָחְנוּ אִמְרָתֶךָ אִמֶּךָ אִתָּנוּ אֵינֶנּוּ
אֵלִיָּהוּ אֵלֵינוּ אֵלֶיהָ אֵצֶל אֵשֶׁת אֶלֶף אֶפְרַיִם אֶפְרָיִם אֶפֶס אֶרֶךְ
אַחֵינוּ אַחֶרֶת אַיִל אַפֶּךָ אָבִיךָ אָבִינוּ אָבֶן אָהַבְתָּ אָהָבְתִּי אָחִיךָ
אָיִן אָמַרְתָּ אָרֶץ אָשִׁירָה אָשִׂיחָה אָתָּה אֹהֶל אֹיְבֶיךָ אֹרֶךְ אֹרַח
אׇזְנֶךָ בְּאֶרֶץ בְּבֵיתֶךָ בְּדֶרֶךְ בְּטֶרֶם בְּיָדֶךָ בְּמִצְרָיִם בְּמַיִם בְּסֵפֶר בְּסֵתֶר
בְּעֵינֶיךָ בְּעֵמֶק בְּפִיךָ בְּפַעַם בְּקִרְבֵּנוּ בְּשֶׁמֶן בְעֵינֶיךָ בִּישׁוּעָתֶךָ בִּלְבָבֶךָ בֵּינֵינוּ
בֵּיתֶךָ בֵיתֶךָ בַּבַּיִת בַּחֹשֶׁךְ בַּיִת בַּלָּיְלָה בַּמַּיִם בַּמָּיִם בַּעַל בַּפַּעַם
בַּקֹּדֶשׁ בַדֶּרֶךְ בַחֶרֶב בַמַּיִם בַסֵּתֶר בַשֶּׁמֶן בַשָּׁמֶן בָּאתִי בָּחַרְתָּ בָּנֵינוּ
בָּנֶיהָ בָּנַיִךְ בָאָרֶץ בָנֶיךָ דְּבָרֶיךָ דְּרָכֶיךָ דִּבַּרְתָּ דֶּבֶר דֶּרֶךְ דַּעַת
דַּרְכֶּךָ דָּעַת דָעַת דָרֶךְ הֲשִׁיבֵנוּ הִכֵּיתִי הִנֵּנִי הֵיטִיבוּ הֵפֵרוּ הֶבֶל
הַאֲזִינָה הַאֲזִינוּ הַבַּיְתָה הַבַּיִת הַגִּידָה הַגֶּשֶׁם הַגָּשֶׁם הַחֹדֶשׁ הַיֶּלֶד הַיַּעַר
הַיָּלֶד הַיָּעַר הַלַּיְלָה הַמִּדְבָּרָה הַמִּזְבֵּחָה הַמַּיִם הַמָּיִם הַנֶּפֶשׁ הַנַּעַר הַנָּעַר
הַפֶּסַח הַפַּעַם הַקְשִׁיבָה הַקֹּדֶשׁ הַשְׁמִיעוּ הַשַּׁחַר הַשַּׁעַר הַשָּׁמֶשׁ הַשָּׁמַיְמָה הַשָּׁמָיִם
הָאֶבֶן הָאַיִל הָבֶל הָלַכְתִּי הָרִימוּ הָרִיעוּ הָרָמָתָה הוֹדִיעוּ הוֹצִיאוּ הוֹצֵאתִי
וְאֵינֶנּוּ וְאַיִל וְאָשׁוּבָה וְאֹרֶךְ וְהַמַּיִם וְהַנַּעַר וְהָאָרֶץ וְחֶסֶד וְחׇנֵּנִי וְיִצְהָרֶךָ
וְיִשְׂמָחוּ וְיָרֵאתָ וְיָשֻׁבוּ וְלָלֶכֶת וְלָמָּה וְנֶפֶשׁ וְנָשׁוּבָה וְעֵינֶיךָ וְעָשִׂיתָ וְקָרָאתָ
וְשָׂבָעְתָּ וְשׁוּבוּ וְתַחַת וַאֲדַבֵּרָה וַאֲנַחְנוּ וַיְבָרֶךְ וַיִּבֶן וַיִּחַר וַיִּנָּחֶם וַיִּשְׁתַּחוּ
וַיֵּדַע וַיֵּרֶד וַיֵּרַע וַיֵּשֶׁב וַיַּעֲלֵהוּ וַיַּעֲנֵנִי וַיַּעַל וַיַּעַשׂ וַיַּשְׁכִּמוּ וַיָּבִאוּ
וַיָּגׇר וַיָּחֶל וַיָּמֻתוּ וַיָּקֻמוּ וַיָּקׇם וַיָּרֶם וַיָּשֶׁת וַיָּשֶׂם וַיָּשֻׁבוּ וַיָּשׇׁב
וַיּוֹשַׁע וַתֵּלֶד וַתֵּרֶא וַתֵּשֶׁב וַתַּהַר וַתַּעַל וַתַּעַן וַתַּעַשׂ וַתָּקׇם וָאֵפֶר
וָאָרֶץ וָהָלְאָה וָלָיְלָה וּבְנוֹתֶיהָ וּבַמַּיִם וּבַעַל וּבָאָרֶץ וּבָאוּ וּכְרָמֵינוּ וּלְמַעַן
וּלְתִפְאָרֶת וּמֶלֶךְ וּשְׁנַיִם זֶבַח זַרְעֶךָ חֲמֵשֶׁת חֵלֶב חֵלֶק חֵפֶץ חֵקֶר
חֶבֶל חַיֶּיךָ חַסְדֶּךָ חָטָאנוּ חָיִל חָסֶד חָפַצְתִּי חָפָצְתִּי חָרֶב חֹדֶשׁ
חֻקֶּיךָ חוּצָה טֶרֶם יְדַבֵּרוּ יְהַלֵּכוּ יְמִינֶךָ יְרַנֵּנוּ יִחָלְתִּי יִכָּרֵתוּ יִכָּשֵׁלוּ
יִרְמְיָהוּ יִשְׁמָעוּ יִשְׁעֵנוּ יִשְׁעֶךָ יִשְׂבָּעוּ יִתַּמּוּ יֶאְשָׁמוּ יֶתֶר יַבִּיטוּ יַגִּידוּ
יַיִן יַעַן יַעַר יָגִילוּ יָגוּרוּ יָדֶיךָ יָדֶךָ יָדַיִם יָדָיִם יָחַד
יָמֶיךָ יוֹדוּךָ כְּבוֹדֶךָ כְּנַעַן כְּנָעַן כְּנָפֶיךָ כִּדְבָרֶךָ כֶּבֶשׂ כֶּסֶף כַּעַס
כָּכָה כָּמוֹךָ כָמוֹךָ כֻּלָּנוּ לְבַדֶּךָ לְבָבֶךָ לְבָנֶיךָ לְמֶלֶךְ לְמַעְלָה לְנֶגֶד
לְעַבְדֶּךָ לִבֵּנוּ לִבֶּךָ לִקְרָאתֵנוּ לִשְׁמֶךָ לֵאלֹהֵינוּ לֶקַח לַבַּיִת לַחֶרֶב לַכֶּבֶשׂ
לַמְּדֵנִי לַמֶּלֶךְ לַמַּיִם לַשָּׁקֶר לָּנוּ לָאַיִל לָדַעַת לָלֶכֶת לָמוֹ לָשָׁבֶת
מְאוּמָה מְדַבֶּרֶת מְלֶאכֶת מְשִׁיחֶךָ מִבֶּטֶן מִלְמַעְלָה מִמִּצְרַיִם מִמִּצְרָיִם מִמֶּךָּ מִמֶּנּוּ
מִמַּיִם מִמַּעַל מִמָּוֶת מִפַּחַד מִפָּנֶיךָ מִצְרָיִם מִקֶּדֶם מִקֶּרֶב מִתָּחַת מֵאֶרֶץ
מֵאַיִן מֵהֵנָּה מֵעֶרֶב מֵעַמֶּיהָ מֵעָלֵינוּ מֶלַח מֶנִּי מַעֲשֵׂהוּ מַעֲשֶׂיךָ מָוֶת
מָיִם נִחַמְתִּי נִשְׁבַּעְתִּי נִשְׁבַּעְתָּ נֶגֶד נֶדֶר נֶצַח נַחֲלָתֶךָ נַפְשֶׁךָ נָפֶשׁ
נָשָׂאתִי נָתַתִּי נָתַתָּ סֵפֶר סֶּלָה סֶלָה עֲזָבוּנִי עֲטֶרֶת עֲצֶרֶת עִמָּנוּ
עֵגֶל עֵדֶר עֵינֵינוּ עֵינַיִךְ עֵינָיִם עֵקֶב עֵשֶׂב עֶרֶב עַבְדֶּךָ עַמֶּךָ
עָוֶל עָלַיִךְ עָשָׂהוּ עֻזֶּךָ פִּקּוּדֶיךָ פֶּלֶג פֶּתַח פֶסֶל פַּעַם פָּשְׁעוּ
צִדְקֶךָ צֶמֶד צֶמֶר צֶמַח קֵדְמָה קֶדֶם קֶרֶן קֶשֶׁר קֶשֶׁת קָמוּ
קָנִיתָ קָרָאתָ קׇדְשֶׁךָ קוֹלֶךָ רֵעֵהוּ רֵעֶךָ רֶגֶל רֶגַע רֶשַׁע רַגְלֶךָ
רַחֲמֶיךָ רַעַשׁ רָאִינוּ שְׁמֶךָ שְׁנַיִם שְׂפָתֶיהָ שִׁוִּיתִי שִׁוַּעְתִּי שִׁירוּ שֵׁבֶט
שֵׁשֶׁת שֶׁבֶת שֶׁבַע שֶׁמֶשׁ שַׁעַר שָׁבַע שָׁמָיִם שָׁתִיתִי שָׂרֶיהָ תְּהִלָּתֶךָ
תְּכֵלֶת תִּהְיֶינָה תִּירָאוּ תִּפְאֶרֶת תַּחְתֶּיהָ תַּקְרִיבוּ תַּרְשִׁישָׁה תָמוּתוּ תּוֹלַעַת תּוֹרָתֶךָ
תוֹרָתֶךָ
  `.normalize("NFD").trim().split(/\s+/u).map(word => [word, true]));

  // Word-initial dagesh kal varies with the preceding word. Either spelling
  // keeps the same stress, while consonant rendering still uses the input.
  for (const word of Object.keys(prayerPenultimateStress)) {
    if (/^[בגדכפת]/u.test(word)) {
      const plain = word.replace(/^(.)(\p{M}*)/u, (_, letter, marks) => letter + marks.replace("ּ", ""));
      prayerPenultimateStress[plain] = true;
      prayerPenultimateStress[(plain[0] + "ּ" + plain.slice(1)).normalize("NFD")] = true;
    }
  }

  // BDB and independent locating accents in WLC and MAM agree on these
  // exact spellings. Directional נֹכַח is distinct from the verb נוֹכָח in Job 23:7.
  for (const word of `
נְחֹשֶׁת אֲבִימֶלֶךְ רֶכֶב מִשְׁמֶרֶת צָרַעַת דַּמֶּשֶׂק נֶגַע עֹשֶׁר עֵבֶר קֶצֶף תֵּשַׁע מַעַל
אֵבֶל אֶרֶז אֶפְרָתָה בֶּגֶד דֶּגֶל עֹרֶף גֶּשֶׁם הַמֶּלַח זַיִת נֶזֶם פֶּלֶךְ קֹהֶלֶת
אֲחִיעֶזֶר בֶּטַח חֹמֶר מֶשֶׁךְ פָּרֹכֶת שֵׂכֶל שֹׁרֶשׁ תּוֹכַחַת חֶבֶר חֶדֶר חֹסֶן כֶּלֶב
כֹּפֶר נֶשֶׁךְ עֵמֶק צַיִד קַיִץ רֶחֶם תֶּבֶן תֶּרַח אֹדֶם אֹפֶל גֹּרֶן חֵרֶם חֶרֶשׂ יֵצֶר נֹפֶת
פֶּטֶר פְּנִימָה רַהַב רֻחָמָה שֶׁלֶג אֲבִיגַיִל אֶדֶר אַדֶּרֶת אֵלֶם בֹשֶׁת הַכֶּרֶם חֹטֶר
חֵלֶף חֶמֶד חֹמֶץ חֹשֶׁן טֶפַח יֶלֶד יֶרֶק מוֹלֶדֶת מִצְנֶפֶת נֶגֶף נַהַם נֵזֶר נַחְנוּ נֶסֶךְ
עֹמֶר עֹנֶג עֶצֶם פְּלֶשֶׁת פֶּרַח פֶּרֶשׁ פַּתְשֶׁגֶן קֶבֶר קֶמַח קֵצֶה רֶבַע רֶשֶׁף שִׁבֹּלֶת
שַׁחַת תֹּהוּ תּוֹחֶלֶת תַּעַר צִדְקִיָּהוּ יֹאשִׁיָּהוּ אֲחַזְיָהוּ אֲמַצְיָהוּ אֱדַיִן
הֲדַדְעֶזֶר יְשַׁעְיָהוּ אֲחִיתֹפֶל חֹרֶב שֶׁקֶץ שֶׁרֶץ אֲחִימַעַץ גֹּשֶׁן זֶרַח אֲדֹנִיָּהוּ
בֶּלַע עֲזַרְיָהוּ פֶּקַח קַיִן גֹּמֶר גַּעַל הָעֵמֶק יְרֻבַּעַל מְתוּשֶׁלַח עַזְמָוֶת עֹשֶׁק
פַּרְשֶׁגֶן אֲבִיעֶזֶר אֱלִיפֶלֶט גְּדַלְיָהוּ גֶּזֶר זֶרֶת טֹפַח יַחַת יֶפֶת יֹתֶרֶת כְּנֵמָא
נֹפֶךְ פֶּרֶא פֶרַע שַׂעַר אֲבִיָּהוּ אֲחִיָּהוּ אֲחִימֶלֶךְ אֱלִימֶלֶךְ אֲמַרְיָהוּ אֶמֶשׁ
אֲנַחְנָא אֹסֶף בֹּהַן בֹסֶר גֶּבַע גֶּדֶר חֵלֶם חֶלֶץ חֵפֶר חֶרֶשׁ יַלֶּפֶת יְרִיָּהוּ
מִסְגֶּרֶת עֹפֶל פֹּכֶרֶת פִּלֶגֶשׁ פֶּלַח פֶּצַע פֶּתַע צֶלֶק קֶצַח רֹתֶם שֶׂכֶר שַׁלְמַנְאֶסֶר
תֶּבֶל תַּחַשׁ נֹכַח לְנֹכַח

וַיֵּלֶךְ וַיָּקָם וַיָּקׇם וַיָּמָת וַיָּמׇת מִמֶּנָּה אַרְצָה וַיּוֹלֶד וָמַעְלָה וַתֵּלֶךְ
עֲשֶׂרֶת בָּבֶלָה וַיָּשֶׁב נָתַתָּה נֶגְבָּה לָרֶשֶׁת כֶּתֶף וַיָּסַר וַיִּפֶן הָהָרָה
אַרְבַּעַת יֶרֶךְ מִצְרַיְמָה כֶּרֶם מַמְלֶכֶת עֵדֶן יָמוּתוּ וַיְגָרֶשׁ הֵחֵלּוּ נָוֵהוּ
עָלֵימוֹ וַנֵּשֶׁב כְּתֹנֶת וַיָּלֶן הִכִּיתָ צָפֹנָה קֶדֶשׁ בָּאתָ בֶּצַע גֶּדִי
יִחַר יָמִימָה יֹפִי יֶרֶד וַיָּנַח מַטֵּהוּ עֹמֶדֶת שֵׁמַע יֶשַׁע הִגִּידָה
יָרֹנּוּ עָבַרְנוּ עָבַרְתִּי יָקִיצוּ וַיִּקֶן אֲבִיחַיִל יֶאֱתָיוּ וַיַּחַץ מַחֲשֶׁבֶת יָגַעְתִּי
יְדַעְתִּיךָ הוֹצִיאָנוּ כֶּלֶא הַבִּיטָה נָחָה נָחַנִי יַכֶּכָּה סֹלּוּ סֵתֶר עַוְלָתָה
עֶזְרָתָה עֶרֶשׂ וַיֵּצֶר רֹגֶז תֶּרֶף שֵׂעִירָה אַיֶּלֶת הָאִירָה עֵקֶד וַיִּבֶז
מֵהֹדּוּ אֵלֶךְ הַנֶּגְבָּה זֶרֶשׁ תְּחַבְּקֵנִי תָּחֹגּוּ חָלוּ חוּלִי יַחֲלִיפוּ חָרָנָה
חַתָּה טֶבַח יָגַעְתָּ הוֹדַעְתָּ אוֹחִילָה יְכֹלֶת וַיּוֹשֶׁב יֵשֶׁב וַיּוֹשֶׁט יְשׁוּעָתָה
מַמְאֶרֶת מָטָה מָנַעְתָּ מֵצַח אַבִּיעָה יַבִּיעוּ נֵדֶר יַנְחֵנִי יַנְחֶנּוּ נָחִיתָ
וּלְמַטָּה הַצִּילָה הֵנֵצוּ נֶשֶׁף יִתְּנֶנּוּ סַכּוֹתָה סֻכֹּתָה הִסְתַּרְתָּ עֻצוּ יַעַל
וַיֵּעָתֶר פֶּלֶת וַתִּפָּעֶם פֶּתִי הָקִיצָה הָקִיצוּ רֹבֶצֶת וַיָּרַח שֶׂכֶל שָׁחָה
שָׁקַדְתִּי עֲבַדוּ
  `.normalize("NFD").trim().split(/\s+/u)) prayerPenultimateStress[word] = true;

  // Both attested Daniel forms (5:6 and 5:9) stress their consonantal vo.
  penultimateStress["זִיוֺהִי"] = true;
  penultimateStress["וְזִיוֺהִי"] = true;

  normalizeLookup(exactWords);
  normalizeLookup(silentInitialPrefixSheva);
  // After a consonant with sh'va, וֹ and וֺ both denote consonantal vo.
  // Accept either encoding in the reviewed lexical list (e.g. מִצְוֹתָיו).
  for (const table of [silentInitialPrefixSheva, penultimateStress]) {
    for (const key of Object.keys(table)) {
      if (key.includes("ֺ")) {
        const ordinaryHolam = key.replace(/(ְ[\u05bc\u05c1\u05c2]*ו)ֺ/gu, "$1ֹ");
        table[ordinaryHolam] = true;
      }
    }
  }
  normalizeLookup(missingMetegKamatzSheva);
  normalizeLookup(silentShevaByWord);
  normalizeLookup(lexicalInitialHey);
  normalizeLookup(stressOverrides);
  normalizeLookup(stressRuleWords);

  window.HebrewRulesets = window.HebrewRulesets || {};
  const modernSefardi = {
    id: "modernSefardi",
    name: "Modern Sephardi",
    consonants: {
      "א": "",
      "ב": { dagesh: "b", plain: "v" },
      "ג": "g",
      "ד": "d",
      "ה": "h",
      "ו": "v",
      "ז": "z",
      "ח": "ḥ",
      "ט": "t",
      "י": "y",
      "כ": { dagesh: "k", plain: "kh" },
      "ך": { dagesh: "k", plain: "kh" },
      "ל": "l",
      "מ": "m",
      "ם": "m",
      "נ": "n",
      "ן": "n",
      "ס": "s",
      "ע": "",
      "פ": { dagesh: "p", plain: "f" },
      "ף": { dagesh: "p", plain: "f" },
      "צ": "tz",
      "ץ": "tz",
      "ק": "k",
      "ר": "r",
      "ש": { shin: "sh", sin: "s", plain: "sh" },
      "ת": "t"
    },
    vowels: {
      patach: "a",
      kamatzGadol: "a",
      kamatzKatan: "o",
      segol: "e",
      tzere: "e",
      hiriq: "i",
      holam: "o",
      kubutz: "u",
      chatafPatach: "a",
      chatafSegol: "e",
      chatafKamatz: "o",
      shuruk: "u",
      vocalSheva: "e"
    },
    output: {
      vowelSeparator: "·",
      consonantSeparator: "·",
      mappiqHeh: "ḣ",
      conjunctiveShuruk: "u",
      dashedInitialPrefixes: []
    },
    exceptions: {
      exactWords,
      niqqudless,
      silentInitialPrefixSheva,
      lexicalInitialShe,
      lexicalInitialHey,
      qamatzArticles,
      forcedKamatzGadol,
      levShalemForcedKamatzGadol,
      forcedKamatzKatan,
      missingMetegKamatzSheva,
      silentShevaByWord,
      stressOverrides,
      prayerPenultimateStress,
      lexicalStressLetter,
      penultimateStress,
      stressRuleWords
    }
  };

  const levShalem = clone(modernSefardi);
  levShalem.id = "levShalem";
  levShalem.name = "Lev Shalem";
  levShalem.vowels.tzere = "ei";
  levShalem.vowels.vocalSheva = "'";
  levShalem.output.vowelSeparator = "·";
  levShalem.output.consonantSeparator = "'";
  levShalem.output.mappiqHeh = "h";
  levShalem.output.conjunctiveShuruk = "u-";
  levShalem.output.maqafSeparator = " ";
  levShalem.output.fusedMaqafWords = ["הללו־יה"];
  levShalem.output.tzereOnConsonantalYod = "e";
  levShalem.output.undageshedBetHiriqPrefix = true;
  levShalem.output.clarityConsonantPairs = ["t|h", "t|ḥ", "sh|t", "sh|kh", "kh|kh"];
  levShalem.output.dashedInitialPrefixes = [
    "reviewed",
    "ve", "va", "she", "ba", "be", "bi", "vi",
    "la", "le", "li", "mi", "mei", "ha", "he", "ka", "ki"
  ];
  // Reviewed full-vowel openings. The key keeps the initial dagesh;
  // the value controls only the printed boundary in Lev Shalem.
  const prefixBoundaries = {};
  for (const word of `
בִּסֲבָךְ בַּהוֹלְלִים בַּחוֹל בַּחוֹמָה בַּחוּץ בַּחוּצוֹת בַּעוֹז בַּשִׁלּוּם בַּשׁוֹשַׁנִּים בַחוּץ
בַשִׁבֳּלִים בָּאֳהָבִים בָּאֳהָלִים בָּאֳנִיּוֹת בָּאוֹב בָּאוֹפַנִּים בָּאוֹר בָּאוּלָם בָּאוּר בָּאוּרִים
בָּאזִקִּים בָּארוּמָה בָּזֶה בָּזֹאת בָּחֳלָיִים בָּחֳרָבוֹת בָּעֳנִי בָּעוֹף בָּעוֹר בָּרְבִיעִי
בָּרְחוֹב בָּרְכוּשׁ בָּרְמָחִים בָּרְפָתִים בָּרְשָׁעִים בָּרִאשֹׁן בָּרִאשֹׁנִים בָּרִאשֹׁנָה בָּרִאשׁוֹן בָּרִאשׁוֹנָה
בָּרֶחֶם בָּרֶכֶב בָּרַבִּים בָּרָמָה בָּרָע בָּרָעָב בָּרָעָה בָּרֹאֶה בָּרֹאשׁ בָּרֹחַב
בָּרֹפְאִים בָּרוּחַ בָאֳהָלִים בָזֶה בָזֹאת בָעוֹר בָרִאשֹׁנָה בָרִאשׁוֹנָה בָרִיחִים בָרֵחַיִם
בָרֶכֶב בָרַבִּים בָרַחַת בָרַעַשׁ בָרָמָה בָרָע בָרָעָב בָרָעָה בָרֹאשׁ בָרוּחַ
בָשּׁוּק הָאוֹיֵב הָאוֹפִים הָאוֹפַן הָאוֹפַנִּים הָאוֹפָן הָאוֹצְרִים הָאוֹצָר הָאוֹר הָאוֹת
הָאוּדִים הָאוּלָם הָאוּרִים הָאזִקִּים הָחַי הָסוּרִים הָעוֹלִים הָעוֹלֶה הָעוֹלָה הָעוֹלָם
הָעוֹלוֹת הָעוֹף הָעוֹר הָעוֹשֶׂה הָעוּץ הָרֹאשָׁה הָשֲׁפוֹת הָשְׁפוֹת הָשִׁבֳּלִים וָאֳנִי וָאֳנִיּוֹת
וָחֳלִי וָחֳלָיִם כֶּאֱכֹל כֶּאֱמֹר כֶּאֱנָשׁ כֶּאֱסֹף כֶּחָג כֶּחָלָל כֶּחָצִיר כֶּחָתָן
כֶּעָלֶה כֶּעָמִיר כֶּעָנָן כֶּעָפָר כֶּעָרִים כֶּעָשָׁן כֶחָלָב כֶחָלָל כֶחָצִיר כָּאֳנִיּוֹת
כָּזֶה כָּזֹאת כָּזֹה כָּחֳרָבוֹת כָּרִאשֹׁנִים כָּרִאשֹׁנָה כָּרִאשׁוֹן כָּרֶכֶב כָּרָשָׁע כָּרֹאשׁ
כָּרוּחַ כָזֶה כָזֹאת כָזֹה כָרִאשֹׁנָה לָאוֹפַנִּים לָאוֹצָר לָאוֹצָרוֹת לָאוֹר לָאוּלָם
לָבֶטַח לָבַז לָבוּז לָדוֹר לָזֶה לָזֹאת לָחֳלִי לָטֹהַר לָטֹרַח לָמֵת
לָמַס לָמָיִם לָנֶגַע לָנֶפֶשׁ לָנֶצַח לָנָפֶשׁ לָעוֹלֶה לָעוֹלָה לָעוֹף לָפֶה
לָצָו לָקֳבֵל לָקָו לָרְבָבָה לָרְוָיָה לָרְעֵבִים לָרִאשֹׁנִים לָרִאשֹׁנָה לָרִיק לָרִמָּה
לָרֵאשִׁית לָרֶכֶשׁ לָרַב לָרַבִּים לָרַכָּב לָרַע לָרָחוֹק לָרָע לָרָעֵב לָרָעָב
לָרָעָה לָרָצִים לָרָקִיעַ לָרָשָׁע לָרָשׁ לָרֹאִים לָרֹאשׁ לָרֹכֵב לָרֹעִים לָרֹעַ
לָרֻאוּבֵנִי לָראוּבֵנִי לָרוֹב לָרוּחַ לָשֶׂה לָשַׁעַר לָשֹׂבַע שַׁלָּמָה שַׁקַּמְתִּי שָׁאַתָּה
  `.normalize("NFD").trim().split(/\s+/u)) prefixBoundaries[word] = true;
  // Lamed stays with its infinitive. Inflected mimenu forms also stay together.
  for (const word of `
לִבְּנֵא לֵּאמֹר לֵאוֹר לֵאמֹר לֵאמוֹר לֵעָנֹת לֵרָאוֹת לֵרֹא לֶאֱהֹב לֶאֱחֹז
לֶאֱכָול לֶאֱכָל לֶאֱכֹל לֶאֱכוֹל לֶאֱסָרְךָ לֶאֱסֹף לֶאֱסוֹף לֶאֱסוֹר לֶאֶכוֹל לַּעֲשׂוֹת
לַאֲדִיב לַהְשׁוֹת לַהֲבִיאֲךָ לַהֲבִיאָם לַהֲבִינְךָ לַהֲדֹף לַהֲזָדָה לַהֲכִינָהּ לַהֲלֹךְ לַהֲמִיתֵנִי
לַהֲמִיתֵנוּ לַהֲמִיתֶךָ לַהֲמִיתָם לַהֲמִיתוֹ לַהֲמִתָם לַהֲמִתוֹ לַהֲסִירָהּ לַהֲפִיצֵנִי לַהֲפֹךְ לַהֲקִימוֹ
לַהֲקָמוּתֵהּ לַהֲרָגֲךָ לַהֲרֹג לַהֲרֹס לַהֲרוֹג לַהֲרוֹס לַהֲשִׁיבָהּ לַהֲשִׁיבָם לַהֲשִׁיבוֹ לַהֲתָבוּתָךְ
לַחְטֹב לַחְסוֹת לַחְצֹב לַחְצוֹב לַחְקֹר לַחְשֹׁב לַחְשֹׂף לַחְתֹּם לַחְתּוֹת לַחֲבֹשׁ
לַחֲבוֹק לַחֲגֹר לַחֲזוֹת לַחֲטִיא לַחֲטֹא לַחֲטוֹף לַחֲלִק לַחֲלֹף לַחֲלֹק לַחֲנַנְכֶם
לַחֲנֹט לַחֲנֹתְכֶם לַחֲסוֹת לַחֲרֹשׁ לַחֲרוֹת לַחֲשׁוֹת לַלְבֵּן לַמְחוֹת לַמְרוֹת לַנְחֹתָם
לַנְפִּל לַסְתִּר לַעְזֹר לַעְזוֹר לַעְלוֹז לַעְצֹר לַעְשֵׂר לַעֲבִיר לַעֲבָר לַעֲבֹד
לַעֲבֹט לַעֲבֹר לַעֲבוֹד לַעֲבוֹר לַעֲדֹר לַעֲזֹב לַעֲלֹת לַעֲלוֹת לַעֲמֹד לַעֲמוֹד
לַעֲנוֹת לַעֲסֹק לַעֲסוֹק לַעֲקוֹר לַעֲרֹב לַעֲרֹךְ לַעֲרֹץ לַעֲשֹׁק לַעֲשֹׂת לַעֲשֹׂתְכֶם לַעֲשֹׂתָהּ לַעֲשֹׂתָם
לַעֲשֹׂתוֹ לַעֲשׂוֹת לַעֲשֹׂות לַעֲשׂוֹתָם לַצְבּוֹת לַרְאֹתְכֶם לַשְׁבִּית לַשְׁמִד לָבִיא לָבֹא לָבֹז
לָבוֹא לָבוֹז לָגֶשֶׁת לָגַעַת לָגֹז לָגוּר לָדִין לָדַעַת לָדָעַת לָדֻשׁ
לָדוּשׁ לָחֹג לָחוּל לָטַעַת לָטוּחַ לָלִין לָלֶדֶת לָלֶכֶת לָלַת לָלָכֶת
לָלוּן לָמֹד לָמוּג לָמוּת לָנֻס לָנוּד לָנוּחַ לָנוּם לָנוּס לָנוּעַ
לָסוּר לָעוֹז לָעוּף לָעוּת לָפַחַת לָצֵאת לָצֶקֶת לָצוּד לָצוּר לָקַחַת
לָקֹב לָקוּם לָרִב לָרֶדֶת לָרֶשֶׁת לָרָשֶׁת לָרֹס לָרוּץ לָשִׁיר לָשִׁית
לָשִׂיחַ לָשֵׂאת לָשֶׁבֶת לָשָׁבֶת לָשׁוּב לָשׂוּחַ לָשׂוּם לָשׂוּשׂ לָתֵת לָתֶת
לָתוּר מִמְּךָ מִמֵּךְ מִמֶּךָ מִמֶּךָּ מִמֶּנִּי מִמֶּנָּה מִמֶּנּוּ
  `.normalize("NFD").trim().split(/\s+/u)) prefixBoundaries[word] = false;
  // The WLC spelling in Hosea 12:5 takes the same joined vayasar as MAM.
  prefixBoundaries["וָיָּשַׂר".normalize("NFD")] = false;
  levShalem.exceptions.levShalemPrefixBoundaries = prefixBoundaries;
  levShalem.exceptions.exactWords = normalizeLookup(mapValues(exactWords, (value) => replaceModernMarks(value, "·", "h")));
  levShalem.exceptions.niqqudless = normalizeLookup(mapValues(niqqudless, (value) => replaceModernMarks(value, "·", "h")));
  levShalem.exceptions.exactWords["שֶׁיְהֹוָה".normalize("NFD")] = "she-Adonai";
  levShalem.exceptions.niqqudless["מיהוה"] = "mei-Adonai";
  levShalem.exceptions.niqqudless["ומיהוה"] = "u-mei-Adonai";
  levShalem.exceptions.niqqudless["וביהוה"] = "u-vadonai";
  levShalem.exceptions.niqqudless["וכיהוה"] = "u-khadonai";
  levShalem.exceptions.niqqudless["וליהוה"] = "v'ladonai";
  levShalem.exceptions.niqqudless["היהוה"] = "ha-Adonai";
  levShalem.exceptions.exactWords["בְּעָלְמָא".normalize("NFD")] = "b'alma";
  levShalem.exceptions.exactWords["דְכָל".normalize("NFD")] = "d'khol";
  levShalem.exceptions.exactWords["וַיְהִי".normalize("NFD")] = "va-y'hi";
  levShalem.exceptions.exactWords["הָיְתָה".normalize("NFD")] = "haitah";
  levShalem.exceptions.exactWords["וּלְעָלְמֵי".normalize("NFD")] = "u-l'almei";
  levShalem.exceptions.exactWords["וְלא".normalize("NFD")] = "v'lo";
  levShalem.exceptions.exactWords["וְעָרְבָה".normalize("NFD")] = "v'arvah";
  levShalem.exceptions.exactWords["וְכָל".normalize("NFD")] = "v'khol";
  levShalem.exceptions.exactWords["וֵאלהֵי".normalize("NFD")] = "ve-Elohei";
  // These are lexical vav words, not the conjunction.
  levShalem.exceptions.exactWords["וְלָד".normalize("NFD")] = "v'lad";
  levShalem.exceptions.exactWords["וָו".normalize("NFD")] = "vav";
  levShalem.exceptions.exactWords["וֶרֶד".normalize("NFD")] = "vered";
  levShalem.exceptions.exactWords["הָרָה".normalize("NFD")] = "harah";
  levShalem.exceptions.exactWords["כְּכָל".normalize("NFD")] = "k'khol";
  levShalem.exceptions.exactWords["תְּהַלֵּל".normalize("NFD")] = "t'hallel";
  levShalem.exceptions.niqqudless["שיהוה"] = "she-Adonai";

  const mishkanTefilah = clone(modernSefardi);
  mishkanTefilah.id = "mishkanTefilah";
  mishkanTefilah.name = "Mishkan Tefilah";
  mishkanTefilah.consonants["כ"].plain = "ch";
  mishkanTefilah.consonants["ך"].plain = "ch";
  mishkanTefilah.consonants["ח"] = "ch";
  mishkanTefilah.vowels.tzere = "ei";
  mishkanTefilah.vowels.vocalSheva = "'";
  mishkanTefilah.output.vowelSeparator = "-";
  mishkanTefilah.output.consonantSeparator = "-";
  mishkanTefilah.exceptions.exactWords = normalizeLookup(mapValues(exactWords, (value) => replaceKh(replaceModernMarks(value, "-", "ḣ"))));
  mishkanTefilah.exceptions.niqqudless = normalizeLookup(mapValues(niqqudless, (value) => replaceKh(replaceModernMarks(value, "-", "ḣ"))));
  mishkanTefilah.exceptions.exactWords["בְּעָלְמָא".normalize("NFD")] = "b'alma";
  mishkanTefilah.exceptions.niqqudless["מיהוה"] = "mei-Adonai";
  mishkanTefilah.exceptions.niqqudless["ומיהוה"] = "u-mei-Adonai";
  mishkanTefilah.exceptions.niqqudless["וליהוה"] = "v'ladonai";
  mishkanTefilah.exceptions.exactWords["דְכָל".normalize("NFD")] = "d'chol";
  mishkanTefilah.exceptions.exactWords["אֱלֹהֵיכֶם".normalize("NFD")] = "Eloheichem";
  mishkanTefilah.exceptions.exactWords["אֱלֹהֵיכֶן".normalize("NFD")] = "Eloheichen";
  mishkanTefilah.exceptions.exactWords["וַיְהִי".normalize("NFD")] = "vay'hi";
  mishkanTefilah.exceptions.exactWords["הָיְתָה".normalize("NFD")] = "hay'tah";
  mishkanTefilah.exceptions.exactWords["וְלא".normalize("NFD")] = "v'lo";
  mishkanTefilah.exceptions.exactWords["וְכָל".normalize("NFD")] = "v'chol";
  mishkanTefilah.exceptions.exactWords["כְּכָל".normalize("NFD")] = "k'chol";

  // Private source style for English text-to-speech. It is deliberately
  // excluded from `all`, so it never appears in the visible style menu.
  const speechEnglish = clone(modernSefardi);
  speechEnglish.id = "speechEnglish";
  speechEnglish.name = "Speech (English)";
  speechEnglish.vowels.tzere = "ei";
  speechEnglish.vowels.vocalSheva = "e";
  speechEnglish.output.maqafSeparator = " ";
  speechEnglish.output.dashedInitialPrefixes = [];
  speechEnglish.output.doubleDageshChazak = false;
  // Keep the established vowel onset of atah in the speech lexicon.
  speechEnglish.exceptions.exactWords["אַתָּה".normalize("NFD")] = "atah";

  window.HebrewRulesets.modernSefardi = modernSefardi;
  window.HebrewRulesets.levShalem = levShalem;
  window.HebrewRulesets.mishkanTefilah = mishkanTefilah;
  window.HebrewRulesets.speechEnglish = speechEnglish;
  window.HebrewRulesets.all = [
    modernSefardi,
    levShalem,
    mishkanTefilah
  ];
})();
