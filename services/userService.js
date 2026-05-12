
const { querySql, queryOne } = require('../utils/index');
const md5 = require('../utils/md5');
const jwt = require('jsonwebtoken');
const boom = require('boom');
const { body, validationResult, check } = require('express-validator');
const { 
  CODE_ERROR,
  CODE_SUCCESS, 
  PRIVATE_KEY, 
  JWT_EXPIRED 
} = require('../utils/constant');
const { decode } = require('../utils/user-jwt');
const WECHAT_APPID='wx9a868798e2c35029';
const WECHAT_SECRET='ce5988e5b1895ff33d7a347239c0fb22';
const axios=require('axios');



// 小程序登录
function login(req, res, next) {
  const err = validationResult(req);
  // 如果验证错误，empty不为空
  if (!err.isEmpty()) {
    // 获取错误信息
    const [{ msg }] = err.errors;
    // 抛出错误，交给我们自定义的统一异常处理程序进行错误返回 
    next(boom.badRequest(msg));
  } else {
    let { username, password } = req.body;
    console.log(username,password)
    // md5加密
    password = md5(password);
    console.log(password)
    const query = `select * from user where username='${username}' and password='${password}'`;
    querySql(query)
    .then(user => {
    	console.log('用户登录===', user);
      if (!user || user.length === 0) {
        res.json({ 
        	code: CODE_ERROR, 
        	msg: '用户名或密码错误', 
        	data: null 
        })
      } else {
        // 登录成功，签发一个token并返回给前端
        const token = jwt.sign(
          // payload：签发的 token 里面要包含的一些数据。
          { username },
          // 私钥
          PRIVATE_KEY,
          // 设置过期时间
          { expiresIn: JWT_EXPIRED }
        )

        let userData = {
          id:user[0].id,
          username:user[0].username,
          mobile:user[0].mobile,
          created_time:user[0].created_time,
          role:user[0].role,
          is_cert:user[0].is_cert,
        };

        res.json({ 
        	code: CODE_SUCCESS, 
        	msg: '登录成功', 
        	data: { 
            token,
            userData
          } 
        })
      }
    })
  }
}
// 小程序注册
async function register(req, res, next) {
  let { username,mobile, password,userType,consultantInfo} = req.body;
  const err = validationResult(req);
  if (!err.isEmpty()) {
    const [{ msg }] = err.errors;
    console.log(err.errors)
    next(boom.badRequest(msg));
  } else {
    
    console.log(username,userType,consultantInfo)
    const data=await findUser(mobile)
  	if (data) {
      res.json({ 
        code: CODE_ERROR, 
        msg: '用户已存在', 
        data: null 
      })
    } else {
      password = md5(password);
      const query = `insert into user(username,password,mobile,role) 
      values('${username}','${password}','${mobile}','${userType}')`;
      const result=await querySql(query)
      console.log('result',result)
        //处理咨询师认证
        if(userType==='consultant'){
          querySql(`INSERT INTO consultants  (user_id, name, cert_number, organization) VALUES (?, ?, ?, ?)`,[result.insertId,consultantInfo.realName,consultantInfo.certNumber,consultantInfo.organization])
        }
        // console.log('用户注册===', result);
        if (!result || result.length === 0) {
          res.json({ 
            code: CODE_ERROR, 
            msg: '注册失败', 
            data: null 
          })
        } else {
          const queryUser = `select * from user where mobile='${mobile}' and password='${password}'`;
          querySql(queryUser)
          .then(user => {
            const token = jwt.sign(
              { username },
              PRIVATE_KEY,
              { expiresIn: JWT_EXPIRED }
            )

            let userData = {
              id: user[0].id,
              username:user[0].username,
              mobile:user[0].mobile
            };

            res.json({ 
              code: CODE_SUCCESS, 
              msg: '注册成功', 
              data: { 
                token,
                userData
              } 
            })
          })
        }
    }
   
  }
}
//小程序直接登录
async function wechatLogin(req,res,next){
  try {
    const { code}=req.body
    console.log(req.body)
    const wechatRes = await axios.get(
      `https://api.weixin.qq.com/sns/jscode2session?appid=${WECHAT_APPID}&secret=${WECHAT_SECRET}&js_code=${code}&grant_type=authorization_code`
    );
    const { openid, unionid, session_key } = wechatRes.data;
    console.log(openid,unionid)
    if (!openid || typeof openid !== 'string' || openid.trim() === '') {
      throw boom.badRequest('无效的微信标识');
    }

    let user=await findUserByOpenid(openid)
    if (!user) {
      user = await createWechatUser(openid, unionid);
    }

    const token=jwt.sign(
      {id:user.id,openid},
      PRIVATE_KEY,
      {expiresIn:JWT_EXPIRED}
    );
    res.json({code:CODE_SUCCESS,msg:'登录成功',data:{
      userInfo:{
        id:user.id,
        openid,
        username:user.username || `微信用户${user.id.slice(-4)}`,

      },
      token
    }});
  } catch (error) {
    next(boom.internal('微信登录失败', error));
  }
}
// 通过用户名查询用户信息
function findUser(mobile) {
  const query = `select id, username from user where mobile='${mobile}'`;
  return queryOne(query);
}
//通过openid查询用户
async function findUserByOpenid(openid) {
  try {
    if (!openid) throw new Error('openid参数不合法');
    
    const query = `SELECT * FROM user WHERE openid = ?`;
    const result = await querySql(query, [openid]);
    
    return result.length > 0 ? result[0] : null;
  } catch (error) {
    console.error('用户查询失败:', error);
    throw boom.internal('用户查询异常');
  }
}
//创建微信用户
async function createWechatUser(openid,unionid){
  const insertQuery = `INSERT INTO user (openid, unionid, username, created_time) VALUES (?, ?, ?, NOW())`;
  const safeUnionid = unionid || null;
  const defaultName = `wx_${Date.now().toString(36)}`;
  const result = await querySql(insertQuery, [
    openid, 
    unionid,
    defaultName
  ]);
  return {
    id: result.insertId,
    openid,
    username: defaultName
  };
}


