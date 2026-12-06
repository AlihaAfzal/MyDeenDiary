import os
import json
import hashlib
import hmac
import secrets
import requests
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
import firebase_admin
from firebase_admin import credentials, auth, firestore
from pydantic import BaseModel, EmailStr, Field
from typing import Optional, Dict, Any
from datetime import datetime, timedelta, timezone

# Load environment variables (.env)
load_dotenv()

# 1. Initialize FastAPI Application
app = FastAPI(title="My Deen Diary API")

# Enable Cross-Origin Resource Sharing (CORS) for all origins (mobile devices, LAN, Render)
origins = ["*"]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# 2. Setup Firebase Admin SDK Connection
# Supports:
# 1) FIREBASE_CREDENTIALS / FIREBASE_KEY_JSON environment variable (JSON string on Render)
# 2) firebase-key.json file (local development or Render Secret File)
firebase_cred_env = os.getenv("FIREBASE_CREDENTIALS") or os.getenv("FIREBASE_KEY_JSON")
if firebase_cred_env:
    try:
        cred_dict = json.loads(firebase_cred_env)
        cred = credentials.Certificate(cred_dict)
    except Exception as e:
        print(f"Warning: Failed to parse FIREBASE_CREDENTIALS environment variable: {e}")
        cred = credentials.Certificate("firebase-key.json") if os.path.exists("firebase-key.json") else None
elif os.path.exists("firebase-key.json"):
    cred = credentials.Certificate("firebase-key.json")
else:
    cred = None

if not firebase_admin._apps:
    if cred:
        firebase_admin.initialize_app(cred)
    else:
        try:
            firebase_admin.initialize_app()
        except Exception as e:
            print(f"Warning: Firebase initialization fallback: {e}")

db = firestore.client() if firebase_admin._apps else None

FIREBASE_WEB_API_KEY = "AIzaSyAkeZpPOordOy9C_mC35i3RmlQOLJaCSFI"
PASSWORD_MIN_LENGTH = 6
PASSWORD_MAX_LENGTH = 128
RESET_CODE_LIFETIME = timedelta(minutes=15)
RESET_CODE_MAX_ATTEMPTS = 5
# ----------------------------------------------------
# DATA SCHEMAS
# ----------------------------------------------------
class UserRegisterSchema(BaseModel):
    email: EmailStr
    password: str = Field(min_length=PASSWORD_MIN_LENGTH, max_length=PASSWORD_MAX_LENGTH)

class ForgotPasswordRequest(BaseModel):
    email: EmailStr

class ResetPasswordRequest(BaseModel):
    email: EmailStr
    otp_code: str
    new_password: str = Field(min_length=PASSWORD_MIN_LENGTH, max_length=PASSWORD_MAX_LENGTH)

class ChangePasswordRequest(BaseModel):
    email: EmailStr
    current_password: str
    new_password: str = Field(min_length=PASSWORD_MIN_LENGTH, max_length=PASSWORD_MAX_LENGTH)

class ProgressTrackerSchema(BaseModel):
    email: EmailStr
    date_str: str  # Format: "YYYY-MM-DD"
    fajr: Optional[bool] = None
    dhuhr: Optional[bool] = None
    asr: Optional[bool] = None
    maghrib: Optional[bool] = None
    isha: Optional[bool] = None
    morning_azkar: Optional[bool] = None
    evening_azkar: Optional[bool] = None
    quran_connect: Optional[bool] = None
    tasbehat_count: Optional[int] = None
    reflection_text: Optional[str] = None

    class Config:
        extra = "allow"

class ProfileUpdateRequest(BaseModel):
    name: str
    email: EmailStr

class QazaSaveSchema(BaseModel):
    email: EmailStr
    fajr: int = 0
    dhuhr: int = 0
    asr: int = 0
    maghrib: int = 0
    isha: int = 0
    witr: int = 0

# ----------------------------------------------------
# 1. ROOT TEST ENDPOINT
# ----------------------------------------------------
@app.get("/")
def read_root():
    return {"message": "Alhamdulillah, My Deen Diary Backend is Live!"}

