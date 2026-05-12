const express = require('express');
const router = express.Router();
const service = require('../services/communityService');
// const auth = require('../middlewares/auth');

//获取热门小组
router.get('/groups',service.getGroups)
//获取小组详情
router.get('/getGroupDetail/:gid',service.getGroupDetail)
//发布帖子
router.post('/post',service.post);
//生成匿名身份
router.post('/generateTempIdentity',service.generateTemp);
//获取小组帖子列表
router.get('/getGroupPosts/:groupId',service.getGroupPost);
//获取帖子详情
router.get('/getPostDetail/:postId',service.getPostDetail);
//插入评论
router.post('/comment',service.insertComment);

//敏感检测
router.post('/checkSensitive',service.checkSensitive);



//获取社区帖子列表
router.get('/getCommunityPosts',service.getCommunityPosts);
router.get('/getAllTags',service.getALLTags);
router.get('/macthPost',service.getMatchPosts);

router.post('/matchSimilarUser',service.matchSimilarUsers);
router.post('/createResonanceRoom',service.createResonanceRoom);
router.get('/messages',service.getMessages);
router.get('/getSession',service.getSession);
router.post('/markMessagesRead',service.markMessagesRead);

router.get('/getAllPosts',service.getPersonalPosts);

module.exports=router