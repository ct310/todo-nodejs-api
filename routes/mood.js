const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const service = require('../services/moodService');


//获取情绪记录列表
router.get('/getMoodList',service.getMoodList);
//删除情绪记录
router.delete('/deleteRecord',service.deleteMood);
//保存情绪记录
router.post('/saveRecord',service.addMoodRecord);

router.post('/analysis',service.analyze);
router.get('/advice',service.advice);
router.get('/getDiaryStats',service.getDiaryStats);
//获取相关文章
//获取相关咨询师
module.exports=router