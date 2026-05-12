const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const service = require('../services/consultService');

const vaildator=[
    // body('consultantId').isString().withMessage('咨询师ID必须为数字'),
    // body('datetime').isISO8601().withMessage('时间格式错误'),
    body('method').isString().notEmpty().withMessage('咨询方式不能为空')
]

// 咨询师信息维护相关验证器
const profileValidator = [
    body('userId').notEmpty().withMessage('用户ID不能为空'),
    body('name').notEmpty().withMessage('姓名不能为空'),
    body('title').notEmpty().withMessage('职称不能为空'),
    body('city').notEmpty().withMessage('城市不能为空'),
    body('method').notEmpty().withMessage('咨询方式不能为空'),
    body('jobYear').isInt().withMessage('工作年限必须为数字'),
    body('info').notEmpty().withMessage('简介不能为空')
];

const specialtiesValidator = [
    body('userId').notEmpty().withMessage('用户ID不能为空'),
    body('specialties').isArray().withMessage('专业领域必须为数组')
];

const audienceValidator = [
    body('userId').notEmpty().withMessage('用户ID不能为空'),
    body('audience').isArray().withMessage('适用人群必须为数组')
];

const statusValidator = [
    body('userId').notEmpty().withMessage('用户ID不能为空'),
    body('isActive').isBoolean().withMessage('状态值必须为布尔值')
];

//获取咨询师列表
router.get('/getConsultantList', service.getConsultants)
//筛选咨询师
router.get('/filterList',service.filterList)
//搜索咨询师
router.get('/searchConsultant',service.searchConsultant)
//获取咨询师详情
router.get('/getConsultantDetail/:id',service.getConsultantDetail)
//创建预约
router.post('/appointments',vaildator,service.createAppointment)
// 新增时间段接口
router.get('/consultant/:id/time-slots', service.getTimeSlots); 
// 获取用户预约
router.get('/getAppointments', service.getUserAppointments);
//修改预约
router.put('/updateAppointment/:appointmentId',service.updateAppointment);
//取消预约
router.put('/deleteAppointment/:appointmentId',service.cancelAppointment)

// 获取咨询师个人资料
router.get('/consultant/profile', service.getConsultantProfile);
// 更新咨询师基本信息
router.put('/consultant/profile', profileValidator, service.updateConsultantProfile);
// 更新咨询师专业领域
router.put('/consultant/specialties', specialtiesValidator, service.updateSpecialties);
// 更新咨询师适用人群
router.put('/consultant/audience', audienceValidator, service.updateAudience);
// 更新资格认证信息
router.put('/consultant/certification', service.updateCertification);
// 更新咨询师状态
router.put('/consultant/status', statusValidator, service.updateActiveStatus);
// 更新咨询师头像
router.put('/consultant/avatar', service.updateAvatar);

//获取咨询师可用时间
router.get('/getConsultantTimes/:id', service.getConsultantTimes);
module.exports=router