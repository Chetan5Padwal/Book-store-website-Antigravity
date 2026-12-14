import re
from typing import Optional, List, Dict, Any, Tuple
from sqlalchemy.orm import Session
from sqlalchemy import or_, and_, desc, asc, func
from backend.app.models.entities import Product, Category

class AISearchQueryProcessor:
    """
    Architecture Hook for Future AI-Powered Semantic Search & Natural Language Query Understanding.
    Parses conversational queries into structured filter intents.
    Examples:
      - 'I need a mathematics book for Maharashtra State Board Class 10'
        -> extracted_class='Class 10', extracted_subject='Mathematics', keywords='Maharashtra State Board'
      - 'Find science books below ₹300'
        -> extracted_subject='Science', max_price=300.0
    """
    @classmethod
    def parse_natural_language_query(cls, query: str) -> Dict[str, Any]:
        result = {
            "cleaned_query": query,
            "extracted_class": None,
            "extracted_max_price": None,
            "extracted_subject": None,
            "inferred_type": None
        }
        if not query:
            return result

        normalized = query.lower()

        # Extract class patterns e.g. "class 10", "std 10", "10th", "class 12"
        class_match = re.search(r'\b(class|std|standard|grade)\s*(\d{1,2}|kg|nursery|lkg|ukg)\b', normalized)
        if not class_match:
            class_match = re.search(r'\b(\d{1,2})(st|nd|rd|th)\b', normalized)
            if class_match:
                result["extracted_class"] = f"Class {class_match.group(1)}"
        else:
            result["extracted_class"] = f"Class {class_match.group(2)}"

        # Extract price constraints e.g. "below 300", "under 500", "below ₹300"
        price_match = re.search(r'\b(below|under|less than|within)\s*(?:₹|rs\.?|inr)?\s*(\d+)', normalized)
        if price_match:
            try:
                result["extracted_max_price"] = float(price_match.group(2))
            except ValueError:
                pass

        # Identify subject clues
        subjects = ["mathematics", "maths", "math", "science", "physics", "chemistry", "biology",
                    "history", "geography", "civics", "marathi", "hindi", "english", "sanskrit",
                    "computer", "economics", "accountancy", "commerce"]
        for s in subjects:
            if re.search(rf'\b{s}\b', normalized):
                result["extracted_subject"] = s.capitalize()
                break

        # Identify product type clues
        if any(w in normalized for w in ["notebook", "pen", "pencil", "geometry box", "stationery", "eraser", "ruler", "compass"]):
            result["inferred_type"] = "stationery"
        elif any(w in normalized for w in ["book", "textbook", "novel", "guide", "digest", "ncert", "balbharati", "navneet"]):
            result["inferred_type"] = "book"

        return result


