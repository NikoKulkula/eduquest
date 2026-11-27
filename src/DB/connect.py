import asyncio
import asyncpg
import os

try:
    # Local runs: read .env from the project root. In Docker the variables
    # come from docker-compose (env_file), so python-dotenv is optional.
    from dotenv import load_dotenv
    load_dotenv()
except ImportError:
    pass


def get_db_params() -> dict:
    """Read connection parameters from the environment. No password default."""
    password = os.getenv('POSTGRES_PASSWORD')
    if not password:
        raise RuntimeError(
            "POSTGRES_PASSWORD is not set. Copy .env.example to .env and fill it in."
        )
    return {
        'user': os.getenv('POSTGRES_USER', 'kunt'),
        'password': password,
        'database': os.getenv('POSTGRES_DB', 'kuntouttavatyaevoima_db'),
        'host': os.getenv('POSTGRES_HOST', 'localhost'),  # docker-compose sets 'db'
        'port': os.getenv('POSTGRES_PORT', '5432'),
    }

async def connect_to_db():
    conn = await asyncpg.connect(**get_db_params())

    try:
        # Execute a simple query to check the connection
        result = await conn.fetch('SELECT version()')
        print("Connected to the database. Version:", result[0]['version'])

        # Show all tables in the database
        tables = await conn.fetch('SELECT table_name FROM information_schema.tables WHERE table_schema = \'public\'')
        print("Tables in the database:")
        for table in tables:
            print(table['table_name'])
        
        # Keep the connection open for further queries
        while True:
            query = input("Enter your SQL query (or type 'exit' to close): ")
            if query.lower() == 'exit':
                break
            try:
                # Execute the user-defined query
                result = await conn.fetch(query)
                print("Query result:")
                for row in result:
                    print(row)
            except Exception as e:
                print(f"Error executing query: {e}")

    finally:
        # Close the connection
        await conn.close()
        print("Connection closed.")

async def get_connect():
    conn = await asyncpg.connect(**get_db_params())
    return conn

# Run the asynchronous function
if __name__ == "__main__":
    asyncio.run(connect_to_db())
