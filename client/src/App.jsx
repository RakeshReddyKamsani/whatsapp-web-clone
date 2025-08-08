import React, { useEffect, useState } from 'react';
import io from 'socket.io-client';
import ComposeBox from './ComposeBox';

const API = (import.meta.env.VITE_API_URL) || 'http://localhost:4000';
const socket = io(API);

export default function App(){
  const [conversations, setConversations] = useState([]);
  const [active, setActive] = useState(null);
  const [messages, setMessages] = useState([]);

  useEffect(()=>{
    fetch(`${API}/conversations`).then(r=>r.json()).then(setConversations).catch(console.error);

    socket.on('message:new', msg => {
      setConversations(prev => {
        const exists = prev.find(p => p.wa_id === msg.wa_id);
        if (exists) {
          return prev.map(p => p.wa_id === msg.wa_id ? {...p, lastMessage: msg.text, lastTimestamp: msg.timestamp} : p);
        } else {
          return [{ wa_id: msg.wa_id, name: msg.name, lastMessage: msg.text, lastTimestamp: msg.timestamp }, ...prev];
        }
      });
      if (active === msg.wa_id) setMessages(m => [...m, msg]);
    });

    socket.on('message:update', updated => {
      if (active === updated.wa_id){
        setMessages(m => m.map(x => x._id === updated._id ? updated : x));
      }
      // refresh list
      fetch(`${API}/conversations`).then(r=>r.json()).then(setConversations).catch(console.error);
    });

    return () => {
      socket.off('message:new');
      socket.off('message:update');
    }
  }, [active]);

  const openChat = async (wa_id) => {
    setActive(wa_id);
    const res = await fetch(`${API}/conversations/${wa_id}`);
    const msgs = await res.json();
    setMessages(msgs);
  };

  const sendMessage = async (text) => {
    if (!active) return;
    const res = await fetch(`${API}/messages`, {
      method: 'POST', headers: {'Content-Type':'application/json'},
      body: JSON.stringify({ wa_id: active, text })
    });
    const saved = await res.json();
    setMessages(m => [...m, saved]);
    setConversations(prev => prev.map(c => c.wa_id === active ? {...c, lastMessage: saved.text, lastTimestamp: saved.timestamp} : c));
  };

  return (
    <div className='app'>
      <aside className='sidebar'>
        <h2>Chats</h2>
        <div className='chat-list'>
          {conversations.map(c => (
            <div key={c.wa_id} className='chat-item' onClick={()=>openChat(c.wa_id)}>
              <div className='chat-name'>{c.name || c.wa_id}</div>
              <div className='chat-last'>{c.lastMessage}</div>
            </div>
          ))}
        </div>
      </aside>
      <main className='chat-area'>
        {active ? (
          <>
            <div className='messages'>
              {messages.map((m, idx) => (
                <div key={m._id || idx} className={`bubble ${m.from_me ? 'me' : 'them'}`}>
                  <div className='bubble-text'>{m.text}</div>
                  <div className='bubble-meta'>{new Date(m.timestamp).toLocaleString()} {m.from_me && ` • ${m.status}`}</div>
                </div>
              ))}
            </div>
            <ComposeBox onSend={sendMessage} />
          </>
        ) : (
          <div className='empty'>Select a chat to begin</div>
        )}
      </main>
    </div>
  );
}