class SearchService:
    @staticmethod
    def search_products(
        db: Session,
        query: Optional[str] = None,
        product_type: Optional[str] = None,
        category_id: Optional[int] = None,
        category_slug: Optional[str] = None,
        educational_class: Optional[str] = None,
        subject: Optional[str] = None,
        publisher: Optional[str] = None,
        language: Optional[str] = None,
        min_price: Optional[float] = None,
        max_price: Optional[float] = None,
        in_stock_only: bool = False,
        is_featured: Optional[bool] = None,
        is_bestseller: Optional[bool] = None,
        sort_by: str = "relevance",  # "relevance", "price_asc", "price_desc", "newest", "bestseller"
        page: int = 1,
        limit: int = 12
    ) -> Tuple[List[Product], int, int]:
        """
        Executes an intelligent SQL database search across products with multi-token parsing,
        attributes matching, faceted filtering, and pagination.
        Returns: (items, total_count, total_pages)
        """
        db_query = db.query(Product).join(Product.category, isouter=True)
        
        # Only active products visible to public catalogue
        db_query = db_query.filter(Product.is_active == True)

        # Natural language / AI query preprocessing
        if query and query.strip():
            raw_q = query.strip()
            ai_info = AISearchQueryProcessor.parse_natural_language_query(raw_q)
            
            # If user didn't explicitly specify educational_class or max_price in filters,
            # use AI inferred hints
            if not educational_class and ai_info.get("extracted_class"):
                educational_class = ai_info["extracted_class"]
            if not max_price and ai_info.get("extracted_max_price"):
                max_price = ai_info["extracted_max_price"]
            if not product_type and ai_info.get("inferred_type"):
                product_type = ai_info["inferred_type"]

            # Tokenize query for flexible word matching
            # E.g. "Class 10 Mathematics" or "NCERT Science"
            tokens = [t.strip() for t in raw_q.split() if len(t.strip()) > 0]
            
            token_filters = []
            for token in tokens:
                t_term = f"%{token}%"
                token_filter = or_(
                    Product.title.ilike(t_term),
                    Product.author.ilike(t_term),
                    Product.publisher.ilike(t_term),
                    Product.isbn.ilike(t_term),
                    Product.subject.ilike(t_term),
                    Product.educational_class.ilike(t_term),
                    Product.language.ilike(t_term),
                    Product.description.ilike(t_term),
                    Product.sku.ilike(t_term),
                    Category.name.ilike(t_term)
                )
                token_filters.append(token_filter)

            if token_filters:
                # All search tokens should match somewhere in the product metadata
                db_query = db_query.filter(and_(*token_filters))

        # Explicit filters
        if product_type and product_type.lower() != "all":
            db_query = db_query.filter(Product.product_type == product_type.lower())

        if category_id:
            db_query = db_query.filter(Product.category_id == category_id)

        if category_slug:
            db_query = db_query.filter(Category.slug == category_slug)

        if educational_class and educational_class.lower() != "all":
            cls_clean = educational_class.strip()
            # Prevent 'Class 1' from matching 'Class 10', 'Class 11', 'Class 12'
            m = re.fullmatch(r"(?:class|std)\s*(\d{1,2})(?:\s+(science|commerce|arts))?", cls_clean, re.I)
            if m:
                num = int(m.group(1))
                stream = (m.group(2) or "").lower()
                suffix = {1: "st", 2: "nd", 3: "rd"}.get(num, "th")
                if stream:
                    candidates = [
                        f"class {num} {stream}",
                        f"{num}{suffix} std {stream}",
                        f"std {num} {stream}",
                    ]
                else:
                    candidates = [
                        f"class {num}",
                        f"{num}{suffix} std",
                        f"std {num}",
                        f"class {num} science",
                        f"class {num} commerce",
                        f"class {num} arts",
                        f"{num}{suffix} std science",
                    ]
                db_query = db_query.filter(func.lower(Product.educational_class).in_(candidates))
            else:
                db_query = db_query.filter(func.lower(Product.educational_class) == cls_clean.lower())

        if subject and subject.lower() != "all":
            db_query = db_query.filter(func.lower(Product.subject) == subject.strip().lower())

        if publisher and publisher.lower() != "all":
            db_query = db_query.filter(func.lower(Product.publisher) == publisher.strip().lower())

        if language and language.lower() != "all":
            db_query = db_query.filter(func.lower(Product.language) == language.strip().lower())

        if min_price is not None:
            effective_price = func.coalesce(Product.discounted_price, Product.price)
            db_query = db_query.filter(effective_price >= min_price)

        if max_price is not None:
            effective_price = func.coalesce(Product.discounted_price, Product.price)
            db_query = db_query.filter(effective_price <= max_price)

        if in_stock_only:
            db_query = db_query.filter(Product.stock_quantity > 0)

        if is_featured is not None:
            db_query = db_query.filter(Product.is_featured == is_featured)

        if is_bestseller is not None:
            db_query = db_query.filter(Product.is_bestseller == is_bestseller)

        # Sorting
        effective_price = func.coalesce(Product.discounted_price, Product.price)
        if sort_by == "price_asc":
            db_query = db_query.order_by(asc(effective_price))
        elif sort_by == "price_desc":
            db_query = db_query.order_by(desc(effective_price))
        elif sort_by == "newest":
            db_query = db_query.order_by(desc(Product.created_at))
        elif sort_by == "bestseller":
            db_query = db_query.order_by(desc(Product.is_bestseller), desc(Product.stock_quantity))
        else:
            # Default relevance / featured
            db_query = db_query.order_by(desc(Product.is_featured), desc(Product.is_bestseller), desc(Product.id))

        total_count = db_query.count()
        total_pages = (total_count + limit - 1) // limit if limit > 0 else 1

        offset = (page - 1) * limit
        items = db_query.offset(offset).limit(limit).all()

        return items, total_count, total_pages

search_service = SearchService()
