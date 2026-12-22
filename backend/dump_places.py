import asyncio
from motor.motor_asyncio import AsyncIOMotorClient

async def main():
    uri = "mongodb+srv://ceylonpath:CeylonPath2026%23@cluster0.fxyrh.mongodb.net/ceylonpath?retryWrites=true&w=majority"
    client = AsyncIOMotorClient(uri)
    db = client.ceylonpath
    places = await db.places.find().to_list(100)
    for p in places:
        print("----------------------------------------")
        print(f"ID: {p['_id']}")
        print(f"Name: {p.get('name')}")
        print(f"Category: {p.get('category')}")
        print(f"Region: {p.get('region')}")
        print(f"ShowOnHome: {p.get('showOnHome')} | IsMonthlyPick: {p.get('isMonthlyPick')} | IsActive: {p.get('isActive')}")
        print(f"Image: {p.get('image')}")

if __name__ == "__main__":
    asyncio.run(main())
