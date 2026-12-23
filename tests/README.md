# Testy rozšíření Hraz

Prohlížečové testy v Playwrightu (Chromium s nahraným rozšířením a web s ukázkou).

```
node tests/run.cjs              # všechny testy, nejdřív sestaví rozšíření
node tests/run.cjs share demo   # jen vybrané
```

Snímky obrazovky se ukládají do `tests/out/` (není v gitu).

| Test | Co hlídá |
|---|---|
| keys | texty v EN a CS mají stejné klíče |
| extension-flow | průvodce, brána, pauza, šťouchnutí, blok, popup, chyby v konzoli |
| settings | Nastavení: rozcestník sekcí, volby v Pokročilém (připomínka na bráně, citáty, oznámení, klidné animace, okno v liště), rostoucí bonus za soustředění |
| build-page | Stavba: plné řádky po šesti, zamčené kusy za „Zobrazit více“, náhled hráze, který jede s obrazovkou, stará záloha s odstraněnými dekoracemi |
| overlay | překryv stránky po vypršení času (bez znovunačtení), volný limit, prodloužení, vlny dýchání |
| calm, kept, reset | odměny za klidný čas a udržený blok, Postavit hráz znovu a vynulování |
| share | sdílení: obrázky, okno, tlačítka na kartách, mobil |
| sweep, overflow, narrow-320 | žádné přetékání stránek rozšíření v různých šířkách |
| kpi-fit, pixel-text | pixelové texty se vejdou do svých karet na všech stránkách |
| landing, landing-lang, footer | web hrot.org/hraz, přepínání jazyka, patička |
| demo, demo-mobile, playground | webová ukázka a pískoviště hráze |

Obrázky do obchodů se dělají v `store/tools/`:

```
node store/tools/store-cap.cjs en && node store/tools/store-cap.cjs cs
node store/tools/compose.cjs && node store/tools/mq.cjs
```
