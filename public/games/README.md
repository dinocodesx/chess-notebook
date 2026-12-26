# Chess Notebook Classic & Modern GM / World Champion Games (1844–2026)

A curated, engine-validated collection of **541 classic and modern chess games** played by Grandmasters, International Masters, and World Champions from **1844 through 2026** — formatted for direct import into **Chess Notebook** (`Library packs → Classic Games` or `Settings → Import files`).

Every single move was verified against the embedded `src/lib/chess.js` engine (0 errors, canonical SAN, deduplicated, populated with player names, years, locations, study guidance notes, and country flags where matched).

## Packs

| Pack | File | Games | Description |
| :--- | :--- | :---: | :--- |
| Immortal & Classic Brilliancies | [`immortal-classics.txt`](immortal-classics.txt) | 66 | Historic masterpieces from Morphy, Anderssen, Steinitz, Lasker, Rubinstein, Capablanca, Alekhine, Torre, and modern brilliancies |
| Fischer & Tal Masterpieces | [`fischer-and-tal.txt`](fischer-and-tal.txt) | 116 | Games from Bobby Fischer's *My 60 Memorable Games* and *Life and Games of Mikhail Tal* |
| Garry Kasparov Masterpieces | [`kasparov.txt`](kasparov.txt) | 60 | Top decisive games from Kasparov's career (1985–2001), incl. Karpov, Topalov, Anand, Kramnik, Short, Ivanchuk, Shirov |
| Viswanathan Anand Masterpieces | [`anand.txt`](anand.txt) | 60 | Top decisive games from Anand's career (1991–2025), incl. Kasparov, Karpov, Kramnik, Topalov, Gelfand, Aronian, Carlsen |
| Magnus Carlsen Masterpieces | [`carlsen.txt`](carlsen.txt) | 60 | Top decisive games from Carlsen's career (2013–2026), incl. Anand, Karjakin, Caruana, Nepomniachtchi, Gukesh, Nakamura, Ding |
| World Championship Matches (1927–2008) | [`world-championships.txt`](world-championships.txt) | 68 | Iconic games from the 1927, 1960, 1972, 1985, 2000, and 2008 World Championships |
| World Championship Matches (2010–2026) | [`modern-world-championships.txt`](modern-world-championships.txt) | 46 | Every World Championship match from 2010 through 2026 (Anand–Topalov through Gukesh–Sindarov 2026) |
| Elite Games 2024–2026 (Super-Tournaments) | [`modern-elite-2024-2026.txt`](modern-elite-2024-2026.txt) | 92 | Decisive games from Candidates 2024 & 2026, Norway Chess 2024 & 2025, and Tata Steel Masters 2024–2026 |
| **All Classic & Modern Games (Master Bundle)** | [`all-games.txt`](all-games.txt) | **541** | Complete combined archive (1844–2026) |

## Sources

- Historic archives: `tonymorris/immortalgames`, `ValdemarOrn/Chess`, `brianerdelyi/ChessPGN`, `mainali123/Chess-Dataset`
- Legend archives & 2010–2024 World Championships: `pgnmentor.com` (`Kasparov.zip`, `Anand.zip`, `Carlsen.zip`, `events/`)
- 2025–2026 official broadcasts: **Lichess Broadcasts API** (`FIDE World Chess Championship 2026`, `Norway Chess 2025`, `Tata Steel Chess 2025/2026`, `FIDE Candidates 2026`)
