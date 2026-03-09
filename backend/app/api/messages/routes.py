print("🔍 DEBUG: messages/routes.py IS BEING LOADED!")

"""
Message endpoints - the core AI interaction.

Educational Note: This is where the magic happens! When a user sends a message,
the main_chat_service orchestrates:

1. Context Building:
   - Loads project sources (with summaries)
   - Loads user and project memory
   - Builds dynamic system prompt

2. Claude API Call:
   - Sends conversation history + context
   - Provides tools: search_sources, store_memory, tavily_search

3. Tool Use Loop (Agentic Pattern):
   - Claude may call search_sources to query embeddings
   - Claude may call store_memory to save important info
   - Claude may call tavily_search for web search
   - Loop continues until Claude returns final text response

4. Response Handling:
   - Stores both user and assistant messages
   - Returns formatted response with citations

Routes:
- POST /projects/<id>/chats/<id>/messages - Send message, get AI response
"""
from flask import jsonify, request, current_app
from app.api.messages import messages_bp

print("🔍 DEBUG: messages/routes.py is being imported!")

from app.services.chat_services import main_chat_service

print("🔍 DEBUG: main_chat_service imported successfully!")


@messages_bp.route('/projects/<project_id>/chats/<chat_id>/messages', methods=['POST'])
def send_message(project_id, chat_id):
    """
    Send a message in a chat and get AI response.

    Educational Note: This endpoint is kept thin - all logic is delegated
    to main_chat_service. The service handles:
    1. Storing user message
    2. Building context with system prompt
    3. Calling Claude API
    4. Executing tool use loop
    5. Storing assistant response
    6. Syncing chat index

    Request Body:
        { "message": "Your question about the sources..." }

    Response:
        {
            "success": true,
            "user_message": { ... message object ... },
            "assistant_message": { ... message object with citations ... }
        }
    """
    print(f"🔍 DEBUG: send_message endpoint CALLED! project_id={project_id}, chat_id={chat_id}")
    
    try:
        data = request.get_json()
        print(f"🔍 DEBUG: Request data: {data}")

        if not data or 'message' not in data:
            print("🔍 DEBUG: No message in request data")
            return jsonify({
                'success': False,
                'error': 'Message is required'
            }), 400

        user_message_text = data['message']
        print(f"🔍 DEBUG: User message: {user_message_text[:50]}...")

        # Delegate all processing to main_chat_service
        # This is the RAG + agentic loop entry point
        print("🔍 DEBUG: Calling main_chat_service.send_message...")
        user_msg, assistant_msg = main_chat_service.send_message(
            project_id=project_id,
            chat_id=chat_id,
            user_message_text=user_message_text
        )
        print("🔍 DEBUG: main_chat_service.send_message completed successfully")

        return jsonify({
            'success': True,
            'user_message': user_msg,
            'assistant_message': assistant_msg
        }), 200

    except ValueError as e:
        # Chat or project not found
        print(f"🔍 DEBUG: ValueError: {e}")
        return jsonify({
            'success': False,
            'error': str(e)
        }), 404
    except Exception as e:
        print(f"🔍 DEBUG: Exception: {type(e).__name__}: {e}")
        current_app.logger.error(f"Error sending message: {e}")
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500