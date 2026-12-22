from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from motor.motor_asyncio import AsyncIOMotorClient
import bcrypt
import jwt
import datetime

router = APIRouter()

# MongoDB Connection
MONGO_URI = "mongodb+srv://ceylonpath:CeylonPath2026%23@cluster0.fxyrh.mongodb.net/ceylonpath?retryWrites=true&w=majority"
client = AsyncIOMotorClient(MONGO_URI)
db = client.ceylonpath
users_collection = db.users

# JWT Secret
SECRET_KEY = "travelbuddy_super_secret_key"

class UserRegister(BaseModel):
    name: str
    email: str
    password: str

class UserLogin(BaseModel):
    email: str
    password: str

def hash_password(password: str):
    return bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')

def verify_password(plain_password: str, hashed_password: str):
    return bcrypt.checkpw(plain_password.encode('utf-8'), hashed_password.encode('utf-8'))

@router.post("/register")
async def register(user: UserRegister):
    # Check if user exists
    existing_user = await users_collection.find_one({"email": user.email})
    if existing_user:
        raise HTTPException(status_code=400, detail="Email already registered")

    # Hash password and insert
    hashed_pw = hash_password(user.password)
    user_dict = {
        "name": user.name,
        "email": user.email,
        "password": hashed_pw,
        "created_at": datetime.datetime.now()
    }

    result = await users_collection.insert_one(user_dict)
    if result.inserted_id:
        return {"status": "success", "message": "User registered successfully"}

    raise HTTPException(status_code=500, detail="Registration failed")

@router.post("/login")
async def login(user: UserLogin):
    # Find user
    db_user = await users_collection.find_one({"email": user.email})
    if not db_user:
        raise HTTPException(status_code=400, detail="Invalid email or password")

    # Verify password
    if not verify_password(user.password, db_user["password"]):
        raise HTTPException(status_code=400, detail="Invalid email or password")

    # Generate JWT Token
    token = jwt.encode(
        {"sub": str(db_user["_id"]), "name": db_user["name"], "email": db_user["email"], "exp": datetime.datetime.utcnow() + datetime.timedelta(days=7)},
        SECRET_KEY,
        algorithm="HS256"
    )

    return {
        "status": "success",
        "token": token,
        "user": {"name": db_user["name"], "email": db_user["email"]}
    }