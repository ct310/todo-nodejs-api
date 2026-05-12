const { querySql, queryOne } = require('../utils/index');
const { CODE_SUCCESS, CODE_ERROR } = require('../utils/constant');
const boom = require('boom');
const filter=require('../utils/trie')
const sentiment=require('../utils/sentiment');
const {generateTempIdentity}=require('../utils/identity')
const crypto = require('crypto'); // 引入crypto加密模块
// const { console } = require('inspector');
const md5=require('md5');
// const { database } = require('../db/dbConfig');
// const { promises } = require('dns');
// const { cachedDataVersionTag } = require('v8');
// const { use } = require('../routes');
// const { a_1 } = require('@nlpjs/lang-en-min/src/stemmer-en');

//获取热门小组
function getGroups(req,res,next){
    try{
        const query='SELECT * FROM mindtest.groups';
        querySql(query).then(result=>{
            res.json({
                code: CODE_SUCCESS,
                msg: '获取成功',
                data: result
            });
        })
    }catch{
        next(boom.internal('获取失败'))
    }
}
//获取小组详细信息
function getGroupDetail(req,res,next){
    const {gid}=req.params
    console.log(gid)
    try{
        const query=`SELECT * FROM mindtest.groups WHERE group_id=?`;
        querySql(query,[gid]).then(result=>{
            res.json({ code: CODE_SUCCESS, data: result[0] });
        })
    }catch{
        next(boom.internal('获取失败'))
    }
}
//获取某一小组的帖子列表
async function getGroupPost(req,res){
    const {groupId}=req.params
    try {
        const query=`SELECT * FROM resonance_posts WHERE group_id=? ORDER BY created_at DESC`
        const results=await querySql(query,[groupId])
        res.json({
            code:CODE_SUCCESS,data:results
        })
    } catch (error) {
        res.status(500).send('获取失败',error)
    }
    
}
//插入评论
function insertComment(req,res){
    try {
        const {post_id,user_id,user_name,content,parent_id,reply_id,reply_name,user_role}=req.body;
        // res.json({post_id,user_id,user_name,content,parent_id,reply_id,reply_name,user_role})
    
        const sql=`INSERT INTO comments(post_id,user_id,user_name,user_role,content,parent_id,reply_id,reply_name) VALUES(?,?,?,?,?,?,?,?)`;
        querySql(sql,[post_id,user_id,user_name,user_role,content,parent_id,reply_id,reply_name]).then(retult=>{
            querySql(`UPDATE resonance_posts SET comments=comments+1 WHERE post_id=?`,[post_id])

            res.json({
                code:CODE_SUCCESS,
                msg:'评论成功'
            })
        })
    } catch (error) {
        res.status(500).json({msg:'评论失败'})
    }
}
//发帖
async function post(req,res){
    try {
        const {content,isAnonymous,topicTags,emotionTags,groupId,userId}=req.body;
        // const userId=req.user.id;
        // res.json({content,isAnonymous,topicTags,emotionTags,groupId})
        try {
            //双重敏感词检测
            const {filtered,hasSensitive }= filter.filter(content);
            if(hasSensitive){
                return res.status(400).json({ code: CODE_ERROR, msg: '内容包含敏感词',data:filtered });
            }
            //匿名身份
            let tempIdentity=null
            if(isAnonymous){
                tempIdentity=generateTempIdentity(); 
                const sql=`INSERT INTO temp_identities (temp_id,random_name) VALUES(?,?)`;
                await querySql(sql,[tempIdentity.tempId,tempIdentity.randomName])
            }
            const isAnonymousValue = isAnonymous ? 1 : 0;
            //保存帖子
            const postSql='INSERT INTO resonance_posts (user_id,temp_id,group_id,content,topic_tags,emotional_tags,is_anonymous,status) VALUES(?,?,?,?,?,?,?,?)';
            const postResult =await querySql(postSql,[userId,tempIdentity.tempId,groupId,filtered,topicTags,emotionTags,isAnonymousValue,`pending`]);
            //关联标签
            const postId = postResult.insertId;
            // res.json({postId})
            // 获取帖子审核状态
            // if(tags.length>0){
            //     const tagValues = tags.map(tagId => [postId, tagId]);
            //     await querySql(
            //         'INSERT INTO post_tags (post_id, tag_id) VALUES ?',
            //         [tagValues]
            //     );
            // }
            res.json({ code: CODE_SUCCESS, data: { postId,status:'pending' },msg: '发布成功'});
           
        } catch (error) {
            res.status(500).json({ code: 500, message: error.message });
        }
    } catch (error) {
        res.status(500).json({ 
            code: CODE_ERROR,
            msg: error.message
        });
    }
}