// psychologist
//文件上传
async function uploadFiles(req,res){//单文件
  try {
    if (req.files.length===0) {
      return res.status(400).json({ 
        code: CODE_ERROR, 
        msg: '未检测到上传文件' 
      });
    }
    // const userId = req.user.id;
    const {userId}=req.body
    // const fileRecords = [];
    // await Promise.all(req.files.map(async (file)=>{
    //   const certificateUrl = `/uploads/${file.filename}`;

    //   // const sql = `INSERT INTO certifications (user_id, certificate_url, status) VALUES (?, ?, 'pending')`;
    //   // const result = await querySql(sql, [userId, certificateUrl]);
    //   fileRecords.push({
    //     // id: result.insertId,
    //     url: certificateUrl
    //   });
    //   const documents = JSON.stringify(fileRecords);
    //   // const sql = `INSERT INTO certifications (user_id, , status,documents) VALUES (?,?, 'pending',?)`;
    //   // const result = await querySql(sql, [userId, certificateUrl,documents]);
    //   console.log(result)
     
    // }))
    const fileUrls = req.files.map(file => 
      `/uploads/${file.filename}`
    );
    res.json({ 
      code: CODE_SUCCESS, 
      msg: `${req.files.length}个文件上传成功`,
      data: fileUrls
    });
  } catch (error) {
    res.status(500).json({ 
      code: CODE_ERROR, 
      msg: '文件上传服务异常' ,error
    });
  }
}
//认证状态查询接口
async function checkStatus(req,res){
  const { userId } = req.query;
  // const userId=req.user.id;
  const sql=`SELECT status FROM certifications WHERE user_id=? ORDER BY id DESC LIMIT 1`;
  const [cert]=await querySql(sql,[userId]);
  res.json({ 
    code: CODE_SUCCESS, 
    data:{
      status: cert ? cert.status : 'rejected'
    }
    
  });
}
//认证申请列表接口
async function certApplicationList(req, res){
  const { status = 'pending' } = req.query;
  const sql=`SELECT c.id, u.nickname AS realName, c.certificate_url, c.status FROM certifications c
  JOIN user u ON c.user_id = u.id WHERE c.status=?`;
  const certList =await querySql(sql,[status]);
  res.json({ 
    code: code, 
    data: certList[0].map(item => ({
      ...item,
      statusText: { 
        pending: '待审核', 
        approved: '已通过', 
        rejected: '已拒绝' 
      }[item.status]
    }))
  });
}
//上传资质证书接口
async function certificate(req,res,next){
  const { documents,userId,realName } = req.body;
  // const userId=req.user.id;
  const sql=`INSERT INTO certifications (user_id,realName,documents) 
  VALUES (?, ?,?)`;
  await querySql(sql,[userId, realName,JSON.stringify(documents)]);
  await querySql(
    `UPDATE user SET is_cert = '1' WHERE id = ?`,
    [userId]
  );
  res.json({ code: CODE_SUCCESS, msg: '认证申请已提交' });
}

