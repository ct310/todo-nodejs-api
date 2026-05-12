const express = require('express');
const router = express.Router();
const service = require('../services/categoryService');

//获取分类列表
router.get('/categories', service.getCategories);
//搜索
router.get('/search', service.searchCategories);
//获取详情
router.get('/getDetail/:id', service.getCategoryDetail);

module.exports=router