//生成匿名身份
async function generateTemp(req,res){
    let retryCount=0;
    const MAX_RETRY=3; 
    while(retryCount<MAX_RETRY){
        try {
            let identity=null
            identity=generateTempIdentity();
            const exist=await querySql(`SELECT temp_id FROM temp_identities WHERE temp_id=?`,[identity.tempId])
            // console.log(exist)
            if(!exist){
                await querySql(`INSERT INTO temp_identities (temp_id,random_name) VALUES (?,?)`,[identity.tempId,identity.randomName])
                console.log('test')
            }
            
            return res.json({ code:CODE_SUCCESS,data:identity})
            retryCount++
        } catch (error) {
            res.status(500).send(error)
        }
    }
    return res.status(500).send('无法生成唯一身份')
}

//获取社区帖子
async function getCommunityPosts(req,res){
    try {
        const {page=1,topicType,groupId}=req.query;
        const sql=`SELECT c.*,t.random_name FROM resonance_posts c LEFT JOIN temp_identities t ON c.temp_id=t.temp_id ORDER BY created_at DESC `;
        let result=await querySql(sql);
        
        result=result.map(post=>({
            ...post,
            topic_tags:post.topic_tags?JSON.parse(post.topic_tags):[]
        }))
        // res.json({result });
        const query={}
        if(topicType){
            query.topicType=topicType;
        }
        if(groupId){
            query.groupId=groupId;
        }
        const posts =result.filter(post=>{
            const matchesTopicType=topicType?post.topic_tags.includes(topicType):true;
            const matchesGroupId=groupId?post.group_id==groupId:true;
            return matchesTopicType&&matchesGroupId;
        })
        
       res.json({code:CODE_SUCCESS,data:posts})
    } catch (error) {
        res.status(500).json({code:CODE_ERROR,msg:error.message})
    }
}
//获取帖子详情
async function getPostDetail(req,res){
    const {postId}=req.params;
    // res.json({id})
    try {
        const sql=`SELECT c.*,t.random_name FROM resonance_posts c LEFT JOIN temp_identities t ON c.temp_id=t.temp_id WHERE c.post_id=?`;
        const result=await querySql(sql,[postId]); 
        const query2=`SELECT * FROM comments WHERE post_id=? ORDER BY created_at DESC`;
        const comment=await querySql(query2,[postId]);
        res.json({code:CODE_SUCCESS,data:{post:result[0],comment}})
    } catch(error){
        res.status(500).json({code:CODE_ERROR,msg:error.message})
    }
}

