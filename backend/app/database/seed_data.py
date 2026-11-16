import os
import logging
from sqlalchemy.orm import Session
from backend.app.models.entities import (
    User, Category, Product, Coupon, Review, InventoryLog
)
from backend.app.core.security import get_password_hash
from backend.app.services.import_export_service import slugify

logger = logging.getLogger(__name__)

def seed_database_if_empty(db: Session):
    # Check if database already has products
    if db.query(Product).count() > 0:
        logger.info("Database already seeded with products.")
        return

    logger.info("Seeding database with Chaitanya Stationers, Talegaon initial inventory...")

    # 1. Admin & Test Customer
    admin_user = db.query(User).filter(User.email == "admin@chaitanyastationers.com").first()
    if not admin_user:
        admin_user = User(
            email="admin@chaitanyastationers.com",
            full_name="Chaitanya Stationers Admin",
            phone_number="+91 98220 12345",
            hashed_password=get_password_hash("admin123"),
            role="admin",
            is_active=True
        )
        db.add(admin_user)

    test_customer = db.query(User).filter(User.email == "customer@gmail.com").first()
    if not test_customer:
        test_customer = User(
            email="customer@gmail.com",
            full_name="Rahul Kulkarni (Talegaon)",
            phone_number="+91 98901 23456",
            hashed_password=get_password_hash("customer123"),
            role="customer",
            is_active=True
        )
        db.add(test_customer)

    # 2. Categories
    categories_data = [
        {"name": "School Textbooks (NCERT & State Board)", "slug": "school-textbooks", "type": "books", "order": 1, "desc": "Official Balbharati Maharashtra State Board and NCERT curriculum books."},
        {"name": "Digest & Exam Guides (Navneet & Target)", "slug": "digest-and-guides", "type": "books", "order": 2, "desc": "Comprehensive question banks, model papers, and digests."},
        {"name": "Competitive Exams & General Reading", "slug": "competitive-exams", "type": "books", "order": 3, "desc": "MPSC, Police Bharti, CET, and inspirational reading."},
        {"name": "Notebooks & Longbooks", "slug": "notebooks", "type": "stationery", "order": 4, "desc": "Classmate, Navneet, and deluxe ruled & unruled notebooks."},
        {"name": "Pens & Writing Supplies", "slug": "pens-and-writing", "type": "stationery", "order": 5, "desc": "Ball pens, gel pens, fountain pens, markers, and highlighters."},
        {"name": "School & Geometry Supplies", "slug": "school-supplies", "type": "stationery", "order": 6, "desc": "Geometry boxes, compass sets, rulers, sharpeners, erasers."},
        {"name": "Art & Craft Supplies", "slug": "art-and-craft", "type": "stationery", "order": 7, "desc": "Camel colors, drawing books, clay, sketch pens, and craft kits."},
        {"name": "Office & Desk Essentials", "slug": "office-stationery", "type": "stationery", "order": 8, "desc": "Files, folders, staplers, paper clips, calculator, and printer paper."}
    ]

    cat_map = {}
    for c_info in categories_data:
        cat = Category(
            name=c_info["name"],
            slug=c_info["slug"],
            category_type=c_info["type"],
            display_order=c_info["order"],
            description=c_info["desc"],
            is_active=True
        )
        db.add(cat)
        db.flush()
        cat_map[c_info["slug"]] = cat.id

    # 3. Real Shop Inventory Products
    products_data = [
        # --- Class 10 NCERT & State Board Books ---
        {
            "title": "NCERT Mathematics Class 10 Textbook",
            "type": "book",
            "cat_slug": "school-textbooks",
            "author": "NCERT Editorial Panel",
            "publisher": "National Council of Educational Research and Training",
            "isbn": "978-81-7450-634-4",
            "class": "Class 10",
            "subject": "Mathematics",
            "language": "English",
            "price": 160.0,
            "discounted_price": 145.0,
            "stock": 45,
            "sku": "BK-NCERT-M10",
            "featured": True,
            "bestseller": True,
            "image": "https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=600&auto=format&fit=crop&q=80",
            "desc": "Official NCERT Mathematics textbook for Class 10 CBSE and Maharashtra State Board references. Covers Real Numbers, Polynomials, Quadratic Equations, Coordinate Geometry, and Trigonometry."
        },
        {
            "title": "NCERT Science Class 10 Textbook",
            "type": "book",
            "cat_slug": "school-textbooks",
            "author": "NCERT Science Department",
            "publisher": "NCERT",
            "isbn": "978-81-7450-649-8",
            "class": "Class 10",
            "subject": "Science",
            "language": "English",
            "price": 190.0,
            "discounted_price": 175.0,
            "stock": 50,
            "sku": "BK-NCERT-SCI10",
            "featured": True,
            "bestseller": True,
            "image": "https://images.unsplash.com/photo-1532094349884-543bc11b234d?w=600&auto=format&fit=crop&q=80",
            "desc": "Prescribed textbook for Class 10 Science comprising Chemistry, Biology, Physics with laboratory activities and concept summaries."
        },
        {
            "title": "Navneet Science and Technology Digest Part 1 - Class 10 SSC",
            "type": "book",
            "cat_slug": "digest-and-guides",
            "author": "Navneet Expert Panel",
            "publisher": "Navneet Education Limited",
            "isbn": "978-93-8923-456-7",
            "class": "Class 10",
            "subject": "Science",
            "language": "English",
            "price": 280.0,
            "discounted_price": 255.0,
            "stock": 35,
            "sku": "BK-NAV-SCI1-10",
            "featured": True,
            "bestseller": True,
            "image": "https://images.unsplash.com/photo-1497633762265-9d179a990aa6?w=600&auto=format&fit=crop&q=80",
            "desc": "Maharashtra State Board SSC Class 10 Science Part 1 digest. Complete question bank, chapter-wise solved examples, and previous SSC board exam questions."
        },
        {
            "title": "Navneet Mathematics Part 1 & 2 Digest Combo - Class 10",
            "type": "book",
            "cat_slug": "digest-and-guides",
            "author": "Navneet Academic Team",
            "publisher": "Navneet Education Limited",
            "isbn": "978-93-8923-470-3",
            "class": "Class 10",
            "subject": "Mathematics",
            "language": "English",
            "price": 420.0,
            "discounted_price": 380.0,
            "stock": 28,
            "sku": "BK-NAV-MATH-10",
            "featured": True,
            "bestseller": True,
            "image": "https://images.unsplash.com/photo-1509228468518-180dd4864904?w=600&auto=format&fit=crop&q=80",
            "desc": "Complete solved digest for Algebra and Geometry Class 10 SSC board students with theorems, solved problem sets, and practice challenge tests."
        },
        {
            "title": "Balbharati Marathi Kumarbharati Class 10 Textbook",
            "type": "book",
            "cat_slug": "school-textbooks",
            "author": "Maharashtra State Board Committee",
            "publisher": "Maharashtra State Bureau of Textbook Production (Balbharati)",
            "isbn": "978-81-9012-345-6",
            "class": "Class 10",
            "subject": "Marathi",
            "language": "Marathi",
            "price": 110.0,
            "discounted_price": 105.0,
            "stock": 40,
            "sku": "BK-MSB-MAR10",
            "featured": False,
            "bestseller": True,
            "image": "https://images.unsplash.com/photo-1456513080510-7bf3a84b82f8?w=600&auto=format&fit=crop&q=80",
            "desc": "Official Balbharati Marathi textbook for 10th standard Maharashtra State Board students with prose, poetry, and grammar sections."
        },
        {
            "title": "NCERT Mathematics Class 8 Textbook",
            "type": "book",
            "cat_slug": "school-textbooks",
            "author": "NCERT Editorial Panel",
            "publisher": "NCERT",
            "isbn": "978-81-7450-814-0",
            "class": "Class 8",
            "subject": "Mathematics",
            "language": "English",
            "price": 135.0,
            "discounted_price": 125.0,
            "stock": 25,
            "sku": "BK-NCERT-M8",
            "featured": False,
            "bestseller": False,
            "image": "https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=600&auto=format&fit=crop&q=80",
            "desc": "NCERT Class 8 Mathematics textbook featuring Rational Numbers, Linear Equations, Quadrilaterals, Algebraic Expressions, and Mensuration."
        },
        {
            "title": "Target Publications English Kumarbharati Notes - Class 10",
            "type": "book",
            "cat_slug": "digest-and-guides",
            "author": "Target Editorial Board",
            "publisher": "Target Publications Pvt Ltd",
            "isbn": "978-93-8998-112-2",
            "class": "Class 10",
            "subject": "English",
            "language": "English",
            "price": 260.0,
            "discounted_price": 240.0,
            "stock": 22,
            "sku": "BK-TGT-ENG10",
            "featured": False,
            "bestseller": True,
            "image": "https://images.unsplash.com/photo-1512820790803-83ca734da794?w=600&auto=format&fit=crop&q=80",
            "desc": "Comprehensive English guide for Class 10 SSC with passage summaries, vocabulary, grammar exercises, and writing skills."
        },
        {
            "title": "NCERT Physics Part 1 & 2 Class 12 Set",
            "type": "book",
            "cat_slug": "school-textbooks",
            "author": "NCERT Physics Department",
            "publisher": "NCERT",
            "isbn": "978-81-7450-631-3",
            "class": "Class 12",
            "subject": "Physics",
            "language": "English",
            "price": 340.0,
            "discounted_price": 310.0,
            "stock": 18,
            "sku": "BK-NCERT-PHY12",
            "featured": True,
            "bestseller": False,
            "image": "https://images.unsplash.com/photo-1532094349884-543bc11b234d?w=600&auto=format&fit=crop&q=80",
            "desc": "Complete Physics textbook set for CBSE Class 12 and NEET/JEE entrance foundation. Electrostatics, Magnetism, Optics, and Modern Physics."
        },

        # --- Stationery Products ---
        {
            "title": "Classmate Long Notebook 172 Pages (A4 Size, Single Line)",
            "type": "stationery",
            "cat_slug": "notebooks",
            "author": None,
            "publisher": "ITC Classmate",
            "isbn": None,
            "class": "General",
            "subject": "Stationery",
            "language": "English",
            "price": 75.0,
            "discounted_price": 70.0,
            "stock": 150,
            "sku": "ST-NOTE-CL172",
            "featured": True,
            "bestseller": True,
            "image": "https://images.unsplash.com/photo-1583485088034-697b5bc54ccd?w=600&auto=format&fit=crop&q=80",
            "desc": "Premium ozone treated paper for ultra-smooth writing. Ideal for high school, college lectures, and coaching notes in Talegaon."
        },
        {
            "title": "Navneet Youva Spiral Long Notebook 300 Pages (A4)",
            "type": "stationery",
            "cat_slug": "notebooks",
            "author": None,
            "publisher": "Navneet Youva",
            "isbn": None,
            "class": "College",
            "subject": "Stationery",
            "language": "English",
            "price": 160.0,
            "discounted_price": 145.0,
            "stock": 60,
            "sku": "ST-NOTE-YUV300",
            "featured": False,
            "bestseller": True,
            "image": "https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=600&auto=format&fit=crop&q=80",
            "desc": "Hardbound wiro/spiral bound notebook with 300 micro-perforated pages. Durable polypropylene front cover."
        },
        {
            "title": "Doms Groove Triangle Graphite Pencils (Pack of 10 with Sharpener & Eraser)",
            "type": "stationery",
            "cat_slug": "pens-and-writing",
            "author": None,
            "publisher": "Doms Industries",
            "isbn": None,
            "class": "General",
            "subject": "Stationery",
            "language": "English",
            "price": 60.0,
            "discounted_price": 55.0,
            "stock": 100,
            "sku": "ST-PEN-DOMS10",
            "featured": False,
            "bestseller": True,
            "image": "https://images.unsplash.com/photo-1585336261026-7756f7093259?w=600&auto=format&fit=crop&q=80",
            "desc": "Ergonomic triangular grip pencils for fatigue-free handwriting. Pack includes 10 extra-dark 2B pencils plus premium dust-free eraser and sharpener."
        },
        {
            "title": "Parker Vector Standard Blue Ink Roller Ball Pen",
            "type": "stationery",
            "cat_slug": "pens-and-writing",
            "author": None,
            "publisher": "Parker Pens",
            "isbn": None,
            "class": "General",
            "subject": "Writing",
            "language": "English",
            "price": 350.0,
            "discounted_price": 315.0,
            "stock": 15,
            "sku": "ST-PEN-PARKER-VEC",
            "featured": True,
            "bestseller": False,
            "image": "https://images.unsplash.com/photo-1583485088034-697b5bc54ccd?w=600&auto=format&fit=crop&q=80",
            "desc": "Authentic Parker Vector rollerball pen with iconic arrow clip and stainless steel trim. Smooth flowing ink for signatures and executive writing."
        },
        {
            "title": "Reynolds 045 Fine Carbure Ball Pen (Box of 20 Pens - Blue)",
            "type": "stationery",
            "cat_slug": "pens-and-writing",
            "author": None,
            "publisher": "Reynolds India",
            "isbn": None,
            "class": "General",
            "subject": "Writing",
            "language": "English",
            "price": 200.0,
            "discounted_price": 180.0,
            "stock": 45,
            "sku": "ST-PEN-REYN20",
            "featured": False,
            "bestseller": True,
            "image": "https://images.unsplash.com/photo-1585336261026-7756f7093259?w=600&auto=format&fit=crop&q=80",
            "desc": "Classic trusted Reynolds 045 ball pen with laser tip technology. 20 pens box for school, office, and competitive exams."
        },
        {
            "title": "Camlin Kokuyo Student Water Color Cake Set (24 Shades with Brush)",
            "type": "stationery",
            "cat_slug": "art-and-craft",
            "author": None,
            "publisher": "Kokuyo Camlin",
            "isbn": None,
            "class": "General",
            "subject": "Art",
            "language": "English",
            "price": 180.0,
            "discounted_price": 165.0,
            "stock": 35,
            "sku": "ST-ART-CAM24",
            "featured": True,
            "bestseller": True,
            "image": "https://images.unsplash.com/photo-1513364776144-60967b0f800f?w=600&auto=format&fit=crop&q=80",
            "desc": "24 vibrant shades made from fine pigments with superior transparency and smooth flow. Includes synthetic round hair brush."
        },
        {
            "title": "Nataraj Mathematical Drawing Instruments Geometry Box",
            "type": "stationery",
            "cat_slug": "school-supplies",
            "author": None,
            "publisher": "Hindustan Pencils",
            "isbn": None,
            "class": "School",
            "subject": "Mathematics",
            "language": "English",
            "price": 120.0,
            "discounted_price": 110.0,
            "stock": 70,
            "sku": "ST-GEO-NATARAJ",
            "featured": False,
            "bestseller": True,
            "image": "https://images.unsplash.com/photo-1509228468518-180dd4864904?w=600&auto=format&fit=crop&q=80",
            "desc": "Complete student geometry box containing rust-resistant compass, divider, set squares, 180-degree protractor, 15cm ruler, and mini pencil."
        },
        {
            "title": "JK Copier A4 Paper 75 GSM (500 Sheets Ream)",
            "type": "stationery",
            "cat_slug": "office-stationery",
            "author": None,
            "publisher": "JK Paper Ltd",
            "isbn": None,
            "class": "Office",
            "subject": "Printing",
            "language": "English",
            "price": 380.0,
            "discounted_price": 350.0,
            "stock": 4,  # Intentionally low stock to demonstrate low-stock alert!
            "sku": "ST-OFF-JK500",
            "featured": False,
            "bestseller": False,
            "image": "https://images.unsplash.com/photo-1583485088034-697b5bc54ccd?w=600&auto=format&fit=crop&q=80",
            "desc": "High brightness multi-purpose copier paper for laser, inkjet printers and xerox copying. Crisp contrast printing."
        }
    ]

    for p in products_data:
        cat_id = cat_map.get(p["cat_slug"])
        prod_slug = slugify(p["title"])
        product = Product(
            title=p["title"],
            slug=prod_slug,
            product_type=p["type"],
            category_id=cat_id,
            author=p["author"],
            publisher=p["publisher"],
            isbn=p["isbn"],
            educational_class=p["class"],
            subject=p["subject"],
            language=p["language"],
            price=p["price"],
            discounted_price=p["discounted_price"],
            stock_quantity=p["stock"],
            low_stock_threshold=5,
            sku=p["sku"],
            description=p["desc"],
            image_url=p["image"],
            is_featured=p["featured"],
            is_bestseller=p["bestseller"],
            is_active=True
        )
        db.add(product)
        db.flush()

        # Seed initial inventory log
        db.add(InventoryLog(
            product_id=product.id,
            change_amount=product.stock_quantity,
            previous_stock=0,
            new_stock=product.stock_quantity,
            reason="initial_shop_inventory_seed"
        ))

        # Add a sample review for bestseller products
        if p["bestseller"]:
            db.add(Review(
                product_id=product.id,
                user_id=test_customer.id if test_customer else None,
                customer_name="Sanjay Deshmukh (Talegaon)",
                rating=5,
                comment="Original edition and very quick delivery in Talegaon! Chaitanya Stationers is always our trusted shop.",
                is_approved=True
            ))

    # 4. Coupons
    coupons = [
        Coupon(
            code="WELCOME10",
            discount_percent=10.0,
            min_order_value=200.0,
            max_discount_amount=150.0,
            is_active=True
        ),
        Coupon(
            code="TALEGAON50",
            discount_percent=15.0,
            min_order_value=350.0,
            max_discount_amount=50.0,
            is_active=True
        )
    ]
    for c in coupons:
        db.add(c)

    db.commit()
    logger.info("Chaitanya Stationers database successfully seeded!")
