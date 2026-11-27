"""
Dockers version
"""
import asyncpg

async def get_connect():

    # Database connection parameters
    user = 'kunt'
    password = '6969'
    database = 'kuntouttavatyaevoima_db'
    host = 'db' # major change
    port = '5432'
    conn = await asyncpg.connect(user=user, password=password, database=database, host=host, port=port)
    return conn