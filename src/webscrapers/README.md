# Web scrapers

Scripts for collecting course data. None of them run as part of the app: course plans
come from `src/DB/seed_courseplans.json` (see `populate.sh`), and completed courses are
imported by the API from the student's own Koski share link (`src/modules/course_fetcher.py`).

Course data is only collected from sources that allow automated access.

**Curricula** are imported by students instead: the KAMK study guide shows a browser check to
automated clients, and EduQuest doesn't work around it. A student saves their curriculum page in
their own browser and uploads it on the Profile page; `src/modules/curriculum_import.py` reads it
with the same page structure `courseplanScraper.py` uses, and saves it for the whole class after
checking that the page's code (Tunnus) is the student's own class.

## Scripts

| Script | What it does | Status |
|---|---|---|
| `courseplanScraper.py` | Builds a JSON of every class and its courses (name, periods, credits, link) from the KAMK course guide, opinto-opas.kamk.fi | Blocked: the site now shows a browser check to automated clients |
| `main.py` | Runs `courseplanScraper.py` and saves the result to the database (`./populate.sh --scrape`) | Same as above |
| `kamk_playwrightuusi.py` | Collects KAMK's course offering (realizations) from ella.eduplan.fi with Playwright and saves `kamk_playwrightuusi.json` | Standalone experiment, not used by the app |
| `kamk_seleniumuusi.py` | The same with Selenium | Standalone experiment, not used by the app |
| `suoritetut_kurssit.py` | Asks for a Koski share link and saves the completed courses to a JSON file | Superseded by the import on the Profile page; kept as a command-line example |

The Playwright and Selenium scripts need the optional packages in `config/requirements.txt`.

## Using `suoritetut_kurssit.py`

1. Create a share link in [Oma Opintopolku](https://opintopolku.fi/oma-opintopolku/) for your studies.
2. Run the script and paste the link when asked:

   ```bash
   python src/webscrapers/suoritetut_kurssit.py
   ```

   The link looks like `https://opintopolku.fi/koski/opinnot/<share code>`. Newer links have a
   category before the code, for example `.../opinnot/aktiiviset-ja-paattyneet-opinnot/<share code>`.

A share link gives anyone who has it access to your study records. Don't commit real links
or the JSON files these scripts create, and turn sharing off in Oma Opintopolku when you no
longer need it.

## Tests

`tests/webscraper_tests/` covers the course plan parser and the completed-courses extraction
using saved HTML pages, so the tests don't need network access.