//敏感词检测接口
async function checkSensitive(req,res){
    try {
        const {content}=req.body;

        console.log(content)
        const { filtered, hasSensitive,sensitiveWords ,hasSuicideRisk} = filter.filter(content);

        res.json({ code: CODE_SUCCESS, data: { filtered, hasSensitive,sensitiveWords,hasSuicideRisk } });
    } catch (error) {
        res.status(500).json({ code: CODE_ERROR, msg:error.message });
    }
    
}
//匹配相似用户
async function matchSimilarUsers(req, res) {
    try {
      const { userId, tags, emotionTag} = req.body;
    //   res.json({ userId, tags, emotionTag})
        const sql=`SELECT u.id,u.username,SUM(CASE WHEN JSON_CONTAINS(p.topic_tags, ?) THEN 1 ELSE 0 END) AS tag_match,
        SUM(CASE WHEN p.emotional_tags LIKE ? THEN 1 ELSE 0 END) AS emotion_match,
        MAX(p.created_at) AS latest_time FROM user u JOIN resonance_posts p ON u.id = p.user_id WHERE u.id != ? 
        AND (p.topic_tags IS NOT NULL OR p.emotional_tags IS NOT NULL)
        GROUP BY u.id HAVING tag_match > 0 OR emotion_match > 0 ORDER BY (tag_match + emotion_match) DESC
        LIMIT 5`;
      const results = await querySql(sql, [
        JSON.stringify(tags),
      `%${emotionTag}%`,
        userId
      ]);
    //   res.json({ code: CODE_SUCCESS, data: results });
      const processedUsers=results.map(user=>{
            // 相似度计算逻辑
            const similarity = Math.min(
            (user.tag_match * 40) + (user.emotion_match * 60), 
            100);
           
            return {
                ...user,
                similarity,
                matchReason: generateMatchReason(user.tag_match, user.emotion_match)
            };
        })

      res.json({ code: CODE_SUCCESS, data: processedUsers });
    } catch (error) {
      console.error('匹配失败:', error);
      res.status(500).json({ 
        code: CODE_ERROR, 
        msg: '匹配服务暂时不可用',
        debug: {
          error: error.message,
          stack: process.env.NODE_ENV === 'development' ? error.stack : undefined
        }
      });
    }
}
//生成匹配原因
function generateMatchReason(tagMatch, emotionMatch) {
    const reasons = [];
    
    if (tagMatch > 0) reasons.push(`${tagMatch}个相似话题`);
    if (emotionMatch > 0) reasons.push(`${emotionMatch}次相似情绪`);
    return reasons.join('，') || '可能对您的分享感兴趣';
}
//创建共鸣室接口
async function createResonanceRoom(req,res){
   try {
    const {targetUserId ,userId}=req.body;
    // 防止自我创建
    if (parseInt(targetUserId) === parseInt(userId)) {
        return res.status(400).json({ 
          code: CODE_ERROR, 
          msg: '不能与自己创建会话' 
        });
    }
    // res.json({targetUserId,userId})
     // 检查是否已存在会话
    const existingSession = await querySql(
        `SELECT sessionId FROM resonance_rooms 
        WHERE (userId1 = ? AND userId2 = ?)
        OR (userId1 = ? AND userId2 = ?)`,
        [userId, targetUserId, targetUserId, userId]
    );
    if (existingSession.length > 0) {
        const [[user1],[user2]]=await Promise.all([
            querySql(`SELECT id,username FROM user WHERE id=?`,[userId]),
            querySql(`SELECT id,username FROM user WHERE id=?`,[targetUserId])
        ]);
        return res.json({
          code: CODE_SUCCESS,
          data: {
            targetUserInfo: user2,
            currentUserInfo: user1,
            sessionId: existingSession[0].sessionId,
            isNew: false // 标记是否为新建会话
          }
        });
      }
    //生成唯一会话ID
    const sessionId=crypto.createHash('sha256').update(`${userId}-${targetUserId}-${Date.now()}`).digest('hex');
    //获取用户信息
    const [[user1],[user2]]=await Promise.all([
        querySql(`SELECT id,username FROM user WHERE id=?`,[userId]),
        querySql(`SELECT id,username FROM user WHERE id=?`,[targetUserId])
    ]);
    //初始化共鸣室数据
    const roomData={
        sessionId,
        userId1: userId,
        userId2: targetUserId,
        resonancePoints: JSON.stringify([]),
    }
    await querySql(
        `INSERT INTO resonance_rooms SET ?`,
        [roomData]
    );
    // res.json({user1,user2})
    res.json({
        code: CODE_SUCCESS,
        data: {
          sessionId,
          targetUserInfo: user2,//对方用户信息
          currentUserInfo: user1,//当前用户信息
          messages: [],
          resonanceScore: 0,
          isNew: true // 标记为新会话
        }
      });

   } catch (error) {
    console.error('创建失败:', error);
    res.status(500).json({ code: CODE_ERROR, msg: '创建共鸣室失败' });
   } 
}
//获取会话
async function getSession(req,res){
    try {
        const {userId}=req.query
        //获取会话
        const sql=`SELECT r.* ,u1.username AS user1_name,u2.username AS user2_name,
        (SELECT content FROM messages WHERE sessionId=r.sessionId ORDER BY timestamp DESC LIMIT 1) AS lastMessage,
        (SELECT timestamp FROM messages WHERE sessionId=r.sessionId ORDER BY timestamp DESC LIMIT 1) AS lastMessageTime
        FROM resonance_rooms r LEFT JOIN user u1 ON r.userId1=u1.id LEFT JOIN user u2 ON r.userId2=u2.id 
        WHERE r.userId1=? OR r.userId2=?`;
        const result=await querySql(sql,[userId,userId]);
        console.log(result)
        // 获取未读消息数
        const sessionsWithUnread= await Promise.all(result.map(async session => {
            const unread = await querySql( `SELECT COUNT(*) AS count FROM messages WHERE sessionId = ? AND senderId != ? AND isRead = 0`,[session.sessionId, userId])
            return {
                ...session,
                unread: unread.count
            };
        }));
        // res.json({code:CODE_SUCCESS,data:sessionsWithUnread})
        //处理会话数据
        const processedSessions=sessionsWithUnread.map(session=>({
            ...session,
            
            partnerInfo:session.userId1===parseInt(userId)?{id:session.userId2,username:session.user2_name}:
            {id:session.userId1,username:session.user1_name},
            lastMessage: session.lastMessage || '新会话',
            timestamp: session.lastMessageTime || session.created_at
        }));
        res.json({code:CODE_SUCCESS,data:processedSessions})
    } catch (error) {
        res.status(500).json({code:CODE_ERROR,msg:error.message})
    }
}

