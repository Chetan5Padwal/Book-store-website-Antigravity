import re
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
    publisher: Optional[str] = Query(None, description="e.g. 'Balbharati (MSBSHSE)', 'Navneet', 'Classmate'"),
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
        publisher=publisher,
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

def _class_sort_key(cls_label: str):
    """Sorts 'Class 1'..'Class 12 Science' numerically first, then ranges, then 'All Classes' last."""
    s = cls_label.strip()
    sl = s.lower()
    if sl in ("all classes", "general", "all"):
        return (3, 999, sl)
    m_exact = re.match(r"^(?:class|std)\s*(\d{1,2})\b", sl)
    if m_exact:
        return (0, int(m_exact.group(1)), sl)
    m_ord = re.match(r"^(\d{1,2})(?:st|nd|rd|th)\s+std$", sl)
    if m_ord:
        return (0, int(m_ord.group(1)), sl)
    m_range = re.match(r"^(\d{1,2})", sl)
    if m_range:
        return (1, int(m_range.group(1)), sl)
    return (2, 500, sl)


@router.get("/filter-options")
def get_filter_options(
    product_type: Optional[str] = Query(None, description="Filter options for 'book' or 'stationery'"),
    category_slug: Optional[str] = Query(None),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    """
    Returns accurate, context-aware filter options (numerically sorted classes,
    relevant subjects, brands/publishers, languages, and non-empty categories)
    matching the currently selected product_type / category.
    """
    base = db.query(Product).join(Product.category, isouter=True).filter(Product.is_active == True)
    if product_type and product_type.lower() not in ("all", ""):
        base = base.filter(Product.product_type == product_type.lower())
    if category_slug and category_slug.strip():
        base = base.filter(Category.slug == category_slug.strip())

    classes = [
        c[0] for c in base.with_entities(Product.educational_class).filter(Product.educational_class.isnot(None)).distinct().all()
        if c[0] and str(c[0]).strip()
    ]
    subjects = [
        s[0] for s in base.with_entities(Product.subject).filter(Product.subject.isnot(None)).distinct().all()
        if s[0] and str(s[0]).strip()
    ]
    publishers = [
        p[0] for p in base.with_entities(Product.publisher).filter(Product.publisher.isnot(None)).distinct().all()
        if p[0] and str(p[0]).strip()
    ]
    languages = [
        l[0] for l in base.with_entities(Product.language).filter(Product.language.isnot(None)).distinct().all()
        if l[0] and str(l[0]).strip()
    ]

    # Non-empty categories for active product_type
    cat_q = (
        db.query(Category, func.count(Product.id).label("cnt"))
        .join(Product, Product.category_id == Category.id)
        .filter(Category.is_active == True, Product.is_active == True)
    )
    if product_type and product_type.lower() not in ("all", ""):
        cat_q = cat_q.filter(Product.product_type == product_type.lower())
    cat_rows = cat_q.group_by(Category.id).order_by(Category.display_order.asc(), Category.name.asc()).all()

    return {
        "classes": sorted(classes, key=_class_sort_key),
        "subjects": sorted(subjects),
        "publishers": sorted(publishers),
        "languages": sorted(languages),
        "categories": [
            {"id": c.id, "name": c.name, "slug": c.slug, "count": cnt}
            for c, cnt in cat_rows
        ],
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
