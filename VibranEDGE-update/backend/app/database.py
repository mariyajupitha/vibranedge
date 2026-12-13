import os
from pathlib import Path
from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker, declarative_base

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BASE_DIR / "data"
DATA_DIR.mkdir(parents=True, exist_ok=True)

DEFAULT_DB = (DATA_DIR / "vibranedge.db").as_posix()
DB_PATH = os.getenv("VIBRANEDGE_DB_PATH", DEFAULT_DB)
Path(DB_PATH).parent.mkdir(parents=True, exist_ok=True)

DATABASE_URL = f"sqlite:///{Path(DB_PATH).as_posix()}"

engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False})
SessionLocal = sessionmaker(bind=engine, autoflush=False)
Base = declarative_base()


def ensure_schema_columns():
    """Safely add new telemetry columns if upgrading an existing SQLite database."""
    migrations = {
        "readings": [
            ("rpm", "FLOAT DEFAULT 1450.0"),
            ("peak_accel_g", "FLOAT DEFAULT 0.0"),
            ("peak_freq_hz", "FLOAT DEFAULT 24.2"),
            ("delta_t_c", "FLOAT DEFAULT 16.1"),
            ("classification", "VARCHAR DEFAULT 'NORMAL OPERATION'"),
            ("confidence", "FLOAT DEFAULT 99.0"),
            ("rul_hours", "FLOAT DEFAULT 4820.0"),
            ("inference_ms", "FLOAT DEFAULT 3.2"),
        ],
        "alerts": [
            ("classification", "VARCHAR"),
            ("confidence", "FLOAT"),
        ],
    }
    with engine.begin() as conn:
        for table, cols in migrations.items():
            existing = {
                row[1]
                for row in conn.execute(text(f"PRAGMA table_info({table})")).fetchall()
            }
            for col_name, col_def in cols:
                if col_name not in existing:
                    conn.execute(text(f"ALTER TABLE {table} ADD COLUMN {col_name} {col_def}"))
