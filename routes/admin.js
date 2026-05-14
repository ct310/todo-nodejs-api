const express = require('express');
const router = express.Router();
const service = require('../services/adminService');

router.get('/',(req,res)=>res.send('hello admin'));
router.get('/pendingContent', service.getPendingPosts);
router.post('/approveContent/:postId', service.approvePost);
router.post('/rejectContent/:postId', service.rejectPost);
router.get('/reviewedContent', service.reviewedContent);
router.post(`/addReviews`,service.addReviewedContent);
//用户菜单权限
module.exports=router;