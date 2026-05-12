
const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const service = require('../services/userService');
const upload = require('../utils/uploadConfig');



// 登录/注册校验
const vaildator = [
  body('username').isString().withMessage('用户名类型错误'),
  body('password').isLength({min:6}).isString().withMessage('密码类型错误')
]

// 重置密码校验
const resetPwdVaildator = [
  body('username').isString().withMessage('用户名类型错误'),
  body('oldPassword').isString().withMessage('密码类型错误'),
  body('newPassword').isString().withMessage('密码类型错误')
]

// 用户登录路由
router.post('/login', vaildator, service.login);

// 用户注册路由
router.post('/register', vaildator, service.register);

router.post('/wechatLogin',body('code').notEmpty(),service.wechatLogin);

//文件上传接口
router.post('/certUpload',upload.array('certificates',3),service.uploadFiles)
//认证状态查询
router.get('/status',service.checkStatus);
//认证申请列表
router.get('/certList',service.certApplicationList);
//上传资质认证
router.post('/certify',service.certificate);

//获取当前咨询师的时间段列表
router.get('/scheduleList',service.scheduleList);
//添加时间段
router.post('/addSchedule',service.addSchedule);
//删除时间段
router.delete('/deleteSchedule/:id',service.deleteSchedule);

//管理员
//登录
router.post('/adminLogin',vaildator,service.loginAdmin);
//获取验证码接口
router.post('/getCode',service.getCode);
//注册
router.post('/adminRegister',vaildator,service.registerAdmin);
module.exports = router;

