//路由入口文件

const express = require('express');
// const boom = require('boom'); // 引入boom模块，处理程序异常状态
const userRouter = require('./users'); // 引入user路由模块
// const taskRouter = require('./tasks'); // 引入task路由模块
const consultRouter = require('./consult'); // 引入consult路由模块
const communityRouter = require('./community'); // 引入consult路由模块
const moodRouter = require('./mood'); // 引入mood路由模块
const categoryRouter = require('./category'); // 引入mood路由模块
const recommendationRouter = require('./recommendation'); // 引入mood路由模块
const adminRouter = require('./admin'); // 引入admin路由模块
const { jwtAuth, decode } = require('../utils/user-jwt'); // 引入jwt认证函数
const router = express.Router(); // 注册路由 

// router.use(jwtAuth); // 注入认证模块

router.use('/api', userRouter); // 注入用户路由模块
router.use('/api', consultRouter); // 注入咨询路由模块
router.use('/api',communityRouter ); // 注入社区路由模块
router.use('/api',moodRouter ); // 注入情绪路由模块
router.use('/api',categoryRouter ); // 注入情绪路由模块
router.use('/api',recommendationRouter ); // 注入情绪路由模块
router.use('/api',adminRouter ); // 注入管理员路由模块


// 自定义统一异常处理中间件，需要放在代码最后
router.use((err, req, res, next) => {
  // 自定义用户认证失败的错误返回
  console.log('err===', err,req);
  if (err && err.name === 'UnauthorizedError') {
    const { status = 401, message } = err;
    // 抛出401异常
    res.status(status).json({
      code: status,
      msg: 'token失效，请重新登录',
      data: null
    })
  } else {
    const { output } = err || {};
    // 错误码和错误信息
    const errCode = (output && output.statusCode) || 500;
    const errMsg = (output && output.payload && output.payload.error) || err.message;
    res.status(errCode).json({
      code: errCode,
      msg: errMsg
    })
  }
})

module.exports = router;