# ----------------------------------------------------
# 2. SIGN UP ENDPOINT & EMAIL VALIDATION
# ----------------------------------------------------
@app.get("/auth/check-email/{email}")
def check_email_availability(email: str):
    clean_email = email.strip().lower()
    import re
    if not re.match(r"^[^\s@]+@[^\s@]+\.[a-zA-Z]{2,}$", clean_email):
        raise HTTPException(
            status_code=400,
            detail="Invalid email format. Please provide a valid email address."
        )
    
    # 1. Check if user already exists in Firebase Auth
    try:
        existing_user = auth.get_user_by_email(clean_email)
        if existing_user:
            raise HTTPException(
                status_code=400,
                detail="This email is not authorized or already exists. Please verify your email or sign in directly."
            )
    except auth.UserNotFoundError:
        pass
    except HTTPException:
        raise
    except Exception:
        pass

    # 2. Check Firestore users collection
    try:
        doc = db.collection("users").document(clean_email).get()
        if doc.exists:
            raise HTTPException(
                status_code=400,
                detail="This email is not authorized or already exists. Please verify your email or sign in directly."
            )
    except HTTPException:
        raise
    except Exception:
        pass

    return {
        "status": "success",
        "available": True,
        "email": clean_email,
        "message": "Email is valid and available for registration."
    }

@app.post("/signup")
def signup_user(user_data: UserRegisterSchema):
    clean_email = user_data.email.strip().lower()
    import re
    if not re.match(r"^[^\s@]+@[^\s@]+\.[a-zA-Z]{2,}$", clean_email):
        raise HTTPException(
            status_code=400,
            detail="This email is not authorized or already exists. Please verify your email or sign in directly."
        )

    # 1. Check whether email already exists in Firebase Auth
    try:
        existing_auth_user = auth.get_user_by_email(clean_email)
        if existing_auth_user:
            raise HTTPException(
                status_code=400,
                detail="This email is not authorized or already exists. Please verify your email or sign in directly."
            )
    except auth.UserNotFoundError:
        pass
    except HTTPException:
        raise
    except Exception:
        pass

    # 2. Check whether email already exists in Firestore
    try:
        existing_doc = db.collection("users").document(clean_email).get()
        if existing_doc.exists:
            raise HTTPException(
                status_code=400,
                detail="This email is not authorized or already exists. Please verify your email or sign in directly."
            )
    except HTTPException:
        raise
    except Exception:
        pass

    # 3. Create Firebase User
    try:
        new_firebase_user = auth.create_user(
            email=clean_email,
            password=user_data.password
        )
        db.collection("users").document(clean_email).set({
            "name": "Servant of Allah",
            "email": clean_email,
            "created_at": datetime.now(timezone.utc).isoformat()
        })
        return {
            "status": "success", 
            "message": "Account created successfully!",
            "uid": new_firebase_user.uid
        }
    except auth.EmailAlreadyExistsError:
        raise HTTPException(
            status_code=400,
            detail="This email is not authorized or already exists. Please verify your email or sign in directly."
        )
    except Exception as e:
        err_msg = str(e)
        if "EMAIL_EXISTS" in err_msg or "already exists" in err_msg.lower():
            raise HTTPException(
                status_code=400,
                detail="This email is not authorized or already exists. Please verify your email or sign in directly."
            )
        raise HTTPException(status_code=400, detail=str(e))

# ----------------------------------------------------
# 3. SECURE LOGIN WITH PASSWORD VERIFICATION
# ----------------------------------------------------
@app.post("/login")
def login_user(user_data: UserRegisterSchema):
    verify_url = f"https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key={FIREBASE_WEB_API_KEY}"
    payload = {
        "email": user_data.email,
        "password": user_data.password,
        "returnSecureToken": True
    }
    
    response = requests.post(verify_url, json=payload)
    res_data = response.json()
    
    if response.status_code == 200:
        return {
            "status": "success",
            "message": "Login verified successfully!",
            "email": res_data.get("email"),
            "idToken": res_data.get("idToken"),
            "uid": res_data.get("localId")
        }
    else:
        error_msg = res_data.get("error", {}).get("message", "INVALID_CREDENTIALS")
        if "INVALID_PASSWORD" in error_msg or "INVALID_LOGIN_CREDENTIALS" in error_msg:
            raise HTTPException(status_code=401, detail="Incorrect password. Please try again.")
        elif "EMAIL_NOT_FOUND" in error_msg:
            raise HTTPException(status_code=404, detail="No account registered under this email address.")
        else:
            raise HTTPException(status_code=400, detail="Authentication failed. Please verify your credentials.")

