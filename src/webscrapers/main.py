import asyncio
from .courseplanScraper import exec_scraping, get_info
from modules.populate_db import populate_courseplans, populate_details

async def populate_initial_data():
    """
    Populates the initial course and class data into the database.
    This should be run during system setup.
    """
    # Scrape general course data
    exec_scraping()
    await populate_courseplans()
    
    # Get and populate course details
    get_info()
    await populate_details()

def main():
    """
    Main method for data scraping.
    """
    asyncio.run(populate_initial_data())

if __name__ == "__main__":
    main()