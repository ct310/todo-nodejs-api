
const bodyParser = require('body-parser'); // 引入body-parser模块
const express = require('express'); // 引入express模块
const cors = require('cors'); // 引入cors模块
const routes = require('./routes'); //导入自定义路由文件，创建模块化路由
// const socketIO=require('socket.io');
const { initWebSocket } = require('./utils/webSocket');
const http = require('http');
const crypto=require('crypto');

const filter=require('./utils/trie');//引入加载敏感词
const {setUpSchedules}=require('./utils/identity');
// const { initSocket } = require('./services/anonymounsChatService');
const app = express();
// const server=createServer(app);
// 创建HTTP服务器
const server = http.createServer(app);
// 初始化WebSocket
initWebSocket(server);

// 配置Express中间件和路由
app.use(express.json());
// app.use('/api', require('./routes/community'));

setUpSchedules();
app.use(bodyParser.json()); // 解析json数据格式
app.use(bodyParser.urlencoded({extended: true})); // 解析form表单提交的数据application/x-www-form-urlencoded

app.use(cors()); // 注入cors模块解决跨域
// initSocket(server)

app.use('/', routes);

const PORT = process.env.PORT || 8080;
server.listen(PORT, () => {
	filter.loadWord();
	console.log(`服务已启动，端口：${PORT}`);
	console.log(`HTTP服务地址：http://localhost:${PORT}`);
	console.log(`WebSocket服务地址：ws://localhost:${PORT}`);
  });
// app.listen(8080, () => { // 监听8088端口
// 	console.log('服务已启动 http://localhost:8080');
// 	filter.loadWord();
// })