//获取所有标签
async function getALLTags(req, res){
    try {
      const rows = await querySql('SELECT * FROM tags');
      res.json({code:CODE_SUCCESS,data:rows});
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
}

//获取匹配帖子（带相似度计算）(废弃)
async function getMatchPosts(req, res){
    try {
      const tagIds = req.query.tags.split(',').map(Number);
    //   res.json(tagIds)
      const [rows]=await querySql(`SELECT p.id,p.content,p.is_anonymous,COUNT(pt.tag_id)/SQRT(?)AS similarity FROM wall_posts p
      JOIN post_tags pt ON p.id = pt.post_id WHERE pt.tag_id IN (?) GROUP BY p.id HAVING similarity >= 0.7 ORDER BY similarity DESC LIMIT 20`,[tagIds.length,[tagIds]]);
      res.json({rows})
    }catch(error){
        res.status(500).json({error:error.message});
    }
}
//获取历史消息
// 获取历史消息
async function getMessages(req, res) {
    try {
      const { sessionId } = req.query;
      const messages = await querySql(
        `SELECT * FROM messages 
        WHERE sessionId = ?
        ORDER BY timestamp DESC
        LIMIT 50`,
        [sessionId]
      );
      res.json({ code: CODE_SUCCESS, data: messages });
    } catch (error) {
      res.status(500).json({ code: CODE_ERROR, msg: error.message });
    }
  }


  // 新增标记消息已读接口
async function markMessagesRead(req, res) {
    try {
        const { sessionId, userId } = req.body;
        await querySql(
            `UPDATE messages SET isRead = 1 
            WHERE sessionId = ? 
            AND senderId != ? 
            AND isRead = 0`,
            [sessionId, userId]
        );
        res.json({ code: CODE_SUCCESS });
    } catch (error) {
        res.status(500).json({ code: CODE_ERROR, msg: error.message });
    }
}
//获取个人帖子
async function getPersonalPosts(req,res){
  try {
    const {userId,page,pageSize}=req.query;
    const offset=(page-1)*pageSize;
    const sql=`SELECT * FROM resonance_posts WHERE user_id=? ORDER BY created_at DESC LIMIT 10`;
    const results=await querySql(sql,[userId]);
    res.json({code:CODE_SUCCESS,data:results})
  } catch (error) {
    res.status(500).json({code:CODE_ERROR,msg:error.message})
  } 
}
module.exports={
    getGroups,
    getGroupDetail,
    post,
    checkSensitive,
    generateTemp,
    getGroupPost,
    getPostDetail,
    insertComment,
    getALLTags,
    getMatchPosts,
    getCommunityPosts,
    matchSimilarUsers,
    createResonanceRoom,
    getMessages,
    getSession,
    markMessagesRead,
    getPersonalPosts
}