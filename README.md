# Hraz – stop rozptylování

Postav si hráz proti rozptýlení. **Hraz** (z českého „hráz“, bez diakritiky kvůli mezinárodnímu názvu) je rozšíření do prohlížeče, které tě zpomalí před rozptylujícími weby, ohlídá denní limity, umí weby úplně zablokovat a odměňuje soustředění. Celá grafika je v pixel artu, tmavě modrá a černá. Logo je písmeno H z klád: za každou minutu soustředění dostaneš kládu a z klád roste hráz (7 stupňů od První klády po Vodní dílo); sbíráš 24 druhů dřeva a 48 dekorací. Všechno je zdarma, bez předplatného a paywallu. Příspěvek je jen dobrovolný.

## Jazyky
Výchozí jazyk je **angličtina**. Češtinu přepneš na první obrazovce průvodce (EN / CS vpravo nahoře) nebo v Nastavení. Všechny texty jsou v `src/i18n.js`, název a popis pro obchody v `src/_locales/`.

## Jak to funguje (verze 0.5)
Hraz spojuje „zpomalovač“ ve stylu OneSec a tvrdé blokování v jedné aplikaci. Každý seznam webů má jeden **stupeň ochrany**:

| Stupeň | Co se stane, když web otevřeš |
|---|---|
| **Připomenutí** | Zeptá se, jestli tam opravdu chceš. Pak zavřeš, nebo pokračuješ na 5/15/30 min. |
| **Nádech** | Nejdřív pár vteřin dýcháš (s každým dalším otevřením ten den déle), pak se rozhodneš a můžeš říct proč. |
| **Limit** | Pustí tě volně na X minut (případně X otevření) za den, týden, měsíc nebo vlastní období. Pak je zavřeno; minihrou si přidáš pár minut (nejvýš 15 najednou), kolikrát chceš. |
| **Blok** | Web je zavřený úplně. |

Navíc:
- **Soustředění na čas** a **plány** dočasně přepnou vybrané seznamy na Blok. **Hluboké soustředění** nejde ukončit, dát pauzu ani nic měnit.
- Když vyprší čas, na který tě Hraz pustil, brána („Čas vypršel“) se položí přes otevřenou stránku a pozastaví video; stránka se nenačítá znovu. Kde to stránka nedovolí, karta se vrátí na bránu.
- **Úvodní průvodce**: vybereš, které funkce chceš (6 možností), weby a stupně. Co nepoužíváš, se schová.
- **Okno v liště**: soustředění, hráz a dnešní čísla.
- **Nastavení**: sekce v barevných rámečcích s rozcestníkem nahoře. Základ je hned vidět, jemnější volby jsou pod Pokročilé: délka nádechu, vlastní připomínka na stránce zastavení místo citátu, vypnutí citátů a oznámení, delší prodloužení limitu, libovolná délka soustředění, pauzy, klidnější animace, skrytí hráze nebo dneška v okně v liště.
- **Statistiky**: čas na rozptylujících webech vs. soustředění, počet odolání, limity podle seznamů.
- **Stavba hráze (volitelné)**: odměna podle obtížnosti: kláda za každou minutu soustředění (v hlubokém dvě), bonus za dokončení, který roste s délkou (do 30 min pětina minut, s každým zdvojnásobením délky +¼ klády za minutu, v hlubokém +0,35 a celé dvojnásob; strop 24 h: např. 30 min +6, 3 h +152, 24 h hluboké +6 206); mimo soustředění klidný čas v prohlížeči bez rozptylujících webů podle nejpřísnějšího stupně (blok ½, limit ⅓, nádech ¼, připomenutí ⅕ klády za minutu, max. 4 hodiny denně); celý den udržený blok +40 a limit +20 (nejvýš 2 seznamy, jen když byl člověk aspoň 30 min u počítače a pravidlo během dne nezmírnil); +3 klády za každé zavření na bráně (max. 10× denně). V Stavbě jde hráz postavit znovu (jen vzhled), v Nastavení → Data vynulovat celý postup. Hráz je z klád naskládaných do vazby jako hranice dřeva (z boku jsou vidět jejich čela). Každá kláda je z některého odemčeného dřeva a v Stavbě si vybereš, ze kterých stavět. S dalšími stupni přibudou kůly, lávka a zábradlí; vlajky, světla, zvířata, rostliny a obloha jsou odemykatelné dekorace. Nové klády do ní padají, když přibudou.
- **Soukromí**: všechno zůstává v prohlížeči, nic se nikam neposílá.