# ----------------------------------------------------
# 4. PASSWORD RECOVERY AND CHANGE ENDPOINTS
# ----------------------------------------------------
@app.post("/forgot-password")
def request_password_reset(request_data: ForgotPasswordRequest):
    resend_key = os.getenv("RESEND_API_KEY")
    sender = os.getenv("PASSWORD_RESET_FROM_EMAIL")
    if not resend_key or not sender:
        raise HTTPException(status_code=503, detail="Email password recovery is not configured yet. Please contact support.")

    email = request_data.email.strip().lower()
    try:
        auth.get_user_by_email(email)
    except auth.UserNotFoundError:
        return {"status": "success", "message": "If this account exists, a verification code will arrive by email."}
    except Exception:
        raise HTTPException(status_code=503, detail="Password recovery is unavailable right now. Please try again later.")

    try:
        document = db.collection("otps").document(email)
        previous = document.get()
    except Exception:
        raise HTTPException(status_code=503, detail="Password recovery is unavailable right now. Please try again later.")
    now = datetime.now(timezone.utc)
    if previous.exists:
        sent_at = (previous.to_dict() or {}).get("sent_at")
        if sent_at and now - datetime.fromisoformat(sent_at) < timedelta(seconds=60):
            raise HTTPException(status_code=429, detail="Please wait one minute before requesting another code.")

    code = f"{secrets.randbelow(1000000):06d}"
    salt = secrets.token_hex(16)
    code_hash = hashlib.sha256(f"{email}:{salt}:{code}".encode()).hexdigest()
    try:
        response = requests.post(
            "https://api.resend.com/emails",
            headers={"Authorization": f"Bearer {resend_key}", "Content-Type": "application/json"},
            json={
                "from": sender,
                "to": [email],
                "subject": "My Deen Diary password reset code",
                "text": f"Your verification code is {code}. It expires in 15 minutes. If you did not request it, ignore this email.",
            },
            timeout=10,
        )
        response.raise_for_status()
    except requests.RequestException:
        raise HTTPException(status_code=503, detail="We could not send the verification email. Please try again later.")

    try:
        document.set({
            "code_hash": code_hash,
            "salt": salt,
            "expires_at": (now + RESET_CODE_LIFETIME).isoformat(),
            "sent_at": now.isoformat(),
            "attempts": 0,
            "used": False,
        })
    except Exception:
        raise HTTPException(status_code=503, detail="The code was emailed but could not be activated. Please request another code.")
    return {"status": "success", "message": "If this account exists, a verification code will arrive by email."}

@firestore.transactional
def claim_reset_code(transaction, document, email: str, code: str):
    snapshot = document.get(transaction=transaction)
    if not snapshot.exists:
        return "invalid"
    data = snapshot.to_dict() or {}
    if data.get("used") or not data.get("code_hash") or not data.get("salt"):
        return "invalid"
    if datetime.now(timezone.utc) >= datetime.fromisoformat(data["expires_at"]):
        transaction.delete(document)
        return "expired"
    attempts = int(data.get("attempts", 0))
    if attempts >= RESET_CODE_MAX_ATTEMPTS:
        return "locked"
    candidate = hashlib.sha256(f"{email}:{data['salt']}:{code}".encode()).hexdigest()
    if not hmac.compare_digest(candidate, data["code_hash"]):
        transaction.update(document, {"attempts": attempts + 1})
        return "locked" if attempts + 1 >= RESET_CODE_MAX_ATTEMPTS else "invalid"
    transaction.update(document, {"used": True})
    return "valid"

