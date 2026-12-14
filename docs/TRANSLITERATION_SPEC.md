# Hebrew Transliterator Specification

## 1. Purpose

This specification defines how vocalized Hebrew text is transliterated into English characters by the standalone web application.

The application accepts Hebrew text with niqqud and outputs readable transliteration according to the selected style. The goal is to use deterministic rules wherever possible, with a small exception dictionary only for cases that cannot be resolved from the written form.

## 2. Transliteration Style

Default pronunciation style:

- The initial selection is Mishkan Tefilah with stress marks enabled. Returning users keep their saved preferences.
- Output is lowercase by default, except the first letter of the output, a new line, or text following a period or colon is capitalized.
- Sacred names and recognized liturgical phrase forms may be capitalized.
- Dagesh chazak affects analysis; an optional checkbox can also double the consonant in output.

The Style menu groups five styles under **Sephardi** and six under **Ashkenazi**.

| Style | Main Differences |
|---|---|
| Modern Sephardi | Baseline style. Vocal sh'va is `e`; khaf is `kh`; vowel-vowel and selected consonant boundaries use `·`; mappiq heh is `ḣ`. |
| Lev Shalem | Based on the evidence-based [Lev Shalem Style Guide](LEV_SHALEM_STYLE_GUIDE.md). Tzere is `ei`; vocal sh'va uses an apostrophe; a hyphen follows genuine attached morphemes with a full vowel; hiatus and selected consonant boundaries use `·`; mappiq heh is plain `h`. |
| Mishkan Tefilah | Based on Modern Sephardi. Khaf and chet are `ch`; tzeire is `ei`; vocal sh'va is an apostrophe after the consonant; vowel-vowel boundaries and selected consonant boundaries use `-`. |
| Turkish & Rhodesli | Turkish *Teilim* spelling with *ş* for shin, *ts* for tsadi and *h* for both chet and soft kaf. Silent ה includes mappiq. Tzere and tzere-yod give *e*. |
| Spanish and Portuguese (Amsterdam) | Ayin is *ng* as in *sing*. Bet with or without dagesh is *b*. Undageshed gimel is *ch* as in Scottish *loch*. Final mappiq heh echoes the preceding vowel, as in *purkané-he*. |
| ArtScroll/NCSY | American Ashkenazi spelling with `o` for kamatz, `ō` for cholam, `ay` for tzerei, and `s` for an undageshed tav. A sounded sh’va is usually written as an apostrophe. |
| Litvish | Northeastern Ashkenazi pronunciation. Both cholam and tzerei are `ey` (/ej/). Kamatz gadol is `o`, patach is `a`, and undageshed tav is `s`. |
| Eastern European | Katz calls this reading “Standard Ashkenazic.” Tzerei is `ey` as in English *they*. Cholam is `oy` as in *boy*. |
| Southern (Polish) | Tzerei is `ay` as in *eye*. Cholam is `oy`. Open-syllable kamatz is `u`, closed-syllable kamatz is `o`, and shuruk and kubutz are `i`. |
| Southeastern (Ukrainian) | Shares the Southern kamatz, shuruk, kubutz and cholam readings. Tzerei is `ey` as in *they*. |
| Western European (Southern German) | Katz calls this reading “Old Western.” Tzerei is `ey`. Cholam is `ou`, the vowel of English *go*. |

#### Mishkan Tefilah spelling

