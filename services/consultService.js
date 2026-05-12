const { querySql, queryOne } = require('../utils/index');
const {  CODE_ERROR, CODE_SUCCESS, } = require('../utils/constant');
const boom = require('boom');
const { validationResult } = require('express-validator');
const { decode } = require('../utils/user-jwt');

//获取咨询师列表
function getConsultants(req,res,next){
    try {
      const { role, userId } = req.query;
      let sql = `SELECT * FROM consultants WHERE is_active = 1`;
      const params = [];
      // 如果是咨询师角色且传了userId，排除自己
      if (role === 'consultant' && userId) {
        sql += ' AND (user_id IS NULL OR user_id != ?)';
        params.push(userId);
      }
      querySql(sql, params)
      .then(result => {
        res.json({
          code: CODE_SUCCESS,
          msg: '获取成功',
          data: result
        });
      })
      .catch(err => {
        console.error('获取咨询师列表失败:', err);
        next(boom.internal('获取列表失败'));
      });
    } catch (error) {
      next(boom.internal('服务器错误'));
    } 
}
// 根据筛选获取咨询师列表
function filterList(req, res, next) {
  const err = validationResult(req);
  if (!err.isEmpty()) {
    const [{ msg }] = err.errors;
    next(boom.badRequest(msg));
  }
  try{
    // const { filterType,filterValue }=req.query;
    const { filterType,filterValue,role,userId }=req.query;
    let whereClause='is_active = 1';//可以预约的咨询师
    let params=[];
    if(role === 'consultant' && userId){
      whereClause += ' AND(user_id IS NULL OR user_id != ?)';
      params.push(userId);
    }
    switch (filterType) {
        case 'city':
            whereClause+=' AND city like ?'
            params.push(`%${filterValue}%`);
            break;
        case 'problem':
            whereClause+=' AND JSON_CONTAINS(specialties, ?)';
            params.push(JSON.stringify(filterValue));
            break;
        case 'method':
            whereClause+=' AND method=?'
            params.push(filterValue);
            break;
        case 'audience':
            whereClause+= ' AND FIND_IN_SET(?, audience)';
            params.push(filterValue);
            break;
        default:
            return next(boom.badRequest('不支持的筛选类型'))
    }
    let query=`select * from consultants where ${whereClause}`;
    querySql(query,params).then(result=>{
        res.json({
            code: CODE_SUCCESS,
            msg: '筛选成功',
            data: result
        });
    });
  }catch(error){
    next(boom.internal('筛选失败'))
  }
}
// 获取咨询师详情
function getConsultantDetail(req, res, next) {
  const { id } = req.params;
  const sql = `SELECT * FROM consultants WHERE id = ?`;
  
  querySql(sql, [id])
    .then(result => {
      if (result && result.length > 0) {
        res.json({
          code: CODE_SUCCESS,
          data: result[0],
          msg: '获取成功'
        });
      } else {
        next(boom.notFound('未找到该咨询师'));
      }
    })
    .catch(err => {
      next(boom.internal('数据库查询失败'));
    });
}
//搜索咨询师
function searchConsultant(req, res, next) {
  const { keyword,role, userId } = req.query;
  if (!keyword) {
    return res.status(400).json({
      code: CODE_ERROR,
      msg: '请输入搜索关键词',
      data: null
    });
  }
  try {
    let query = `SELECT * FROM consultants WHERE is_active = 1 AND (city LIKE ? OR info LIKE ? OR JSON_SEARCH(specialties, 'one', ?) IS NOT NULL)`;
    const params = [`%${keyword}%`, `%${keyword}%`, `%${keyword}%`];
    if (role === 'consultant' && userId) {
      query += ' AND (user_id IS NULL OR user_id != ?)';
      params.push(userId);
    }
    querySql(query, params).then(result => {
      res.json({ 
        code: CODE_SUCCESS, 
        data: result, 
        msg: '搜索成功' 
      });
    }).catch(err => {
      console.error('数据库查询失败:', err);
      next(boom.internal('搜索失败'));
    });

  } catch (error) {
    console.error('搜索接口异常:', error);
    next(boom.internal('服务器错误'));
  }
}

