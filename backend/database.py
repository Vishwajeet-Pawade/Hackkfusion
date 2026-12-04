import os
from pathlib import Path
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, declarative_base
from dotenv import load_dotenv

# Load backend/.env
env_path = Path(__file__).resolve().parent / ".env"
load_dotenv(dotenv_path=env_path)

DB_PATH = os.getenv("DB_PATH", "./grievance.db")
if not os.path.isabs(DB_PATH):
    DB_PATH = str((Path(__file__).resolve().parent / DB_PATH).resolve())

SQLALCHEMY_DATABASE_URL = f"sqlite:///{DB_PATH}"

engine = create_engine(
    SQLALCHEMY_DATABASE_URL,
    connect_args={"check_same_thread": False}
)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()

def configure_db(db_path: str):
    """
    Dynamically rebinds engine and SessionLocal to a specified database path.
    Used for tests to ensure complete isolation from the production grievance.db.
    """
    global DB_PATH, SQLALCHEMY_DATABASE_URL, engine, SessionLocal
    DB_PATH = str(Path(db_path).resolve())
    os.environ["DB_PATH"] = DB_PATH
    SQLALCHEMY_DATABASE_URL = f"sqlite:///{DB_PATH}"
    if engine is not None:
        try:
            engine.dispose()
        except Exception:
            pass
    engine = create_engine(
        SQLALCHEMY_DATABASE_URL,
        connect_args={"check_same_thread": False}
    )
    SessionLocal.configure(bind=engine)

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
