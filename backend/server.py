from fastapi import FastAPI, APIRouter, HTTPException, Depends, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, EmailStr
from typing import List, Optional
import uuid
from datetime import datetime, timedelta
import jwt
import bcrypt
from bson import ObjectId

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# JWT Configuration
SECRET_KEY = os.environ.get('JWT_SECRET_KEY', 'your-secret-key-change-in-production')
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 24 * 7  # 7 days

# Create the main app
app = FastAPI()
api_router = APIRouter(prefix="/api")
security = HTTPBearer()

# ==================== MODELS ====================

class UserRole(str):
    ADMIN = "admin"
    WORKER = "worker"
    SUPERVISOR = "supervisor"
    MANAGER = "manager"

class User(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    email: EmailStr
    name: str
    role: str
    department: Optional[str] = None
    phone: Optional[str] = None
    created_at: datetime = Field(default_factory=datetime.utcnow)

class UserCreate(BaseModel):
    email: EmailStr
    password: str
    name: str
    role: str = "worker"
    department: Optional[str] = None
    phone: Optional[str] = None

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class Token(BaseModel):
    access_token: str
    token_type: str
    user: User

class Task(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    title: str
    description: str
    assigned_to: str  # user id
    assigned_by: str  # admin user id
    status: str = "pending"  # pending, in_progress, completed
    priority: str = "medium"  # low, medium, high
    deadline: Optional[datetime] = None
    created_at: datetime = Field(default_factory=datetime.utcnow)
    completed_at: Optional[datetime] = None

class TaskCreate(BaseModel):
    title: str
    description: str
    assigned_to: str
    priority: str = "medium"
    deadline: Optional[datetime] = None

class TaskUpdate(BaseModel):
    status: Optional[str] = None
    title: Optional[str] = None
    description: Optional[str] = None
    priority: Optional[str] = None
    deadline: Optional[datetime] = None

class Attendance(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    user_name: str
    timestamp: datetime = Field(default_factory=datetime.utcnow)
    location: dict  # {"latitude": float, "longitude": float, "address": str}
    status: str = "present"

class AttendanceCreate(BaseModel):
    location: dict

class Issue(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    reported_by: str  # user id
    reporter_name: str
    machine_name: str
    description: str
    image_base64: Optional[str] = None
    status: str = "open"  # open, in_progress, resolved
    created_at: datetime = Field(default_factory=datetime.utcnow)
    resolved_at: Optional[datetime] = None

class IssueCreate(BaseModel):
    machine_name: str
    description: str
    image_base64: Optional[str] = None

class IssueUpdate(BaseModel):
    status: str

class Inventory(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    material_name: str
    quantity: float
    unit: str
    min_stock_level: float
    last_updated: datetime = Field(default_factory=datetime.utcnow)

class InventoryCreate(BaseModel):
    material_name: str
    quantity: float
    unit: str
    min_stock_level: float

class InventoryUpdate(BaseModel):
    quantity: Optional[float] = None
    min_stock_level: Optional[float] = None

class Schedule(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    user_name: str
    date: datetime
    shift: str  # morning, afternoon, night
    start_time: str
    end_time: str
    created_at: datetime = Field(default_factory=datetime.utcnow)

class ScheduleCreate(BaseModel):
    user_id: str
    date: datetime
    shift: str
    start_time: str
    end_time: str

class Announcement(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    title: str
    message: str
    created_by: str
    created_at: datetime = Field(default_factory=datetime.utcnow)

class AnnouncementCreate(BaseModel):
    title: str
    message: str

class Training(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    title: str
    description: str
    type: str  # image, pdf, video
    content_base64: str  # base64 encoded content
    created_at: datetime = Field(default_factory=datetime.utcnow)

class TrainingCreate(BaseModel):
    title: str
    description: str
    type: str
    content_base64: str

# ==================== HELPER FUNCTIONS ====================

def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')

def verify_password(password: str, hashed: str) -> bool:
    return bcrypt.checkpw(password.encode('utf-8'), hashed.encode('utf-8'))

def create_access_token(data: dict) -> str:
    to_encode = data.copy()
    expire = datetime.utcnow() + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    try:
        token = credentials.credentials
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id: str = payload.get("sub")
        if user_id is None:
            raise HTTPException(status_code=401, detail="Invalid authentication credentials")
        
        user_data = await db.users.find_one({"id": user_id})
        if user_data is None:
            raise HTTPException(status_code=401, detail="User not found")
        
        return User(**user_data)
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token has expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")

async def get_admin_user(current_user: User = Depends(get_current_user)):
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")
    return current_user

# ==================== AUTHENTICATION ROUTES ====================

@api_router.post("/auth/register", response_model=Token)
async def register(user_data: UserCreate):
    # Check if user already exists
    existing_user = await db.users.find_one({"email": user_data.email})
    if existing_user:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    # Hash password
    hashed_password = hash_password(user_data.password)
    
    # Create user
    user_dict = user_data.dict(exclude={"password"})
    user = User(**user_dict)
    
    await db.users.insert_one({**user.dict(), "password": hashed_password})
    
    # Create token
    access_token = create_access_token(data={"sub": user.id, "role": user.role})
    
    return Token(access_token=access_token, token_type="bearer", user=user)

@api_router.post("/auth/login", response_model=Token)
async def login(credentials: UserLogin):
    # Find user
    user_data = await db.users.find_one({"email": credentials.email})
    if not user_data:
        raise HTTPException(status_code=401, detail="Invalid email or password")
    
    # Verify password
    if not verify_password(credentials.password, user_data["password"]):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    
    user = User(**user_data)
    
    # Create token
    access_token = create_access_token(data={"sub": user.id, "role": user.role})
    
    return Token(access_token=access_token, token_type="bearer", user=user)

@api_router.get("/auth/me", response_model=User)
async def get_me(current_user: User = Depends(get_current_user)):
    return current_user

# ==================== USER MANAGEMENT (ADMIN ONLY) ====================

@api_router.get("/users", response_model=List[User])
async def get_users(current_user: User = Depends(get_admin_user)):
    users = await db.users.find().to_list(1000)
    return [User(**user) for user in users]

@api_router.get("/users/{user_id}", response_model=User)
async def get_user(user_id: str, current_user: User = Depends(get_admin_user)):
    user_data = await db.users.find_one({"id": user_id})
    if not user_data:
        raise HTTPException(status_code=404, detail="User not found")
    return User(**user_data)

@api_router.put("/users/{user_id}", response_model=User)
async def update_user(user_id: str, update_data: dict, current_user: User = Depends(get_admin_user)):
    result = await db.users.update_one(
        {"id": user_id},
        {"$set": update_data}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="User not found")
    
    user_data = await db.users.find_one({"id": user_id})
    return User(**user_data)

@api_router.delete("/users/{user_id}")
async def delete_user(user_id: str, current_user: User = Depends(get_admin_user)):
    result = await db.users.delete_one({"id": user_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="User not found")
    return {"message": "User deleted successfully"}

# ==================== TASK ROUTES ====================

@api_router.post("/tasks", response_model=Task)
async def create_task(task_data: TaskCreate, current_user: User = Depends(get_admin_user)):
    task = Task(**task_data.dict(), assigned_by=current_user.id)
    await db.tasks.insert_one(task.dict())
    return task

@api_router.get("/tasks", response_model=List[Task])
async def get_tasks(current_user: User = Depends(get_current_user)):
    if current_user.role == "admin":
        tasks = await db.tasks.find().to_list(1000)
    else:
        tasks = await db.tasks.find({"assigned_to": current_user.id}).to_list(1000)
    return [Task(**task) for task in tasks]

@api_router.get("/tasks/{task_id}", response_model=Task)
async def get_task(task_id: str, current_user: User = Depends(get_current_user)):
    task_data = await db.tasks.find_one({"id": task_id})
    if not task_data:
        raise HTTPException(status_code=404, detail="Task not found")
    return Task(**task_data)

@api_router.put("/tasks/{task_id}", response_model=Task)
async def update_task(task_id: str, update_data: TaskUpdate, current_user: User = Depends(get_current_user)):
    update_dict = {k: v for k, v in update_data.dict().items() if v is not None}
    
    if update_dict.get("status") == "completed":
        update_dict["completed_at"] = datetime.utcnow()
    
    result = await db.tasks.update_one(
        {"id": task_id},
        {"$set": update_dict}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Task not found")
    
    task_data = await db.tasks.find_one({"id": task_id})
    return Task(**task_data)

@api_router.delete("/tasks/{task_id}")
async def delete_task(task_id: str, current_user: User = Depends(get_admin_user)):
    result = await db.tasks.delete_one({"id": task_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Task not found")
    return {"message": "Task deleted successfully"}

# ==================== ATTENDANCE ROUTES ====================

@api_router.post("/attendance", response_model=Attendance)
async def mark_attendance(attendance_data: AttendanceCreate, current_user: User = Depends(get_current_user)):
    # Check if already marked today
    today_start = datetime.utcnow().replace(hour=0, minute=0, second=0, microsecond=0)
    existing = await db.attendance.find_one({
        "user_id": current_user.id,
        "timestamp": {"$gte": today_start}
    })
    
    if existing:
        raise HTTPException(status_code=400, detail="Attendance already marked for today")
    
    attendance = Attendance(
        user_id=current_user.id,
        user_name=current_user.name,
        location=attendance_data.location
    )
    await db.attendance.insert_one(attendance.dict())
    return attendance

@api_router.get("/attendance", response_model=List[Attendance])
async def get_attendance(current_user: User = Depends(get_current_user)):
    if current_user.role == "admin":
        attendance = await db.attendance.find().sort("timestamp", -1).to_list(1000)
    else:
        attendance = await db.attendance.find({"user_id": current_user.id}).sort("timestamp", -1).to_list(1000)
    return [Attendance(**att) for att in attendance]

@api_router.get("/attendance/today")
async def get_today_attendance(current_user: User = Depends(get_current_user)):
    today_start = datetime.utcnow().replace(hour=0, minute=0, second=0, microsecond=0)
    
    if current_user.role == "admin":
        attendance = await db.attendance.find({"timestamp": {"$gte": today_start}}).to_list(1000)
    else:
        attendance = await db.attendance.find_one({
            "user_id": current_user.id,
            "timestamp": {"$gte": today_start}
        })
        return {"marked": attendance is not None, "data": Attendance(**attendance) if attendance else None}
    
    return {"count": len(attendance), "attendance": [Attendance(**att) for att in attendance]}

# ==================== ISSUE ROUTES ====================

@api_router.post("/issues", response_model=Issue)
async def report_issue(issue_data: IssueCreate, current_user: User = Depends(get_current_user)):
    issue = Issue(
        reported_by=current_user.id,
        reporter_name=current_user.name,
        **issue_data.dict()
    )
    await db.issues.insert_one(issue.dict())
    return issue

@api_router.get("/issues", response_model=List[Issue])
async def get_issues(current_user: User = Depends(get_current_user)):
    if current_user.role == "admin":
        issues = await db.issues.find().sort("created_at", -1).to_list(1000)
    else:
        issues = await db.issues.find({"reported_by": current_user.id}).sort("created_at", -1).to_list(1000)
    return [Issue(**issue) for issue in issues]

@api_router.put("/issues/{issue_id}", response_model=Issue)
async def update_issue(issue_id: str, update_data: IssueUpdate, current_user: User = Depends(get_admin_user)):
    update_dict = update_data.dict()
    if update_dict["status"] == "resolved":
        update_dict["resolved_at"] = datetime.utcnow()
    
    result = await db.issues.update_one(
        {"id": issue_id},
        {"$set": update_dict}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Issue not found")
    
    issue_data = await db.issues.find_one({"id": issue_id})
    return Issue(**issue_data)

# ==================== INVENTORY ROUTES (ADMIN ONLY) ====================

@api_router.post("/inventory", response_model=Inventory)
async def create_inventory(inv_data: InventoryCreate, current_user: User = Depends(get_admin_user)):
    inventory = Inventory(**inv_data.dict())
    await db.inventory.insert_one(inventory.dict())
    return inventory

@api_router.get("/inventory", response_model=List[Inventory])
async def get_inventory(current_user: User = Depends(get_admin_user)):
    inventory = await db.inventory.find().to_list(1000)
    return [Inventory(**inv) for inv in inventory]

@api_router.put("/inventory/{inv_id}", response_model=Inventory)
async def update_inventory(inv_id: str, update_data: InventoryUpdate, current_user: User = Depends(get_admin_user)):
    update_dict = {k: v for k, v in update_data.dict().items() if v is not None}
    update_dict["last_updated"] = datetime.utcnow()
    
    result = await db.inventory.update_one(
        {"id": inv_id},
        {"$set": update_dict}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Inventory item not found")
    
    inv_data = await db.inventory.find_one({"id": inv_id})
    return Inventory(**inv_data)

@api_router.delete("/inventory/{inv_id}")
async def delete_inventory(inv_id: str, current_user: User = Depends(get_admin_user)):
    result = await db.inventory.delete_one({"id": inv_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Inventory item not found")
    return {"message": "Inventory item deleted successfully"}

# ==================== SCHEDULE ROUTES ====================

@api_router.post("/schedules", response_model=Schedule)
async def create_schedule(schedule_data: ScheduleCreate, current_user: User = Depends(get_admin_user)):
    # Get user name
    user = await db.users.find_one({"id": schedule_data.user_id})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    schedule = Schedule(**schedule_data.dict(), user_name=user["name"])
    await db.schedules.insert_one(schedule.dict())
    return schedule

@api_router.get("/schedules", response_model=List[Schedule])
async def get_schedules(current_user: User = Depends(get_current_user)):
    if current_user.role == "admin":
        schedules = await db.schedules.find().sort("date", -1).to_list(1000)
    else:
        schedules = await db.schedules.find({"user_id": current_user.id}).sort("date", -1).to_list(1000)
    return [Schedule(**schedule) for schedule in schedules]

@api_router.delete("/schedules/{schedule_id}")
async def delete_schedule(schedule_id: str, current_user: User = Depends(get_admin_user)):
    result = await db.schedules.delete_one({"id": schedule_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Schedule not found")
    return {"message": "Schedule deleted successfully"}

# ==================== ANNOUNCEMENT ROUTES ====================

@api_router.post("/announcements", response_model=Announcement)
async def create_announcement(announcement_data: AnnouncementCreate, current_user: User = Depends(get_admin_user)):
    announcement = Announcement(**announcement_data.dict(), created_by=current_user.name)
    await db.announcements.insert_one(announcement.dict())
    return announcement

@api_router.get("/announcements", response_model=List[Announcement])
async def get_announcements(current_user: User = Depends(get_current_user)):
    announcements = await db.announcements.find().sort("created_at", -1).to_list(1000)
    return [Announcement(**ann) for ann in announcements]

@api_router.delete("/announcements/{announcement_id}")
async def delete_announcement(announcement_id: str, current_user: User = Depends(get_admin_user)):
    result = await db.announcements.delete_one({"id": announcement_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Announcement not found")
    return {"message": "Announcement deleted successfully"}

# ==================== TRAINING ROUTES ====================

@api_router.post("/training", response_model=Training)
async def create_training(training_data: TrainingCreate, current_user: User = Depends(get_admin_user)):
    training = Training(**training_data.dict())
    await db.training.insert_one(training.dict())
    return training

@api_router.get("/training", response_model=List[Training])
async def get_training(current_user: User = Depends(get_current_user)):
    training = await db.training.find().sort("created_at", -1).to_list(1000)
    return [Training(**t) for t in training]

@api_router.delete("/training/{training_id}")
async def delete_training(training_id: str, current_user: User = Depends(get_admin_user)):
    result = await db.training.delete_one({"id": training_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Training resource not found")
    return {"message": "Training resource deleted successfully"}

# ==================== DASHBOARD STATS (ADMIN) ====================

@api_router.get("/dashboard/stats")
async def get_dashboard_stats(current_user: User = Depends(get_admin_user)):
    # Get counts
    total_employees = await db.users.count_documents({"role": {"$ne": "admin"}})
    active_tasks = await db.tasks.count_documents({"status": {"$ne": "completed"}})
    open_issues = await db.issues.count_documents({"status": "open"})
    
    # Today's attendance
    today_start = datetime.utcnow().replace(hour=0, minute=0, second=0, microsecond=0)
    today_attendance = await db.attendance.count_documents({"timestamp": {"$gte": today_start}})
    
    attendance_rate = (today_attendance / total_employees * 100) if total_employees > 0 else 0
    
    return {
        "total_employees": total_employees,
        "attendance_rate": round(attendance_rate, 1),
        "active_tasks": active_tasks,
        "open_issues": open_issues,
        "today_attendance": today_attendance
    }

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# Startup event to create admin user
@app.on_event("startup")
async def startup_event():
    # Create admin user if not exists
    admin_email = "admin@company.com"
    admin_exists = await db.users.find_one({"email": admin_email})
    
    if not admin_exists:
        admin_user = User(
            email=admin_email,
            name="System Admin",
            role="admin",
            department="Management"
        )
        hashed_password = hash_password("Admin@123")
        await db.users.insert_one({**admin_user.dict(), "password": hashed_password})
        logger.info("Admin user created successfully")

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