//获取时间段
function getTimeSlots(req,res,next){
  const {id} =req.params;
  const {date}=req.query;
  try {
    querySql(`SELECT s.id AS schedule_id, DATE_FORMAT(s.start_time, '%H:%i') AS start_time, DATE_FORMAT(s.end_time, '%H:%i') AS end_time, s.is_booked AS booked FROM schedules s 
    WHERE s.consultant_id = ? AND DATE(s.start_time) = ? ORDER BY s.start_time`,[id,date]).then(schedules =>{
      res.json({ code: CODE_SUCCESS, data: schedules  });
    })
  } catch (error) {
    next(boom.internal('获取失败'));
  }
}
//普通用户的操作
//取消预约接口
function cancelAppointment(req, res, next) {
  const { appointmentId } = req.params;
  const { userId } = req.body;
  try {
    // 1. 查询关联的schedule_id
    querySql(`
      SELECT schedule_id  FROM appointments  WHERE id = ?  AND user_id = ?  AND status IN ('pending', 'completed')`, [appointmentId, userId])
    .then(([appointment]) => {

      if (!appointment) throw boom.badRequest('预约不存在或不可取消');

      // 2. 更新预约状态
      return querySql(` UPDATE appointments  SET status = 3 WHERE id = ?`, [appointmentId])
      .then(() => {
        // 3. 释放时间段
        return querySql(`
          UPDATE schedules 
          SET is_booked = 0 
          WHERE id = ?
        `, [appointment.schedule_id]);
      });
    })
    .then(() => {
      res.json({ code: CODE_SUCCESS, msg: '取消成功' });
    })
    .catch(err => next(err));
  } catch (error) {
    next(boom.internal('取消失败'));
  }
}
// //修改预约时间(废弃)
// function updateAppointment(req,res,next){
//   const {appointmentId}=req.params;
//   const {newScheduleId,userId}=req.body;
//   // const userId=req.user.id
//   console.log(appointmentId,newScheduleId,userId)
//   try {
//     //新时间段是否可用
//     querySql('SELECT consultant_id,start_time, end_time, DATE(start_time) AS date FROM schedules WHERE id = ? AND is_booked = 0', [newScheduleId]).then(([newSchedule])=>{
//       console.log('newSchedule=====',newSchedule)
//       if (!newSchedule) {
//         res.json({ code: CODE_ERROR, msg: '该时间段不可用！' })
//       }
//       //更新预约时间
//       return querySql(
//         `UPDATE appointments SET schedule_id = ?,c_id = ?, date = ?, start_time = ?, end_time = ? WHERE id = ? AND user_id = ?  AND status IN ('pending', 'confirmed')`,
//         [newScheduleId, newSchedule.consultant_id, newSchedule.date, newSchedule.start_time, newSchedule.end_time, appointmentId, userId]
//       );
//     }).then(()=>{  res.json({ code: CODE_SUCCESS, msg: '修改成功' });}).catch(err=> next(err))
//   } catch (error) {
//     next(boom.internal('修改失败'));
//   }
// }
// 查看用户预约
function getUserAppointments(req, res, next) {
  try {
    const {userId} = req.query;
    const sql = `SELECT a.id,a.c_id,a.schedule_id,a.method,a.status,a.date,a.start_time,a.start_time,c.name AS consultantName,c.avatar
    FROM appointments a JOIN consultants c ON a.c_id = c.id WHERE a.user_id = ? ORDER BY a.date DESC, a.start_time DESC`;
    
    querySql(sql, [userId])
      .then(result => {
        res.json({
          code: CODE_SUCCESS,
          data: result,
          msg: '获取成功'
        });
      }).catch(err=> next(boom.internal('数据库查询失败')))
  } catch (error) {
    next(boom.internal('获取预约失败'));
  }
}
// 创建预约
function createAppointment(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return next(boom.badRequest(errors.array()[0].msg));
  }

  try {
    const { scheduleId,method,userId } = req.body;
    //1. 验证时间段是否属于有效咨询师
    const sql=`SELECT consultant_id, start_time, end_time, DATE(start_time) AS date FROM schedules
    WHERE id = ? AND is_booked = 0`;
    querySql(sql,[scheduleId]).then(([schedule])=>{
      
      if (!schedule) throw boom.badRequest('时间段不可用');
      // 创建预约
      return querySql(
        `INSERT INTO appointments 
         (user_id, c_id,schedule_id,method,date, start_time, end_time)
         VALUES (?, ?, ?, ?, ?, ?,?)`,
        [userId, schedule.consultant_id,scheduleId,method,schedule.date, schedule.start_time,schedule.end_time]
      );
    }).then(result =>{
      // 3. 标记时间段为已预约
      return querySql(`UPDATE schedules SET is_booked = 1  WHERE id = ?`,[scheduleId]);
    }).then(()=>{
      res.json({
        code: CODE_SUCCESS,
        msg: '预约成功'
      });
    })
  } catch (error) {
    next(boom.internal('服务器错误'));
  }
}

