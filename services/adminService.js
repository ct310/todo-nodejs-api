const { querySql, queryOne } = require('../utils/index');
const { 
    CODE_ERROR,
    CODE_SUCCESS, 
  } = require('../utils/constant');
const {jwtAuth} = require('../utils/user-jwt');
 
//管理员审核
async function auditCertificates(req,res,next){
    const { certId } = req.params;
    const {userId}=req.query;
    // const userId=req.user.id;
    const sql=`UPDATE certifications SET status='approved', reviewed_by=?
    WHERE id=?`;
    await querySql(sql,[userId,certId]);
    const sql2=`UPDATE user SET role='consultant', is_certified=1
    WHERE id=(SELECT user_id FROM certifications WHERE id=?)`;
    await querySql(sql2,[certId]);
    res.json({ code: CODE_SUCCESS });
}
//管理员拒绝审核
async function rejected(req,res,next){
    const { certId } = req.params;
    const {userId}=req.query;
    // const userId=req.user.id;
    const sql=`UPDATE certifications SET status='rejected', reviewed_by=?
    WHERE id=?`;
    await querySql(sql,[userId,certId]);
    res.json({ code: CODE_SUCCESS });
}

//获取待审核列表
async function getPendingPosts(req,res){
    try {
        const { page = 1, size = 10 } = req.query;
        
        const sql = `SELECT * FROM resonance_posts WHERE status = 'pending' ORDER BY created_at DESC LIMIT ?,?`;
        const posts = await querySql(sql, [(page-1)*size, size*1]);
        const totalRes = await querySql(
            `SELECT COUNT(*) AS total FROM resonance_posts WHERE status = 'pending'`);
        res.json({ code: CODE_SUCCESS, data:{
            items:posts,
            total: totalRes[0].total,
            page: parseInt(page),
            size: parseInt(size)
        } });
    }catch (error) {
        res.status(500).json({ code: 500, msg: '获取失败' });
    }
}
// 审核通过接口
async function approvePost(req, res) {

    // console.log(req)
    // const adminId = req.user.id
    try {
        const { postId } = req.params;
        const adminId =1006;
       await querySql(`UPDATE resonance_posts SET status = 'approved', reviewed_at = NOW() WHERE post_id = ?`, [postId]);
       const result=await querySql(`INSERT INTO reviews(post_id,admin_id,result,reason) VALUES (?,?,?,?)`,[postId,adminId,'通过','']);
       console.log(result)
         res.json({ code: 0 });
    } catch (error) {
        res.status(500).json({ code: CODE_ERROR, msg: error.message });
    }
}
// 审核拒绝接口
async function rejectPost(req, res) {
   
    try {
        const { postId } = req.params;
        const { reason } = req.body;
        // const adminId = req.user.id;
        const adminId =1006;
        await querySql(`UPDATE resonance_posts SET status = 'rejected', reviewed_at = NOW() WHERE post_id =?`, [postId]);
        await querySql(`INSERT INTO reviews (post_id,admin_id,result,reason) VALUES (?,?,?,?)`,[postId,adminId,'拒绝',reason]);
 
        res.json({ code: 0 });
    } catch (error) {
        res.status(500).json({ code: 500, msg: '操作失败' });
    }
}
//获取已审核的内容
async function reviewedContent(req,res){
    const { page = 1, size = 10 } = req.query;
    const offset = (page - 1) * size;
    const sql=`SELECT p.post_id,p.topic_tags AS type,p.created_at,CONCAT('匿名#', SUBSTR(p.temp_id, 2, 4)) AS username,p.content,
    r.result AS reviewResult,r.created_at AS reviewTime,a.username AS reviewer, r.reason AS remark
    FROM resonance_posts p INNER  JOIN reviews r ON p.post_id = r.post_id INNER JOIN user a ON r.admin_id = a.id WHERE p.status IN ('approved', 'rejected')
    ORDER BY r.created_at DESC LIMIT ?, ?`;
    const posts=await querySql(sql,[offset,size*1]);

    const totalRes = await querySql(`SELECT COUNT(*) AS total FROM community_posts p  INNER JOIN reviews r ON p.id = r.post_id WHERE p.status IN ('approved','rejected')`);
    res.json({
        code: 0,
        data: {
            items: posts,
            total: totalRes[0].total,
            page: parseInt(page),
            size: parseInt(size)
        }
    });

}
//添加已审核内容
async function addReviewedContent(req,res){
    const {postId,reviewResult,reviewer,remark}=req.body;
    console.log(postId,reviewResult,reviewer,remark)
    // const adminId=req.user.id;
    const adminId=1006;
    const sql=`INSERT INTO reviews (post_id, admin_id, result, reason) VALUES (?, ?, ?, ?)`;
    await querySql(sql,[postId,adminId,reviewResult,remark]);
    res.json({
        code: 0,
        msg: '添加成功'
    })
}

module.exports={
    auditCertificates,
    rejected,
    getPendingPosts,
    approvePost,
    rejectPost,
    reviewedContent,
    addReviewedContent

}