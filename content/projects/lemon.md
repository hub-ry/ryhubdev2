---
title: Lemon
author: Ryan
date: 2026-12-20
tags: python, sqlite, ai
cover: /photos/lemon/swipe.jpg
video:
---

Lemon is a clothing classifier and taste profile I built for secondhand listings on Vinted and Depop. It learns what I like from swipes, scores new listings on taste match, silhouette, and price value with Jev 1.16 through OpenRouter, and compares each price with the median of similar listings.

[Try the interactive demo →](https://lemon.ryhub.dev)

The demo is a static snapshot of the real app, with four views:

- **Swipe Deck:** listings ranked by taste score, with an off-pattern wildcard every fifth card. Your swipes are saved in your browser.
- **Outfits:** an Outfit Composer that builds outfits from pieces I liked and scores them on cohesion, palette, price balance, brand variety, and proportions.
- **Taste Profile:** a summary of 966 labeled items (287 liked, 679 disliked), brand preferences, price bands, and sizes.
- **Watchlist:** a scheduled job that follows listings predicted to sell, next to a comparison group, and rechecks whether each one sells.

**Stack:** Python, SQLite, OpenRouter, Jev 1.16

![Outfit Composer](/photos/lemon/outfits.jpg)

![Sell-prediction watchlist](/photos/lemon/watchlist.jpg)
