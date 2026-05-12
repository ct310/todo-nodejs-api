const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const service = require('../services/recommendService');
const { CODE_SUCCESS } = require("../utils/constant");

//获取个性化推荐、
router.get('/personalizedArticles', service.getPersonalizedRecommendations)
//获取热门推荐
router.get('/hotArticles', service.getHotRecommendations)
//记录用户行为数据
router.post('/recordBehavior', service.recordUserBehavior)
//获取文章详情
router.get('/articleDetails', service.getArticleDetail)
module.exports = router;