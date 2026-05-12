
const jwt = require('jsonwebtoken'); // 引入验证jsonwebtoken模块
const expressJwt = require('express-jwt'); // 引入express-jwt模块
const { PRIVATE_KEY } = require('./constant'); // 引入自定义的jwt密钥

// 验证token是否过期
const jwtAuth = expressJwt({
  // 设置密钥
  secret: PRIVATE_KEY,
  // 设置为true表示校验，false表示不校验
  credentialsRequired: false,
  algorithms: ["HS256"],
  // 自定义获取token的函数
  getToken: (req) => {
    if (req.headers.authorization.startsWith('Bearer ')) {
      return req.headers.authorization.split(' ')[1]
    } else if (req.query && req.query.token) {
      return req.query.token
    }
  }
  // 设置jwt认证白名单，比如/api/login登录接口不需要拦截
}).unless({
  path: [
    '/',
    '/api/login',
    '/api/wechatLogin',
    '/api/register',
    '/api/resetPwd',
    '/api/getConsultantList',
    '/api/filterList',
    '/api/getConsultantDetail',
    '/api/groups',
    '/api/getGroupDetail',
    '/api/posts',
    '/api/getPostsList',
    '/api/searchConsultant',
    '/api/getCode',
    '/api/adminRegister',
    '/api/adminLogin'
  ]
})


const jwtAuth1=(req, res, next) => {
  req.auth = { id: 1005, role: 'admin' }; // 模拟管理员用户
  next();
};
// jwt-token解析
function decode(req) {
  const token = req.get('Authorization')
  return jwt.verify(token, PRIVATE_KEY);
}

module.exports = {
  jwtAuth,
  decode,
  jwtAuth1
}
