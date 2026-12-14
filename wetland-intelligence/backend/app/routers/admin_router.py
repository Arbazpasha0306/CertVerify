"""Administrator endpoints for managing users, system counts, and dataset governance."""

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.auth import require_admin
from app.database import get_db
from app.models import Alert, UploadedDataset, User, Wetland
from app.schemas import UserOut, UserRoleUpdate

router = APIRouter(prefix="/api/admin", tags=["Administration"])


@router.get("/users")
def list_users(_admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    users = db.query(User).order_by(User.id.asc()).all()
    return {"items": [UserOut.model_validate(u) for u in users]}


@router.patch("/users/{user_id}")
def update_user_role(
    user_id: int,
    payload: UserRoleUpdate,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found.")
    if user.id == admin.id and not payload.is_active:
        raise HTTPException(status_code=400, detail="Administrators cannot deactivate themselves.")
    user.role = payload.role
    user.is_active = payload.is_active
    db.commit()
    return UserOut.model_validate(user)


@router.get("/stats")
def get_admin_stats(_admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    return {
        "total_users": db.query(User).count(),
        "total_wetlands": db.query(Wetland).count(),
        "active_alerts": db.query(Alert).filter(Alert.status == "Active").count(),
        "uploaded_datasets": db.query(UploadedDataset).count(),
    }