//获取当前咨询师当前的时间段列表
async function scheduleList(req, res){
  try {
    // const userId=req.user.id
    const {user_id}=req.query
    //验证
    const getConsultantId =`SELECT id FROM consultants WHERE user_id = ? LIMIT 1`;
    const [consultant] = await querySql(getConsultantId, [user_id]);
    const consultant_id = consultant.id;
    //查询时间段数据
    const sql=`SELECT id,DATE_FORMAT(start_time, '%Y-%m-%d') AS date,DATE_FORMAT(start_time, '%H:%i') AS start_time,DATE_FORMAT(end_time, '%H:%i') AS end_time,is_booked
    FROM schedules WHERE consultant_id = ? ORDER BY date ASC`;
    const schedules =await querySql(sql,[consultant_id]);
    res.json({ code: CODE_SUCCESS, data: schedules });
  } catch (error) {
    res.status(500).json({ code: CODE_ERROR,msg:error.message });
  }
} 
//添加新时间段
async function addSchedule(req, res){
  const { start_time, end_time,user_id } = req.body;
  //1.查询用户是否为咨询师并获取咨询师id
  const getConsultantId =`SELECT id FROM consultants WHERE user_id = ? LIMIT 1`;
  try {
    const [consultant] = await querySql(getConsultantId, [user_id]);
    const consultant_id = consultant.id;
    
    //2.时间冲突检查
    const conflictCheckSql=`SELECT id FROM schedules WHERE consultant_id = ? AND (
      (start_time < ? AND end_time > ?) OR (start_time BETWEEN ? AND ?) OR (end_time BETWEEN ? AND ?))`;
    const conflict =await querySql(conflictCheckSql,[consultant_id,end_time,start_time,start_time,end_time,start_time,end_time]);
    if (conflict.length > 0) {
      return res.status(409).json({ code: 409, msg: '时间段与其他预约冲突' });
    }
    //3.插入数据
    const insertSql =`INSERT INTO schedules (consultant_id, start_time, end_time) VALUES (?, ?, ?)`;
    const result=await querySql(insertSql,[consultant_id,start_time,end_time]);
    res.json({ 
      code: CODE_SUCCESS, 
      data: { id: result.insertId }
    });
  } catch (error) {
    res.status(500).json({ 
      code: CODE_ERROR, 
      msg: error.message 
    });
  }
}
//删除时间段
async function deleteSchedule(req, res){
  try {
    const {id}=req.params;
    const {user_id}=req.body;
  
    //验证用户是否为咨询师并获取c_id
    const getConsultantId =`SELECT id FROM consultants WHERE user_id = ? LIMIT 1`;
    const [consultant] = await querySql(getConsultantId, [user_id]);
    const consultant_id = consultant.id;
  
    // 验证时间段归属
    const sql=`SELECT id FROM schedules WHERE id = ? AND consultant_id = ?`;
    const schedule=await querySql(sql,[id,consultant_id]);
   
    if (!schedule) {
      return res.status(404).json({ code: 404 });
    }
    // 检查是否已被预约
    const [booked]=await querySql(`SELECT id FROM schedules WHERE id = ? AND is_booked = 1`,[id]);
    
    if (booked) {
      return res.status(403).json({ 
        code: 403, 
        msg: '已预约时间段不可删除' 
      });
    }
    //删除
    await querySql(`DELETE FROM schedules  WHERE id = ?`,[id]);
    res.json({ code: CODE_SUCCESS,msg:'删除成功' });
  } catch (error) {
    res.status(500).json({ code: CODE_ERROR,msg:error.message });
  }
}


