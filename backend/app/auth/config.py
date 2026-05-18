import os


SECRET_KEY = os.getenv("purple", "isticaa stipaa")
ALGORITHM  = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60   