## Instalace
- **Chrome / Brave / Edge / Opera / Vivaldi:** [Chrome Web Store](https://chromewebstore.google.com/detail/hraz-%E2%80%93-stop-distractions/ecfenpapkglicbopdddokilmnchmidjc)
- **Firefox:** [Firefox Add-ons](https://addons.mozilla.org/firefox/addon/hraz-stop-distractions/)

## Jak si to vyzkoušet hned (bez obchodu)
1. Spusť `node build.mjs` (nebo použij hotové zipy ve složce `dist/`).
2. **Chrome / Edge / Brave:** otevři `chrome://extensions`, zapni *Režim pro vývojáře*, klikni na *Načíst rozbalené* a vyber složku `dist/chrome`. Ze zipu ji nejdřív rozbal.
3. **Firefox:** otevři `about:debugging#/runtime/this-firefox`, klikni na *Načíst dočasný doplněk…* a vyber `dist/firefox/manifest.json`. Doplněk vydrží jen do restartu prohlížeče. Natrvalo ho nainstaluješ přes AMO (viz níže).

## Zveřejnění
- **Chrome Web Store:** jednorázový poplatek 5 USD za vývojářský účet. Nahraješ `hraz-chrome-x.y.z.zip`. Při kontrole Google zdůvodníš oprávnění `<all_urls>` a `tabs` (potřebné k blokování stránek).
- **Firefox Add-ons (AMO):** zdarma. Na addons.mozilla.org nahraješ `hraz-firefox-x.y.z.zip`.
- **Microsoft Edge Add-ons:** zdarma, použije se stejný zip jako pro Chrome.
- **Obrázky do obchodů:** `store/en/` a `store/cs/`, vždy 6 screenshotů 1280×800 (Chrome jich bere nejvýš 5) a propagační dlaždice `promo-440x280.png`.
- **Zásady soukromí** (obchody chtějí odkaz): https://hraz.hrot.org/privacy.html
- **Texty do obchodů:** `store/LISTING.md`, poznámky k verzi `store/CHANGES-1.0.4.md`. Obrázky se dělají skripty v `store/tools/` (viz `tests/README.md`).

## Adresa
Stránka, ukázka a zásady běží na **https://hraz.hrot.org/** (GitHub Pages z tohohle repozitáře, záznam CNAME `hraz` → `qrust44.github.io` u Porkbunu). Do 9. 12. 2026 byly na hrot.org/hraz/. Tam zůstala přesměrování na každou stránku (`/`, `privacy.html`, `demo/`, `demo/site.html`), takže odkazy v už odeslaných balíčcích a v obchodech dál fungují. Od verze 1.0.4 má novou adresu i samotné rozšíření (`homepage_url`, obrázek a odkaz ze „Sdílet“). Zdrojáky: https://github.com/qrust44/hraz.

## Úpravy
- Podpora (Buy Me a Coffee, Liberapay, Bitcoin, Lightning, Monero): `APP.SUPPORT` v `src/shared.js`.
- Písma (licence OFL, soubory v `src/fonts/`): **Titan One** na nadpisy. Ten se za běhu převádí do pixel artu (`src/pixel.js`), včetně všech českých znaků. **Pixelify Sans** na běžný text.
- Ikony: `python3 make-logo.py src` (potřebuje Pillow). Všude stejné H ze dvou klád a příčky, kreslené na mřížce 16×16: do lišty (`toolbar16/32/48`) i do obchodů (`icon48`, `icon128` = 96 px kresby + 16 px okraj).
- Verze: `version` v `manifest.base.json`.
- Testy: `node tests/run.cjs` (Playwright, sestaví rozšíření a projde rozšíření, web i ukázku). Popis v `tests/README.md`.

## Licence
Vlastní kód, texty a obrázky: [MIT](LICENSE), © Hrot. Cizí části mají dál svou licenci:
- písma v `src/fonts/` a `demo/app/fonts/`: SIL OFL
