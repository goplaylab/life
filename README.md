![Life, the app that wants you to close it](docs/cover.png)

# Life

**The app that wants you to close it.** Life gets friends off their phones and out together. Every group has its own activities, from karting to eating out. Somebody taps one and that's the plan. If one chair stays empty, that friend hears it from all of you.

| Chat | Plan | Moments |
| --- | --- | --- |
| ![Chat with the group's plan for today](docs/chat.png) | ![A week with every group in it](docs/plan.png) | ![Photos, stories and videos](docs/moments.png) |
| **Hide and seek** | **Small world** | **Meet people** |
| ![Radar with the border and where everybody was at the last ping](docs/hide-and-seek.png) | ![Guess who your friends' friends are](docs/small-world.png) | ![People who fit your answers](docs/meet.png) |

## What's in it

- **Intro:** name, a username that is yours for good, a drawn face or a photo, and seven questions that decide who you'd click with.
- **Chat:** groups built around what you do together: one thing like karting, or drinks, food and whatever else you add. Buddy asks five quick questions and turns an activity into a plan.
- **Pinned on top:** share an order (10 kg of oranges, everybody takes some), vote, who brings what, a countdown or a note. In Slovenian too, if your phone is.
- **Plan:** your week, your routines, help when three groups want the same Friday, and a shared list of things to do together this year.
- **Moments:** photos, stories and videos for friends only. The feed has an end. Group photos can stay locked until the next morning.
- **Notifications:** only when a friend needs you, if you want them at all.
- **Friends:** people who fit your answers, who is free right now, and a map of who knows who.
- **Something new:** the bot finds things your group has never planned, for this time of year, and lets everybody vote.
- **Quick games:** 16 games for 2 to 4 people around one phone, from karts and tanks to air hockey and four in a row.
- **Play:** hide and seek across the city with GPS, a shrinking border and a ping every few minutes. And spy, secret missions and photo hunt for one phone on the table.
- **Settings:** five colours, day and night, bigger text, sounds, a daily limit, who can find you, download or delete everything.

## Try it

**[Open Life](https://goplaylab.github.io/life/)**, make a profile, then tap your face and **Invite friends**. Whoever scans the code or opens the link becomes your friend. Set a password in Settings, so you can log in on another phone.

This version keeps its data on Firebase. `firestore.rules` decides who may read and change what, and `js/fire.js` is the app's side of it. For a copy of your own, make a Firebase project with Firestore and the sign-in methods Anonymous and Email/Password, publish the rules there, and put your project's config and address in `js/firebase-config.js`.

## Use it with your friends, on your own server

Life comes with its own small server, so one computer at home is enough. There is nothing to install except [Node](https://nodejs.org) 18 or newer.

1. Unpack the zip if you haven't yet, then start `start.bat` on Windows or `start.command` on a Mac. Or open a terminal in this folder and type `node server.mjs`.
2. A window shows a code to scan. Scan it with your phone, on the same Wi-Fi, and make your profile. **The first person in is the owner**, so make that you.
3. In the app, tap your face at the top, then **Invite friends**, and let your friends scan the code there. They make a profile, and you're friends right away.

If Windows asks whether Node may use your network, allow it for private networks. Life runs as long as that window is open.

**To use it away from home,** put a tunnel in front of it. [Tailscale Funnel](https://tailscale.com/docs/use-cases/application-testing/share-local-dev-server-with-internet) gives your computer a fixed `https` address with `tailscale funnel 3000`. Open that address yourself, and the invites use it too. Any host that runs Node works as well: the start command is `npm start`, and the folder in `DATA` has to survive a restart.

Three things only work over `https`: hide and seek with GPS, how far away your free friends are, and notifications. Notifications stay off until you switch them on. Tap your face at the top, then Settings. On an iPhone, put Life on the Home Screen first.

Good to know:

- Everything is in the folder `life-data`, which appears next to this one: profiles, chats, photos. Copy it to make a backup, and never put it on GitHub. For a newer version of Life, replace this folder and keep that one.
- On an iPhone, the app on the Home Screen may ask for a code once. Get one in the browser under **Settings → Use Life on another phone**.
- Nobody gets in without the code. The owner can remove a person under **Settings → Everyone on this Life**, and then the old code stops working.
- The server decides who sees what. But whoever owns the computer could open the files, so tell your friends that.
- On your own Wi-Fi the connection isn't encrypted. At school or in a café, use the `https` address.
- A phone stays logged in at one address. For a new phone or a new address, the owner makes a login code in the same place. If the owner is locked out, start the server again: its window shows a code for you.
- You can change the port, the folder and the space for photos: `PORT=8080`, `DATA=/path/to/folder` and `MAX_GB=20`, written in front of `node server.mjs`. On Windows, type `set PORT=8080` first and then `node server.mjs`.

## Or just show it on GitHub Pages

1. Make a new repository on GitHub and upload everything in this folder.
2. Open **Settings → Pages**. Under "Branch", pick `main` and `/ (root)`, then **Save**.
3. After a minute, GitHub shows your link.

There, everybody has a Life of their own: it all stays on the phone, and two people who open the link do not see each other. Pick **Add to Home Screen**, and it opens like a normal app, also without internet.

## What is a sample

Maja, Luka, Nik, Zala, Tilen, the hangouts and the city map are made up, so you can try everything alone. Switch the sample friends off in Settings. Without your own server, hide and seek is a demo against the computer, and there are no notifications. Buddy follows rules here, only the version on Claude can answer freely.

## How it's built

Plain JavaScript modules, [Preact](https://preactjs.com) and [htm](https://github.com/developit/htm). Every picture is drawn in code.

| File | What it does |
| --- | --- |
| `js/app.js` | The frame, the tabs and starting up |
| `js/store.js` | Saving and loading, usernames, photos |
| `server.mjs` | The server: who may see and change what, live updates, uploads |
| `push.mjs`, `js/notify.js` | Notifications, straight from your server to the phones |
| `js/server.js` | The app's side of that server |
| `js/fire.js`, `js/firebase-config.js`, `firestore.rules` | The same for Firebase, and who may see and change what there |
| `js/map.js` | The friends map |
| `js/clean.js` | Checks everything that comes from other people |
| `js/model.js` | Friends, groups, crowns, plans, the week planner |
| `js/data.js` | Questions, types, ideas, sample friends |
| `js/art.js` | Faces, scenes, icons |
| `js/intro.js` | The first steps and the tour |
| `js/chat.js`, `js/buddy.js` | Chat, check-in, Buddy |
| `js/plan.js` | The week, routines, answers |
| `js/kin.js`, `js/bonds.js` | Who people are to each other (123 relations, each with its other half), ranks and badges |
| `js/find.js` | The search on top: every screen, friend and chat |
| `js/menu.js`, `js/prices.js` | What things cost: a prompt for ChatGPT, reading its answer, and how old each price is |
| `js/pins.js` | What's pinned on top of a chat: shared orders, votes, who brings what, countdowns, notes |
| `js/moments.js`, `js/media.js` | Photos, stories, videos, memories |
| `js/friends.js` | Friends, matching, free now, small world |
| `js/play.js` | Games on one phone, and the hide and seek demo |
| `js/seek.js` | Hide and seek with GPS, and how far away free friends are |
| `js/settings.js` | Profile, settings, activity |
| `sw.js` | Makes it work without internet |
| `vendor/` | Preact, htm and the video tool, ready to use. `qr.js` draws the codes to scan. `video.js` is built from `video.src.js` with `npx esbuild vendor/video.src.js --bundle --minify --format=esm --outfile=vendor/video.js`, after `npm i mediabunny` |

## Privacy

Photos and videos are made smaller and lose their location and camera details before they are saved. That happens on the phone. Under 18s and adults are never suggested to each other. Strangers only see a username and a drawn face. In hide and seek, players see where you are at each ping, and it's deleted when the game ends. Nobody is on the friends map until they switch it on themselves, for friends they pick and only for a few hours. When you're free, friends can see how far away you are to about half a kilometre, if you switch that on.

## Thanks to

Preact (MIT), htm (Apache 2.0), [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) (MIT), [Mediabunny](https://github.com/Vanilagy/mediabunny) (MPL 2.0) and the Baloo 2 font (SIL Open Font License). Their licences are in `licences/`.
