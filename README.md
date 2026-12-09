# MandiSetu – Transparent Markets for Farmers

> AI-powered agricultural market intelligence: compare mandi prices, see what you actually **take home**, get plain-language advice from Gemini, and sell together through Farmer Producer Organizations (FPOs).

Built for **PromptWars x HackAegis** (Hack2Skill).

## The problem
Farmers struggle to find the right market, compare prices across locations, find reliable buyers, and judge real returns after costs. Individual farmers also lack the bargaining power and access to bulk-selling that collective participation can give.

## What MandiSetu does
| Feature | How it works |
|---|---|
| Market price intelligence | Shows market, commodity, grade, unit and date for every price |
| Price comparison | Filter by crop and quantity; markets ranked side by side |
| Net realization | Price minus transport, handling and commission, so the closest or highest-priced market is not assumed best |
| Selling recommendations | Gemini turns the ranked data into short advice; rule-based fallback if the API is unavailable |
| Collective selling | FPOs add lots to a shared pool per commodity |
| Buyer connectivity | Verified buyers listed with the order flow |
| Order tracking | Requested → Buyer matched → Pickup scheduled → Paid |
| Multilingual | English, Hindi, Marathi |

## Responsible AI
- Verified market data is clearly labelled and kept separate from estimates and AI suggestions.
- Net take-home values and AI advice are **never presented as guaranteed outcomes**.
- The Gemini prompt restricts the model to the supplied data, caps length, and tells it to ignore instructions embedded in the data.

## Architecture
```
public/        accessible UI (HTML, CSS, vanilla JS, i18n)
server.js      Express API: validation, rate limiting, security headers
lib/logic.js   pure functions: net realization, ranking, validation, pooling
lib/advice.js  Gemini prompt + rule-based fallback
data/          sample price records (swap for Agmarknet / data.gov.in)
test/          unit and API tests (node:test)
```

## API
| Method | Route | Purpose |
|---|---|---|
| GET | `/api/meta` | Crops, origin, buyers |
| GET | `/api/options?commodity=&qty=` | Ranked markets with cost breakdown |
| POST | `/api/advice` | Gemini advice (`lang`: en/hi/mr) |
| POST | `/api/pools` | Add an FPO lot to a pool |
| POST | `/api/orders` | Create a selling request |
| POST | `/api/orders/:id/advance` | Move order to next stage |

## Run locally
```bash
npm install
npm test
GEMINI_API_KEY=your_key npm start   # key is optional
```
Open http://localhost:8080

## Deploy to Google Cloud Run
```bash
gcloud run deploy mandisetu --source . --region asia-south1 \
  --allow-unauthenticated --set-env-vars GEMINI_API_KEY=your_key
```

## Quality
- **Security:** Helmet CSP, rate limiting, 10 KB body limit, whitelist validation, no `innerHTML`, secrets only in environment variables
- **Accessibility:** skip link, labelled controls, table headers, `aria-live` updates, 44 px touch targets, dark mode, keyboard focus styles
- **Testing:** unit tests for cost logic, ranking and validation; API tests for errors, headers and order lifecycle
- **Efficiency:** no database or heavy framework; computations are O(n) over a small dataset

## Limitations and roadmap
- Prices are **sample data**; next step is a live Agmarknet / data.gov.in adapter
- Transport and handling rates are configurable defaults, not live quotes
- Pools and orders are in memory; production would use a database

## License
MIT
