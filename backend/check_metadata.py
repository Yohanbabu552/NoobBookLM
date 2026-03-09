# backend/check_metadata.py
import json
from pathlib import Path

# Find the most recent chat JSON file
projects_dir = Path("data/projects")
chat_files = list(projects_dir.glob("*/chats/*.json"))

if not chat_files:
    print("❌ No chat files found!")
    exit()

# Get the most recently modified chat file
latest_chat = max(chat_files, key=lambda p: p.stat().st_mtime)
print(f"📂 Checking: {latest_chat}")
print()

# Load and inspect the chat
with open(latest_chat, 'r', encoding='utf-8') as f:
    chat_data = json.load(f)

messages = chat_data.get("messages", [])
print(f"📊 Total messages: {len(messages)}")
print()

# Find the last assistant message
for msg in reversed(messages):
    if msg.get("role") == "assistant":
        print("✅ Last assistant message found!")
        print()
        print(f"📝 Content (first 200 chars): {msg.get('content', '')[:200]}...")
        print()
        
        metadata = msg.get("metadata", {})
        citation_metadata = metadata.get("citation_metadata", {})
        
        if citation_metadata:
            print("🎉 CITATION METADATA FOUND!")
            print(json.dumps(citation_metadata, indent=2))
        else:
            print("❌ NO CITATION METADATA!")
            print("📋 Full metadata in message:")
            print(json.dumps(metadata, indent=2))
        
        break
else:
    print("❌ No assistant messages found!")