// 获取咨询师个人信息
async function getConsultantProfile(req, res, next) {
  try {
    const { userId } = req.query;
    if (!userId) {
      return res.status(400).json({
        code: CODE_ERROR,
        msg: '用户ID不能为空'
      });
    }

    const sql = `SELECT * FROM user WHERE id = ?`;
    const result = await querySql(sql, [userId]);
    
    if (result.length === 0) {
      return res.status(404).json({
        code: CODE_ERROR,
        msg: '未找到咨询师信息'
      });
    }

    res.json({
      code: CODE_SUCCESS,
      data: result[0],
      msg: '获取成功'
    });
  } catch (error) {
    console.error('获取咨询师信息失败:', error);
    next(boom.internal('服务器错误'));
  }
}

// 更新咨询师基本信息
async function updateConsultantProfile(req, res, next) {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      const [error] = errors.array();
      return res.status(400).json({ code: CODE_ERROR, msg: error.msg });
    }

    const { 
      userId, 
      name, 
      title, 
      city, 
      info, 
      method, 
      jobYear, 
      organization 
    } = req.body;

    if (!userId) {
      return res.status(400).json({
        code: CODE_ERROR,
        msg: '用户ID不能为空'
      });
    }

    // 检查咨询师是否存在
    const checkSql = `SELECT id FROM consultants WHERE user_id = ?`;
    const consultants = await querySql(checkSql, [userId]);
    
    if (consultants.length === 0) {
      return res.status(404).json({
        code: CODE_ERROR,
        msg: '未找到咨询师信息'
      });
    }

    const updateSql = `
      UPDATE consultants 
      SET 
        name = ?, 
        title = ?, 
        city = ?, 
        info = ?, 
        method = ?, 
        job_year = ?, 
        organization = ?
      WHERE user_id = ?
    `;

    await querySql(updateSql, [
      name, 
      title, 
      city, 
      info, 
      method, 
      jobYear, 
      organization, 
      userId
    ]);

    res.json({
      code: CODE_SUCCESS,
      msg: '更新成功'
    });
  } catch (error) {
    console.error('更新咨询师信息失败:', error);
    next(boom.internal('服务器错误'));
  }
}

// 更新咨询师专业领域
async function updateSpecialties(req, res, next) {
  try {
    const { userId, specialties } = req.body;
    
    if (!userId) {
      return res.status(400).json({
        code: CODE_ERROR,
        msg: '用户ID不能为空'
      });
    }

    if (!specialties || !Array.isArray(specialties)) {
      return res.status(400).json({
        code: CODE_ERROR,
        msg: '专业领域格式不正确'
      });
    }

    // 检查咨询师是否存在
    const checkSql = `SELECT id FROM consultants WHERE user_id = ?`;
    const consultants = await querySql(checkSql, [userId]);
    
    if (consultants.length === 0) {
      return res.status(404).json({
        code: CODE_ERROR,
        msg: '未找到咨询师信息'
      });
    }

    const updateSql = `
      UPDATE consultants 
      SET specialties = ?
      WHERE user_id = ?
    `;

    await querySql(updateSql, [
      JSON.stringify(specialties),
      userId
    ]);

    res.json({
      code: CODE_SUCCESS,
      msg: '专业领域更新成功'
    });
  } catch (error) {
    console.error('更新专业领域失败:', error);
    next(boom.internal('服务器错误'));
  }
}

