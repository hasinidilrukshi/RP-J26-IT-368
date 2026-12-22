import requests

url = "http://127.0.0.1:8000/api/threats"

# User 2
res2 = requests.post(url, json={
    "title": "Heavy Traffic Submergence",
    "type": "road_block",
    "severity": "high",
    "description": "Blocked near Nittambuwa bridge",
    "address": "Nittambuwa",
    "lat": 6.9275, # Within 100 meters
    "lng": 79.8615,
    "user_name": "Anuji Jithmini",
    "user_email": "anuji@gmail.com"
})
print("User 2 Response:", res2.json())

# User 3 - Reaches 3 consensus threshold!
res3 = requests.post(url, json={
    "title": "Heavy Traffic Submergence",
    "type": "road_block",
    "severity": "high",
    "description": "Road flooded and traffic backed up",
    "address": "Nittambuwa",
    "lat": 6.9272, # Within 100 meters
    "lng": 79.8613,
    "user_name": "Kamal Jayaweera",
    "user_email": "kamal@gmail.com"
})
print("User 3 Response (Auto-Approved!):", res3.json())
