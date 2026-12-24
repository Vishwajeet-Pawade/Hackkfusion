import os
from pathlib import Path
from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker, declarative_base
from dotenv import load_dotenv

# Load backend/.env
env_path = Path(__file__).resolve().parent / ".env"
load_dotenv(dotenv_path=env_path)

DB_PATH = os.getenv("DB_PATH", "./grievance.db")
if not os.path.isabs(DB_PATH):
    DB_PATH = str((Path(__file__).resolve().parent / DB_PATH).resolve())

SQLALCHEMY_DATABASE_URL = f"sqlite:///{DB_PATH}"


def _attach_sqlite_pragmas(target_engine):
    """Enable SQLite WAL mode, busy_timeout, and safe concurrency pragmas on every connection."""
    @event.listens_for(target_engine, "connect")
    def _set_sqlite_pragma(dbapi_connection, connection_record):
        cursor = dbapi_connection.cursor()
        try:
            cursor.execute("PRAGMA journal_mode=WAL;")
            cursor.execute("PRAGMA busy_timeout=15000;")
            cursor.execute("PRAGMA synchronous=NORMAL;")
            cursor.execute("PRAGMA foreign_keys=ON;")
        except Exception:
            pass
        finally:
            cursor.close()


engine = create_engine(
    SQLALCHEMY_DATABASE_URL,
    connect_args={"check_same_thread": False, "timeout": 30.0},
    pool_size=50,
    max_overflow=50,
    pool_timeout=30,
)
_attach_sqlite_pragmas(engine)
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
        connect_args={"check_same_thread": False, "timeout": 30.0},
        pool_size=50,
        max_overflow=50,
        pool_timeout=30,
    )
    _attach_sqlite_pragmas(engine)
    SessionLocal.configure(bind=engine)

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