The [CCAR Press Style Guide](https://dhjhkxawhe8q4.cloudfront.net/ccar-press-wp/wp-content/uploads/2026/03/11194135/CCAR-Press-Style-Guide.pdf#page=4) gives general spelling rules on page 4 and conventional exceptions in the word list. Use the conventions in the printed output only. Hebrew analysis, the selected tzere and the phonemes sent for synthesis stay independent of these changes.

- A furtive patach after tzere takes a printed boundary, as in *saméi-ach*, *shoméi-a* and *réi-ach*. With plain tzere set to e, the first form reads *samé-ach*. Keep *rúach*, *nóach* and *mashíach* together.
- Within one word, print adjacent *aa*, *ao*, *ia* and *ua* together, as in *dáat*, *haolam*, *b'riah* and *r'fuah*. Preserve both spoken vowels, the stress marks and any maqaf separating words. Keep the hyphen in *ne-eman*, *mo-eid* and *sh'vi-i*. Distinguish שָׁבוּעוֹת from שְׁבוּעוֹת.
- The conventional doubled consonants in *Shabbat*, *sukkah*, *sukkot*, *tikkun*, *kaddish*, *kiddush*, *kippur*, *tallit*, *siddur*, *haggadah*, *t'fillin*, *m'gillah*, *challah*, *chuppah*, *kabbalat*, *tzaddik* and *kippah* remain with general doubling turned off. The spelling control still distinguishes *sulam* from *sullam*. The verb שָׁבַת reads *shavat*.
- Capitalize familiar names, including *Moshe*, *Yisra-eil*, *Mitzrayim* and *Tziyon*, even after a prefix. Check the vowels and use surrounding words for ambiguous readings such as *Sarah* in *Chayei Sarah*. Use the existing divine-address rules for *Atah* and *Hu*.
- Follow the [CCAR list of Torah portions, page 17](https://dhjhkxawhe8q4.cloudfront.net/ccar-press-wp/wp-content/uploads/2026/03/11194135/CCAR-Press-Style-Guide.pdf#page=17) for *Mas'ei*, *Pinchas*, *Va-et'chanan*, *Vayak'heil* and *Va-y'chi*. Their apostrophes and hyphens are print conventions. All 54 portion titles are tested with and without stress marks, allowing for ordinary sentence case in a running passage.
- Published prayers sometimes use an e in a word with plain tzere, for example *ner* in the [candle blessing](https://reformjudaism.org/beliefs-practices/prayers-blessings/shabbat-blessings-upon-lighting-candles). Respect the user's e/ei setting for the entire passage.

#### Amsterdam pronunciation and audio

In the [Amsterdam recordings](https://hebrewtransliterator.com/sources#amsterdam), the first syllable closes in *purkané-he* and *ngalmayá*, including spellings with an editorial sign over the sh’va. In the High Holiday repetition the sign on the lamed in וּלְ֒עֵֽלָּא indicates an audible vowel in *ulengéla*. It adds no stress. Unaccented forms default to *lengéla*, *hagáfen* and *le·órekh*. Written stress takes precedence. The segol spelling remains *hagéfen*.

The Kaddish phrase מִן כָּל בִּרְכָתָא reads *min kol birkhatá*. Both neighbors identify this exception to independent *kal*. Selecting just the middle word for audio preserves its contextual pronunciation.

The Amsterdam Kaddish excerpt reads *viyamlíkh malkhuté-he, viyatzmáḥ purkané-he, vikaréb meshiḥé-he*. The echo follows the Hebrew accent. An initial vocal sh’va before consonantal yod gives *i*, as in *biyóm*. The *e* remains before a yod already pointed with hiriq, as in *beyisra·él*. A meteg on a sounded sh’va gives *a*. Tzere has a fixed *e* in words such as *Elohénu* and *ngalénu*. [Amsterdam Kaddish recording and pronunciation notes](https://www.youtube.com/watch?v=LwmuaYW6U8Q)

Ordinary qamatz in independent, unprefixed כָּל gives *kal*, as in *Kal Nidre* and *kal ngatzmotái*. Prefixed forms take *o*, as in מִכָּל *mikól* in the Torah blessing and בְּכָל *bekhól*. Before maqaf, כָּל־ gives *kol*. An explicitly printed qamatz qatan still gives *o*. The noon prayer reads *tzahoráyim*. [Amsterdam notes on Kal Nidre](https://chazzanut-esnoga.org/SITE-PIG-2025-UTF8/high_festivals/Kal%20Nidere%20or%20Kol%20Nidre.pdf) · [Leoni, p. 201, document 2](https://doi.org/10.3989/sefarad.2008.v68.i1.461) · [Description of Western Sephardi Hebrew](https://en.wikipedia.org/wiki/Spanish_and_Portuguese_Jews#Hebrew)

Listen and Download use the Hebrew voice for the reviewed Kaddish excerpt and the recorded *Shemáng* for the opening Shema verse. A passage with another /ŋ/ uses one Dutch voice throughout, including for a maqaf group. Its pronunciation lexicon carries the Hebrew vowels and stress into the Dutch phoneme inventory. [Microsoft’s Hebrew and Dutch phoneme tables](https://learn.microsoft.com/en-us/azure/ai-services/speech-service/speech-ssml-phonetic-sets)

#### Stress and audio in Turkish & Rhodesli

Sevivon’s [Turkish Teilim](https://sevivon.com/images/stories/dokumanlar/teilim-iPad.pdf#page=65) supplies the spellings for all 150 Psalms. With optional accents, the Hallel lines read *Odú l’Adonáy ki tov, ki leolám hasdó* and *Barúh abá beşém Adonáy*. Use a light /h/ for the chet in both חַסְדּוֹ and חַסְדֹּ (*hasdó*). Keep that sound after a prefix, as in *lehasdó* and *vehasdó*. The chet and khaf controls change spelling only.

Use Turkish dotted capital *İ* and capital *Ş*. Write initial *TS* where the book capitalizes tsadi. A diphthong ends in *y* (*Adonay*), while separate vowels keep *i* (*reşaim*). Preserve the syllable boundaries internally when removing the printed separators. Print a space at a maqaf except in *AleluYa*. Keep both halves selectable and read the group as a single unit.

In Kaddish, read *purkané* and *almayá* with a closed first syllable, including when a siddur puts a small segol over the sh’va. In the two invitations in Ha Laḥma Anya, read *kal dihfín* and *kal ditsríh*. Keep *kol* in *min kol birhatá* and where the text explicitly marks a kamatz katan. A selection of *kal* alone keeps the reading from the phrase.

With stress marks enabled, show the final accent in *b’Adonáy*, *v’Adonáy*, *k’Adonáy*, *meAdonáy* and *l’Adonáy*.

The book distinguishes *yomeru*, *tamenú* and *natenú* from forms ending in the suffix *-nu*. A meteg on initial shuruk leaves the following sh’va silent. Read *vayi*, *lamnatseah* and *amlamed*. Before hataf kamatz, use the sequence *ao*, as in *tsaorayim* and *aolo*. Compare *şamereni* in Psalm 16:1 with *şomreni* in Psalm 17:8, and *şamera* in Psalm 86:2 with *hofşi* in Psalm 88:6.

[Psalm 95](https://sevivon.com/images/stories/dokumanlar/teilim-iPad.pdf#page=55) gives *veÚ asáu* and *Ki U Eloénu*. Preserve the vowel of a silent ה after a prefix and between vowels. Read *Eloím* with separate *o* and *i* syllables. Tzere-yod gives a single *e* in *Eloénu*. Keep the original Hebrew for stress and vowel analysis, including the dot of final הּ. The furtive patach remains audible in *Elóa* and *gavóa*. In the [Turkish Kaddish](https://sevivon.com/images/stories/dokumanlar/dualar-iPad.pdf#page=46), the endings of *şemé*, *malhuté*, *purkané* and *meşihé* stop on the vowel.

The style keeps the saved identifier `rhodesli`. The pronunciation lexicon and the private Hebrew spelling sent for synthesis use the same silent-heh reading. The editor and clipboard retain the source text.

For standalone *odú* and *abá* within a passage, Listen and Download share two short Hila recordings with trimmed vowel onsets. Each has an IPA fallback. A maqaf compound stays together as one pronunciation unit.

#### Stress and audio in ArtScroll/NCSY

Seif spells a closing patach–yod sound with `ai` in words such as `Vai-hi`. A yod that begins the next syllable is visible in `cha-yim`. A hyphen can also separate two consonant sounds in `g’molas-hu` or mark a vowel transition in `moshi-ach` and `may-ato`. These hyphens guide the reader without adding a pause to the audio.

The sh’vas in `kid’shonu` and `hash’vi-i` are vocal across the styles. The lamed in הַלְוָאָתָם closes the first syllable of the noun, giving ArtScroll `halvo-osom`.

Tanach imports use the biblical accents, with the reviewed biblical stress defaults supplying readings when the source omits a mark. Siddur imports use a prayer cadence even when the prayer quotes a biblical verse. For pasted text, cantillation or a sof pasuq selects the biblical reading. An isolated editorial segol sign in the siddur does not trigger this rule. Other pasted text uses the prayer reading.

Prayer stress usually falls on the next-to-last syllable. A prefix or a vocal sh’va generally cannot receive that beat. Adōnóy, Elōhím and omáyn keep final stress, as do contrastive possessives such as malkóh (“her king”). The ArtScroll spelling follows the [Seif Edition sample](https://blog.artscroll.com/wp-content/uploads/2014/10/click-here-for-a-free-download-of-seif-edition-transliterated-sabbath-prayers-and-songs.pdf). The prayer stress conventions draw on [Dovid Katz’s Ashkenazic Hebrew Manual](https://defendinghistory.com/intro-ashkenazic-hebrew).

With Stress marks enabled, an acute accent marks the primary beat and a grave accent marks an indicated biblical secondary beat. The bar on `ō` identifies cholam. Listen and Download use the same accent decisions even when the marks are hidden. Selected words inherit the register of the passage. ArtScroll uses its own tzerei, as in `nayr` for נֵר, in both display and audio.

#### Litvish stress and audio

Litvish uses the same source distinction. For example, שָׁלוֹם is `sholéym` in Numbers 6:26 and `shóleym` in the siddur. In the Kaddish closing, עֹשֶׂה שָׁלוֹם בִּמְרוֹמָיו reads `Éyse shóleym bimréymov`. The primary beat in אָמֵן and the divine name stays final. Listen and Download use the same vowels and stress as the display.

The pointed Kaddish text determines the vowels of each opening verb independently. יִתְגַּדַּל gives `Yisgadál` and יִתְגַּדֵּל gives `Yisgadéyl`. This style uses the final-stressed opening and the prayer cadence of the reviewed listening sample. Litvak communities have also used other cadences. [Dovid Katz’s transcriptions and recordings of Mourner’s Kaddish](https://defendinghistory.com/mourners-kaddish-litvak-ashkenazic-pronunciation)

In the two blessings after the Haftarah, the Litvish prayer reading follows Katz’s *miléyl* transcription. יִנְחֲלוּ is `yinchálu` and וָעֶד is `vó-ed`. The biblical readings in Numbers 18:23 and Exodus 15:18 have final stress. In the approved Kaddish reading, רַבָּא is `rábo` throughout. For בְּעָלְ֒מָֽא and וּלְעָלְ֒מֵי, the stress stays on the ayin even when the edition sounds the following sh’va. [Katz’s parallel Haftarah readings](https://defendinghistory.com/intro-ashkenazic-hebrew)

#### Regional Ashkenazi readings

The regional styles use Katz’s formal biblical reading for Tanach and his general prayer cadence for siddur text. In Polish, מַלְכוּת is `malchís` in Esther and `málchis` in prayer. The pointed text supplies the Kaddish vowels. The divine name and אָמֵן keep final stress. [Katz’s comparison of reading traditions](https://defendinghistory.com/intro-ashkenazic-hebrew)

Two Southern contrasts are especially audible. אָדָם has both kamatz sounds in `údom`. The possessive ending in אִישָׁהּ closes the syllable, giving `ishó` alongside `íshu` for אִשָּׁה. An originally stressed open segol becomes `ey` in חֶסֶד (`chéysed`). The prayer stress shift in אֱמֶת gives `émes` with a plain `e`. The display and speech lexicon share these vowel decisions. The synthesized voice approximates the regional vowel qualities and omits historical vowel-length distinctions. [Katz’s vowel guide](https://defendinghistory.com/intro-ashkenazic-hebrew)

Optional modifiers:

| Modifier | Effect |
|---|---|
| Double dagesh chazak | Doubles the output consonant for dagesh chazak while preserving the selected base style. |
| Stress marks | Adds an acute accent mark only where stress guidance is useful: non-final stress, true double accents, or known unmarked liturgical stress overrides. Ordinary final stress and one-syllable words are left unmarked. |
| Tzere `e` / `ei` | Shown for Modern Sephardi, Lev Shalem, and Mishkan Tefilah. Each style remembers its own choice for plain tzere in display and audio. Tzere-yod keeps its glide. |
| ח output | Overrides the selected style's chet output; choices include `h`, `ḥ`, `ch`, and `kh`. |
| כ / ך output | Overrides the selected style's undageshed khaf/final khaf output; choices include `h`, `ḥ`, `ch`, and `kh`. Dageshed kaf remains `k`. |

Examples:

| Hebrew | Output |
|---|---|
| מִקְדָּשׁ | Mikdash |
| בְּרֵאשִׁית | Bereshit |
| וְדָוִד | Vedavid |
| בָּרוּךְ אַתָּה יְיָ | Barukh Atah Adonai |

## 3. Text Processing Pipeline

The implementation should process text in this order:

1. Normalize Hebrew Unicode.
2. Split text into Hebrew words, maqaf-connected groups, punctuation, and whitespace.
3. Parse each Hebrew base letter with attached marks.
4. Identify consonants, vowels, dagesh/mappiq, shin/sin dots, meteg, and trope marks.
5. Detect sacred names and recognized phrase forms.
6. Preserve fully unvocalized Hebrew words unless they are known sacred-name or exact exceptions.
7. Detect stress markers using meteg and trope marks.
8. Assign primary and secondary stress.
9. Classify kamatz as kamatz gadol or kamatz katan.
10. Classify sh'va as vocal or silent.
11. Apply vowel-letter combinations.
12. Apply consonant and vowel transliteration.
13. Apply furtive patach rules.
14. Apply punctuation, maqaf, casing, and spacing rules.

## 3.1 Unvocalized Hebrew

Fully unvocalized Hebrew words are left unchanged in the output, because their vowels cannot usually be determined reliably from consonants alone.

Known exact exceptions, especially sacred-name forms such as `יהוה` or `ה׳`, may still be transliterated.

Recognized readings include `הוד` → `hod` and `אור` → `or`. A medial vav alone does not determine the vowel. Other unpointed words, including `קום` and `רוח`, retain their Hebrew spelling and are omitted from audio unless a reading is listed explicitly.

When the input contains unvocalized Hebrew words that are preserved, the page displays a note so the user knows those words were not transliterated.

## 3.2 MorphHB Audit Workflow

The project includes a separate MorphHB audit script for biblical Hebrew review:

```powershell
.\parser\scripts\run-morphhb-audit.ps1 --download
```

The script downloads the Open Scriptures MorphHB `wlc` XML files into `parser/data/morphhb`, scans biblical words beginning with initial `מִ` followed by sh'va, and writes `parser/reports/morphhb-mi-sheva.md`. MorphHB lemma prefix data is used as a review hint: forms whose lemma marks `m/` as a prefix are treated as likely true `מִן` prefixes; other forms are listed as lexical candidates where the following sh'va may need to be silent.

The generated lexical lookup is rebuilt with:

```powershell
.\parser\scripts\build-morphhb-mi-sheva-list.ps1
```

It writes `site/rulesets/morphhb-silent-initial-mem-sheva.js`. The generated list includes only forms with no MorphHB `m/` prefix evidence and no `מִן` lemma (`4480`), so true prefix forms such as `מִפְּנֵי` and `מִמְּךָ` are excluded.

The Biblical list is supplemented by vocalized Hebrew lemmas and grammatical forms from Wikidata's CC0 lexicographical data. Rebuild that generated lookup with:

```powershell
node .\parser\scripts\build-wikidata-mi-sheva-list.js
```

It writes `site/rulesets/wikidata-silent-initial-mem-sheva.js`. Only single-word dictionary entries beginning with `מִ` whose next consonant carries sh'va without dagesh are included. A sh'va on a letter with dagesh remains vocal under the governing sh'va-na rules and can never be made silent by this lookup. Because these are dictionary entries rather than arbitrary words found in running text, they prevent lexical words such as `מִלְחָמָה` from being mistaken for the productive `מִ־` (“from”) prefix. The general prefix rule remains active for forms absent from the lexical lookups.

The same ambiguity is audited for the prefix-looking patterns `כַּ`, `בַּ`, `לַ`, `הַ`, and `שֶׁ`. Rebuild their derived lookup and the complete local review reports with:

```powershell
node .\parser\scripts\build-initial-prefix-sheva-lists.js
```

The application lookup is written to `site/rulesets/other-prefix-silent-initial-sheva.js`. The ignored local reports are:

- `parser/reports/initial-prefix-sheva-all-considered.md`
- `parser/reports/initial-prefix-sheva-lexical.md`
- `parser/reports/initial-prefix-sheva-prefix-or-ambiguous.md`

A form is included as lexical only when Wikidata or MorphHB supplies lexical evidence and MorphHB supplies no genuine-prefix evidence for the same pointed spelling. Spellings with both kinds of evidence are conservatively excluded because an exact-word lookup cannot distinguish their context. As with the mem lookup, forms whose sh'va-bearing consonant has dagesh are excluded before classification.

The broader `שֶׁ…` audit used by prefix formatting and dagesh doubling is rebuilt with:

```powershell
node .\parser\scripts\build-initial-she-prefix-list.js
```

Unlike the earlier sh'va-specific audit, it examines every pointed initial `שֶׁ` form regardless of the following consonant's vowel or dagesh. It writes `site/rulesets/lexical-initial-she.js` plus three ignored review reports under `parser/reports/`. Only forms with lexical evidence and no MorphHB prefix evidence enter the application lookup. Prefix forms retain `she-` behavior; conflicting spellings remain outside the lookup until manual review. Reviewed possessive forms such as `שֶׁלִּי`, `שֶׁלָּהּ`, and `שֶׁלָּנוּ` are treated as prefix-derived (`שֶׁ־` + `ל` + suffix), rather than as lexical initial-shin exceptions.

Whole-Tanakh audits for stacked prefixes and all sh'vas are rebuilt with:

```powershell
node .\parser\scripts\stacked-prefix-audit.js
node .\parser\scripts\all-sheva-audit.js
```

The ignored reports `parser/reports/stacked-prefix-audit.md` and `parser/reports/all-sheva-audit.md` catalog MorphHB prefix chains and every sh'va classification respectively. They distinguish automatically provable rule violations from structural exceptions such as final sh'va and qamatz-yod. The all-sh'va report also inventories conjunction-only initial `וּ` followed by a MorphHB lexical boundary and a lexical segment beginning with sh'va. MorphHB proves the morpheme boundary but does not encode sh'va na versus sh'va nah, so the inventory is a queue for comparison with an external pronunciation source rather than an automatic correction list. Lev Shalem's enlarged-sh'va notation confirms that the `וּבְנֵי` family retains silent sh'va (`uv-nei`); other candidates retain the normal conjunctive-shuruk rule unless independent evidence establishes an exception.

The MAM kamatz–sh'va audit is rebuilt with:

```powershell
node .\parser\scripts\mam-kamatz-sheva-two-axis-audit.js
```

MAM encodes every kamatz katan explicitly as Unicode U+05C7. The audit therefore treats ordinary U+05B8 as positive evidence for kamatz gadol, but evaluates the adjacent sh'va independently. It writes the ignored review report `parser/reports/mam-kamatz-sheva-two-axis.md` and the public exact-form lookup `site/rulesets/mam-forced-kamatz-gadol.js`. Each lookup entry identifies only the kamatz positions that MAM establishes as gadol; it does not force the following sh'va to become vocal. This distinction is required for forms such as `נָתְנוּ` (`Natnu`), `שָׁמְעוּ` (`Sham·u`), and `אָמְרוּ` (`Amru`). A silent sh'va followed by an unvocalized alef or ayin and shuruk retains a visible syllable boundary: for example, Lev Shalem renders `וְיָדְעוּ` as `Ve-yad'u`.

The whole-Tanakh syllable-boundary audit is rebuilt with:

```powershell
node .\parser\scripts\syllable-boundary-audit.js
```

It scans the complete MAM source used by Sefaria and verifies three structural families in every output style: vowel hiatus at a silent guttural, a closed syllable followed by a vowel-bearing guttural, and a closed syllable followed by silent alef or ayin plus shuruk. The audit substitutes unique internal markers for vowel and consonant separators so that a prefix hyphen, vowel separator, and consonant separator can be distinguished. Its ignored report is `parser/reports/syllable-boundary-audit.md`. The current baseline covers 313,214 word occurrences and 15,088 stress-sensitive boundary records with no missing required separators.

The whole-Tanakh dagesh audit is rebuilt with:

```powershell
node .\parser\scripts\dagesh-audit.js
```

It classifies every MAM dagesh occurrence into shuruk, heh/mappiq, word-edge policy, internal non-begadkefat chazak, or a begadkefat kal/chazak context. It then transliterates every distinct pointed form with optional doubling both disabled and enabled in all three styles, checking the exact number of added consonant characters. Its ignored report is `parser/reports/dagesh-audit.md`. The current baseline covers 170,877 dagesh occurrences and 82,127 distinct contexts with no classification or rendering mismatches. This audit identified and now guards two earlier rendering defects: dageshed yod in `חַיָּו` must not be swallowed by the final `יו` shortcut (`Ḥayav` / doubled `Ḥayyav`), and the capitalization exception for `אַתָּה` must still allow optional doubling (`Attah`).

The whole-Tanakh mater lectionis audit is rebuilt with:

```powershell
node .\parser\scripts\mater-lectionis-audit.js
```

It checks yod matres after hiriq, tzere, segol, and patah; holam-vav; shuruk; silent alef after tzere; the shared shin-dot holam convention; final `יו`; and negative controls for dageshed yod. Its ignored report is `parser/reports/mater-lectionis-audit.md`. The current baseline covers 313,214 MAM word occurrences and 61,312 unique structural checks with no mismatches. The audit also identified 34 super-plene holam-alef-vav spellings (74 occurrences), such as `שְׂמֹאול`, `לְמַלֹּאות`, and `חַטֹּאות`. In this pattern the unmarked vav belongs to the already-present holam and must not be repaired into or rendered as a second vowel. All 34 forms and the pronunciation evidence for their ten lexical groups are documented in [SUPER_PLENE_HOLAM_CROSS_CHECK.md](SUPER_PLENE_HOLAM_CROSS_CHECK.md).

The whole-Tanakh guttural audit is rebuilt with:

```powershell
node .\parser\scripts\guttural-audit.js
```

It independently classifies final furtive patach, final mappiq heh, plain final heh, and vocalized or unvocalized alef and ayin. Marker-based renderings verify the order of furtive patach and the visibility of mappiq in all three output styles. Its ignored report is `parser/reports/guttural-audit.md`. The current baseline covers 313,214 MAM word occurrences, 270,978 guttural occurrences, and 45,669 distinct guttural contexts with no classification or rendering mismatches. The audit identified an isolated interrogative `הַ` that had been mistaken for furtive patach; final heh now requires mappiq to receive furtive-patach treatment.

The legacy whole-Tanakh stress and trope diagnostic is rebuilt with:

```powershell
node .\parser\scripts\stress-trope-audit.js
```

It scans 313,214 MAM word occurrences and writes `parser/reports/stress-trope-audit.md`. Its syllable count treats a final furtive patach as independently stressable. A review of all 1,494 grouped findings against the Sephardic Phonetic MAM transcription confirmed the application's primary stress in all 2,678 affected occurrences. The review used complete verse text, which also restored the enlarged final zayin of נִבְחַז in II Kings 17:31. Repeated positional signs remain useful evidence of stress, including the antepenultimate stress in `הָאֹ֙הֱלָה֙`.

The whole-Tanakh vowel audit is rebuilt with:

```powershell
node .\parser\scripts\vowel-audit.js
```

It independently classifies every encoded vowel point, inventories shuruk and vocal sh'va, and checks adjusted vowel-letter output in all three application styles. Unique diagnostic markers also verify whole-word emission without depending on any style's spelling. Its ignored report is `parser/reports/vowel-audit.md`. The current baseline covers 313,214 MAM word occurrences, 627,672 pointed vowels, 37,110 shuruk occurrences, 85,791 vocal sh'vas, and 111,324 distinct whole-word renderings with no classification, omission, duplication, or output mismatches. Because MAM explicitly distinguishes U+05B8 ordinary kamatz from U+05C7 kamatz katan, the audit also expands `site/rulesets/mam-forced-kamatz-gadol.js` whenever the general closed-syllable heuristic contradicts a MAM ordinary kamatz. The lookup now contains 478 exact forms and corrects examples such as `אָדָם`, `רָשָׁע`, `לָמָּה`, `בָּתִּים`, `חָכָם`, and `זָהָב` without weakening the general kamatz-katan rules.

## 4. Consonants

### 4.1 Basic Consonant Table

| Hebrew | Name | Output |
|---|---|---|
| א | alef | silent consonant |
| בּ | bet | b |
| ב | vet | v |
| ג | gimel | g |
| ד | dalet | d |
| ה | heh | h |
| ו | vav | v |
| ז | zayin | z |
| ח | chet | ḥ |
| ט | tet | t |
| י | yod | y |
| כּ / ךּ | kaf | k |
| כ / ך | khaf | kh |
| ל | lamed | l |
| מ / ם | mem | m |
| נ / ן | nun | n |
| ס | samekh | s |
| ע | ayin | silent consonant |
| פּ / ףּ | peh | p |
| פ / ף | feh | f |
| צ / ץ | tzadi | tz |
| ק | kuf | k |
| ר | resh | r |
| שׁ | shin | sh |
| שׂ | sin | s |
| תּ | tav with dagesh | t |
| ת | tav without dagesh | t |

### 4.2 Silent Gutturals

Alef and ayin are not marked as consonants in output. Their vowels are still pronounced.

| Hebrew | Output |
|---|---|
| עֲלֵיכֶם | aleikhem |
| אֱלֹהִים | Elohim |

### 4.3 Final Heh and Mappiq

Plain final heh is written as final `h`.

Final heh with mappiq is written as final `ḣ`.

| Hebrew | Output |
|---|---|
| תּוֹרָה | torah |
| מַלְכָּה | malkah |
| הָאֵֽלֶּה | ha·eleh |
| לָהּ | laḣ |

## 5. Vowels

### 5.1 Basic Vowel Table

| Hebrew Mark | Name | Output |
|---|---|---|
| ַ | patach | a |
| ָ | kamatz gadol | a |
| ָ | kamatz katan | o |
| ֶ | segol | e |
| ֵ | tzere | e |
| ִ | hiriq | i |
| ֹ | holam | o |
| ֻ | kubutz | u |
| ְ | vocal sh'va | e |
| ְ | silent sh'va | no output |
| ֲ | chataf patach | a |
| ֱ | chataf segol | e |
| ֳ | chataf kamatz | o |

### 5.2 Vowel-Letter Combinations

| Pattern | Output |
|---|---|
| tzere-yod | ei |
| segol-yod | e |
| patach-yod | ai |
| holam-vav | o |
| yod-holam-vav | yo |
| shared shin-dot holam before שׁ | o |
| shuruk | u |
| final yod-vav with plain vav | av |

When a consonant is followed by holam-vav or shuruk, that consonant has its own vowel and should be treated as the start of its own syllable.

When a vowel-less consonant precedes shin with shin dot, the shin dot may also serve as the holam for the preceding consonant.

When vav with holam follows a consonant with sh'va, the vav is consonantal and keeps its `v` sound.

If a mostly vocalized source omits the holam mark from holam-vav, repair a plain unmarked vav as holam-vav only when the word has other vocalization and the previous letter does not have its own vowel. This covers Sefaria forms such as `אֲדון` -> `adon`, `רִאשׁון` -> `rishon`, and `גְדֻלָּתו` -> `gedulato`. Fully unvocalized words remain unchanged, and words such as `קָו` are not repaired because the previous letter already has a vowel. A super-plene sequence in which a holam is followed by silent alef and then unmarked vav is also excluded: the vav belongs to the existing holam and contributes no second vowel (`שְׂמֹאול` -> `semol`, not `semo·ol`).

Some Sefaria liturgical texts omit holam marks or shin/sin dots in ways that cannot be inferred safely from the visible consonants. These are handled with targeted exceptions rather than a broad guessing rule. Examples include `גדֶל` -> `godel`, `שפָתַי` -> `sefatay`, `יַעֲקב` -> `yaakov`, and divine-name forms such as `אֲדנָי` -> `Adonai`.

Examples:

| Hebrew | Output |
|---|---|
| בֵּית | beit |
| חַי | ḥai |
| וּמֹשֶׁה | umosheh |

## 6. Dagesh

### 6.1 Dagesh Kal

Dagesh kal changes pronunciation for begadkefat letters where relevant:

| With Dagesh | Output | Without Dagesh | Output |
|---|---|---|---|
| בּ | b | ב | v |
| כּ / ךּ | k | כ / ך | kh |
| פּ / ףּ | p | פ / ף | f |
| תּ | t | ת | t |

### 6.2 Dagesh Chazak

Dagesh chazak affects syllable, kamatz, and sh'va analysis. When the `Double dagesh chazak` option is selected, it also produces doubled English consonants. The first and last letter of a word are never doubled in output. Shin/sin and tzadi are also not doubled in output, because doubling `sh`, `s`, or `tz` is visually awkward and less readable.

The app treats a dagesh as dagesh chazak only when it can reasonably identify a doubled consonant:

- A dagesh in the first letter of a word is not chazak.
- A dagesh in the final letter of a word is not chazak for doubling or for closing the previous kamatz syllable.
- Mappiq heh and shuruk are not chazak.
- A dagesh in a non-begadkefat letter is chazak, except for the cases above.
- A dagesh in a begadkefat letter is chazak only when the previous letter has a sounded vowel, shuruk, or vocal sh'va.
- A begadkefat dagesh after a silent sh'va is dagesh kal, not chazak.
- A begadkefat dagesh after an initial non-article proclitic boundary (`ו`, `ב`, `כ`, `ל`, or `ש`) is treated as dagesh kal.
- A dagesh after the definite article, including contracted `בַ`, `כַ`, or `לַ`, may be chazak.
- An initial shin suppresses doubling across a prefix boundary only when it is the actual `שֶׁ־` prefix. A lexical shin with another vowel does not create a prefix boundary; thus the bet doubles in `שַׁבַּת` -> `shabbat`.

| Hebrew | Output |
|---|---|
| מִקְדָּשׁ | mikdash |
| הַמֶּלֶךְ | hammelekh |
| וַיֹּאמֶר | vayyomer |
| וָדָּֽעַת | vada·at |

## 7. Kamatz

Kamatz is normally transliterated as `a`.

Kamatz katan is transliterated as `o`.

Kamatz is treated as kamatz katan when it appears under an unstressed closed syllable.

A closed syllable has two letters, and the second letter has a consonant sound.

A one-letter syllable can never be closed.

Plain final heh does not close a syllable for kamatz katan detection. Final heh with mappiq is consonantal and may close a syllable.

A kamatz before a silent alef is always treated as kamatz gadol because the alef does not close the syllable. This applies both inside a word, as in `לִקְרָאתוֹ` -> `likra·to` and `צַוָּארוֹ` -> `tzava·ro`, and in final or Aramaic patterns such as `עָלְ֒מַיָּא` -> `alemaya` and `לְעֵֽלָּא` -> `le·ela`.

In the sequence `ָיְ`, yod completes the `ay` diphthong. The yod's sh'va is silent, but it does not close an `o` syllable or make the preceding kamatz katan. Thus `מִצְרָיְמָה` -> `mitzraymah`, not `mitzroymah` or `mitzrayemah`.

The `כָּל` family is always treated as kamatz katan when standalone or after one or more attached prefix letters, whether the khaf has dagesh or not. This includes forms such as `כְּכָל`, `מִכָּל`, `בְּכָל`, `וּבְכָל`, `וְכָל`, `שֶׁכָּל`, and the stacked-prefix form `שֶׁבְּכָל`. Thus Modern Sephardi produces `כְּכָל` -> `kekhol`, `שֶׁכָּל` -> `shekol`, and `שֶׁבְּכָל` -> `shebekhol`.

Kamatz katan has three governing cases, all requiring that the kamatz syllable be unaccented:

1. The syllable is closed and unaccented.
2. The following letter has dagesh chazak; the doubled consonant closes the preceding unaccented syllable and makes its kamatz katan, as in the `o` of `ozi`. Dagesh kal does not double the consonant and does not close the preceding syllable.
3. The following letter has chataf kamatz; the chataf kamatz behaves like sh'va for determining closure.

An ordinary kamatz (`ָ`, U+05B8) with meteg or a trope mark on the same letter is always accented and therefore always kamatz gadol. This invariant is evaluated before every inferred kamatz-katan test, including closure, a following dagesh chazak, and a following chataf kamatz. For example, unmarked `קָדְשִׁי` -> `kodshi`, while `קָֽדְשִׁי` and `קָ֣דְשִׁי` -> `kadeshi` because the marked kamatz is gadol and the following sh'va is na.

Unicode's explicit qamatz-katan character (`ׇ`, U+05C7) remains qamatz katan even when the source also places meteg or trope on the letter. It is already an explicit vowel classification rather than an ambiguous ordinary kamatz. Thus `כׇֽל` remains `kol` and `אׇֽהֳלֹה` remains `oholoh`.

Some Sefaria Tanakh forms omit an expected meteg before a vocal sh'va. For reviewed forms in the ruleset's missing-meteg list, the application treats the kamatz as gadol and the following sh'va as vocal, as though the meteg were present. Examples include `שָׁרְצוּ` -> `sharetzu`, `נָפְלוּ` -> `nafelu`, and `יָצְאוּ` -> `yatze·u`. This is a curated morphological override, not a general rule for every kamatz followed by sh'va; `חָכְמָה` -> `ḥokhmah` remains kamatz katan with a silent sh'va.

The missing-meteg list is checked with a whole-Tanakh audit rather than expanded from isolated examples. The audit compares each MAM occurrence used by Sefaria with the matching WLC occurrence, records explicit qamatz katan separately, and recommends a word-level exception only when every occurrence of that exact pointed form has consistent evidence. A meteg found merely in a parallel form is retained for human review but is not sufficient by itself to change the transliteration.

An undageshed בגדכפת letter immediately after a sh'va provides independent
orthographic evidence that the sh'va is vocal. When that sh'va follows an
ordinary ambiguous kamatz, the application therefore treats the sh'va as na
and the preceding kamatz as gadol. Thus `וַאֲבָרְכָה` -> `va·avarekhah` and
`אֲבָרְכֶֽךָּ` -> `avarekheka`. A following בגדכפת letter with dagesh does not
trigger this inference.

Meteg and trope marks can indicate stress. They are used for analysis but do not appear in output.

Examples:

| Hebrew | Output | Note |
|---|---|---|
| כָּל | kol | kamatz katan |
| חָכְמָה | ḥokhmah | kamatz katan |
| חָנֵּֽנוּ | ḥonenu | following dagesh closes the syllable |
| צׇהֳרָֽיִם | tzohorayim | chataf kamatz behaves like sh'va |
| קָדְשִׁי | kodshi | kamatz katan |
| קָדְשְׁ֒ךָ | kodshekha | closed unstressed first syllable |
| מִלְּ֒פָנֶֽיךָ | milefanekha | single-letter syllable is not closed |
| וּבָרוּךְ | uvarukh | following shuruk gives resh its own vowel |
| הֹוֶה | hoveh | vav with its own vowel is consonantal |
| סֶּֽלָה | selah | plain final heh does not close syllable |
| הִ֖וא | hi | feminine pronoun exception |
| הֽוּא | hu | masculine pronoun exception |
| הַהִ֖וא | hahi | prefixed feminine pronoun exception |
| הָיְתָ֥ה | hayetah | vocal yod-sh’va |
| שְׁתַּיִם | shtayim | exception |
| שְׁתֵּי | shtei | exception |
| מִשְׁנֶ֔ה | mishneh | initial mem is root letter, not prefix |
| מִשְׂגָּב | misgav | `מִ` is part of the word pattern; following sh'va is silent |
| מִזְבֵּחַ / מִזְבְּחוֹת | mizbeaḥ / mizbeḥot | lexical `מִ` word pattern; following sh'va is silent |
| מִנְחָה / מִנְחוֹת | minḥah / minḥot | lexical `מִ` word pattern; following sh'va is silent |
| מִצְרַיִם | mitzrayim | lexical `מִ` word pattern; following sh'va is silent |
| מִקְנֶה / מִקְנִים | mikneh / miknim | lexical `מִ` word pattern; following sh'va is silent |
| מִשְׁנָה / מִשְׁנָיוֹת | mishnah / mishnayot | lexical `מִ` word pattern; following sh'va is silent |
| מִשְׁתֶּה / מִשְׁתִּים | mishteh / mishtim | lexical `מִ` word pattern; following sh'va is silent |
| מִשְׁגֶּה / מִשְׁגִּים | mishgeh / mishgim | lexical `מִ` word pattern; following sh'va is silent |
| מִשְׂגַּבִּים | misgabim | lexical `מִ` word pattern; following sh'va is silent |
| מִצְוָה / מִצְוֹת | mitzvah / mitzvot | lexical `מִ` word pattern; following sh'va is silent |
| בְּעָלְמָא | be·alma | Kaddish/Aramaic exception; kamatz gadol |
| וּלְעָלְמֵי | ul·almei | Kaddish/Aramaic exception; kamatz gadol |
| עָלְמַיָּא | almaya | Kaddish/Aramaic exception; kamatz gadol |
| עָלְ֒מַיָּא | alemaya | Aramaic exception with vocal sh'va indicated by trope |
| דְכָל | dekhol | Kaddish/Aramaic exception; kamatz katan |
| עָרְבָה / וְעָרְבָה | arvah / ve·arvah | morphology requires kamatz gadol despite closed-syllable surface pattern |
| הַלְ֒לוּיָהּ | haleluyaḣ | final stressed yahh stays kamatz gadol |
| יָבֹֽאוּ | yavo·u | silent alef between vowel sounds |
| רְאוּבֵ֣ן | re·uven | silent alef between vocal sh'va and shuruk |
| בִּמְאֹ֣ד | bim·od | silent alef starts a vowel syllable after closed consonant |
| יִשָּׂשכָר | Yissakhar | exception: second shin/sin included with first |
| דָּבָר | davar | kamatz gadol |
| שָׁלוֹם | shalom | kamatz gadol |

## 8. Sh'va

In Modern Sephardi, vocal sh'va is represented by `e` after the consonant.

In Lev Shalem and Mishkan Tefilah, vocal sh'va is represented by an apostrophe after the consonant.

Silent sh'va produces no output.

Examples:

| Hebrew | Output |
|---|---|
| בְּרֵאשִׁית | bereshit |
| וְדָוִד | vedavid |
| לְשָׁלוֹם | leshalom |
| וַיְהִי | vayehi |
| וּנְתָנָ֞ם | un·tanam |

The five governing sh'va-na rules are:

1. **First letter:** Sh'va under the first letter of a word is always na.
2. **Consecutive sh'vas:** When two sh'vas occur consecutively in the middle of a word, the first is silent and the second is na.
3. **After a long vowel:** Sh'va immediately following a tenuah gedolah is na.
4. **Dagesh:** Sh'va under a letter containing dagesh is always na.
5. **Identical letters (ha-domot):** When two identical letters are adjacent and the first carries sh'va, that sh'va is na, as in *hininei*.

Representative outputs are `תְּנוּ` -> `tenu` (first letter), `יִשְׁמְרוּ` -> `yishmeru` (second consecutive sh'va), `תּוֹלְדֹת` -> `toledot` (after a long vowel), `יִתְּנוּ` -> `yitenu` (dagesh), and `הִנְנִי` -> `hineni` (identical letters). The identical-letter rule also prevents lexical-prefix heuristics from silencing the first lamed in `הַלְלוּ` -> `halelu` or the first resh in `הַרְרֵי` -> `harerei`.

A sh'va under the final letter of a word is silent. This boundary condition is evaluated before the five rules; for example, the final khaf in `בָּרוּךְ` remains `kh`, not `khe`, even though it follows shuruk.

The intrinsic tests—a sh'va at the beginning of a word, the second of two consecutive sh'vas, a sh'va on a letter with dagesh, and a sh'va on the first of two identical letters—are decisive. A heuristic may identify additional vocal sh'vas in a documented spelling pattern, but it may never turn a sh'va that meets one of these intrinsic rules into sh'va nach. The long-vowel rule is subject to the grammatical suffix rule below.

Additional documented spelling patterns include sh'va under the first letter after the pointed prefixes `כַּ`, `מִ`, `שֶׁ`, `בַּ`, `לַ`, and `הַ`; the final `תְךָ`, `תְכֶם`, `תְכֶן`, `בְךָ`, `בְכֶם`, and `בְכֶן` patterns; and yod in the initial `וַיְ` pattern. A meteg or trope mark directly on the sh'va-bearing letter is also treated as explicit evidence that the sh'va is vocal.

The shin closes the first syllable in the noun `מִשְׁלוֹחַ` (also `מִשְׁלֹחַ`) and the contracted infinitive `לַשְׁמִעַ`. In `וַיְזַבֵּחַ` the yod closes *vay*. Lev Shalem's vocal mem is retained in `לַמְנַצֵּחַ` and `הַמְשַׁלֵּחַ`.

Exception to rule 3: in the object marker forms `אֶתְךָ`, `אֶתְכֶם`, and `אֶתְכֶן`, the tav sh'va is silent because the tav closes `אֶת`.

The intrinsic rules take precedence over the verb-suffix heuristic. Thus the sh'va is vocal in `תְּנוּ` -> `tenu`, `יִתְּנוּ` -> `yitenu`, and `וַיִּתְּנוּ` -> `vayitenu` in Modern Sephardi; apostrophe styles render the same sh'va as `t'nu`, `yit'nu`, and `vayit'nu`.

A plain sh'va that closes the stem before common perfect-tense suffixes is silent unless one of the intrinsic sh'va-na rules applies. This includes forms before `נוּ` and before the tav suffixes `תִּי`, `תָּ`, `תְּ`, `תֶּם`, and `תֶּן`. The suffix closes the stem even when Sefaria supplies meteg or trope on the preceding long vowel, as in `יָדָֽעְתִּי` -> `yadati`, `אֲנָֽחְנוּ` -> `anaḥnu`, `פָשָֽׁעְנוּ` -> `fashanu`, and `גָּאָֽלְתָּ` -> `ga·alta`. If a guttural has a sounded reduced vowel, the text will usually show a chataf vowel instead.

Meteg is useful for identifying a sh'va following a stressed kamatz. Trope marks, when present, can also indicate stress.

After conjunctive shuruk (`וּ`), the following sh'va is treated as sh'va nach unless another rule makes it vocal. If the conjunctive shuruk has meteg or trope, the following sh'va is vocal, as in `וּֽזְהַ֛ב` -> `uzehav` in Modern Sephardi.

If the letter after initial conjunctive shuruk is an attached prefix letter (`ב`, `כ`, `ל`, or `מ`) with sh'va before another consonant, that sh'va remains silent even when the shuruk has meteg, as in `וּֽבְשׇׁכְבְּךָ֖` -> `uv·shokhbekha`.

Lev Shalem normally writes initial conjunctive shuruk as `u-`. All three styles write `וּבְנֵי` as `uv-nei`, including before a suffix. The bet closes the first syllable even when a siddur places an editorial segol on its sh’va. The same sign on the khaf in `לִכְבוֹד` or `וְלִכְבוֹד` leaves that sh’va silent.

In `הָיְתָה` the yod has a vocal sh’va. All styles spell out the three syllables as `hayetah`, including after a prefix. Written accents still determine stress.

A short prefix vowel alone does not make a guttural’s simple sh’va vocal. The heh closes the first syllable in `מִהְיוֹת` (*mih-yot*), as does the ḥet in `לַחְקֹר` (*laḥ-kor*). A written ḥataf retains its vowel. In the hitpael participle pattern `מִתְקַטֵּל`, the undotted tav closes *mit*, including in `מִתְאַבֵּק` (*mit-a-bek*).

The same *mit* syllable occurs when the middle radical is a guttural or resh, as in `מִתְנַהֵג` and `מִתְחָרֵט`, and in reviewed siddur spellings that omit the middle dagesh. A dagesh on the tav itself still gives a vocal sh’va in `מִתְּחִלָּה`. In contracted hifil infinitives, compare `לַמְרוֹת` (*lamrot*, Isaiah 3:8) with the meteg-bearing pointing of Psalm 78:17, which retains the existing vocal reading.

Some siddur editions put the cantillation sign U+0592 beside a sh’va that Lev Shalem prints as silent. The engine disregards that sign at the reviewed letter of each matching spelling. In Hodu’s `בִּהְ֒יוֹתְ֒כֶם`, the heh closes *bih* and the second marked sh’va, under tav, remains audible.

Lev Shalem also recognizes `שֶׁ־` as a second prefix after an attached vocal-sh'va prefix or `מִ־`. Thus `בְשֶׁלִּי` becomes `v'she-li` (or `בְּשֶׁלִּי` -> `b'she-li`), while `מִשֶּׁלָּנוּ` becomes `mi-she-lanu`. The lexical lookup prevents false division in forms such as `בְשֶׁלֶג` -> `v'sheleg`. The distinct biblical word `בַּשֶּׁלִי` has contracted `בַּ־` followed by lexical `שֶׁלִי` and remains `ba-sheli`.

Lev Shalem's `mi-` separator is used only for a genuine attached `מִ־` prefix. It is not inserted in lexical words whose following sh'va is silent, such as `מִלְחָמָה` -> `milḥamah` and `מִלְחָמוֹת` -> `milḥamot`.

The interrogative `מִי` (“who”) ends in a mater yod and is a complete word, not the `מִ־` prefix. It therefore remains `mi` without an added dash. When the Hebrew supplies maqaf, as in `מִי־כָמֹכָה`, that maqaf alone produces `mi-khamokhah`; the spaced form `מִי כָּמֹכָה` produces `mi kamokhah`.

The long vowels that make a following sh'va vocal are kamatz gadol, tzeire, shuruk, holam (both haser and malei), and hiriq gadol. Conjunctive shuruk is excluded from this long-vowel sh'va rule. Examples include `תּוֹלְדֹת` -> `toledot`, `כְּכוֹכְבֵי` -> `kekhokhevei`, `וּבְמֹפְתִים` -> `uv·mofetim`, and `עוֹדְךָ` -> `odekha`. In `וּלְעֽוֹלְמֵי`, the second lamed follows `וֹ`, so the lamed sh'va is likewise vocal: `ul·olemei`.

In `מִלְמַ֜עְלָה` (Joshua 3:16), the undageshed first lamed closes *mil*. The ayin closes the stressed syllable *maʿ*, giving *mil-MAʿ-lah*. In `מִלְּמַטָּה` (Exodus 26:24), the lamed has dagesh and its sh'va is vocal. [Yeshivat Kisse Rahamim on the two forms](https://ykr.org.il/question/9626/)

The nouns `מִקְוֵה` (“a gathering of” or “hope of”) close the first syllable, giving *mik-VE* or *mik-VEI* according to the tzere setting. The merchants’ phrase `יִקְחוּ מִקְוֵה בִּמְחִיר` in I Kings 10:28 keeps its separate *mi-kə-VE* reading, including when the word is selected for audio. In Job 11:20 the nun of `מִנְהֶם` closes *min-HEM*. In Esther 9:9 the yod of the name `וַיְזָתָא` closes *vay-ZA-ta*.

The initial vav belongs to the noun `וָו` (“hook”). Its biblical forms are *vavim*, *vavei*, and *vaveihem*. In `בִנְיָמִן` and `בִנְיָמִין`, the nun closes the first syllable. An initial vet gives *vinyamin* and an initial bet with dagesh gives *binyamin*.

Lev Shalem keeps the stem together in `מִשֶּׁמֶן` (*mi-shemen*), `וְשֶׁב` (*v’shev*), `וָלָד` (*valad*), and Aramaic `לְוָתָךְ` (*l’vatakh*). The article takes a separator in `הָהָר` (*ha-har*), `הָרַע` (*ha-ra*), and `הָרִאשׁוֹן` (*ha-rishon*). In reviewed article forms such as `הָרְשָׁעָה` (*ha-r’sha·ah*, Ezekiel 3:18), the kamatz in *ha* is gadol and the following resh has a vocal sh’va even when the source omits meteg.

The same open prefix occurs in `בָרְחוֹב` (*va-r’ḥov*, Genesis 19:2) and `לָרְשָׁעִים` (*la-r’sha·im*). Ezra 10:9 has short hiriq in `בִּרְחוֹב` (*birḥov*). For Genesis 30:38 the WLC spelling `בָּרֳהָטִים` gives *ba-rohatim*, while Sefaria’s `בָּרְהָטִים` gives *ba-r’hatim*.

In reviewed article forms with patach and undoubled yod, the yod can close the first syllable. Nehemiah’s `הַיְשָׁנָה` reads *hayshanah*. The dotted yod in Lev Shalem’s `הַיְּשָׁנָה` has vocal sh’va and reads *ha-y’shanah*. The pointed stem identifies the article construction, including after a conjunction. Interrogative `הַיְדַעְתֶּם` in I Kings 22:3 retains its sounded sh’va.

Lev Shalem uses a hyphen only when the opening syllable is a genuine attached morpheme. The opening heh of the `הלל` family belongs to the verb, so Psalm 150's `הַ֥לְלוּ`, `הַלְל֥וּהוּ`, and `הַלְלוּיָהּ` render as `Hal'lu`, `Hal'luhu`, and `Hal'luyah`, not as `Ha-` prefix forms. Modern Sefardi continues to render the same lexical forms as `Halelu`, `Haleluhu`, and `Haleluyah`.

## 9. Stress Marks, Meteg, and Trope

Meteg and trope marks do not appear in output.

Sefaria text cleanup removes the Masora circle (`֯`, U+05AF), which is an
annotation marker with no pronunciation. Accent segol (`֒`, U+0592) is retained:
in some liturgical sources it supplies useful stress evidence, although it must
not be assumed to be authoritative in every source.

They should be retained during analysis because they can identify stressed syllables.

Hebrew words ordinarily take ultimate or penultimate primary stress. In the last word of a maqaf group or in a standalone word, a sole locating trope on a sounded vowel establishes its stress even before a reduced vowel and the final syllable. Genesis 18:6 `הָאֹ֖הֱלָה` reads *ha-O-he-lah*. A repeated positional accent can supply the same information, as in `הָאֹ֙הֱלָה֙`. Verse-final silluq takes priority.

Stress detection rules:

1. If a word has no usable stress marking, use its reviewed lexical stress when available. Otherwise assume ultimate stress. Examples corroborated by BDB and Tanach include *avi-ME-lekh*, *ne-KHO-shet* and Aramaic *e-DA-yin*. Directional `נֹכַח` has initial stress. The verb `נוֹכָ֣ח` in Job 23:7 has final stress. In `נֹֽכַח־אֵ֖לֶּה` (I Kings 20:29, MAM), the meteg gives *no* secondary stress and the second word carries primary stress.
2. If meteg or trope appears on the second-to-last syllable, assign penultimate primary stress.
3. If meteg or trope appears on the final syllable, assign ultimate primary stress.
4. A sole unambiguous locating trope on an earlier vowel gives it primary stress. If a separate accent establishes primary stress elsewhere, an earlier locating trope or meteg can indicate a secondary beat.
5. In `וַֽיְהִ֖י` and `הָֽיְתָ֖ה`, the meteg marks the first beat and the trope marks the last. Audio therefore uses `ˌva.je.ˈhi` and `ˌha.je.ˈta` even when the selected display style spells the middle sh’va differently.
6. If only secondary stress is explicitly marked, assume ultimate primary stress unless a penultimate stress marker is also present.
7. If a stress mark appears on a sheva-only letter, attach the mark to the following syllable for analysis. If that forwarded mark lands on the penultimate syllable, it does not by itself override default ultimate stress.
8. Segol, pashta, telisha gedola, telisha qetana, dehi, and zinor may be positional. The sign at the required word edge is the cantillation sign. A repeated sign inside the same word locates primary stress. In `בֶּן־קָ֠רֵ֠חַ`, the beginning of Kareah is a word edge even after maqaf, giving *ben karéaḥ*.

Some prayer editions mark a vocal sh'va with the segol cantillation sign. In corroborated spellings such as `קִדְּ֒שָֽׁנוּ`, the following meteg locates primary stress on *sha*. For the unaccented names Matityahu, Ḥizkiyahu and Benayahu, use the penultimate *ya* attested in Tanach. An explicit accent in the input takes precedence over the name fallback.

The same fallback supplies penultimate stress in 130 exact prayer spellings checked against BDB and accented biblical witnesses, including *va-YE-lekh* in the Akedah, *mi-ME-nah* in Ketoret, and *mitz-RAI-mah* in the Haggadah. The regression fixture records the pointed form, biblical reference, marked witness and expected primary IPA for both tzere settings.

Another 185 spellings take their default stress from agreeing biblical verses. In 17 further spellings the beat also determines a vowel. Genesis 21:4 gives *va-YA-mol* for `וַיָּמָל`, and Job 21:14 gives *ḥa-FATZ-nu* for `חָפָצְנוּ`. Some passages preserve a different vowel with the same beat. Ruth 3:15 reads *va-YA-mod*, while Ezekiel 40:48 reads *va-YA-mad*. The exact pointed spelling, any supplied accents, and the surrounding words govern these readings. In a maqaf group the final member supplies the lexical primary stress.

I Samuel 28:24 reads *va-TA-lash*. II Samuel 13:8 reads *va-TA-losh* in the phrase with `וַתְּלַבֵּב`. Job 22:28 reads *ve-ya-kom* before `לָךְ`, including when the two words share a maqaf. In Isaiah 66:7, `וְהִמְלִיטָה זָכָר` has stress on *li*. In Hosea 12:5 both the initial patach and the WLC initial kamatz give *va-YA-sar*.

For 675 additional pointed spellings, a single accented Tanach verse supplies the default primary stress. For example, אֵבֶר takes first-syllable stress as in Isaiah 40:31, and אִגֶּרֶת takes middle-syllable stress as in Esther 9:29. The same defaults apply to pointed text in prayers and pasted passages. A locating accent supplied in the text takes precedence. The `single-verse` rows in the [regression fixture](../tests/fixtures/bdb-reviewed-stress.tsv) record each spelling, reference, accented word and expected pronunciation.

An accented biblical spelling can also confirm the stress of a dictionary form with a different initial dagesh or with an added conjunction. Each verified spelling has its own entry. For example, בֶּכֶר reads *BE-kher* and בֶכֶר reads *VE-kher*. The regression fixture records the pronunciation of both the dictionary form and the actual biblical word. [BDB spelling pairs and witnesses](../tests/fixtures/bdb-stress-variants.tsv)

Some identical spellings take different stress in different verses. An unaccented quotation of קוּמִי אוֹרִי in Isaiah 60:1 reads *KU-mi O-ri*. In Psalm 27:1, אוֹרִי (“my light”) reads *o-RI*. The words around an unaccented quotation can identify the reading. A supplied locating accent takes precedence, and selecting a word for audio retains its contextual reading.

Stress affects:

- kamatz gadol vs kamatz katan
- sh'va na vs sh'va nach

If trope marks are present, they should be treated as stress indicators in the same general role as meteg.

The masora circle (`֯`) is ignored for stress detection and output.

Some common liturgical forms lack meteg or trope in siddur sources but have non-default stress. These may use stress-only overrides for the optional stress-mark display without changing the base transliteration. Examples include `אֱלֹהֵינוּ` -> `Elohéinu` and `אֱלֹהֶיךָ` -> `Elohékha`.

When optional stress marks are enabled, ordinary final stress is not marked. Single-syllable words such as `אֶת`, `אֵל`, and `כָּל` are left unmarked. Non-final stress is marked, and a second accent may also be shown for a true secondary accent, as in `וְאָ֣הַבְתָּ֔` -> `ve·áhavtá`, `תַּֽדְשֵׁ֤א` -> `tádshé`, `עֹֽשֶׂה־פְּרִ֛י` -> `óseh-perí`, and `וַֽיְהִי־אֽוֹר` -> `váyehi-ór`. Internal secondary stress inferred only for analysis is not displayed as an extra stress mark.

The accent goes on the pronounced vowel even when the meteg is printed on a neighboring letter. Examples include *rúaḥ* in `רֽוּחַ־רָעָ֖ה` and *heníaḥ* in `הֵנִיחַֽ־ל֥וֹ`. In `רֽוּחַ־יְהֹוָה֙`, reading the Name as *Adonai* preserves the earlier secondary stress in both the display and the audio.

Audio encodes primary stress with IPA `ˈ` and secondary stress with `ˌ`. A locating trope can supply secondary stress. A meteg on another syllable supplies secondary stress when the primary syllable also has an explicit accent. A maqaf group normally keeps its earlier marked secondary stresses and has one primary accent. In Deuteronomy 6:5, `וְאָ֣הַבְתָּ֔` is `ve.ˌʔa.hav.ˈta`. For the teaching pronunciation of final-stressed `לְבָבְךָ`, Hila receives full stress on both VA and KHA (`le.ˈva.ve.ˈxa`), including after maqaf (`be.xol.le.ˈva.ve.ˈxa`).

## 10. Furtive Patach

A patach under final ח, ע, or הּ is pronounced before the final consonant. Final ה requires mappiq; an undageshed final `הַ`, such as the standalone interrogative particle, is not furtive.

Examples:

| Hebrew | Output |
|---|---|
| רוּחַ | ruaḥ |
| מָשִׁיחַ | mashiaḥ |
| נֹחַ | noaḥ |
| גָּבֹהַּ | gavoaḣ |

## 11. Vav

Vav may act as a consonant or as part of a vowel.

| Hebrew Pattern | Output |
|---|---|
| ו as consonant | v |
| וְ with vocal sh'va | ve |
| וּ shuruk | u |
| וְּ with dagesh and sh'va | ve |
| וֹ holam-vav | o |
| וּוּ double vav | first vav is consonantal v |

Examples:

| Hebrew | Output |
|---|---|
| וּמֹשֶׁה | umoshe |
| וְדָוִד | vedavid |
| שֶׁנִּצְטַוּוּ | shenitztavu |

## 12. Maqaf and Punctuation

In Lev Shalem, a conjunctive vav with a full vowel is separated from the following form: `וּמֹשֶׁה` -> `u-mosheh`, a segol/tzere conjunction may produce `ve-`, and `וָבֶטַח` -> `va-vetaḥ`. A conjunctive `וְ־` with sh'va follows the ordinary Lev Shalem sh'va convention and renders as `v'`, as in `וְאָהַבְתָּ` -> `v'ahavta` and `וְלֹא` -> `v'lo`. Lexical initial-vav words are still excluded from prefix formatting; for example, `וְלָד` remains `v'lad` and `וָו` remains `vav`.

Lev Shalem also separates the definite article when its ordinary patach has undergone compensatory lengthening to qamatz before א, ע, or ר. Thus `הָרָעָב` -> `ha-ra·av`, `הָעָם` -> `ha-am`, and `הָאָרֶץ` -> `ha-aretz`. Lexical initial-heh words are excluded from this formatting; for example, `הָרָה` remains `harah`.

Lev Shalem writes `בִגְדֵי` as *vigdei* and `בִקְעָה` as *vik·ah*. The silent sh’va closes the first syllable in both words. Where a pointed form has two analyses, nearby words can identify the prefix. For example, `מִדַּבֵּר` reads *midaber* for the voice speaking in Ezekiel 2:2 and *mi-daber* for “from speaking” in I Samuel 25:17.

In Modern Sephardi and Mishkan Tefilah, maqaf becomes a roman hyphen. In Lev Shalem, maqaf between independent words normally becomes a space; roman hyphens are reserved for attached-morpheme boundaries.

Words connected by maqaf are treated as one stress unit. Stress is assigned across the whole maqaf-connected sequence even when Lev Shalem renders the boundary as a space. The nouns `יָם` (sea) and `עָם` (people) retain kamatz gadol before maqaf, including in `יָם־הַמֶּלַח` and `לָעָם־הַזֶּה`. In `כָּל־הָעָם`, the first word retains its kamatz katan.

The participle `הַשָּׂם` also retains *a* before maqaf in Psalms 104:3 and 147:14. Final mem can close a syllable with either vowel. For example, `וַיָּ֥קׇם` in Genesis 4:8 ends in *kom*.

Punctuation and whitespace should otherwise be preserved where possible.

Periods, commas, colons, semicolons, dashes, and newlines are preserved.

Psik (`׀`) is ignored.

Sof pasuq (`׃`) is output as a colon.

Capitalize the first word of the transliterated output. A period, colon, question mark, exclamation point, or line break also capitalizes the next transliterated word when it follows directly or after whitespace.

Example:

| Hebrew | Output |
|---|---|
| כָּל־הָאָרֶץ | kol-ha·aretz |
| אֶ֯ל־משֶׁה | el-mosheh |
| אֶ֯ת־כָּל־מִצְוֹתָי | et-kol-mitzvotay |
| וּבְכָל־נַפְשְׁ֒ךָ | uv·khol-nafshekha |
| בְּכׇל־לְבָבְךָ֥ | bekhol-levavekha |

## 13. Sacred Names and Liturgical Capitalization

Default output is lowercase except for sacred names and recognized liturgical phrase forms.

Ordinary אַתָּה (“you”) follows sentence capitalization. In Genesis 7:1, God addresses Noah with `bo-atah`. A maqaf keeps the separator chosen by the transliteration style.

| Wording in the same phrase | Capitalization | Example |
|---|---|---|
| אַתָּה immediately before Adonai | Atah Adonai | כִּי־אַתָּה אֲדֹנָי in Psalm 86:5 |
| אַתָּה הוּא immediately before Adonai | Atah Hu Adonai | אַתָּה־הוּא יְהֹוָה in Nehemiah 9:6 |
| אַתָּה immediately before אֱלֹהֵינוּ | Atah Eloheinu | כִּי אַתָּה אֱלֹהֵינוּ |
| אַתָּה הוּא with one of the four titles in Ein Keloheinu | Atah Hu Eloheinu, Atah Hu adoneinu, Atah Hu malkeinu, Atah Hu moshi-einu | Capitalize both pronouns. The title follows the selected style. |
| אַתָּה הוּא as a complete clause | Atah Hu. | The closing refrain in Ein Keloheinu |

The Adonai rules include the tetragrammaton and its familiar abbreviations, such as ה׳ and יְיָ. The short blessing excerpt `Barukh Atah` keeps its conventional capital when the text ends there. In a blessing addressed to people, such as בָּרוּךְ אַתָּה בָּעִיר in Deuteronomy 28:3, the pronoun is lowercase.

Recognized prayer formulas also capitalize pronouns that refer to God. Examples include שָׁאַתָּה הוּא in Modim, הָרַחֲמָן הוּא יְבָרֵךְ in Birkat Hamazon, and בִּמְרוֹמָיו הוּא יַעֲשֶׂה שָׁלוֹם in Oseh Shalom. With an attached prefix, the pronoun itself receives the capital. Each style keeps its spelling and accent marks. The full Adon Olam refrain is recognizable in pasted text. For a short fragment such as וְהוּא יִהְיֶה בְּתִפְאָרָה, the imported Adon Olam reference identifies the subject.

The two-word excerpt בָּרוּךְ הוּא takes the conventional prayer reading `Barukh Hu`. The Haggadah's בָּרוּךְ הַמָּקוֹם בָּרוּךְ הוּא and the response בָּרוּךְ הוּא וּבָרוּךְ שְׁמוֹ also take a capital. In Numbers 22:12, `hu` refers to the people whom Balaam is told to spare. In Ruth 2:20, Naomi is blessing Boaz. Both take lowercase.

In הַקָּדוֹשׁ בָּרוּךְ הוּא, all three words of the divine title take capitals, including mid-sentence. Mishkan Tefilah gives `Hakadosh Baruch Hu` with its default spelling. An attached conjunction or preposition retains its ordinary casing, so Lev Shalem gives `she-Hakadosh Barukh Hu`.

In reviewed Tanach passages, the words surrounding each pronoun identify its referent, including when the passage is quoted in a prayer. Joshua 22:22 gives `Hu` for God and `hu` for Israel. In Deuteronomy 31:3 the first two instances refer to God and the third to Joshua, giving `Hu`, `Hu`, `hu`. These capitalization rules apply to displayed transliteration.

The tetragrammaton normally reads `Adonai`. When it appears beside a separately written `אֲדֹנָי`, this site's convention is `Adonai Elohim` in either order, including Genesis 15:2 and Habakkuk 3:19. The repeated tetragrammaton in Exodus 34:6 reads `Adonai Adonai`. A tetragrammaton pointed for Elohim in isolation also reads `Elohim`. Selecting one of the paired names for audio keeps its reading in that passage.

| Hebrew | Output |
|---|---|
| יְיָ | Adonai |
| לַייָ | Ladonai |
| יהוה | Adonai |
| לה׳ / לה' | Ladonai |
| ה׳ | Adonai |
| ה' | Adonai |

Forms of divine names should be capitalized when recognized exactly.

Examples include:

| Hebrew/Form | Output |
|---|---|
| אֲדֹנָי | Adonai |
| אֱלֹהִים | Elohim |
| אֱלֹהֵי | Elohei |
| אֱלֹהָי | Elohai |
| אֱלֹהַי | Elohai |
| אֱלֹהֵינוּ | Eloheinu |
| אֱלֹהֶיךָ | Elohekha |
| אֱלֹהֵיכֶם | Eloheikhem |
| אֱלֹהֵיכֶן | Eloheikhen |
| אֵל | El or Eil, according to the tzere preference |
| אֱלוֹהַּ | Eloah |
| אֱלוֹהַי | Elohai |
| אֱלֹהָיו | Elohav |
| אֱלֹהֶיהָ | Eloheha |
| אֱלֹהֵיהֶם | Eloheihem |
| אֱלֹהֵיהֶן | Eloheihen |
| אֲדֹנֵינוּ | Adoneinu |

Recognized phrase forms may also receive capitalization.

Example:

| Hebrew | Output |
|---|---|
| בָּרוּךְ אַתָּה יְיָ אֱלֹהֵינוּ | Barukh Atah Adonai Eloheinu |

## 14. Exception Dictionary Policy

The transliterator should rely on rules as much as possible.

The exception dictionary should be minimal and reserved for cases that are impossible or impractical to resolve from the written form.

Appropriate uses:

- sacred names
- words with ambiguous stress when no meteg or trope is present
- cases where kamatz katan or sh'va cannot be determined from niqqud and rule-based syllable analysis
- safe short unvocalized words whose pronunciation is unambiguous enough for this project
- rare irregular forms

The exception dictionary should not replace general rules for consonants, vowels, dagesh, vowel letters, sh'va, kamatz, maqaf, or furtive patach.

Current safe short unvocalized exceptions:

| Hebrew | Modern Sephardi Output |
|---|---|
| כּל | kol |
| כל | khol |
| לא | lo |
| לו | lo |
| וְלא | velo |
| ולו | velo |
| וכל | vekhol |
| וכּל | vekol |
| טוב | tov |
| עושה | oseh |
| בו | bo |
| או | o |
| אדני | Adonai |
| אלהינו | Eloheinu |
| אלהי | Elohei |
| גדל | godel |
| הכל | hakol |
| יעקב | yaakov |

Other targeted assumptions:

| Hebrew | Modern Sephardi Output |
|---|---|
| יִשרָאֵל | yisrael |
| בְּיִשרָאֵל | beyisrael |
| גדֶל | godel |
| שפָתַי | sefatay |
| אֲבותֵינוּ | avoteinu |
| אָבות | avot |
| יַעֲקב | yaakov |
| הַכּל | hakol |

## 15. Output Separators

When a silent alef or ayin creates two adjacent vowel sounds in the transliterated output, insert a separator for clarity.

When a syllable begins with a silent alef or ayin carrying a vowel, and the previous consonant belongs to the previous syllable, insert a separator before the vowel-starting syllable.

When a silent alef is followed by a sounded consonant, insert a separator only when the alef follows kamatz gadol. This keeps `רָֽאשֵׁיכֶ֗ם` -> `ra·sheikhem`, but leaves `מְלַאכְתּ֖וֹ` -> `melakhto` and `בְּרֵאשִׁית` -> `bereshit`.

Vowel-vowel separators are style-specific:

| Style | Separator |
|---|---|
| Modern Sephardi | `·` |
| Lev Shalem | `'` after the closed consonant in forms such as `u-m'kayem`; `·` for the clarity pairs defined by the Lev Shalem guide |
| Mishkan Tefilah | `-` |

When an initial shuruk word begins with `וּ` followed by a consonant with silent sh'va, and the next consonant begins the next syllable, insert a consonant-boundary separator before that next consonant.

Consonant-boundary separators are style-specific:

| Style | Separator |
|---|---|
| Modern Sephardi | `·` |
| Lev Shalem | `·` |
| Mishkan Tefilah | `-` |

Examples:

| Hebrew | Output |
|---|---|
| הָעָם | ha·am |
| וָעֶד | va·ed |
| בִּמְאֹ֣ד | bim·od |
| וַאֲנַֽחְנוּ | va·anaḥnu |
| וּמְקַיֵּם | um·kayem |
| וּנְשַׁבֵּחֲךָ | un·shabeḥakha |

Style-specific examples:

| Hebrew | Modern Sephardi | Lev Shalem | Mishkan Tefilah |
|---|---|---|---|
| בְּרֵאשִׁית | bereshit | b'reishit | b'reishit |
| וּמֹשֶׁה | umosheh | u-mosheh | umosheh |
| וּמְקַיֵּם | um·kayem | u-m'kayem | um-kayeim |
| וּנְשַׁבֵּחֲךָ | un·shabeḥakha | u-n'shabeiḥakha | un-shabeḥacha |
| וַיְהִי | vayehi | va-y'hi | vay'hi |
| הָיְתָה | hayetah | hayetah | hayetah |
| בְּעָלְמָא | be·alma | b'alma | b'alma |
| וּלְעָלְמֵי | ul·almei | u-l'almei | ul-almei |
| דְכָל | dekhol | d'khol | d'chol |
| לְבָבְךָ | levavekha | l'vav'kha | l'vav'cha |
| הַמֶּלֶךְ | hamelekh | ha-melekh | hamelekh |
| שֶׁבְרָכָה | sheverakhah | she-v'rakhah | shev'rachah |
| בָּאָרֶץ | ba·aretz | ba-aretz | ba-aretz |
| הָעָם | ha·am | ha-am | ha-am |
| הָאֵל | ha·el | ha-eil | ha-eil |
| חָכְמָה | ḥokhmah | ḥokhmah | chochmah |
| חֵי | ḥei | ḥei | chei |

## 16. Initial Test Corpus

| Hebrew | Expected Output | Rule Area |
|---|---|---|
| שָׁלוֹם | shalom | basic vowels |
| בְּרֵאשִׁית | bereshit | vocal sh'va; tzere remains e before silent alef |
| וְדָוִד | vedavid | vav with vocal sh'va |
| וּמֹשֶׁה | umosheh | shuruk and final heh |
| וַיְהִי | vayehi | sh'va after initial prefix |
| וּנְתָנָ֞ם | un·tanam | sh'va after conjunctive shuruk is nach; consonant boundary marked |
| כָּל | kol | kamatz katan |
| חָכְמָה | ḥokhmah | chet and kamatz katan |
| חָנֵּֽנוּ | ḥonenu | following dagesh closes the syllable |
| צׇהֳרָֽיִם | tzohorayim | chataf kamatz behaves like sh'va |
| קָדְשִׁי | kodshi | kamatz katan |
| קָדְשְׁ֒ךָ | kodshekha | kamatz katan in closed unstressed syllable |
| מִלְּ֒פָנֶֽיךָ | milefanekha | kamatz gadol in open syllable |
| בִּישׁוּעָתְ֒ךָ | bishu·atekha | marked sh'va opens preceding kamatz syllable |
| דָּבָר | davar | kamatz gadol |
| וּבָרוּךְ | uvarukh | open syllable before shuruk |
| הֹוֶה | hoveh | vav with its own vowel is consonantal |
| סֶּֽלָה | selah | plain final heh does not close syllable |
| הִ֖וא | hi | feminine pronoun exception |
| הֽוּא | hu | masculine pronoun exception |
| הַהִ֖וא | hahi | prefixed feminine pronoun exception |
| הָיְתָ֥ה | hayetah | vocal yod-sh’va |
| שְׁתַּיִם | shtayim | exception |
| שְׁתֵּי | shtei | exception |
| מִשְׁנֶ֔ה | mishneh | initial mem is root letter, not prefix |
| הַלְ֒לוּיָהּ | haleluyaḣ | final stressed yahh stays kamatz gadol |
| יָבֹֽאוּ | yavo·u | middle dot across silent alef |
| רָֽאשֵׁיכֶ֗ם | ra·sheikhem | silent alef before consonant boundary |
| מְלַאכְתּ֖וֹ | melakhto | no separator after silent alef following patach |
| רְאוּבֵ֣ן | re·uven | middle dot across silent alef |
| בִּמְאֹ֣ד | bim·od | middle dot before vowel-starting alef syllable |
| יִשָּׂשכָר | Yissakhar | exception: second shin/sin included with first |
| מִקְדָּשׁ | mikdash | dagesh chazak not doubled |
| מִצִּיּוֹן | mitziyon | yod-holam-vav |
| בַּיּוֹם | bayom | yod has holam-vav, not patach-yod |
| רוּחַ | ruaḥ | furtive patach |
| מָשִׁיחַ | mashiaḥ | furtive patach |
| נֹחַ | noaḥ | furtive patach |
| תּוֹרָה | torah | final heh |
| לָהּ | laḣ | final mappiq heh |
| סוֹמֵךְ | Somekh | final sh'va is silent |
| עֲלֵיכֶם | aleikhem | silent ayin, tzere-yod |
| כָּל־הָאָרֶץ | kol-ha·aretz | maqaf |
| אֶ֯ל־משֶׁה | el-mosheh | shin dot doubles as holam |
| אֶ֯ת־כָּל־מִצְוֹתָי | et-kol-mitzvotay | holam-vav after sh'va is consonantal |
| וּבְכָל־נַפְשְׁ֒ךָ | uv·khol-nafshekha | maqaf joins stress unit; consonant boundary marked |
| בְּכׇל־לְבָבְךָ֥ | bekhol-levavekha | final בְךָ suffix sh'va is vocal |
| לְבָבְכֶם | levavekhem | final בְכֶם suffix sh'va is vocal |
| לְבָבְכֶן | levavekhen | final בְכֶן suffix sh'va is vocal |
| בְּכָל֯־לְ֯בָבְ֒ךָ וּבְכָל־נַפְשְׁ֒ךָ וּבְכָל־מְאֹדֶֽךָ: | bekhol-levavekha uv·khol-nafshekha uv·khol-me·odekha: | masora circle ignored; consonant boundary marked |
| בָּרוּךְ אַתָּה יְיָ אֱלֹהֵינוּ | Barukh Atah Adonai Eloheinu | liturgical capitalization |
| שֶׁיְהֹוָה | she·Adonai | prefixed divine name |
| מֵיְהֹוָה | me·Adonai | `מֵ־` before the divine name |
| וּמֵיְהֹוָה | ume·Adonai | conjunctive `וּ־` plus `מֵ־` before the divine name |
| לָיְלָה | lailah | exception |
| לַֽיהֹוָ֔ה | Ladonai | exception |
| לַיהוָֹה | Ladonai | exception; alternate pointing/mark order |
| בַּֽיהֹוָ֔ה | Badonai | exception |
| כַּיהֹוָ֖ה | Kadonai | exception |
| כֵּאלֹהֵֽינוּ | Keloheinu | exception |
| כַּאדונֵינוּ | Kadoneinu | exception |
| פָּנָיו | panav | final yod-vav |
| וְהָיוּ | vehayu | final shuruk is not yod-vav to av |
| הָאֵֽלֶּה | ha·eleh | final silent heh after segol |
| מְצַוְּ֒ךָ | metzavekha | vav with dagesh and sh'va is consonantal |
| לְשָׁלוֹם | leshalom | vocal sh'va as e |
| הָעָם | ha·am | double vowel clarity |
| וָעֶד | va·ed | double vowel clarity |
| וַאֲנַֽחְנוּ | va·anaḥnu | double vowel clarity |

## 16. Open Implementation Notes

These are not open transliteration decisions, but implementation details to settle while coding:

- Exact Unicode normalization strategy.
- Whether trope marks are fully parsed or simply recognized as stress indicators.
- How much syllable parsing is needed before falling back to exceptions.
- How exception entries are stored and matched.
- Whether the UI should expose alternate transliterations in the future.