@app.post("/reset-password")
def reset_password(request_data: ResetPasswordRequest):
    if len(request_data.otp_code) != 6 or not request_data.otp_code.isdigit():
        raise HTTPException(status_code=400, detail="Enter the six-digit verification code.")
    email = request_data.email.strip().lower()
    try:
        document = db.collection("otps").document(email)
        result = claim_reset_code(db.transaction(), document, email, request_data.otp_code)
    except Exception:
        raise HTTPException(status_code=503, detail="Could not verify the code right now. Please try again.")
    if result != "valid":
        message = {
            "expired": "This code has expired. Request a new one.",
            "locked": "Too many incorrect attempts. Request a new code.",
        }.get(result, "Invalid verification code.")
        raise HTTPException(status_code=400, detail=message)
    try:
        user = auth.get_user_by_email(email)
        auth.update_user(user.uid, password=request_data.new_password)
    except Exception:
        raise HTTPException(status_code=503, detail="Password could not be updated. Please request a new code and try again.")
    try:
        document.delete()
    except Exception:
        pass  # The transaction already marked the code as used.
    return {"status": "success", "message": "Password updated. You can now sign in."}

@app.post("/change-password")
def change_password(request_data: ChangePasswordRequest):
    if not 6 <= len(request_data.current_password) <= PASSWORD_MAX_LENGTH:
        raise HTTPException(status_code=400, detail="Enter your current password.")
    verify_url = f"https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key={FIREBASE_WEB_API_KEY}"
    try:
        response = requests.post(verify_url, json={
            "email": request_data.email.strip().lower(),
            "password": request_data.current_password,
            "returnSecureToken": True,
        }, timeout=10)
    except requests.RequestException:
        raise HTTPException(status_code=503, detail="Could not verify your current password. Please try again.")
    if response.status_code != 200:
        raise HTTPException(status_code=401, detail="Current password is incorrect.")
    if request_data.current_password == request_data.new_password:
        raise HTTPException(status_code=400, detail="Choose a new password different from your current password.")
    try:
        auth.update_user(response.json()["localId"], password=request_data.new_password)
    except Exception:
        raise HTTPException(status_code=503, detail="Password could not be updated. Please try again.")
    return {"status": "success", "message": "Password updated successfully."}

