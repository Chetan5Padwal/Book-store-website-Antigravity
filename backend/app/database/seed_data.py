import logging
from sqlalchemy.orm import Session
from backend.app.models.entities import User, Category
from backend.app.core.security import get_password_hash

logger = logging.getLogger(__name__)


def seed_database_if_empty(db: Session):
    """
    Ensures the default Admin account and base product categories exist.
    Does not auto-seed sample products so the shop owner manages real inventory.
    """
    # 1. Ensure Admin user exists
    admin_user = db.query(User).filter(User.email == "admin@chetanstationers.com").first()
    if not admin_user:
        admin_user = User(
            email="admin@chetanstationers.com",
            full_name="Chetan Stationers Admin",
            phone_number="+91 78409 73494",
            hashed_password=get_password_hash("admin123"),
            role="admin",
            is_active=True,
        )
        db.add(admin_user)

    # 2. Ensure base categories exist
    categories_data = [
        {"name": "School Textbooks (NCERT & State Board)", "slug": "school-textbooks", "type": "books", "order": 1, "desc": "Official Balbharati Maharashtra State Board and NCERT curriculum books."},
        {"name": "Digest & Exam Guides (Navneet & Target)", "slug": "digest-and-guides", "type": "books", "order": 2, "desc": "Comprehensive question banks, model papers, and digests."},
        {"name": "Competitive Exams & General Reading", "slug": "competitive-exams", "type": "books", "order": 3, "desc": "MPSC, Police Bharti, CET, and inspirational reading."},
        {"name": "Notebooks & Longbooks", "slug": "notebooks", "type": "stationery", "order": 4, "desc": "Classmate, Navneet, and deluxe ruled & unruled notebooks."},
        {"name": "Pens & Writing Supplies", "slug": "pens-and-writing", "type": "stationery", "order": 5, "desc": "Ball pens, gel pens, fountain pens, markers, and highlighters."},
        {"name": "School & Geometry Supplies", "slug": "school-supplies", "type": "stationery", "order": 6, "desc": "Geometry boxes, compass sets, rulers, sharpeners, erasers."},
        {"name": "Art & Craft Supplies", "slug": "art-and-craft", "type": "stationery", "order": 7, "desc": "Camel colors, drawing books, clay, sketch pens, and craft kits."},
        {"name": "Office & Desk Essentials", "slug": "office-stationery", "type": "stationery", "order": 8, "desc": "Files, folders, staplers, paper clips, calculator, and printer paper."},
    ]

    existing_slugs = {c.slug for c in db.query(Category.slug).all()}
    for c_info in categories_data:
        if c_info["slug"] not in existing_slugs:
            db.add(
                Category(
                    name=c_info["name"],
                    slug=c_info["slug"],
                    category_type=c_info["type"],
                    display_order=c_info["order"],
                    description=c_info["desc"],
                    is_active=True,
                )
            )

    db.commit()
    logger.info("Base admin account and categories verified (sample product seeding disabled).")
