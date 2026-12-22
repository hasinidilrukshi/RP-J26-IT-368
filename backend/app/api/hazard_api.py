from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import Optional, List
from motor.motor_asyncio import AsyncIOMotorClient
import datetime
import math

router = APIRouter()

MONGO_URI = "mongodb+srv://ceylonpath:CeylonPath2026%23@cluster0.fxyrh.mongodb.net/ceylonpath?retryWrites=true&w=majority"
client = AsyncIOMotorClient(MONGO_URI)
db = client.ceylonpath
threats_collection = db.threats

class ThreatReport(BaseModel):
    title: str
    type: str
    severity: str
    description: str
    address: str
    lat: Optional[float] = 6.9271 # default colombo
    lng: Optional[float] = 79.8612
    user_name: Optional[str] = "Anonymous"
    user_email: Optional[str] = ""

def calculate_distance(lat1, lon1, lat2, lon2):
    R = 6371.0 # Radius of Earth in kilometers
    dlat = math.radians(lat2 - lat1)
    dlon = math.radians(lon2 - lon1)
    a = math.sin(dlat / 2)**2 + math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) * math.sin(dlon / 2)**2
    c = 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))
    return R * c # Distance in km

def serialize_doc(doc):
    doc["id"] = str(doc["_id"])
    del doc["_id"]
    for key, value in list(doc.items()):
        if isinstance(value, datetime.datetime):
            doc[key] = value.isoformat()
        elif hasattr(value, '__str__') and not isinstance(value, (str, int, float, bool, list, dict, type(None))):
            doc[key] = str(value)
    return doc

@router.get("/threats")
async def get_threats(all: Optional[bool] = False):
    try:
        threats = []
        # Return only active threats for mobile unless all=True is requested
        query = {} if all else {"status": "active"}
        cursor = threats_collection.find(query).sort("_id", -1) # newest first
        async for document in cursor:
            threats.append(serialize_doc(document))
        return threats
    except Exception as e:
        print(f"MongoDB Threats Error: {e}")
        return []

@router.get("/hazards")
async def get_hazards(all: Optional[bool] = False):
    return await get_threats(all=all)

@router.post("/threats")
async def report_threat(report: ThreatReport):
    try:
        # 1. Search for existing threats of same type within 1.0 km
        cursor = threats_collection.find({"type": report.type.lower()})
        matching_threat = None

        async for doc in cursor:
            doc_lat = 0.0
            doc_lng = 0.0
            if doc.get("location") and doc["location"].get("coordinates"):
                coords = doc["location"]["coordinates"]
                doc_lng, doc_lat = coords[0], coords[1]
            elif doc.get("lat") and doc.get("lng"):
                doc_lat, doc_lng = doc["lat"], doc["lng"]

            if doc_lat != 0.0 and doc_lng != 0.0:
                dist = calculate_distance(report.lat, report.lng, doc_lat, doc_lng)
                if dist <= 1.0: # Within 1km radius
                    matching_threat = doc
                    break

        if matching_threat:
            # 2. Existing threat cluster found!
            reporters = matching_threat.get("reporters", [])
            if report.user_name and report.user_name not in reporters:
                reporters.append(report.user_name)

            report_count = len(reporters)
            new_status = matching_threat.get("status", "pending")

            # AUTO-APPROVE ALGORITHM: If 3 or more unique users report the same threat, auto-verify!
            if report_count >= 3:
                new_status = "active"

            await threats_collection.update_one(
                {"_id": matching_threat["_id"]},
                {"$set": {
                    "reportCount": report_count,
                    "reporters": reporters,
                    "status": new_status,
                    "updatedAt": datetime.datetime.now()
                }}
            )
            return {
                "status": new_status,
                "message": f"Report verified. Total community reports: {report_count}/3",
                "reportCount": report_count,
                "auto_approved": new_status == "active"
            }

        else:
            # 3. Create brand new pending threat requiring review or 3 community reports
            new_doc = {
                "title": report.title,
                "type": report.type.lower(),
                "severity": report.severity.lower(),
                "description": report.description,
                "address": report.address,
                "location": {
                    "type": "Point",
                    "coordinates": [report.lng, report.lat]
                },
                "radius": 1000,
                "status": "pending", # Requires Admin approval OR 3 community reports
                "reportCount": 1,
                "reporters": [report.user_name],
                "reportedBy": report.user_name,
                "createdAt": datetime.datetime.now(),
                "updatedAt": datetime.datetime.now()
            }
            res = await threats_collection.insert_one(new_doc)
            return {
                "status": "pending",
                "message": "Threat submitted for verification. It will automatically go live when 3 community members report it!",
                "reportCount": 1,
                "auto_approved": False,
                "id": str(res.inserted_id)
            }
    except Exception as e:
        print(f"Error reporting threat: {e}")
        raise HTTPException(status_code=500, detail=str(e))
