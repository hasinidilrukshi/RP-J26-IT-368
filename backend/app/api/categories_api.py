from fastapi import APIRouter
from motor.motor_asyncio import AsyncIOMotorClient

router = APIRouter()

MONGO_URI = "mongodb+srv://ceylonpath:CeylonPath2026%23@cluster0.fxyrh.mongodb.net/ceylonpath?retryWrites=true&w=majority"
client = AsyncIOMotorClient(MONGO_URI)
db = client.ceylonpath
categories_collection = db.categories

@router.get("/categories")
async def get_categories():
    try:
        categories = []
        cursor = categories_collection.find()
        async for doc in cursor:
            doc["id"] = str(doc["_id"])
            del doc["_id"]
            categories.append(doc)

        # Hardcoded fallback if MongoDB collection is completely empty
        if len(categories) == 0:
            return [
                {
                    "title": "Sunny",
                    "subtitle": "Beaches",
                    "color": "0xFFFFE0B2",
                    "image": "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&q=80&w=300"
                },
                {
                    "title": "Cool",
                    "subtitle": "Hill country",
                    "color": "0xFFE0F2F1",
                    "image": "https://tropicalessenceglobal.com/wp-content/uploads/2025/11/Inbound-scaled.jpg"
                },
                {
                    "title": "Historical",
                    "subtitle": "Ancient sites",
                    "color": "0xFFEFEBE9",
                    "image": "https://www.bluelankatours.com/wp-content/uploads/2023/08/Sigiriya-Main.jpg"
                },
                {
                    "title": "Wild",
                    "subtitle": "Wildlife",
                    "color": "0xFFE8F5E9",
                    "image": "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRGo0jIvb3vzLeksjMSRvc_00uCjvTxbGnIhHbpRLHJ4BMEH6UAKDjfn8m9&s"
                },
                {
                    "title": "Culture",
                    "subtitle": "Local traditions",
                    "color": "0xFFFCE4EC",
                    "image": "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcR7qHVA2Kte3ttuw--FQizLZGQ-JByuv68Wb3nYvlEQAZFzOAODZzCuzhSU&s"
                },
                {
                    "title": "Tropical",
                    "subtitle": "Forests & palms",
                    "color": "0xFFE0F7FA",
                    "image": "https://img.freepik.com/free-photo/beautiful-tropical-beach-sea_74190-6612.jpg?semt=ais_hybrid&w=740&q=80"
                }
            ]

        return categories
    except Exception as e:
        print(f"MongoDB Error: {e}")
        return []