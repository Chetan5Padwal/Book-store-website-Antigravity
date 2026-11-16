from typing import List, Optional, Dict, Any
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session
from sqlalchemy import func

from backend.app.database.session import get_db
from backend.app.models.entities import Product, Category, Review
from backend.app.schemas.models import (
    ProductOut, ProductDetailOut, ProductListResponse, CategoryOut, ReviewOut
)
from backend.app.services.search_service import search_service

router = APIRouter(prefix="/products", tags=["Products & Catalogue"])

@router.get("", response_model=ProductListResponse)
def list_products(
    q: Optional[str] = Query(None, description="Search term for title, author, publisher, subject, class, ISBN"),
    product_type: Optional[str] = Query(None, description="'book' or 'stationery'"),
    category_id: Optional[int] = Query(None),
    category_slug: Optional[str] = Query(None),
    educational_class: Optional[str] = Query(None, description="e.g. 'Class 10'"),
    subject: Optional[str] = Query(None, description="e.g. 'Mathematics'"),
    language: Optional[str] = Query(None, description="e.g. 'Marathi', 'English'"),
    min_price: Optional[float] = Query(None, ge=0),
    max_price: Optional[float] = Query(None, ge=0),
    in_stock_only: bool = Query(False),
    is_featured: Optional[bool] = Query(None),
    is_bestseller: Optional[bool] = Query(None),
    sort_by: str = Query("relevance", description="relevance, price_asc, price_desc, newest, bestseller"),
    page: int = Query(1, ge=1),
    limit: int = Query(12, ge=1, le=100),
    db: Session = Depends(get_db)
):
    items, total, total_pages = search_service.search_products(
        db=db,
        query=q,
        product_type=product_type,
        category_id=category_id,
        category_slug=category_slug,
        educational_class=educational_class,
        subject=subject,
        language=language,
        min_price=min_price,
        max_price=max_price,
        in_stock_only=in_stock_only,
        is_featured=is_featured,
        is_bestseller=is_bestseller,
        sort_by=sort_by,
        page=page,
        limit=limit
    )

    return ProductListResponse(
        items=[ProductOut.model_validate(p) for p in items],
        total=total,
        page=page,
        limit=limit,
        total_pages=total_pages
    )

@router.get("/featured", response_model=List[ProductOut])
def get_featured_products(limit: int = 8, db: Session = Depends(get_db)):
    products = db.query(Product).filter(
        Product.is_active == True,
        Product.is_featured == True
    ).order_by(Product.id.desc()).limit(limit).all()
    return products

@router.get("/bestsellers", response_model=List[ProductOut])
def get_bestselling_products(limit: int = 8, db: Session = Depends(get_db)):
    products = db.query(Product).filter(
        Product.is_active == True,
        Product.is_bestseller == True
    ).order_by(Product.stock_quantity.desc()).limit(limit).all()
    return products

@router.get("/categories", response_model=List[CategoryOut])
def get_categories(
    category_type: Optional[str] = None,
    db: Session = Depends(get_db)
):
    query = db.query(Category).filter(Category.is_active == True)
    if category_type and category_type != "all":
        query = query.filter(Category.category_type == category_type)
    return query.order_by(Category.display_order.asc(), Category.name.asc()).all()

@router.get("/filter-options")
def get_filter_options(db: Session = Depends(get_db)) -> Dict[str, Any]:
    """
    Returns unique existing educational classes, subjects, publishers, and languages
    currently in the database to populate smart frontend filter chips.
    """
    classes = db.query(Product.educational_class).filter(
        Product.is_active == True, Product.educational_class != None
    ).distinct().all()
    
    subjects = db.query(Product.subject).filter(
        Product.is_active == True, Product.subject != None
    ).distinct().all()

    publishers = db.query(Product.publisher).filter(
        Product.is_active == True, Product.publisher != None
    ).distinct().all()

    languages = db.query(Product.language).filter(
        Product.is_active == True, Product.language != None
    ).distinct().all()

    return {
        "classes": sorted([c[0] for c in classes if c[0]]),
        "subjects": sorted([s[0] for s in subjects if s[0]]),
        "publishers": sorted([p[0] for p in publishers if p[0]]),
        "languages": sorted([l[0] for l in languages if l[0]]),
    }

@router.get("/{identifier}", response_model=ProductDetailOut)
def get_product_detail(identifier: str, db: Session = Depends(get_db)):
    """
    Lookup product by ID (if numeric) or unique slug.
    """
    product = None
    if identifier.isdigit():
        product = db.query(Product).filter(Product.id == int(identifier)).first()
    if not product:
        product = db.query(Product).filter(Product.slug == identifier).first()

    if not product or not product.is_active:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Product '{identifier}' not found in catalogue."
        )

    # Reviews and rating stats
    reviews = db.query(Review).filter(
        Review.product_id == product.id,
        Review.is_approved == True
    ).order_by(Review.created_at.desc()).all()

    avg_rating = 0.0
    if reviews:
        avg_rating = round(sum(r.rating for r in reviews) / len(reviews), 1)

    result = ProductDetailOut.model_validate(product)
    result.reviews = [ReviewOut.model_validate(r) for r in reviews]
    result.average_rating = avg_rating
    result.review_count = len(reviews)
    return result
