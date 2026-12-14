import io
import re
import logging
from typing import Dict, Any, List
import pandas as pd
from sqlalchemy.orm import Session
from backend.app.models.entities import Product, Category, InventoryLog

logger = logging.getLogger(__name__)

def slugify(text: str) -> str:
    text = text.lower().strip()
    text = re.sub(r'[^\w\s-]', '', text)
    text = re.sub(r'[\s_-]+', '-', text)
    return text.strip('-')

class ImportExportService:
    @staticmethod
    def get_sample_csv_content() -> str:
        """
        Returns a sample CSV formatted string for shopkeeper bulk product uploads.
        """
        sample_rows = [
            "Title,Product Type,Category,Author,Publisher,ISBN,Class,Subject,Language,Price,Discounted Price,Stock,Description,Featured,Bestseller",
            "NCERT Mathematics Class 10,book,School Textbooks,NCERT,NCERT,9788174506344,Class 10,Mathematics,English,160,150,50,Complete NCERT textbook for CBSE and State Board Class 10 Mathematics,true,true",
            "Navneet Science & Technology Digest Class 10,book,Digest & Guides,Navneet Editorial Board,Navneet,9789389234567,Class 10,Science,English,280,260,35,Comprehensive digest and question bank for Maharashtra State Board SSC,true,true",
            "Balbharati Marathi Kumarbharati Class 9,book,School Textbooks,State Board,Maharashtra State Bureau,9788190123456,Class 9,Marathi,Marathi,120,110,40,Official Maharashtra State Board Balbharati textbook,false,true",
            "Classmate Long Notebook 172 Pages (A4),stationery,Notebooks & Registers,,,Classmate,General,Stationery,English,75,70,120,Single line spiral notebook with smooth pages and index page,false,true",
            "Doms Groove Triangle Pencils Pack of 10,stationery,Pens & Writing Supplies,,,Doms,General,Stationery,English,60,55,80,Pack of 10 extra dark lead pencils with sharpener and eraser,false,false",
            "Camel Student Water Color Cake 24 Shades,stationery,Art & Craft Supplies,,,Kokuyo Camlin,General,Art,English,180,165,25,Vibrant 24 cakes watercolor set for school drawing and painting,false,true"
        ]
        return "\n".join(sample_rows)

    @staticmethod
    def process_bulk_file(db: Session, file_contents: bytes, filename: str) -> Dict[str, Any]:
        """
        Parses CSV or Excel file and upserts products into the database.
        """
        try:
            if filename.endswith(".csv"):
                df = pd.read_csv(io.BytesIO(file_contents))
            elif filename.endswith((".xlsx", ".xls")):
                df = pd.read_excel(io.BytesIO(file_contents))
            else:
                raise ValueError("Unsupported file format. Please upload a .csv or .xlsx file.")
        except Exception as e:
            logger.error(f"Failed to read file: {e}")
            raise ValueError(f"Could not parse uploaded spreadsheet: {str(e)}")

        # Normalize column headers
        df.columns = [str(c).strip().lower().replace(" ", "_").replace("&", "and") for c in df.columns]

        # Field alias mapping
        col_map = {
            "sku": ["sku", "sku_code", "item_code", "product_code"],
            "title": ["title", "book_name", "product_name", "name", "item_name"],
            "product_type": ["product_type", "type", "item_type"],
            "category": ["category", "book_category", "category_name"],
            "author": ["author", "author_name", "writer"],
            "publisher": ["publisher", "publication", "brand_publisher", "brand", "brand_name"],
            "isbn": ["isbn", "isbn_code", "barcode"],
            "class": ["class", "educational_class", "standard", "standard_class", "std", "grade"],
            "subject": ["subject", "sub_category", "subcategory"],
            "language": ["language", "medium"],
            "price": ["price", "mrp", "mrp_inr", "mrp_(inr)", "price_inr", "regular_price", "rate", "unit_price"],
            "discounted_price": ["discounted_price", "offer_price", "selling_price", "sale_price", "selling_price_inr"],
            "stock": ["stock", "stock_quantity", "quantity", "qty", "available_stock"],
            "description": ["description", "details", "desc"],
            "featured": ["featured", "is_featured"],
            "bestseller": ["bestseller", "is_bestseller"],
            "image_url": ["image_url", "image", "photo_url"]
        }

        def parse_number(val):
            if val is None or pd.isna(val):
                return None
            cleaned = re.sub(r"[^\d.\-]", "", str(val).strip())
            if not cleaned:
                return None
            return float(cleaned)

        def infer_product_type(raw_type, category_str, sku_str):
            if raw_type is not None and str(raw_type).strip():
                t = str(raw_type).strip().lower()
                return "stationery" if "station" in t else "book"
            cat_l = (str(category_str or "").lower())
            sku_l = (str(sku_str or "").lower())
            stationery_keywords = (
                "notebook", "pen", "pencil", "eraser", "sharpener", "geometry",
                "scale", "ruler", "school supplies", "art", "craft", "office",
                "stationery", "register", "glue", "stapler", "crayon", "pastel",
            )
            if any(k in cat_l for k in stationery_keywords):
                return "stationery"
            if sku_l.startswith(("nb-", "pn-", "pc-", "er-", "sh-", "gm-", "sc-", "st-")):
                return "stationery"
            return "book"

        def infer_language(raw_lang, subject_str, title_str):
            if raw_lang is not None and str(raw_lang).strip():
                return str(raw_lang).strip()
            combined = f"{subject_str or ''} {title_str or ''}".lower()
            if "marathi" in combined:
                return "Marathi"
            if "hindi" in combined:
                return "Hindi"
            if "sanskrit" in combined:
                return "Sanskrit"
            return "English"

        def get_val(row, field_key, default=None):
            for candidate in col_map.get(field_key, []):
                if candidate in row and pd.notna(row[candidate]):
                    return row[candidate]
            return default

        inserted = 0
        updated = 0
        errors = []

        # Category cache to avoid repetitive queries
        category_cache = {c.name.lower(): c for c in db.query(Category).all()}
        category_slug_cache = {c.slug: c for c in db.query(Category).all()}

        for index, row in df.iterrows():
            row_num = index + 2  # 1-indexed header + row
            title = get_val(row, "title")
            if not title or str(title).strip() == "":
                errors.append(f"Row {row_num}: Skipped due to missing title/book name.")
                continue

            title = str(title).strip()
            raw_price = get_val(row, "price")
            try:
                parsed_price = parse_number(raw_price)
                if parsed_price is None or parsed_price <= 0:
                    errors.append(f"Row {row_num} ('{title}'): Skipped due to missing or invalid price/MRP.")
                    continue
                price = round(parsed_price, 2)
            except (ValueError, TypeError):
                errors.append(f"Row {row_num} ('{title}'): Skipped due to invalid price '{raw_price}'.")
                continue

            raw_disc_price = get_val(row, "discounted_price")
            discounted_price = None
            if raw_disc_price is not None and pd.notna(raw_disc_price):
                try:
                    parsed_disc = parse_number(raw_disc_price)
                    if parsed_disc is not None and parsed_disc > 0:
                        discounted_price = round(parsed_disc, 2)
                except (ValueError, TypeError):
                    discounted_price = None

            raw_stock = get_val(row, "stock", 10)
            try:
                stock_quantity = max(0, int(round(parse_number(raw_stock))))
            except (ValueError, TypeError):
                stock_quantity = 10

            sku = str(get_val(row, "sku", "")).strip() or None
            raw_cat_for_type = get_val(row, "category")
            product_type = infer_product_type(get_val(row, "product_type"), raw_cat_for_type, sku)

            category_name = get_val(row, "category")
            category_id = None
            if category_name and str(category_name).strip():
                cat_clean = str(category_name).strip()
                cat_key = cat_clean.lower()
                cat_slug = slugify(cat_clean)
                
                if cat_key in category_cache:
                    category_id = category_cache[cat_key].id
                elif cat_slug in category_slug_cache:
                    category_id = category_slug_cache[cat_slug].id
                    category_cache[cat_key] = category_slug_cache[cat_slug]
                else:
                    # Check database directly
                    existing_cat = db.query(Category).filter(
                        (Category.name.ilike(cat_clean)) | (Category.slug == cat_slug)
                    ).first()
                    if existing_cat:
                        category_id = existing_cat.id
                        category_cache[cat_key] = existing_cat
                        category_slug_cache[existing_cat.slug] = existing_cat
                    else:
                        # Ensure unique slug
                        unique_cat_slug = cat_slug
                        cat_counter = 1
                        while db.query(Category).filter(Category.slug == unique_cat_slug).first():
                            unique_cat_slug = f"{cat_slug}-{cat_counter}"
                            cat_counter += 1

                        new_cat = Category(
                            name=cat_clean,
                            slug=unique_cat_slug,
                            category_type="books" if product_type == "book" else "stationery",
                            is_active=True
                        )
                        db.add(new_cat)
                        db.flush()
                        category_cache[cat_key] = new_cat
                        category_slug_cache[unique_cat_slug] = new_cat
                        category_id = new_cat.id

            author = str(get_val(row, "author", "")).strip() or None
            publisher = str(get_val(row, "publisher", "")).strip() or None
            isbn = str(get_val(row, "isbn", "")).strip() or None
            edu_class = str(get_val(row, "class", "")).strip() or None
            subject = str(get_val(row, "subject", "")).strip() or None
            language = infer_language(get_val(row, "language"), subject, title)
            description = str(get_val(row, "description", "")).strip() or None
            image_url = str(get_val(row, "image_url", "")).strip() or None
            
            is_featured = str(get_val(row, "featured", "false")).lower() in ["true", "1", "yes"]
            is_bestseller = str(get_val(row, "bestseller", "false")).lower() in ["true", "1", "yes"]

            base_slug = slugify(title)
            
            # Check if product with matching SKU, ISBN, or title already exists
            existing = None
            if sku:
                existing = db.query(Product).filter(Product.sku == sku).first()
            if not existing and isbn:
                existing = db.query(Product).filter(Product.isbn == isbn).first()
            if not existing:
                existing = db.query(Product).filter(Product.title == title).first()

            if existing:
                # Update existing
                existing.title = title
                existing.product_type = product_type
                existing.price = price
                existing.discounted_price = discounted_price
                prev_stock = existing.stock_quantity
                existing.stock_quantity = stock_quantity
                if sku:
                    existing.sku = sku
                if category_id:
                    existing.category_id = category_id
                if author:
                    existing.author = author
                if publisher:
                    existing.publisher = publisher
                if edu_class:
                    existing.educational_class = edu_class
                if subject:
                    existing.subject = subject
                if language:
                    existing.language = language
                if description:
                    existing.description = description
                if image_url:
                    existing.image_url = image_url
                existing.is_featured = is_featured
                existing.is_bestseller = is_bestseller
                existing.is_active = True
                
                # Log stock adjustment if changed
                if prev_stock != stock_quantity:
                    log = InventoryLog(
                        product_id=existing.id,
                        change_amount=stock_quantity - prev_stock,
                        previous_stock=prev_stock,
                        new_stock=stock_quantity,
                        reason="bulk_import_update"
                    )
                    db.add(log)
                updated += 1
            else:
                # Ensure unique slug
                unique_slug = base_slug
                counter = 1
                while db.query(Product).filter(Product.slug == unique_slug).first():
                    unique_slug = f"{base_slug}-{counter}"
                    counter += 1

                new_product = Product(
                    title=title,
                    slug=unique_slug,
                    sku=sku,
                    product_type=product_type,
                    category_id=category_id,
                    author=author,
                    publisher=publisher,
                    isbn=isbn,
                    educational_class=edu_class,
                    subject=subject,
                    language=language,
                    price=price,
                    discounted_price=discounted_price,
                    stock_quantity=stock_quantity,
                    description=description,
                    image_url=image_url,
                    is_featured=is_featured,
                    is_bestseller=is_bestseller,
                    is_active=True
                )
                db.add(new_product)
                db.flush()
                
                log = InventoryLog(
                    product_id=new_product.id,
                    change_amount=stock_quantity,
                    previous_stock=0,
                    new_stock=stock_quantity,
                    reason="bulk_import_new"
                )
                db.add(log)
                inserted += 1

        db.commit()
        return {
            "success": True,
            "total_rows_processed": len(df),
            "inserted": inserted,
            "updated": updated,
            "errors": errors
        }

import_export_service = ImportExportService()
