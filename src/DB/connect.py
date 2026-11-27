import asyncio
import asyncpg
import os

async def connect_to_db():
    # Database connection parameters
    user = os.getenv('POSTGRES_USER', 'kunt')
    password = os.getenv('POSTGRES_PASSWORD', '6969')
    database = os.getenv('POSTGRES_DB', 'kuntouttavatyaevoima_db')
    host = os.getenv('POSTGRES_HOST', 'db')  # Default to 'db' for Docker
    port = os.getenv('POSTGRES_PORT', '5432')

    # Create a connection to the database
    conn = await asyncpg.connect(user=user, password=password, database=database, host=host, port=port)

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
    # Use environment variables to fetch the database connection parameters
    user = os.getenv('POSTGRES_USER', 'kunt')
    password = os.getenv('POSTGRES_PASSWORD', '6969')
    database = os.getenv('POSTGRES_DB', 'kuntouttavatyaevoima_db')
    host = os.getenv('POSTGRES_HOST', 'db')  # Default to 'db' for Docker
    port = os.getenv('POSTGRES_PORT', '5432')

    # Establish the connection
    conn = await asyncpg.connect(user=user, password=password, database=database, host=host, port=port)
    return conn

# Run the asynchronous function
if __name__ == "__main__":
    #connect = get_connect
    asyncio.run(connect_to_db())
