import asyncio
from motor.motor_asyncio import AsyncIOMotorClient

async def main():
    uri = "mongodb+srv://ceylonpath:CeylonPath2026%23@cluster0.fxyrh.mongodb.net/ceylonpath?retryWrites=true&w=majority"
    client = AsyncIOMotorClient(uri)
    db = client.ceylonpath
    collections = await db.list_collection_names()
    print("Collections:", collections)

    for coll_name in collections:
        count = await db[coll_name].count_documents({})
        print(f"\n--- Collection: {coll_name} ({count} docs) ---")
        sample = await db[coll_name].find_one()
        print("Sample doc:", sample)

if __name__ == "__main__":
    asyncio.run(main())
