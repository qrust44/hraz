# Hraz 1.0.12 – texty a obrázky do obchodů

Všechno v angličtině (obchody mají jen anglický zápis). Ověřeno proti kódu verze 1.0.11 (1.0.12 mění jen kontrast barev) (počty dřev a dekorací, minihry, oprávnění). Obrázky ve `store/en/` a `store/cs/` jsou nafocené z 1.0.11 (`store/tools/`).

## Obrázky (složka `store/en/`)

| Pořadí | Soubor | Co ukazuje |
|---|---|---|
| 1 | `1-breathe.png` | brána: nádech |
| 2 | `2-dam.png` | přehled s hrází (titulek „Build a dam out of focus“) |
| 3 | `3-decide.png` | brána: proč tam jdeš a kolik minut |
| 4 | `4-collection.png` | sbírka dřev: láva, diamant, dvě tajná „?“ (titulek „Collect 24 woods and 48 decorations“) |
| 5 | `5-focus.png` | okno rozšíření se soustředěním |
| 6 | `6-mini-game.png` | minihra po vyčerpání limitu |

- Chrome: malá dlaždice `promo-440x280.png`, velká `marquee-1400x560.png`, ikona `src/icons/icon128.png`.
- Firefox: stačí screenshoty 1–6.

## Chrome Web Store

**Summary** (z manifestu, 130 znaků, mění se jen nahráním zipu):

```
Build a dam against distracting sites: a pause before they open, daily limits, blocking and focus sessions. Free, no subscription.
```

**Description** (čistý text, obchod nevykresluje markdown):

```
Hraz builds a dam between you and the sites that eat your time.

Every time you reach for a distracting site, Hraz steps in. Sometimes it just asks if you really want to go. Sometimes it makes you breathe first. Sometimes the site is simply closed. You choose how strict it is, list by list. And the harder a rule is to keep, the more logs it adds to your pixel dam.

No account. No subscription. No tracking. Everything stays in your browser.

━━━━━━━━━━━━━━━━━━━━
FOUR LEVELS OF PROTECTION
━━━━━━━━━━━━━━━━━━━━

Put distracting sites into lists (social media, video, news, shopping, games, or your own) and give each list a level:

• Nudge – a gentle question before the site opens: do you really want to go there?
• Breathe – a short, calm breathing wave first. It gets a little longer with every visit, so the tenth visit of the day costs more than the first.
• Limit – a time budget per day, week, month or year, or for a custom window like "the last 3 hours" or "the last 7 days". Until it runs out, the site opens freely. You can also cap the number of visits.
• Block – the site is closed completely.

Before you go through, Hraz asks why you are going (reply to a message, find something specific, a short break, or just bored) and how many minutes you want. The overview then shows you what actually pulls you in.

━━━━━━━━━━━━━━━━━━━━
FOCUS SESSIONS
━━━━━━━━━━━━━━━━━━━━

Start a focus session from the toolbar in one click. While it runs, the lists you pick are closed completely, whatever their level. Need a short break? Take one, but only a few. Want no way out? Deep focus has no breaks at all and earns double logs.

Schedules can close your lists automatically, for example every workday morning.

━━━━━━━━━━━━━━━━━━━━
MINI GAMES FOR EXTRA TIME
━━━━━━━━━━━━━━━━━━━━

Hit your limit but really need a few more minutes? Play a 30-second mini game: quick maths, averages, connect the dots, what comes next, memory, odd one out, sorting, backwards or ink colour. Then pick how many extra minutes you want. Each game gets a bit harder during the day, so extra time is always possible but never free.

━━━━━━━━━━━━━━━━━━━━
BUILD YOUR DAM
━━━━━━━━━━━━━━━━━━━━

The harder a rule is to keep, the more logs it earns:
• Deep focus: two logs a minute, plus a double bonus when you finish that grows with longer sessions.
• Normal focus: one log a minute, plus a bonus when you finish that grows with longer sessions.
• A block kept all day: 40 logs. A limit kept all day: 20 logs (for up to two lists).
• Calm time: every minute in the browser away from your lists earns part of a log, more for stricter levels (block ½, limit ⅓, breathe ¼, nudge ⅕; up to 4 hours a day).
• Closing a distracting site instead of opening it: 3 logs (up to 10 times a day).

The logs stack into a pixel-art dam that grows through seven stages, from a single log to a full waterworks. Distracting icons float in the water and pile up against your dam once it is big enough to hold them back.

Unlock 24 kinds of wood, from willow and oak to lava and diamond, plus a few secret ones that stay unknown until you reach them, and choose which ones your dam is built from. Collect 48 decorations: scenes that repaint the sky and the water (dawn, winter night, sunset, lagoon, blood moon), flags, lanterns, ducks, frogs, owls, foxes, reeds, lilies, clouds, fireflies, northern lights, comets and more. Earn achievements in four tiers, each with a log reward. If you like, share a picture of your dam or a new wood, decoration or medal with friends.

Want a fresh start? Build the dam again from the first log and keep everything you have collected, or reset all progress in the settings.

Don't like games? Turn the dam off and Hraz becomes a plain, quiet blocker.

━━━━━━━━━━━━━━━━━━━━
CLEAR OVERVIEW
━━━━━━━━━━━━━━━━━━━━

See your daily focus, time spent on each list, visits, how often you resisted, your streak against a daily goal, and why you keep opening the sites you open.

━━━━━━━━━━━━━━━━━━━━
PRIVATE BY DESIGN
━━━━━━━━━━━━━━━━━━━━

Hraz collects no data. There is no account, no server, no analytics and no ads. Your lists, settings and statistics are stored only in your browser and never leave it.

Why the permissions?
• Read and change data on all websites, declarativeNetRequest – to recognise a distracting site and show the pause page instead.
• Tabs – to tell which site the current tab is on.
• Scripting – when your time on a site runs out, to lay the Hraz screen over the open page instead of reloading it, so a video can carry on where it stopped.
• Storage – to save your settings and statistics locally.
• Alarms and idle – to count focus time, calm time and limits only while you are active.
• Notifications – to tell you when a focus session ends.

Privacy policy: https://hraz.hrot.org/privacy.html
Try the demo: https://hraz.hrot.org/demo/

━━━━━━━━━━━━━━━━━━━━
FREE, FOREVER
━━━━━━━━━━━━━━━━━━━━

Hraz is free, with no premium tier and no locked features. If it helps you, you can support it through Buy Me a Coffee, Liberapay or crypto. You'll find the links in the settings.

Made by Hrot and Claude. Available in English and Czech.
```

