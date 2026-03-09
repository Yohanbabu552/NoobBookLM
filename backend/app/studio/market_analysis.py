from flask import request, Blueprint
from backend.app.services.research import deep_research_agent

@studio_bp.route('/market_analysis', methods=['POST'])
def generate_market_analysis():
    content = request.json.get('content', '')
    
    # Use YOUR existing FREE research agent
    query = f"{content} market analysis competitors revenue trends market cap 6 months"
    result = deep_research_agent(query, max_iterations=3)
    
    return {
        "title": "📊 Market Analysis Report",
        "content": result,
        "type": "market_analysis",
        "citations": True
    }
