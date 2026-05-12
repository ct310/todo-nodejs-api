// WebSocket处理逻辑
const { querySql } =require('./index');
//引入wsm模块的构造函数
const WebSocket = require('ws');
//实例化
// const wss = new WebSocketServer({ port: 8085 });

const MessageType={
  TEXT: 'text',
  RESONANCE: 'resonance',
  SYSTEM: 'system'
}

function initWebSocket(server){
    const wss = new WebSocket.Server({ server });
    console.log("服务器连接建立成功");
    //监听客户端连接
    wss.on('connection', (ws,req) => {
       console.log("客户端连接成功");
        const sessionId = new URLSearchParams(req.url.split('?')[1]).get('sessionId');
        ws.sessionId = sessionId;
        console.log(`新的WebSocket连接: ${sessionId}`);
        // 心跳检测
        const heartCheck = () => {
            if (!ws.isAlive) return ws.terminate();
            ws.isAlive = false;
            ws.ping();
        };
        const interval = setInterval(heartCheck, 30000);
        //监听客户端发送的消息
        ws.on('message', async (data) => {
            const message = JSON.parse(data);
            console.log(message)
            // 处理消息类型
            switch (message.type) {
                case 'text':
                    await handleMessage(sessionId, message);
                    broadcast(wss, sessionId, message);
                    break;
                case 'resonance':
                    await handleResonance(sessionId, message);
                    broadcast(wss, sessionId, message);
                    break;
            }
        });

        ws.on('close', () => {
            clearInterval(interval);
            console.log(`Connection closed for session: ${sessionId}`);
        });
    });


    
}

async function handleResonance(sessionId, message) {
    try {
      await querySql(
        `UPDATE resonance_rooms SET resonanceScore = resonanceScore + ?,
        resonancePoints = JSON_ARRAY_APPEND(resonancePoints, '$', ?)
        WHERE sessionId = ?`,
        [5, message.point, sessionId]
      );
    } catch (err) {
      console.error('共鸣点更新失败:', err);
    }
}
function broadcast(wss, sessionId, message) {
    wss.clients.forEach(client => {
      if (
        client.readyState === WebSocket.OPEN &&
        client.sessionId === sessionId
      ) {
        //消息时间戳
        const msgWithTime = {
          ...message,
          timestamp: new Date().getTime()
        };
        client.send(JSON.stringify(msgWithTime));
      }
    });
  }

async function handleMessage(sessionId, message) {
    try {
      await querySql(
        `INSERT INTO messages (sessionId, senderId,content, type, timestamp) VALUES (?,?, ?, ?, ?)`,
        [sessionId,message.senderId,message.content, MessageType.TEXT, new Date()]
      );
    } catch (err) {
      console.error('消息存储失败:', err);
    }
}
module.exports={
    initWebSocket
}