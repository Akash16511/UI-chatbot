##Testing Comment

from flask import Flask, request, jsonify, stream_with_context, Response
from flask_cors import CORS
import time
import requests

app = Flask(__name__)
CORS(app)

@app.route('/api/retrieval', methods=['POST'])
def retrieval():
    data = request.json
    payload = {
        "text": data.get("text", ""),
        "embedding": "dummy_embedding",
        "collection_name": "your-collection",
        "qdrant_host": "localhost",
        "qdrant_port": 6333,
        "search_type": "similarity",
        "k": 10
    }
    try:
        resp = requests.post("http://localhost:7000/v1/retrieval", json=payload)
        return jsonify(resp.json())
    except Exception as e:
        return jsonify({"error": str(e), "result": "Relevant context for: " + data.get("text", "")})

@app.route('/api/vllm', methods=['POST'])
def vllm():
    data = request.json
    user_query = data.get('query', '')
    context = data.get('context', '')
    payload = {
        "model": "Qwen/Qwen3-4B-Instruct-2507",
        "messages": [
            {"role": "user", "content": user_query + "\nContext: " + context}
        ],
        "max_tokens": 7,
        "temperature": 0
    }
    try:
        resp = requests.post("http://localhost:8000/v1/chat/completions", json=payload, stream=True, timeout=2)
        def generate():
            for chunk in resp.iter_content(chunk_size=1):
                if chunk:
                    yield chunk.decode()
        return Response(stream_with_context(generate()), mimetype='text/plain')
    except Exception:
        dummy_response = (
            'This is a dummy vLLM response.\n'
            f'User: {user_query}\nContext: {context}\n'
            'Replace this with real vLLM output when available.'
        )
        def generate():
            for c in dummy_response:
                yield c
                time.sleep(0.02)
        return Response(stream_with_context(generate()), mimetype='text/plain')
@app.route('/api/delete_chat', methods=['POST'])
def delete_chat():
    data = request.json
    chat_name = data.get('chat_name')
    # Simulate local deletion (in-memory, for demo)
    # In production, replace with persistent storage logic
    # This endpoint expects frontend to manage localStorage, but here is a placeholder
    return jsonify({"status": "deleted", "chat_name": chat_name})

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5000, debug=True)
