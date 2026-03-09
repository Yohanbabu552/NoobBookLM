from flask import Blueprint

# Create studio blueprint
studio_bp = Blueprint('studio', __name__, url_prefix='/api/app/studio')

# Import routes (Market Analysis first!)
from .market_analysis import *