// 更新咨询师适用人群
async function updateAudience(req, res, next) {
  try {
    const { userId, audience } = req.body;
    
    if (!userId) {
      return res.status(400).json({
        code: CODE_ERROR,
        msg: '用户ID不能为空'
      });
    }

    if (!audience || !Array.isArray(audience)) {
      return res.status(400).json({
        code: CODE_ERROR,
        msg: '适用人群格式不正确'
      });
    }

    // 检查咨询师是否存在
    const checkSql = `SELECT id FROM consultants WHERE user_id = ?`;
    const consultants = await querySql(checkSql, [userId]);
    
    if (consultants.length === 0) {
      return res.status(404).json({
        code: CODE_ERROR,
        msg: '未找到咨询师信息'
      });
    }

    const updateSql = `
      UPDATE consultants 
      SET audience = ?
      WHERE user_id = ?
    `;

    await querySql(updateSql, [
      audience.join(','),
      userId
    ]);

    res.json({
      code: CODE_SUCCESS,
      msg: '适用人群更新成功'
    });
  } catch (error) {
    console.error('更新适用人群失败:', error);
    next(boom.internal('服务器错误'));
  }
}

// 更新资格认证信息
async function updateCertification(req, res, next) {
  try {
    const { userId, certNumber } = req.body;
    
    if (!userId) {
      return res.status(400).json({
        code: CODE_ERROR,
        msg: '用户ID不能为空'
      });
    }

    // 检查咨询师是否存在
    const checkSql = `SELECT id FROM consultants WHERE user_id = ?`;
    const consultants = await querySql(checkSql, [userId]);
    
    if (consultants.length === 0) {
      return res.status(404).json({
        code: CODE_ERROR,
        msg: '未找到咨询师信息'
      });
    }

    const updateSql = `
      UPDATE consultants 
      SET cert_number = ?
      WHERE user_id = ?
    `;

    await querySql(updateSql, [
      certNumber,
      userId
    ]);

    res.json({
      code: CODE_SUCCESS,
      msg: '认证信息更新成功'
    });
  } catch (error) {
    console.error('更新认证信息失败:', error);
    next(boom.internal('服务器错误'));
  }
}

// 更新咨询师状态（是否接受预约）
async function updateActiveStatus(req, res, next) {
  try {
    const { userId, isActive } = req.body;
    
    if (!userId) {
      return res.status(400).json({
        code: CODE_ERROR,
        msg: '用户ID不能为空'
      });
    }

    if (isActive === undefined || typeof isActive !== 'boolean') {
      return res.status(400).json({
        code: CODE_ERROR,
        msg: '状态格式不正确'
      });
    }

    // 检查咨询师是否存在
    const checkSql = `SELECT id FROM consultants WHERE user_id = ?`;
    const consultants = await querySql(checkSql, [userId]);
    
    if (consultants.length === 0) {
      return res.status(404).json({
        code: CODE_ERROR,
        msg: '未找到咨询师信息'
      });
    }

    const updateSql = `
      UPDATE consultants 
      SET is_active = ?
      WHERE user_id = ?
    `;

    await querySql(updateSql, [
      isActive ? 1 : 0,
      userId
    ]);

    res.json({
      code: CODE_SUCCESS,
      msg: `咨询师状态已更新为${isActive ? '可接受预约' : '暂停预约'}`
    });
  } catch (error) {
    console.error('更新状态失败:', error);
    next(boom.internal('服务器错误'));
  }
}

// 上传咨询师头像
async function updateAvatar(req, res, next) {
  try {
    const { userId, avatarUrl } = req.body;
    
    if (!userId || !avatarUrl) {
      return res.status(400).json({
        code: CODE_ERROR,
        msg: '参数不完整'
      });
    }

    // 检查咨询师是否存在
    const checkSql = `SELECT id FROM consultants WHERE user_id = ?`;
    const consultants = await querySql(checkSql, [userId]);
    
    if (consultants.length === 0) {
      return res.status(404).json({
        code: CODE_ERROR,
        msg: '未找到咨询师信息'
      });
    }

    const updateSql = `
      UPDATE consultants 
      SET avatar = ?
      WHERE user_id = ?
    `;

    await querySql(updateSql, [
      avatarUrl,
      userId
    ]);

    res.json({
      code: CODE_SUCCESS,
      msg: '头像更新成功'
    });
  } catch (error) {
    console.error('更新头像失败:', error);
    next(boom.internal('服务器错误'));
  }
}