## Firefox Add-ons (AMO)

**Summary** (max. 250 znaků):

```
Build a dam against distracting sites. Before one opens, Hraz asks, makes you breathe, keeps your limits or closes it. The harder a rule is to keep, the more logs it adds to your pixel dam. Free, private, no account.
```

**Description** (AMO umí jen část markdownu, nadpisy ne, proto tučně):

```
Hraz builds a dam between you and the sites that eat your time. Before a distracting site opens, it asks, makes you breathe, keeps your limits or closes the site. The harder a rule is to keep, the more logs it adds to your pixel dam. Free, private, no account.

**Four levels of protection**

Put distracting sites into lists (social media, video, news, shopping, games, or your own) and give each list a level:

- **Nudge** – a gentle question before the site opens: do you really want to go there?
- **Breathe** – a short, calm breathing wave first. It gets a little longer with every visit, so the tenth visit of the day costs more than the first.
- **Limit** – a time budget per day, week, month or year, or a custom window like "the last 3 hours" or "the last 7 days". Until it runs out, the site opens freely. You can also cap the number of visits.
- **Block** – the site is closed completely.

Before you go through, Hraz asks why you are going and how many minutes you want. The overview then shows you what actually pulls you in.

**Focus sessions**

Start a focus session from the toolbar in one click. While it runs, the lists you pick are closed completely, whatever their level. Need a short break? Take one, but only a few. Want no way out? Deep focus has no breaks and earns double logs. Schedules can close your lists automatically, for example every workday morning.

**Mini games for extra time**

Hit your limit but really need a few more minutes? Play a 30-second mini game (quick maths, memory, what comes next, odd one out, ink colour and more), then pick how many extra minutes you want. Each game gets a bit harder during the day, so extra time is always possible but never free.

**Build your dam**

- Deep focus: two logs a minute, plus a double bonus when you finish that grows with longer sessions
- Normal focus: one log a minute, plus a bonus when you finish that grows with longer sessions
- A block kept all day: 40 logs; a limit kept all day: 20 logs (for up to two lists)
- Calm time away from your lists: part of a log every minute, more for stricter levels (up to 4 hours a day)
- Closing a distracting site instead of opening it: 3 logs (up to 10 times a day)

The logs stack into a pixel-art dam that grows through seven stages, from a single log to a full waterworks. Unlock 24 kinds of wood, from willow and oak to lava and diamond, plus a few secret ones. Collect 48 decorations, from new scenes like dawn, winter night or a blood moon to flags, lanterns, ducks, owls, clouds, northern lights and comets, and earn achievements in four tiers. A Share button makes a picture of your dam or a new unlock for friends, if you want to. You can build the dam again from the first log, or reset all progress in the settings.

Don't like games? Turn the dam off and Hraz becomes a plain, quiet blocker.

**Private by design**

Hraz collects no data. No account, no server, no analytics, no ads. Your lists, settings and statistics are stored only in your browser and never leave it.

**Free, forever**

No premium tier, no locked features. If Hraz helps you, you can support it through Buy Me a Coffee, Liberapay or crypto; you'll find the links in the settings.

Made by Hrot and Claude. Try the demo at https://hraz.hrot.org/demo/
```

## Ostatní pole (beze změny)

- Homepage URL: `https://hraz.hrot.org/`
- Privacy policy: `https://hraz.hrot.org/privacy.html`
- Support URL: `https://hrot.org/contact.html`
