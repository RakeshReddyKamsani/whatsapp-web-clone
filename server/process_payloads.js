// Simple payload processor - reads server/payloads/*.json and upserts messages/statuses
const fs = require('fs');
const path = require('path');
const { MongoClient } = require('mongodb');

const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017';
const DB = 'whatsapp';
const COLL = 'processed_messages';
const PAYLOAD_DIR = path.join(__dirname, 'payloads');

async function main(){
  const client = new MongoClient(MONGO_URI);
  await client.connect();
  const col = client.db(DB).collection(COLL);

  if (!fs.existsSync(PAYLOAD_DIR)){
    console.log('Create a payloads directory at', PAYLOAD_DIR, 'and drop JSON files there.');
    process.exit(0);
  }

  const files = fs.readdirSync(PAYLOAD_DIR).filter(f => f.endsWith('.json'));
  for (const f of files){
    try {
      const raw = fs.readFileSync(path.join(PAYLOAD_DIR, f), 'utf8');
      const payload = JSON.parse(raw);

      // Extract messages
      const messages = extractMessagesFromPayload(payload);
      for (const m of messages){
        const doc = {
          msg_id: m.id || m.msg_id || null,
          meta_msg_id: m.context && m.context.id || m.meta_msg_id || null,
          wa_id: m.from || m.to || m.wa_id,
          from_me: !!m.from_me,
          text: m.text || (m.body && m.body.toString()) || null,
          type: m.type || 'text',
          timestamp: m.timestamp ? new Date(m.timestamp*1000) : (m.ts ? new Date(m.ts*1000) : new Date()),
          status: m.status || 'received',
          name: m.name || null,
          raw_payload: m
        };
        const filter = doc.msg_id ? { msg_id: doc.msg_id } : (doc.meta_msg_id ? { meta_msg_id: doc.meta_msg_id } : { raw_payload: { $exists: true } });
        await col.updateOne(filter, { $setOnInsert: doc }, { upsert: true });
      }

      // Extract statuses
      const statuses = extractStatusesFromPayload(payload);
      for (const s of statuses){
        const filter = s.msg_id ? { msg_id: s.msg_id } : (s.meta_msg_id ? { meta_msg_id: s.meta_msg_id } : null);
        if (!filter) continue;
        await col.updateOne(filter, { $set: { status: s.status, timestamp: s.timestamp ? new Date(s.timestamp*1000) : new Date(), raw_payload_status: s } });
      }

      console.log('Processed', f);
    } catch (e) {
      console.error('Error', f, e.message);
    }
  }
  await client.close();
}

function extractMessagesFromPayload(payload){
  const out = [];
  if (payload.entry){
    for (const e of payload.entry){
      for (const ch of e.changes || []){
        const val = ch.value || {};
        if (val.messages) out.push(...val.messages);
      }
    }
  } else if (payload.messages) out.push(...payload.messages);
  return out;
}

function extractStatusesFromPayload(payload){
  const out = [];
  if (payload.entry){
    for (const e of payload.entry){
      for (const ch of e.changes || []){
        const val = ch.value || {};
        if (val.statuses) out.push(...val.statuses);
      }
    }
  } else if (payload.statuses) out.push(...payload.statuses);
  return out;
}

main().catch(err => { console.error(err); process.exit(1); });