# ----------------------------------------------------
# 5. DAILY TRACKER SAVE PROGRESS ENDPOINT
# ----------------------------------------------------
@app.post("/save-progress")
def save_daily_progress(progress_data: ProgressTrackerSchema):
    try:
        clean_email = progress_data.email.strip().lower()
        unique_doc_id = f"{clean_email}_{progress_data.date_str}"
        save_payload = {
            "email": clean_email,
            "date": progress_data.date_str,
            "last_updated": datetime.now(timezone.utc).isoformat()
        }
        
        # Include all provided fields without overwriting omitted fields with nulls
        raw_data = progress_data.dict() if hasattr(progress_data, 'dict') else progress_data.model_dump()
        for k, v in raw_data.items():
            if v is not None and k not in ["email", "date_str"]:
                save_payload[k] = v

        db.collection("user_tracking").document(unique_doc_id).set(save_payload, merge=True)
        return {
            "status": "success",
            "message": "Alhamdulillah, your daily progress has been safely logged in the cloud!"
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# ----------------------------------------------------
# 6. MONTHLY MATRIX FETCH ENDPOINT
# ----------------------------------------------------
@app.get("/monthly-matrix/{email}")
def get_monthly_matrix(email: str, month_str: Optional[str] = None):
    try:
        clean_email = email.strip().lower()
        docs = db.collection("user_tracking").where("email", "==", clean_email).stream()
        matrix_data = {}
        for doc in docs:
            data = doc.to_dict()
            date_str = data.get("date", "")
            if date_str:
                if month_str and not date_str.startswith(month_str):
                    continue
                try:
                    day_num = int(date_str.split("-")[-1])
                    for key, val in data.items():
                        if isinstance(val, bool) and val is True and key not in ["email", "date", "last_updated"]:
                            norm_key = "quran" if key == "quran_connect" else key
                            matrix_data[f"{norm_key}_{day_num}"] = True
                except Exception:
                    continue

        return {"status": "success", "matrix": matrix_data}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/today-progress/{email}/{date_str}")
def get_daily_progress(email: str, date_str: str):
    try:
        clean_email = email.strip().lower()
        unique_doc_id = f"{clean_email}_{date_str}"
        doc = db.collection("user_tracking").document(unique_doc_id).get()
        if doc.exists:
            return {"status": "success", "data": doc.to_dict()}
        return {"status": "not_found", "data": None}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# ----------------------------------------------------
# 6.1 REFLECTIONS CHRONOLOGICAL GET ENDPOINT
# ----------------------------------------------------
@app.get("/reflections/{email}")
def get_user_reflections(email: str):
    clean_email = email.strip().lower()
    try:
        docs = db.collection("user_tracking").where("email", "==", clean_email).stream()
        reflections = []
        for doc in docs:
            data = doc.to_dict()
            text = (data.get("reflection_text") or "").strip()
            date_str = data.get("date") or data.get("date_str") or ""
            if text:
                reflections.append({
                    "id": doc.id,
                    "date": date_str,
                    "text": text,
                    "updated_at": data.get("updated_at") or date_str
                })
        reflections.sort(key=lambda r: r["date"], reverse=True)
        return {"status": "success", "reflections": reflections}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.delete("/reflections/{email}/{date_str}")
def delete_user_reflection(email: str, date_str: str):
    try:
        clean_email = email.strip().lower()
        document = db.collection("user_tracking").document(f"{clean_email}_{date_str}")
        snapshot = document.get()
        if snapshot.exists and "reflection_text" in (snapshot.to_dict() or {}):
            document.update({"reflection_text": firestore.DELETE_FIELD})
        return {"status": "success"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# ----------------------------------------------------
# 7. PROFILE GET & UPDATE ENDPOINTS
# ----------------------------------------------------
@app.get("/profile/{email}")
def get_user_profile(email: str):
    try:
        doc = db.collection("users").document(email).get()
        if doc.exists:
            return {"status": "success", "data": doc.to_dict()}
        return {"status": "success", "data": {"name": "Servant of Allah", "email": email}}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/profile/update")
def update_user_profile(profile_data: ProfileUpdateRequest):
    try:
        db.collection("users").document(profile_data.email).set({
            "name": profile_data.name,
            "email": profile_data.email,
            "updated_at": datetime.now(timezone.utc).isoformat()
        }, merge=True)
        return {"status": "success", "message": "Profile updated in cloud successfully!"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# ----------------------------------------------------
# 8. QAZA NAMAZ TRACKER ENDPOINTS
# ----------------------------------------------------
@app.post("/qaza/save")
def save_qaza_counts(qaza_data: QazaSaveSchema):
    try:
        db.collection("user_qaza").document(qaza_data.email).set({
            "email": qaza_data.email,
            "fajr": max(0, qaza_data.fajr),
            "dhuhr": max(0, qaza_data.dhuhr),
            "asr": max(0, qaza_data.asr),
            "maghrib": max(0, qaza_data.maghrib),
            "isha": max(0, qaza_data.isha),
            "witr": max(0, qaza_data.witr),
            "last_updated": datetime.now(timezone.utc).isoformat()
        }, merge=True)
        return {
            "status": "success",
            "message": "Alhamdulillah, your Qaza records have been safely synced with the cloud!"
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/qaza/{email}")
def get_qaza_counts(email: str):
    try:
        doc = db.collection("user_qaza").document(email).get()
        if doc.exists:
            return {"status": "success", "data": doc.to_dict()}
        return {
            "status": "success",
            "data": {
                "email": email,
                "fajr": 0,
                "dhuhr": 0,
                "asr": 0,
                "maghrib": 0,
                "isha": 0,
                "witr": 0,
                "last_updated": None
            }
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# ----------------------------------------------------
# 9. PERMANENT ACCOUNT DELETION ENDPOINT
# ----------------------------------------------------
@app.delete("/auth/delete-account/{email}")
@app.delete("/delete-account/{email}")
def delete_user_account(email: str):
    try:
        # 1. Delete from Firebase Auth if user exists
        try:
            fb_user = auth.get_user_by_email(email)
            if fb_user and fb_user.uid:
                auth.delete_user(fb_user.uid)
        except Exception:
            pass  # Non-blocking if auth user not found

        # 2. Delete from 'users' collection
        db.collection("users").document(email).delete()

        # 3. Delete from 'user_qaza' collection
        db.collection("user_qaza").document(email).delete()

        # 4. Delete from 'otps' collection
        db.collection("otps").document(email).delete()

        # 5. Delete all user_tracking documents
        tracking_docs = db.collection("user_tracking").where("email", "==", email).stream()
        for doc in tracking_docs:
            doc.reference.delete()

        return {
            "status": "success",
            "message": "User account and all related data wiped permanently."
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)


