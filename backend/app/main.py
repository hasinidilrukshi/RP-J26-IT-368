from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import socketio
from app.api import route_api, hazard_api, auth_api, picks_api, categories_api

sio = socketio.AsyncServer(async_mode='asgi', cors_allowed_origins='*')

app = FastAPI(title="Travel Buddy API")

# Setup CORS for Flutter app to connect
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/")
def read_root():
    return {"message": "Welcome to Travel Buddy API"}

# Include the APIs
app.include_router(route_api.router, prefix="/api", tags=["Routes"])
app.include_router(hazard_api.router, prefix="/api", tags=["Hazards"])
app.include_router(auth_api.router, prefix="/api/auth", tags=["Auth"])
app.include_router(picks_api.router, prefix="/api", tags=["Picks"])
app.include_router(categories_api.router, prefix="/api", tags=["Categories"])

# Mount Socket.IO app
socket_app = socketio.ASGIApp(sio, app)

