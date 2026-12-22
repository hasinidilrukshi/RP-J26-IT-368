from fastapi import APIRouter
from typing import List, Optional
from motor.motor_asyncio import AsyncIOMotorClient

router = APIRouter()

MONGO_URI = "mongodb+srv://ceylonpath:CeylonPath2026%23@cluster0.fxyrh.mongodb.net/ceylonpath?retryWrites=true&w=majority"
client = AsyncIOMotorClient(MONGO_URI)
db = client.ceylonpath
places_collection = db.places

@router.get("/picks")
async def get_top_picks(filter_type: Optional[str] = None):
    try:
        query = {"isActive": True}
        if filter_type == "home":
            query["showOnHome"] = True
        elif filter_type == "monthly":
            query["isMonthlyPick"] = True

        picks = []
        cursor = places_collection.find(query).sort("displayOrder", 1)
        async for doc in cursor:
            picks.append({
                "id": str(doc["_id"]),
                "title": doc.get("name", ""),
                "subtitle": doc.get("region", "") or doc.get("tagline", ""),
                "tag": doc.get("category", ""),
                "image": doc.get("image", ""),
                "showOnHome": doc.get("showOnHome", False),
                "isMonthlyPick": doc.get("isMonthlyPick", False),
            })

        return picks
    except Exception as e:
        print(f"MongoDB Places Error: {e}")
        return []
