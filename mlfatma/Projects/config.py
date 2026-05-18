"""
========================================================
  CONFIGURATION LOADER — reads from config.yaml
  Override any value via environment variable
========================================================
"""
import os
import yaml 
from pathlib import Path

# ─────────────────────────────────────────────
# LOAD YAML
# ─────────────────────────────────────────────
_CONFIG_PATH = Path(__file__).parent / "config.yaml"

with open(_CONFIG_PATH, "r") as f:
    _cfg = yaml.safe_load(f)

# ─────────────────────────────────────────────
# DATA
# ─────────────────────────────────────────────
INPUT_PATH = os.getenv(
    "RECO_INPUT_PATH",
    _cfg["data"]["input_path"]
)

# ─────────────────────────────────────────────
# MODEL PARAMETERS
# ─────────────────────────────────────────────
K_NEIGHBORS   = int(os.getenv("RECO_K_NEIGHBORS",   _cfg["model"]["k_neighbors"]))
TOP_N         = int(os.getenv("RECO_TOP_N",         _cfg["model"]["top_n"]))
MIN_POOL_SIZE = int(os.getenv("RECO_MIN_POOL_SIZE",  _cfg["model"]["min_pool_size"]))
SCORE_SEUIL   = int(os.getenv("RECO_SCORE_SEUIL",   _cfg["model"]["score_seuil"]))
HYBRID_WEIGHT = float(os.getenv("RECO_HYBRID_WEIGHT", _cfg["model"]["hybrid_weight"]))

# ─────────────────────────────────────────────
# LOGGING
# ─────────────────────────────────────────────
LOG_LEVEL = os.getenv("RECO_LOG_LEVEL", _cfg["logging"]["level"])
LOG_FILE  = os.getenv("RECO_LOG_FILE",  _cfg["logging"]["file"])
cfg = {
    "data":    {"input_path": INPUT_PATH},
    "model":   {"k_neighbors": K_NEIGHBORS, "top_n": TOP_N,
                "min_pool_size": MIN_POOL_SIZE, "score_seuil": SCORE_SEUIL,
                "hybrid_weight": HYBRID_WEIGHT},
    "logging": {"level": LOG_LEVEL, "file": LOG_FILE}
}