//新修改的修改预约订单功能逻辑代码
//获取咨询师可用时间段
async function getConsultantTimes(req, res, next) {

  const { id } = req.params;
  const { date } = req.query;
  console.log('ceso',id,date)
  try {
    let sql=`SELECT s.id AS schedule_id, DATE_FORMAT(s.start_time, '%Y-%m-%d %H:%i') AS start_time, DATE_FORMAT(s.end_time, '%Y-%m-%d %H:%i') AS end_time, s.is_booked AS booked FROM schedules s WHERE s.consultant_id =? AND s.is_booked = 0`;
    const params = [id];
     // 如果指定了日期，则按日期筛选
     if (date) {
      sql += ' AND DATE(start_time) = ?';
      params.push(date);
    }
    sql += ' ORDER BY start_time';
    const times = await querySql(sql, params);
    res.json({ code: CODE_SUCCESS, data: times });
  } catch (error) {
    next(boom.internal('获取可用时间失败'));
  }
}

async function updateAppointment(req, res, next) {
  const { appointmentId } = req.params;
  const { newScheduleId, userId } = req.body;
  // try {
    await querySql('START TRANSACTION');
    // 1. 检查新时间段是否可用
    const [newSchedule] = await querySql(`SELECT id, consultant_id, start_time, end_time, DATE(start_time) AS schedule_date FROM schedules WHERE id =? AND is_booked = 0 FOR UPDATE`, [newScheduleId]);
    if (!newSchedule) {
      await querySql('ROLLBACK'); 
      return res.json({ code: CODE_ERROR, msg: '新时间段不可用' });
    }
    // 2. 获取原预约信息
    const [oldAppointment] = await querySql(`SELECT id, schedule_id, user_id, status FROM appointments WHERE id =? AND user_id =? AND status IN ('pending', 'completed')`, [appointmentId, userId]);
    if (!oldAppointment) {
      await querySql('ROLLBACK');
      return res.json({ code: CODE_ERROR, msg: '预约不存在或不可修改' }); 
    }
    // 3. 更新预约
    await querySql(`UPDATE appointments SET schedule_id =?, c_id=?, date = ?,start_time =?, end_time =? WHERE id =? AND user_id =? `, [newScheduleId,newSchedule.consultant_id,newSchedule.schedule_date, newSchedule.start_time, newSchedule.end_time, appointmentId, userId]);
    // 4. 释放原时间段
    await querySql(`UPDATE schedules SET is_booked = 0 WHERE id =?`, [oldAppointment.schedule_id]);
    // 5. 标记新时间段为已预约
    await querySql(`UPDATE schedules SET is_booked = 1 WHERE id =?`, [newScheduleId]);
    await querySql('COMMIT');
    const formattedDate = formatDateTime(newSchedule.start_time);
    res.json({ code: CODE_SUCCESS, msg: '预约修改成功' ,data: {
      date: formattedDate.date,
        startTime: formattedDate.time
    }})
  // } catch (error) {
    await querySql('ROLLBACK');
    next(boom.internal('修改失败'));
  // }
}
// 辅助函数：格式化日期时间
function formatDateTime(datetimeStr) {
  const dt = new Date(datetimeStr);
  return {
    date: `${dt.getFullYear()}-${padZero(dt.getMonth()+1)}-${padZero(dt.getDate())}`,
    time: `${padZero(dt.getHours())}:${padZero(dt.getMinutes())}`
  };
}

function padZero(num) {
  return num < 10 ? `0${num}` : num;
}
module.exports = {
  getConsultants,
  filterList,
  searchConsultant,
  getConsultantDetail,
  createAppointment,
  getUserAppointments,
  getTimeSlots,
  cancelAppointment, 
  updateAppointment,
  getConsultantProfile,
  updateConsultantProfile,
  updateSpecialties,
  updateAudience,
  updateCertification,
  updateActiveStatus,
  updateAvatar,
  getConsultantTimes
};