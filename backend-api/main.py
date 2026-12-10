import os
import json
import requests
from dotenv import load_dotenv
from fastapi import Depends, FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
import firebase_admin
from firebase_admin import credentials, auth, firestore
from pydantic import BaseModel, EmailStr, Field
from typing import Optional, Dict, Any
from datetime import datetime, timezone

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
PASSWORD_MAX_LENGTH = 12
# ----------------------------------------------------
# DATA SCHEMAS
# ----------------------------------------------------
class UserRegisterSchema(BaseModel):
    email: EmailStr
    password: str = Field(min_length=PASSWORD_MIN_LENGTH, max_length=PASSWORD_MAX_LENGTH)
    name: Optional[str] = None

class ForgotPasswordRequest(BaseModel):
    email: EmailStr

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
    app_missed_dates: Optional[dict[str, list[str]]] = None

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

    # Check Firestore first. Firebase create_user rejects duplicate Auth accounts.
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

    # Create Firebase User
    try:
        new_firebase_user = auth.create_user(
            email=clean_email,
            password=user_data.password
        )
        signup_name = (user_data.name or "").strip() or "Servant of Allah"
        db.collection("users").document(clean_email).set({
            "name": signup_name,
            "signup_name": signup_name,
            "email": clean_email,
            "created_at": datetime.now(timezone.utc).isoformat()
        })
        return {
            "status": "success", 
            "message": "Account created successfully!",
            "uid": new_firebase_user.uid,
            "nameSaved": True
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
    
    try:
        response = requests.post(verify_url, json=payload, timeout=10)
    except requests.RequestException:
        raise HTTPException(status_code=503, detail="Authentication service is taking too long. Please try again.")
    res_data = response.json()
    
    if response.status_code == 200:
        return {
            "status": "success",
            "message": "Login verified successfully!",
            "email": res_data.get("email"),
            "idToken": res_data.get("idToken"),
            "refreshToken": res_data.get("refreshToken"),
            "expiresIn": res_data.get("expiresIn"),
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

class SessionRefreshSchema(BaseModel):
    refreshToken: str = Field(min_length=1)


@app.post("/auth/refresh-session")
def refresh_session(session: SessionRefreshSchema):
    try:
        response = requests.post(
            "https://securetoken.googleapis.com/v1/token",
            params={"key": FIREBASE_WEB_API_KEY},
            data={"grant_type": "refresh_token", "refresh_token": session.refreshToken},
            timeout=10,
        )
    except requests.RequestException as error:
        raise HTTPException(status_code=503, detail="Could not refresh your session.") from error
    if response.status_code in (400, 401, 403):
        raise HTTPException(status_code=401, detail="Please sign in again.")
    if not response.ok:
        raise HTTPException(status_code=503, detail="Could not refresh your session.")
    data = response.json()
    return {
        "idToken": data["id_token"],
        "refreshToken": data["refresh_token"],
        "expiresIn": data["expires_in"],
    }


def get_authenticated_email(authorization: Optional[str] = Header(default=None)) -> str:
    scheme, _, token = (authorization or "").partition(" ")
    if scheme.lower() != "bearer" or not token.strip():
        raise HTTPException(status_code=401, detail="Sign in to continue.")
    try:
        claims = auth.verify_id_token(token.strip(), check_revoked=True)
    except (ValueError, auth.InvalidIdTokenError, auth.ExpiredIdTokenError,
            auth.RevokedIdTokenError, auth.UserDisabledError, auth.UserNotFoundError) as error:
        raise HTTPException(status_code=401, detail="Please sign in again.") from error
    except Exception as error:
        raise HTTPException(status_code=503, detail="Could not verify your session.") from error
    email = (claims.get("email") or "").strip().lower()
    if not email:
        raise HTTPException(status_code=401, detail="Please sign in again.")
    return email


def require_owner(requested_email: str, authenticated_email: str) -> str:
    if requested_email.strip().lower() != authenticated_email:
        raise HTTPException(status_code=403, detail="You can only access your own account.")
    return authenticated_email


# ----------------------------------------------------
# 4. PASSWORD RECOVERY AND CHANGE ENDPOINTS
# ----------------------------------------------------
@app.post("/forgot-password")
def request_password_reset(request_data: ForgotPasswordRequest):
    email = request_data.email.strip().lower()
    reset_url = f"https://identitytoolkit.googleapis.com/v1/accounts:sendOobCode?key={FIREBASE_WEB_API_KEY}"
    try:
        response = requests.post(
            reset_url,
            json={"requestType": "PASSWORD_RESET", "email": email},
            timeout=10,
        )
    except requests.RequestException:
        raise HTTPException(status_code=503, detail="Could not send the reset email. Please try again later.")
    if response.status_code != 200:
        try:
            error_code = response.json().get("error", {}).get("message", "")
        except ValueError:
            error_code = ""
        if error_code == "EMAIL_NOT_FOUND":
            return {"status": "success", "message": "If this account exists, check your email for a password reset link."}
        raise HTTPException(status_code=503, detail="Could not send the reset email. Please try again later.")
    return {"status": "success", "message": "If this account exists, check your email for a password reset link."}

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
def save_daily_progress(progress_data: ProgressTrackerSchema, authenticated_email: str = Depends(get_authenticated_email)):
    clean_email = require_owner(progress_data.email, authenticated_email)
    try:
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
def get_monthly_matrix(email: str, month_str: Optional[str] = None, authenticated_email: str = Depends(get_authenticated_email)):
    clean_email = require_owner(email, authenticated_email)
    try:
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
                        if isinstance(val, bool) and key not in ["email", "date", "last_updated"]:
                            norm_key = "quran" if key == "quran_connect" else key
                            matrix_data[f"{norm_key}_{day_num}"] = val
                except Exception:
                    continue

        return {"status": "success", "matrix": matrix_data}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/today-progress/{email}/{date_str}")
def get_daily_progress(email: str, date_str: str, authenticated_email: str = Depends(get_authenticated_email)):
    clean_email = require_owner(email, authenticated_email)
    try:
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
class StickerPlacementSchema(BaseModel):
    x: float = Field(ge=0, le=1)
    y: float = Field(ge=0)
    size: float = Field(ge=24, le=160)


class ReflectionSchema(BaseModel):
    date: str
    text: str
    heading: Optional[str] = None
    fontStyle: Optional[str] = None
    fontSize: Optional[int] = None
    fontFamily: Optional[str] = None
    mood: Optional[str] = None
    stickers: Optional[list[str]] = None
    stickerLayout: Optional[list[Optional[StickerPlacementSchema]]] = None
    hijriDate: Optional[str] = None
    updatedAt: str


@app.put("/reflections/{email}/{reflection_id}")
def save_user_reflection(email: str, reflection_id: str, reflection: ReflectionSchema, authenticated_email: str = Depends(get_authenticated_email)):
    clean_email = require_owner(email, authenticated_email)
    payload = reflection.dict()
    payload["updated_at"] = payload.pop("updatedAt")
    if reflection_id.startswith("reflection_"):
        db.collection("user_reflections").document(f"{clean_email}_{reflection_id}").set({
            **payload, "id": reflection_id, "email": clean_email
        })
    elif reflection_id == reflection.date:
        db.collection("user_tracking").document(f"{clean_email}_{reflection_id}").set({
            "email": clean_email,
            "date": reflection.date,
            "reflection_text": reflection.text,
            "reflection_details": payload,
        }, merge=True)
    else:
        raise HTTPException(status_code=400, detail="Invalid reflection ID")
    return {"status": "success"}


@app.get("/reflections/{email}")
def get_user_reflections(email: str, authenticated_email: str = Depends(get_authenticated_email)):
    clean_email = require_owner(email, authenticated_email)
    try:
        docs = db.collection("user_tracking").where("email", "==", clean_email).stream()
        reflections = [
            {key: value for key, value in (doc.to_dict() or {}).items() if key != "email"}
            for doc in db.collection("user_reflections").where("email", "==", clean_email).stream()
        ]
        for doc in docs:
            data = doc.to_dict()
            text = (data.get("reflection_text") or "").strip()
            date_str = data.get("date") or data.get("date_str") or ""
            if text:
                reflections.append({
                    **(data.get("reflection_details") or {}),
                    "id": doc.id,
                    "date": date_str,
                    "text": text,
                    "updated_at": (data.get("reflection_details") or {}).get("updated_at") or data.get("updated_at") or date_str
                })
        reflections.sort(key=lambda r: r["date"], reverse=True)
        return {"status": "success", "reflections": reflections}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.delete("/reflections/{email}/{date_str}")
def delete_user_reflection(email: str, date_str: str, authenticated_email: str = Depends(get_authenticated_email)):
    clean_email = require_owner(email, authenticated_email)
    try:
        if date_str.startswith("reflection_"):
            db.collection("user_reflections").document(f"{clean_email}_{date_str}").delete()
            return {"status": "success"}
        document = db.collection("user_tracking").document(f"{clean_email}_{date_str}")
        snapshot = document.get()
        if snapshot.exists and "reflection_text" in (snapshot.to_dict() or {}):
            document.update({
                "reflection_text": firestore.DELETE_FIELD,
                "reflection_details": firestore.DELETE_FIELD,
            })
        return {"status": "success"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# ----------------------------------------------------
# 7. PROFILE GET & UPDATE ENDPOINTS
# ----------------------------------------------------
@app.get("/profile/{email}")
def get_user_profile(email: str, authenticated_email: str = Depends(get_authenticated_email)):
    clean_email = require_owner(email, authenticated_email)
    try:
        doc = db.collection("users").document(clean_email).get()
        if doc.exists:
            return {"status": "success", "data": doc.to_dict()}
        return {"status": "success", "data": {"name": "Servant of Allah", "email": clean_email}}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/profile/update")
def update_user_profile(profile_data: ProfileUpdateRequest, authenticated_email: str = Depends(get_authenticated_email)):
    clean_email = require_owner(profile_data.email, authenticated_email)
    try:
        profile = db.collection("users").document(clean_email)
        saved = profile.get().to_dict() or {}
        changes = {
            "name": profile_data.name,
            "email": clean_email,
            "updated_at": datetime.now(timezone.utc).isoformat()
        }
        if not saved.get("signup_name"):
            changes["signup_name"] = saved.get("name") or profile_data.name
        profile.set(changes, merge=True)
        return {"status": "success", "message": "Profile updated in cloud successfully!"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# ----------------------------------------------------
# 8. QAZA NAMAZ TRACKER ENDPOINTS
# ----------------------------------------------------
@app.post("/qaza/save")
def save_qaza_counts(qaza_data: QazaSaveSchema, authenticated_email: str = Depends(get_authenticated_email)):
    clean_email = require_owner(qaza_data.email, authenticated_email)
    try:
        payload = {
            "email": clean_email,
            "fajr": max(0, qaza_data.fajr),
            "dhuhr": max(0, qaza_data.dhuhr),
            "asr": max(0, qaza_data.asr),
            "maghrib": max(0, qaza_data.maghrib),
            "isha": max(0, qaza_data.isha),
            "witr": max(0, qaza_data.witr),
            "last_updated": datetime.now(timezone.utc).isoformat()
        }
        if qaza_data.app_missed_dates is not None:
            allowed = {"fajr", "dhuhr", "asr", "maghrib", "isha", "witr"}
            payload["app_missed_dates"] = {
                date: sorted(set(prayers) & allowed)
                for date, prayers in qaza_data.app_missed_dates.items()
                if isinstance(date, str) and len(date) == 10 and isinstance(prayers, list)
            }
        db.collection("user_qaza").document(clean_email).set(payload, merge=True)
        return {
            "status": "success",
            "message": "Alhamdulillah, your Qaza records have been safely synced with the cloud!"
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/qaza/{email}")
def get_qaza_counts(email: str, authenticated_email: str = Depends(get_authenticated_email)):
    clean_email = require_owner(email, authenticated_email)
    try:
        qaza_doc = db.collection("user_qaza").document(clean_email)
        doc = qaza_doc.get()
        data = doc.to_dict() if doc.exists else {
            "email": clean_email,
            "fajr": 0, "dhuhr": 0, "asr": 0,
            "maghrib": 0, "isha": 0, "witr": 0,
            "last_updated": None,
        }
        if "app_missed_dates" not in data:
            # Recover previously reviewed misses from dated progress on older installs.
            missed = {}
            prayers = ("fajr", "dhuhr", "asr", "maghrib", "isha")
            records = db.collection("user_tracking").where("email", "==", clean_email).stream()
            for record in records:
                entry = record.to_dict()
                date = entry.get("date", "")
                if isinstance(date, str) and len(date) == 10:
                    slots = [key for key in prayers if entry.get(f"{key}_review_missed") is True]
                    if slots:
                        missed[date] = slots
            qaza_doc.set({"app_missed_dates": missed}, merge=True)
            data["app_missed_dates"] = missed
        return {"status": "success", "data": data}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# ----------------------------------------------------
# 9. PERMANENT ACCOUNT DELETION ENDPOINT
# ----------------------------------------------------
@app.delete("/auth/delete-account/{email}")
@app.delete("/delete-account/{email}")
@app.delete("/auth/confirm-account-deletion/{email}")
def delete_user_account(email: str, credentials: UserRegisterSchema):
    clean_email = email.strip().lower()
    if credentials.email.strip().lower() != clean_email:
        raise HTTPException(status_code=403, detail="Account mismatch.")
    verified = login_user(credentials)
    uid = verified.get("uid")
    if not uid or (verified.get("email") or "").strip().lower() != clean_email:
        raise HTTPException(status_code=403, detail="Could not verify account ownership.")

    try:
        # Keep sign-in available to retry if any Firestore deletion fails.
        for collection in ("user_tracking", "user_reflections"):
            for doc in db.collection(collection).where("email", "==", clean_email).stream():
                doc.reference.delete()
        for collection in ("user_qaza", "otps", "users"):
            db.collection(collection).document(clean_email).delete()
        auth.delete_user(uid)

        return {
            "status": "success",
            "message": "User account and all related data wiped permanently."
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail="Account deletion could not be confirmed. Please try again.") from e

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)


