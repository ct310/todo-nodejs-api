const { querySql, queryOne } = require('../utils/index');
const md5 = require('../utils/md5');
const jwt = require('jsonwebtoken');
const { 
  CODE_ERROR,
  CODE_SUCCESS, 
  PRIVATE_KEY
} = require('../utils/constant');
const socketIO = require('socket.io');
const { decode } = require('../utils/user-jwt');

// 消息类型常量
const MESSAGE_TYPES = {
    TEXT: 1,
    SYSTEM: 2,
    IMAGE: 3
};

// 初始化Socket服务
function initSocket(server) {
    const io = socketIO(server, {
        path: '/ws', // 明确指定路径
        cors: {
          origin: 'http://localhost:8080', // 限定本地访问
          methods: ['GET', 'POST']
        }
      });
    //连接验证中间件
    io.use(async (socket, next) => {
        try {
            const token = socket.handshake.auth.token; 
            if (!token) {
                return next(new Error('未提供token'));
            }
            const decoded = jwt.verify(token, PRIVATE_KEY);
            const userId = decoded.userId;
            const user = await queryOne('SELECT * FROM user WHERE id = ?', [userId]);
            if (!user) {
                return next(new Error('用户不存在'));
            }
            socket.user = user;
            next();
        } catch (error) {
            next(new Error('认证失败'));
        }
    });
    io.on('connection', (socket) => {
        console.log(`用户连接: ${socket.user.id}`);
        //加入房间
        socket.on('joinRoom', async(roomId) => {
           try {
            await handleJoinRoom(socket, roomId);
           } catch (error) {
                socket.emit('error', { code: CODE_ERROR, msg: error.message });
           }
        });

        //发送消息
        socket.on('send-message', async (message) => {
            try {
                await handleSendMessage(socket, message);
            } catch (error) {
                socket.emit('error', { code: CODE_ERROR, msg: error.message });
            }
        });

        //断开连接 
        socket.on('disconnect',  async() => {
            await handleDisconnect(socket);
        });
    });
}

// 数据库操作函数--加入房间
async function handleJoinRoom(socket, roomId) {
    // 验证房间是否存在
    const room = await querySql(
        'SELECT id, name FROM chat_rooms WHERE id = ?',
        [roomId]
    );
    if (!room || room.length === 0) {
        throw new Error('聊天室不存在');
    }
    // 更新用户状态
    await querySql(
     `INSERT INTO online_users (user_id, room_id) VALUES (?, ?)
     ON DUPLICATE KEY UPDATE room_id = VALUES(room_id),last_active = NOW()`,[socket.user.id, roomId] 
    );
    // 获取历史消息
    const [historyMessages] = await querySql(
        `SELECT m.content, m.type, u.username, m.created_at FROM messages m JOIN user u ON m.user_id = u.id
        WHERE m.room_id = ?  ORDER BY m.created_at DESC LIMIT 50`,[roomId]
    );
    // 获取在线人数
    const [onlineCount] = await querySql(
     `SELECT COUNT(*) AS count FROM online_users WHERE room_id = ?`,[roomId] 
    );
    socket.join(roomId);
    socket.emit('room-data', {
        code: CODE_SUCCESS,
        data: {
          messages: historyMessages.reverse(),
          onlineCount: onlineCount[0].count
        }
    });

}

async function handleSendMessage(socket, data) {
    const { roomId, content, type = MESSAGE_TYPES.TEXT } = data;
    // 敏感词检测
    if (containsSensitiveWords(content)) {
        socket.emit('sensitive-warning', {
        code: CODE_ERROR,
        msg: '消息包含敏感内容'
        });
        return;
    }
    // 存储消息
    const [result] = await querySql(
        `INSERT INTO messages 
        (room_id, user_id, content, type)
        VALUES (?, ?, ?, ?)`,
        [roomId, socket.user.id, content, type]
    );
    const anonymousName = `用户_${socket.user.id.substr(0,6)}`;
    
     // 构建消息对象
    const message = {
        ...message,
        id: result.insertId,
        userId: socket.user.id,
        anonymousName,
        content,
        type,
        username: socket.user.username,
        timestamp: new Date()
    };
    // 广播消息
    socket.to(roomId).emit('new-message', {
        code: CODE_SUCCESS,
        data: message
    });

}
async function handleDisconnect(socket) {
    await querySql(
        'DELETE FROM online_users WHERE user_id = ?',
        [socket.user.id]
    );
    console.log(`用户断开连接: ${socket.user.id}`); 
}


async function getUserById(userId) {
    const [user] = await querySql(
      'SELECT id, username, role FROM user WHERE id = ?',
      [userId]
    );
    return user;
}
function containsSensitiveWords(text) {
    const sensitiveWords = ['自杀', '抑郁', '暴力'];
    return sensitiveWords.some(word => 
      new RegExp(word, 'i').test(text)
    );
}


module.exports = {
    initSocket
};

