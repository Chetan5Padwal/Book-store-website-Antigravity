from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from backend.app.core.deps import get_optional_current_user
from backend.app.database.session import get_db
from backend.app.models.entities import Review, Product, User
from backend.app.schemas.models import ReviewCreate, ReviewOut

router = APIRouter(prefix="/reviews", tags=["Reviews & Ratings"])

@router.get("/product/{product_id}", response_model=List[ReviewOut])
def get_product_reviews(product_id: int, db: Session = Depends(get_db)):
    return db.query(Review).filter(
        Review.product_id == product_id,
        Review.is_approved == True
    ).order_by(Review.created_at.desc()).all()

@router.post("/product/{product_id}", response_model=ReviewOut, status_code=status.HTTP_201_CREATED)
def add_product_review(
    product_id: int,
    review_in: ReviewCreate,
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_current_user)
):
    product = db.query(Product).filter(Product.id == product_id, Product.is_active == True).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found.")

    cust_name = review_in.customer_name
    if current_user:
        cust_name = current_user.full_name
    elif not cust_name:
        cust_name = "Talegaon Reader"

    new_review = Review(
        product_id=product_id,
        user_id=current_user.id if current_user else None,
        customer_name=cust_name.strip(),
        rating=review_in.rating,
        comment=review_in.comment.strip(),
        is_approved=True
    )
    db.add(new_review)
    db.commit()
    db.refresh(new_review)
    return new_review
