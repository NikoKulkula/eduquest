from playwright.sync_api import sync_playwright
import json
from time import sleep

# Määritellään perus URL ja aloitus-/lopetussivut
base_url = "https://ella.eduplan.fi/kamk/realizations/koko-koulutustarjonta/64a28fa14d8000001d924fc2?page="
start_page = 1
end_page = 21  # Käydään sivut 1–21 läpi

# Lista tallennettavista kursseista
courses_data = []

# Playwright-selainympäristö
with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)  # Käynnistä selain headless-tilassa
    page = browser.new_page()

    # Käy läpi sivut
    for page_number in range(start_page, end_page + 1):
        print(f"Haetaan sivu {page_number}...")
        try:
            # Lataa sivu
            page.goto(f"{base_url}{page_number}")
            page.wait_for_timeout(3000)  # Odota, että sivu latautuu

            # Etsi kurssit
            course_names = page.query_selector_all('div.mb-0.text-break.card-title.h5')
            course_elements = page.query_selector_all('dl')

            if not course_names or not course_elements:
                print(f"Ei löytynyt kursseja sivulta {page_number}. Lopetetaan.")
                break

            # Käy läpi jokainen kurssi
            for i in range(len(course_elements)):
                try:
                    # Hae kurssin nimi
                    course_name = course_names[i].inner_text().strip()

                    # Hae kurssin tiedot
                    details = course_elements[i]
                    course_code = details.query_selector('dt:text("Kurssin koodi:") + dd').inner_text().strip()
                    credits = details.query_selector('dt:text("Opintopisteet:") + dd').inner_text().strip()
                    start_date = details.query_selector('dt:text("Alkamisaika:") + dd').inner_text().strip()
                    end_date = details.query_selector('dt:text("Päättymispäivä:") + dd').inner_text().strip()

                    # Hae kurssin "Tavoite" ja "Sisältö"
                    goal = details.query_selector('dt:text("Tavoite:") + dd')
                    goal_text = goal.inner_text().strip() if goal else "Tietoa ei saatavilla"

                    content = details.query_selector('dt:text("Sisältö:") + dd')
                    content_text = content.inner_text().strip() if content else "Tietoa ei saatavilla"

                    # Tallenna tiedot
                    course_data = {
                        "course_name": course_name,
                        "course_code": course_code,
                        "credits": credits,
                        "start_date": start_date,
                        "end_date": end_date,
                        "goal": goal_text,
                        "content": content_text,
                    }
                    courses_data.append(course_data)

                except Exception as e:
                    print(f"Virhe kurssin käsittelyssä sivulla {page_number}: {e}")

            sleep(3)

        except Exception as e:
            print(f"Virhe sivua {page_number} käsiteltäessä: {e}")
            break

    # Sulje selain
    browser.close()

# Tallenna JSON-tiedostoon
with open('kamk_playwrightuusi.json', 'w', encoding='utf-8') as f:
    json.dump(courses_data, f, ensure_ascii=False, indent=4)

print("Tietojen kerääminen valmis!")
