# EduQuest

[![CI](https://github.com/NikoKulkula/eduquest/actions/workflows/ci.yml/badge.svg)](https://github.com/NikoKulkula/eduquest/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](License)

EduQuest is a study companion that turns a degree into an RPG-style progression. Students connect their official study records, earn experience and levels from completed credits, plan their work in a calendar, track their spending by scanning receipts, and ask a local AI assistant for study advice.

## Screenshots

![EduQuest home page](docs/screenshots/home.png)

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/curriculum.png" alt="Your studies page with graduation progress"><br><b>Your studies</b>: credits, schedule, estimated graduation and the courses still to do</td>
    <td width="50%"><img src="docs/screenshots/character.png" alt="Character page with level, XP and skill trees"><br><b>Character</b>: credits turn into XP, levels and skills</td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/reviews.png" alt="Course reviews page"><br><b>Course reviews</b>: ratings and tips from students who completed the course</td>
    <td><img src="docs/screenshots/electives.png" alt="Find electives tab with filters"><br><b>Find electives</b>: online courses from Opintopolku and mooc.fi, filtered by field and credits</td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/budget.png" alt="Budget tracker with daily spending chart"><br><b>Budget</b>: receipts and daily spending against a goal</td>
    <td><img src="docs/screenshots/calendar.png" alt="Calendar in dark mode"><br><b>Calendar</b> (dark mode): deadlines, exams and notes</td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/assistant.png" alt="AI assistant chat in dark mode"><br><b>AI assistant</b> (dark mode): study questions answered by a local model</td>
    <td><img src="docs/screenshots/finnish.png" alt="Home page in Finnish"><br><b>Suomeksi</b>: the whole interface in Finnish and English</td>
  </tr>
</table>

The student data in the screenshots is made up; the electives are real public courses from Opintopolku and mooc.fi.

## Features

| Feature | Status | Description |
|---|---|---|
| Accounts | Done | Registration and login with JWT authentication, rate limiting and input validation |
| Study records | Done | Completed courses are imported from the Finnish national register (Koski / Opintopolku) using the student's own share link |
| Character progression | Done | Credits earn experience, levels, titles and achievements |
| Calendar | Done | Personal tasks and notes (deadlines, exams, assignments) stored per user; entries can be edited, moved and deleted |
| Budget tracker | Done | Receipts with line items, a daily spending chart, a personal daily goal and receipt scanning from a photo |
| AI assistant | Done | Study questions answered by a local language model (Ollama, Gemma 3 4B on the GPU) through the API, with a topic check that keeps it on EduQuest. It suggests adding, moving and deleting calendar entries; nothing changes until the student confirms |
| Find electives | Done | Online, distance and self-paced university courses from Opintopolku's open data and mooc.fi, filtered by field of study (remembered per browser), credits and teaching method, with a "quick credits" order and EduQuest students' ratings where they exist |
| Graduation progress | Done | Credits compared to the degree total, whether the student is on schedule, an estimated graduation date at their pace, the curriculum courses still to do and the elective credits left. Students whose class isn't in EduQuest enter their degree size and start themselves |
| Finnish and English | Done | The whole interface in both languages; the first visit follows the browser's language and the choice is remembered. A missing translation fails the TypeScript check |
| Curriculum map | Done | Shows a class's courses by period with student ratings on each course. A student imports their class's curriculum by uploading the study guide page they saved in their browser (Profile page); until then the map shows their own completed courses by semester (see [Data sources](#data-sources)) |
| Skill tree | Partial | Skills unlock from the total credits only; linking skills to specific courses is planned |
| Course reviews | Done | Students rate the difficulty and workload of courses they have completed (verified from Koski) and leave anonymous tips. A Reviews page lists every reviewed course with search and sorting, plus the student's own courses waiting for a review; tips can be reported and are hidden after three reports |

## Technical highlights

### Receipt scanning

A photo of a receipt is turned into an editable draft in about one second on a regular laptop:

1. **Tesseract OCR** (Finnish and English) reads the text after greyscale, contrast and sharpening.
2. **Rule-based parsing** extracts the store, address, date, time, products, weighed and multi-buy items, the total and the payment method.
3. **Categorisation** uses keyword rules first and asks the language model only about products no rule recognises. A JSON schema with one required key per product guarantees one answer per item.
4. The user reviews the draft next to the photo. A warning appears if the lines don't add up to the printed total.

### Security and privacy

- JWT authentication; users can only read and change their own data (other users' records return 404, so ids are not revealed)
- Browsers may call the API only from the app's own address (CORS, set with `CORS_ORIGINS` in `.env`); the login token travels in a header, never in a cookie
- Rate limiting for login, registration, the AI assistant and receipt scanning
- Database errors are mapped to safe messages; internals never reach the client
- Receipt photos are re-encoded as JPEG, which removes EXIF metadata such as the phone's GPS location
- Koski share links and course details are kept out of the logs and out of error messages
- Course reviews are anonymous: other students never receive a reviewer's name or id, only their own review is flagged as theirs
- Uploaded images are size-checked, format-checked and protected against decompression bombs; stored files are addressed by random ids only

### Data handling

- Money is stored as `NUMERIC(10,2)` and travels as a string from PostgreSQL through Python `Decimal` to the browser, so no floating point rounding errors occur
- A receipt and its line items are written in one transaction
- Dates are handled as local calendar days to avoid time zone shifts

### Testing

The backend has 220 test functions (358 test cases) covering the API, authorisation, CORS, validation, rate limits, safe error messages, course reviews and their moderation, the Opintopolku and mooc.fi course lists, their caching and request limits, graduation progress, the curriculum page import, the database migration runner, the AI assistant's topic check and calendar suggestions, the receipt parser and image handling. The database, Ollama and the Koski API are replaced with fakes, so the tests run without Docker.

The frontend has 35 unit tests (Vitest and React Testing Library) covering the assistant's add, move and delete confirmations, translations and number formats, API error messages in Finnish, the date, credit and money helpers, the graduation progress panel and the curriculum import.

GitHub Actions runs both test suites, ESLint and the production build on every pull request and every push to main.

### AI assistant evaluation

`evals/assistant_eval.py` runs 18 questions and conversations against the real assistant and checks the properties of each answer: whether it was answered or refused, its language, what it mentions (such as YTHS for a stressed student) and what it must not contain (such as invented courses). The cases cover the student's own data, app help, career questions, essays, code, trivia, prompt injection, wellbeing and follow-up replies like "kyllä". The model choice is based on this set: Gemma 3 4B passes 18/18, while llama3.2, qwen2.5 3B and gemma2 2B failed on Finnish or on staying in scope.

## Architecture

```mermaid
flowchart LR
    Browser["Browser<br/>React + TypeScript"] -->|HTTP| Nginx["nginx<br/>static frontend"]
    Browser -->|"REST + JWT"| API["FastAPI"]
    API --> DB[("PostgreSQL")]
    API --> Ollama["Ollama<br/>Gemma 3 4B"]
    API --> Tesseract["Tesseract OCR"]
    API --> Images[("Receipt photos<br/>Docker volume")]
    API -->|share link| Koski["Koski / Opintopolku API"]
    API -->|"open data, cached"| Konfo["Opintopolku course offering API"]
    API -->|"daily, cached"| Mooc["mooc.fi course list"]
```

The Ollama container is only reachable inside the Docker network, and the browser never talks to Ollama directly. In `host` mode, the API uses the Ollama installed on the PC instead, which by default listens on that PC only.

### Tech stack

| Area | Technologies |
|---|---|
| Frontend | React 18, TypeScript, Vite, Tailwind CSS, Zustand, Recharts, React Flow |
| Backend | Python 3.12, FastAPI, asyncpg, Pydantic, PyJWT, bcrypt |
| Data | PostgreSQL 13 |
| AI and OCR | Ollama (Gemma 3 4B), Tesseract, Pillow |
| Infrastructure | Docker, Docker Compose, nginx, GitHub Actions |
| Testing | pytest, Vitest, React Testing Library, ESLint, TypeScript compiler |

## Getting started

### Requirements

- [Docker Desktop](https://www.docker.com/products/docker-desktop/) (or Docker Engine with Compose)
- Git, and a Bash shell for the setup script (Git Bash on Windows)

The first setup downloads the Gemma 3 4B model, about 3.4 GB. `setup.sh` picks where Ollama runs, in this order:

| Mode | When | Compose file |
|---|---|---|
| `host` | [Ollama](https://ollama.com/download) is installed and running on the PC, with Docker Desktop (Windows or Mac). Ollama then uses any GPU it supports, including **AMD**, Intel and Apple, which Docker Desktop cannot pass to containers. The script downloads the model into it. | `docker-compose.host-ollama.yml` |
| `nvidia` | Docker can use an NVIDIA GPU (Docker Desktop with WSL2 and an NVIDIA driver, or Linux with the NVIDIA Container Toolkit) | `docker-compose.gpu.yml` |
| `amd` | Linux with an AMD GPU and ROCm (`/dev/kfd`). RX 6000/7000 cards that ROCm doesn't list need `HSA_OVERRIDE_GFX_VERSION` in `.env` (`10.3.0` or `11.0.0`). | `docker-compose.amd.yml` |
| `cpu` | Anything else. It works, but answers are slower. | none |

**AMD GPU on Windows:** install Ollama for Windows, start it, and run `sh setup.sh` again. Force a mode with, for example, `OLLAMA_GPU=cpu sh setup.sh`. In `host` mode, Ollama on the PC has to be running whenever you use the assistant; by default it starts when you log in. Without the script, add the files by hand:

```bash
docker compose -f docker-compose.yml -f docker-compose.gpu.yml up -d
```

### Installation

```bash
git clone https://github.com/NikoKulkula/eduquest.git
cd eduquest
cp .env.example .env
```

Edit `.env` and set at least `POSTGRES_PASSWORD` and `JWT_SECRET`. A suitable secret can be generated with:

```bash
python -c "import secrets; print(secrets.token_hex(32))"
```

Then build and start everything:

```bash
sh setup.sh
```

The script starts the containers, waits for them to be ready and loads example course data.

| Service | Address |
|---|---|
| Application | http://localhost |
| API documentation (OpenAPI) | http://localhost:8000/docs |

`sh setup.sh --reset` starts over with an empty database. Without `--reset`, existing data is kept.

### Updating an existing database

Nothing to do: new databases get the full schema, and the API applies any missing changes from `src/DB/migrations/` to older databases when it starts. See [src/DB/README.md](src/DB/README.md#migrations) for how it works and how to add a migration.

## Development

**Texts in the interface** are never written straight into components. Add the English text to the right file in `src/i18n/messages/` (`en`) and the Finnish one next to it (`fi`), then use it with `const { t } = useT()` and `t('area.key')`. A key that is missing from either language fails `npx tsc`. Error messages from the API are translated through `src/i18n/messages/errors.ts`: when the API gets a new user-facing message, add it there too.

**Database changes** go into `courseplan_schema.sql` and a new numbered file in `src/DB/migrations/`; the API applies it when it starts. See [src/DB/README.md](src/DB/README.md#adding-a-migration).

Backend tests (no Docker needed):

```bash
python -m venv .venv
source .venv/Scripts/activate   # Linux and macOS: source .venv/bin/activate
pip install -r config/test-requirements.txt
python -m pytest
```

Frontend checks:

```bash
npm ci
npm run lint
npm test          # Vitest; npm run test:watch reruns on changes
npm run build
```

AI assistant evaluation (needs the running stack; set `AI_RATE_LIMIT=200` in `.env` so the run isn't rate limited):

```bash
python evals/assistant_eval.py             # pass/fail per case and a summary
python evals/assistant_eval.py --verbose   # also print every answer
```

See [evals/README.md](evals/README.md) for how the cases work and how to add one.

## Project structure

```
eduquest/
├── src/
│   ├── API/              FastAPI app, auth, rate limiting, calendar, budget, review, electives and progress routes
│   ├── modules/          Database access and migrations, Koski import, reviews, progress, receipt OCR, course lists
│   ├── DB/               Schema, migrations, connection and seed data (see its README)
│   ├── webscrapers/      Course data scripts (see its README)
│   ├── components/       React components by feature
│   ├── pages/            Page-level React components
│   ├── services/         API clients
│   ├── i18n/             Finnish and English texts, one file per area in messages/
│   └── store/            Zustand stores
├── tests/                pytest suites for the API and modules
├── evals/                AI assistant evaluation (see its README)
├── ollama/               Ollama image with the model pulled at build time
├── config/               Python requirements
├── docs/screenshots/     Screenshots used in this README
├── docker-compose.yml    Services; *.gpu.yml, *.amd.yml and *.host-ollama.yml pick where Ollama runs
└── setup.sh
```

## Data sources

- **Study records** come from the Koski API through a share link the student creates and adds to their profile.
- **Electives** come from Opintopolku's open external course offering API, which OPH allows third-party services to use. The server fetches the online, distance and self-paced course lists, tags each course with its field of education, caches the lists for six hours and serves searches from the cache, so students' searches don't each reach Opintopolku.
- **mooc.fi courses** come from the public GraphQL API behind mooc.fi's own course page (University of Helsinki). It is not documented for other services, so EduQuest asks only for public catalogue fields, once a day, and links every course back to mooc.fi.
- **Being a good neighbour:** both course lists are saved to a Docker volume, so restarting the API doesn't fetch them again; after a failed fetch nothing is retried for 15 minutes; and requests during a refresh are spaced out. In normal use that is about 40 requests to Opintopolku every six hours and one request to mooc.fi a day, however many students search.
- **Course plans** come from `src/DB/seed_courseplans.json` and from students: a student saves their class's curriculum page from the KAMK study guide in their own browser and uploads it on the Profile page. EduQuest doesn't fetch the study guide itself, because it shows a browser check to automated clients; course data is only collected automatically from sources that allow it.

## Roadmap

### Next

| Area | Plan | Why |
|---|---|---|
| Skill tree ([#39](https://github.com/NikoKulkula/eduquest/issues/39)) | Completed courses level up the skills they teach (a database course raises SQL) | Skills now unlock from total credits only, so they say little about what the student actually knows |
| AI assistant ([#40](https://github.com/NikoKulkula/eduquest/issues/40)) | Recommend electives from the Find electives list and course reviews that match the student's interests | Students ask what to take next; the assistant can only point them to the study guide today |
| AI assistant ([#41](https://github.com/NikoKulkula/eduquest/issues/41)) | Remember what the student asks it to ("remember that I study in the evenings") across sessions | The model forgets everything when the tab closes |
| Testing ([#43](https://github.com/NikoKulkula/eduquest/issues/43)) | End-to-end tests in a real browser (Playwright): log in, add and move a calendar entry, import a curriculum | Unit tests don't catch a broken page or a frontend and API that disagree |

### Later

| Area | Plan |
|---|---|
| Deployment | A public demo with example data, so the app can be tried without Docker |
| Budget | Spending by category and store, and price history per product from scanned receipts |
| AI assistant | Course descriptions from the curriculum, so it can tell what a course is about |
| Reviews | An achievement for reviewing courses, to get more reviews written |

## Credits

Original group project (KAMK, 2024): Arttu-Jussi Kilponen, Alexi Tikkala, Niko Kulkula, Niilo Räikkönen and Pentti Karppinen.

## License

Released under the [MIT License](License).
