"""
Chaitanya Stationers, Talegaon
Admin Account Setup & Password Reset Utility

Run this script in terminal to create or update your private Admin account:
    python create_admin.py
"""

import sys
import getpass
sys.path.insert(0, '.')

from backend.app.database.session import SessionLocal, Base, engine
from backend.app.models.entities import User
from backend.app.core.security import get_password_hash

def setup_admin():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()

    print("=======================================================")
    print("  CHAITANYA STATIONERS - PRIVATE ADMIN SETUP UTILITY  ")
    print("=======================================================\n")

    email = input("Enter your personal Admin Email (e.g. owner@chaitanyastationers.com): ").strip().lower()
    if not email or "@" not in email:
        print("Error: Please provide a valid email address.")
        db.close()
        return

    full_name = input("Enter your Full Name (e.g. Chetan Padwal): ").strip()
    if not full_name:
        full_name = "Shop Owner"

    phone = input("Enter your Mobile / WhatsApp Number (optional): ").strip()

    # Password input (masked or fallback)
    try:
        password = getpass.getpass("Enter your Secret Admin Password: ").strip()
    except Exception:
        password = input("Enter your Secret Admin Password: ").strip()

    if len(password) < 6:
        print("Error: Password must be at least 6 characters.")
        db.close()
        return

    # Check if user already exists
    existing = db.query(User).filter(User.email == email).first()
    if existing:
        existing.full_name = full_name
        existing.phone_number = phone or existing.phone_number
        existing.hashed_password = get_password_hash(password)
        existing.role = "admin"
        existing.is_active = True
        db.commit()
        print(f"\n[SUCCESS] Existing account '{email}' updated and promoted to STORE ADMINISTRATOR!")
    else:
        new_admin = User(
            email=email,
            full_name=full_name,
            phone_number=phone or None,
            hashed_password=get_password_hash(password),
            role="admin",
            is_active=True
        )
        db.add(new_admin)
        db.commit()
        print(f"\n[SUCCESS] New private Admin account '{email}' created successfully!")

    # Ask if user wants to delete the default demo admin
    demo_admin = db.query(User).filter(User.email == "admin@chaitanyastationers.com").first()
    if demo_admin and demo_admin.email != email:
        print("\nNote: A default demo admin account (admin@chaitanyastationers.com) currently exists.")
        remove_demo = input("Do you want to DELETE the demo admin account now? (y/n) [Recommended: y]: ").strip().lower()
        if remove_demo in ['y', 'yes', '']:
            db.delete(demo_admin)
            db.commit()
            print("[SUCCESS] Demo admin account (admin@chaitanyastationers.com) has been permanently removed.")

    db.close()
    print("\n-------------------------------------------------------")
    print("You can now log in at http://localhost:3000/login or via")
    print("the Swagger API docs using your private credentials.")
    print("-------------------------------------------------------\n")

if __name__ == "__main__":
    setup_admin()