//管理员登录注册
//获取验证码
async function getCode(req,res){
  try {
    const {tel}=req.body;
    //验证手机号格式
    if(!/^1[3-9]\d{9}$/.test(tel)){
      return res.json({ code: CODE_ERROR,msg:'手机号格式错误' });
    }
    //1.生成验证码
    const code=Math.floor(Math.random()*1000000).toString().padStart(6,'0');
    //2.存储验证码
    await querySql(`INSERT INTO code (tel,code,expires_at) VALUES (?,?,DATE_ADD(NOW(), INTERVAL 5 MINUTE)) ON DUPLICATE KEY UPDATE
    code = ? , expires_at = DATE_ADD(NOW(), INTERVAL 5 MINUTE)`,[tel,code,code]);
    console.log('验证码发送测试',code)
    //3.发送验证码
    res.json({ code: CODE_SUCCESS,msg:'验证码已发送' });
  } catch (error) {
    console.log('验证码发送失败',error);
    res.status(500).json({ code: CODE_ERROR,msg:'验证码发送失败' });
  }
}
//管理员注册
async function registerAdmin(req,res){
  try {
    const {username,validCode,password}=req.body;
    //1.验证验证码
    const [codeRecord]=await querySql(`SELECT code FROM code WHERE tel =? AND expires_at > NOW() ORDER BY id DESC LIMIT 1`,[username]);
    if(!codeRecord || codeRecord.code!==validCode){
      console.log('验证码错误',codeRecord)
      return res.json({ code: CODE_ERROR,msg:'验证码错误' });
    } 
    //2.验证手机号是否已注册 
    const [user]=await querySql(`SELECT id FROM user WHERE mobile =?`,[username]);
    if(user){
      return res.json({ code: CODE_ERROR,msg:'手机号已注册' });
    }
    //3.注册
    const hashedPassword=md5(password);
    console.log(user)
    await querySql(`INSERT INTO user (mobile,password,role) VALUES (?,?,?)`,[username,hashedPassword,'admin']);
    res.json({ code: CODE_SUCCESS,msg:'注册成功' });
  }catch (error) {
    console.log('注册失败',error);
    res.status(500).json({ code: CODE_ERROR,msg:'注册失败' });
  }  
}
//管理员登录
async function loginAdmin(req,res){
  try {
    const {username,password}=req.body;
    //1.验证用户名和密码
    const [user]=await querySql(`SELECT id,password,role FROM user WHERE mobile =? AND role ='admin'`,[username]);
    if(!user || user.password!==md5(password)){
      return res.json({ code: CODE_ERROR,msg:'用户名或密码错误' }); 
    } 
    //2.生成token
    const token=jwt.sign({id:user.id,username:user.role},PRIVATE_KEY,{expiresIn:JWT_EXPIRED});
    res.json({ code: CODE_SUCCESS,msg:'登录成功',data:{token,userInfo:{
      id:user.id,
      username:user.role
    }} });
    console.log(token)
  }catch (error) {
    console.log('登录失败',error);
    res.status(500).json({ code: CODE_ERROR,msg:'登录失败' });
  }
}
module.exports = {
  login,
  register,
  wechatLogin,
  checkStatus,
  certApplicationList,
  certificate,
  uploadFiles,
  scheduleList,
  addSchedule,
  deleteSchedule,
  getCode,
  registerAdmin,
  loginAdmin
}
