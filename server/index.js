// Simple Express + MongoDB + Socket.IO server for WhatsApp Web Clone
const express = require('express');
const cors = require('cors');
const { MongoClient, ObjectId } = require('mongodb');
const http = require('http');

const app = express();
app.use(cors());
app.use(express.json());

const server = http.createServer(app);
const io = require('socket.io')(server, { cors: { origin: '*' } });

const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017';
const DB = 'whatsapp';
const COLL = 'processed_messages';

let col;
async function init(){
  const client = new MongoClient(MONGO_URI);
  await client.connect();
  col = client.db(DB).collection(COLL);
  // ensure simple index
  await col.createIndex({ wa_id: 1, timestamp: -1 });
  console.log('Connected to MongoDB');
}
init().catch(err => console.error('DB init error', err));

app.get('/conversations', async (req, res) => {
  try {
    const agg = [
      { $sort: { timestamp: -1 } },
      { $group: {
          _id: '$wa_id',
          lastMessage: { $first: '$text' },
          lastTimestamp: { $first: '$timestamp' },
          unreadCount: { $sum: { $cond: [{ $and: [ { $eq: ['$from_me', false] }, { $ne: ['$status', 'read'] } ] }, 1, 0 ] } },
          name: { $first: '$name' }
      }},
      { $sort: { lastTimestamp: -1 } }
    ];
    const list = await col.aggregate(agg).toArray();
    res.json(list.map(i => ({
      wa_id: i._id,
      name: i.name,
      lastMessage: i.lastMessage,
      lastTimestamp: i.lastTimestamp,
      unreadCount: i.unreadCount
    })));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/conversations/:wa_id', async (req, res) => {
  try {
    const wa_id = req.params.wa_id;
    const messages = await col.find({ wa_id }).sort({ timestamp: 1 }).toArray();
    res.json(messages);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/messages', async (req, res) => {
  try {
    const { wa_id, text, name } = req.body;
    if (!wa_id || !text) return res.status(400).json({ error: 'wa_id & text required' });
    const doc = {
      msg_id: `local-${Date.now()}`,
      meta_msg_id: null,
      wa_id,
      from_me: true,
      text,
      type: 'text',
      timestamp: new Date(),
      status: 'sent',
      name: name || null,
      raw_payload: { local: true }
    };
    const r = await col.insertOne(doc);
    const inserted = { _id: r.insertedId, ...doc };
    io.emit('message:new', inserted);
    res.json(inserted);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/status', async (req, res) => {
  try {
    const { msg_id, meta_msg_id, status } = req.body;
    const filter = msg_id ? { msg_id } : (meta_msg_id ? { meta_msg_id } : null);
    if (!filter) return res.status(400).json({ error: 'msg_id or meta_msg_id required' });
    await col.updateOne(filter, { $set: { status } });
    const updated = await col.findOne(filter);
    io.emit('message:update', updated);
    res.json({ ok: true, updated });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

io.on('connection', socket => {
  console.log('socket connected', socket.id);
});

const PORT = process.env.PORT || 4000;
server.listen(PORT, () => console.log(`Server listening on ${PORT}`));