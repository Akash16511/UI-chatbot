// Delete chat session by name
document.getElementById('delete-chat').onclick = () => {
  let history = JSON.parse(localStorage.getItem('chatHistory') || '{}');
  let names = Object.keys(history);
  if (names.length === 0) {
    alert('No saved sessions to delete.');
    return;
  }
  let pick = prompt('Saved sessions:\n' + names.join('\n') + '\n\nEnter name to delete:');
  if (pick && history[pick]) {
    delete history[pick];
    localStorage.setItem('chatHistory', JSON.stringify(history));
    // Call backend to notify deletion (optional, for future persistence)
    fetch('http://localhost:5000/api/delete_chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_name: pick })
    });
    alert('Deleted chat: ' + pick);
  }
};
// Modular chatbot UI logic

// Menu and user info popup logic
const menuBtn = document.getElementById('menu-btn');
const userBtn = document.getElementById('user-btn');
const menuPopup = document.getElementById('menu-popup');
const userPopup = document.getElementById('user-popup');

menuBtn.onclick = () => {
  menuPopup.classList.toggle('hidden');
  userPopup.classList.add('hidden');
};
userBtn.onclick = () => {
  userPopup.classList.toggle('hidden');
  menuPopup.classList.add('hidden');
};
document.body.onclick = (e) => {
  if (!menuBtn.contains(e.target) && !menuPopup.contains(e.target)) {
    menuPopup.classList.add('hidden');
  }
  if (!userBtn.contains(e.target) && !userPopup.contains(e.target)) {
    userPopup.classList.add('hidden');
  }
};

// Chat logic with session memory
const sendBtn = document.getElementById('send-btn');
const userQuery = document.getElementById('user-query');
const chatHistory = document.getElementById('chat-history');

let sessionMessages = [];

function appendMessage(role, text, timestamp) {
  const msgDiv = document.createElement('div');
  msgDiv.className = `chat-message ${role}`;
  const icon = document.createElement('img');
  icon.className = 'chat-icon';
  icon.src = role === 'user' ? 'assets/user.png' : 'assets/agent.png';
  icon.alt = role;
  const meta = document.createElement('div');
  meta.className = 'chat-meta';
  const dateObj = timestamp ? new Date(timestamp) : new Date();
  meta.textContent = dateObj.toLocaleString();
  const bubble = document.createElement('div');
  bubble.className = 'chat-bubble';
  bubble.textContent = text;
  msgDiv.appendChild(meta);
  msgDiv.appendChild(icon);
  msgDiv.appendChild(bubble);
  chatHistory.appendChild(msgDiv);
  chatHistory.scrollTop = chatHistory.scrollHeight;
}

// Backend API: Retrieval
function backendRetrieval(query) {
  return fetch('http://localhost:5000/api/retrieval', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: query })
  })
    .then(res => res.json());
}

// Backend API: vLLM streaming
function backendVLLMStream(query, retrievalResult, onChunk) {
  fetch('http://localhost:5000/api/vllm', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, context: retrievalResult.result })
  })
    .then(res => {
      const reader = res.body.getReader();
      function read() {
        reader.read().then(({ done, value }) => {
          if (done) return;
          onChunk(new TextDecoder().decode(value));
          read();
        });
      }
      read();
    });
}

function sendQuery() {
  const query = userQuery.value.trim();
  if (!query) return;
  const now = new Date();
  appendMessage('user', query, now);
  sessionMessages.push({ role: 'user', content: query, timestamp: now });
  userQuery.value = '';
  backendRetrieval(query).then(retrievalResult => {
    let agentMsg = { role: 'agent', content: '', timestamp: new Date() };
    sessionMessages.push(agentMsg);
    const msgDiv = document.createElement('div');
    msgDiv.className = 'chat-message agent';
    const icon = document.createElement('img');
    icon.className = 'chat-icon';
    icon.src = 'assets/agent.png';
    icon.alt = 'agent';
    const bubble = document.createElement('div');
    bubble.className = 'chat-bubble';
    const meta = document.createElement('div');
    meta.className = 'chat-meta';
    const agentTime = new Date();
    meta.textContent = agentTime.toLocaleString();
    msgDiv.appendChild(icon);
    msgDiv.appendChild(bubble);
    msgDiv.appendChild(meta);
    chatHistory.appendChild(msgDiv);
    chatHistory.scrollTop = chatHistory.scrollHeight;
    backendVLLMStream(query, retrievalResult, (chunk) => {
      bubble.textContent += chunk;
      agentMsg.content += chunk;
      chatHistory.scrollTop = chatHistory.scrollHeight;
    });
  });
}

sendBtn.onclick = sendQuery;
userQuery.addEventListener('keydown', function(e) {
  if (e.key === 'Enter') {
    sendQuery();
    e.preventDefault();
  }
});

// Menu actions
document.getElementById('new-chat').onclick = () => {
  chatHistory.innerHTML = '';
  sessionMessages = [];
};

document.getElementById('save-chat').onclick = () => {
  const chatName = prompt('Enter a name for this chat session:');
  if (chatName) {
    let history = JSON.parse(localStorage.getItem('chatHistory') || '{}');
    history[chatName] = sessionMessages;
    localStorage.setItem('chatHistory', JSON.stringify(history));
    alert('Chat saved as "' + chatName + '"!');
  }
};

// Optionally, add a way to view saved sessions (history)
document.getElementById('history').onclick = () => {
  let history = JSON.parse(localStorage.getItem('chatHistory') || '{}');
  let names = Object.keys(history);
  if (names.length === 0) {
    alert('No saved sessions.');
    return;
  }
  let pick = prompt('Saved sessions:\n' + names.join('\n') + '\n\nEnter name to load:');
  if (pick && history[pick]) {
    chatHistory.innerHTML = '';
    sessionMessages = history[pick].map(m => ({ ...m }));
    sessionMessages.forEach(m => appendMessage(m.role, m.content, m.timestamp));
  }
};
// Allow sending query with Enter key
userQuery.addEventListener('keydown', function(e) {
  if (e.key === 'Enter') {
    sendBtn.click();
    e.preventDefault();
  }
});
