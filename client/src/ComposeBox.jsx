import React, { useState } from 'react';
export default function ComposeBox({ onSend }) {
  const [text, setText] = useState('');
  const submit = () => {
    if (!text.trim()) return;
    onSend(text.trim());
    setText('');
  };
  return (
    <div className='compose'>
      <input value={text} onChange={e=>setText(e.target.value)} placeholder='Type a message' />
      <button onClick={submit}>Send</button>
    </div>
  );
}