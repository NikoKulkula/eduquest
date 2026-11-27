import json
from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.chrome.service import Service
from webdriver_manager.chrome import ChromeDriverManager
from time import sleep

# Asetetaan WebDriver (tässä esimerkissä käytämme Chromea)
driver = webdriver.Chrome(service=Service(ChromeDriverManager().install()))

# Määritellään perus URL ja aloitussivu
base_url = "https://ella.eduplan.fi/kamk/realizations/koko-koulutustarjonta/64a28fa14d8000001d924fc2?page="
start_page = 1
end_page = 21  # Käydään sivut 1–21 läpi

# Lista tallennettavista kursseista
courses_data = []

# Käydään sivuja läpi 1–21
for page_number in range(start_page, end_page + 1):
    print(f"Haetaan sivu {page_number}...")
    
    # Avaa nykyinen sivu
    driver.get(f"{base_url}{page_number}")
    
    # Odotetaan, että sivu on ladattu (lisää tarvittaessa viive)
    driver.implicitly_wait(10)
    
    # Etsitään kaikki kurssin nimet
    course_names = driver.find_elements(By.CSS_SELECTOR, 'div.mb-0.text-break.card-title.h5')
    
    # Etsitään kaikki kurssit, jotka sisältävät kurssin tiedot
    course_elements = driver.find_elements(By.CSS_SELECTOR, 'dl')

    # Tarkistetaan, että kurssin nimet ja elementit ovat ladattuja oikein
    if len(course_names) == 0 or len(course_elements) == 0:
        print(f"Ei löytynyt kursseja sivulta {page_number}. Lopetetaan.")
        break

    # Käydään läpi kaikki kurssit ja haetaan kurssin nimi, koodi, opintopisteet ja aikaväli
    for i in range(len(course_elements)):
        try:
            # Haetaan kurssin nimi
            course_name = course_names[i].text

            # Haetaan kurssin koodi
            course_code = course_elements[i].find_element(By.XPATH, './/dt[text()="Kurssin koodi:"]/following-sibling::dd').text

            # Haetaan opintopisteet
            credits = course_elements[i].find_element(By.XPATH, './/dt[text()="Opintopisteet:"]/following-sibling::dd').text

            # Haetaan kurssin alkamis- ja päättymispäivämäärät
            start_date = course_elements[i].find_element(By.XPATH, './/dt[text()="Alkamisaika:"]/following-sibling::dd').text
            end_date = course_elements[i].find_element(By.XPATH, './/dt[text()="Päättymispäivä:"]/following-sibling::dd').text

            # Haetaan "Tavoite"
            try:
                goal = course_elements[i].find_element(By.XPATH, './/dt[text()="Tavoite:"]/following-sibling::dd').text
            except Exception:
                goal = "Tietoa ei saatavilla"

            # Haetaan "Sisältö"
            try:
                content = course_elements[i].find_element(By.XPATH, './/dt[text()="Sisältö:"]/following-sibling::dd').text
            except Exception:
                content = "Tietoa ei saatavilla"

            # Lisätään tiedot sanakirjaan
            course_data = {
                "course_name": course_name,
                "course_code": course_code,
                "credits": credits,
                "start_date": start_date,
                "end_date": end_date,
                "goal": goal,
                "content": content
            }
            courses_data.append(course_data)

        except Exception as e:
            print(f"Virhe kurssin käsittelyssä: {e}")
    
    # Odotetaan hetki ennen seuraavaa sivua
    sleep(3)  # Odotetaan, että sivu latautuu ennen seuraavaa kierrosta

# Tallennetaan kurssit JSON-tiedostoon
with open('kamk_seleniumuusi.json', 'w', encoding='utf-8') as f:
    json.dump(courses_data, f, ensure_ascii=False, indent=4)

# Suljetaan selain
driver.quit()
