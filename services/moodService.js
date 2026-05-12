const { querySql, queryOne } = require('../utils/index');
const { CODE_SUCCESS, CODE_ERROR } = require('../utils/constant');
const boom = require('boom');
const { body, validationResult } = require('express-validator');
const axios=require('axios');
const { text } = require('body-parser');
const Base64=require('js-base64')
const md5=require('md5');
const {analyzeMood}=require('../utils/moodAnalysis')

const IFlytekConfig = {
  APPID: '5a864e39', // 替换为真实值
  API_KEY: '0ed9a13f90fad512af07230d31655a0c', // 替换为真实值
  EMOTION_API: 'https://ltpapi.xfyun.cn/v2/sa'
};
async function analyzeEmotion(text){
  const X_CurTime = Math.floor(Date.now() / 1000).toString();
  // const param=JSON.stringify({type:"dependent"});
  const X_Param = Base64.encode(JSON.stringify({ type: "dependent" }));
  const X_CheckSum = md5(IFlytekConfig.API_KEY + X_CurTime + X_Param);
  const response = await axios.post(IFlytekConfig.EMOTION_API,{text},{
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded; charset=utf-8',
      'X-Appid': IFlytekConfig.APPID,
      'X-CurTime': X_CurTime,
      'X-Param': X_Param,
      'X-CheckSum': X_CheckSum
    }
  })
  return response.data
}
//获取情绪记录列表
async function getMoodList(req, res,next) {
  
    try {
      const { userId, pageNo = 1, pageSize = 10,monthYear } = req.query;

      const offset = (pageNo - 1) * pageSize;
      // res.json(monthYear)
      if (!userId) {
        return res.status(400).json({ 
          code: CODE_ERROR,
          msg: '用户ID不能为空'
        });
      }
      let whereClause = 'WHERE user_id = ?';
      let queryParams = [userId];
      if (monthYear) {
        const [year,month]=monthYear.split('-');
        console.log(req.query)
        whereClause += ' AND YEAR(create_time) = ? AND MONTH(create_time) = ?';
        queryParams.push(parseInt(year), parseInt(month));
      }
      const [records, total] = await Promise.all([
        querySql(
          `SELECT id, emjio_id,emjio_url,name,DATE_FORMAT(create_time,'%Y年%m月%d日 %H:%i') AS createTime, labels,words,description,score,sentiment FROM mood_records ${whereClause} ORDER BY create_time DESC LIMIT ? OFFSET ?`,
          [...queryParams, parseInt(pageSize), offset]
        ),
        querySql(
          `SELECT COUNT(*) AS total FROM mood_records ${whereClause}`,
          [...queryParams]
        )
      ]);
      const diaryList=records.map(item=>({
        ...item,
        // labels:item.labels.split(',').filter(Boolean),
        words: JSON.parse(item.words), // 解析为数组
        labels: JSON.parse(item.labels)
        // words:item.words.split(',').filter(Boolean)
      }));
  
      res.json({
        code: CODE_SUCCESS,
        data: {
          diaryList: diaryList,
          total: total[0].total,
          pageNo: parseInt(pageNo),
          pageSize: parseInt(pageSize)
        }
      });
    } catch (error) {
      console.error('查询失败:', error);
      res.status(500).json({
        code: CODE_ERROR,
        msg: '服务器错误'
      });
    }
  }
// 删除情绪记录（
async function deleteMood(req, res) {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      const [error] = errors.array();
      return res.status(400).json({ code: CODE_ERROR, msg: error.msg });
    }
    const { id, userId } = req.body;
    const query = `DELETE FROM mood_records 
      WHERE id = ? AND user_id = ?`;
    const result = await querySql(query, [id, userId]);
    if (result.affectedRows === 0) {
      return res.json({ 
        code: CODE_ERROR, 
        msg: '记录不存在或无权操作' 
      });
    }

    res.json({ 
      code: CODE_SUCCESS, 
      msg: '删除成功',
      data: { deletedId: id }
    });
  } catch (err) {
    console.error('删除失败:', err);
    res.status(500).json({
      code: CODE_ERROR,
      msg: '服务器错误，删除操作失败'
    });
  }
}
//添加情绪记录
async function addMoodRecord(req,res,next){
    const err = validationResult(req);
  if (!err.isEmpty()) {
    const [{ msg }] = err.errors;
    next(boom.badRequest(msg));
  } else {
    const { userId, emjioId, emjioUrl,name,words = [], labels = [], description, } = req.body;
      console.log(userId, emjioId, emjioUrl,words, labels, description,)
      const emotion=await analyzeEmotion(description);
      console.log(emotion)
      if(!emotion){
        throw new Error('情感分析失败');
      }
      const query=`INSERT INTO mood_records 
    (user_id, emjio_id,emjio_url,name, words, labels, description,score,sentiment)
    VALUES (?, ?, ?, ?,?, ?,?,?,?)`;
    const result=await querySql(query,[userId,emjioId,emjioUrl,name,JSON.stringify(words),JSON.stringify(labels),description||'',
      emotion.data.score,
      emotion.data.sentiment
    ])
    
    res.json({ code: CODE_SUCCESS, msg: '记录添加成功', data: result });
    
  }
}   

//获取情绪相关咨询师
function getConsultants(req,res,next){
    const {tags}=req.query
    const query=`SELECT * FROM consultants WHERE tags LIKE '%${tags}%' ORDER BY create_time DESC LIMIT 3`;
    querySql(query)
}

//情绪波动(废弃)
function analyze(req,res,next){
  const {moodData}=req.body
  try {
    const result=analyzeMood(moodData)
    res.json({
      code: CODE_SUCCESS,
      data:result,
      msg:'success'
    });
  } catch (error) {
    next(boom.internal('error',error))
  }
}
//预警
async function advice(req,res,next){
  try {
    const { userId,month='04',year=new Date().getFullYear() } = req.query;
    // res.json(userId)
    const startDate = new Date(year, parseInt(month) - 1, 1);
    const endDate = new Date(year, parseInt(month), 0);
    endDate.setHours(23, 59, 59, 999); 
    const sql=`SELECT sentiment, score,create_time FROM mood_records WHERE user_id = ?
    AND create_time >=? AND create_time <=?
    ORDER BY create_time DESC`;
    const records=await querySql(sql,[userId,startDate,endDate]);
    console.log('四月份情绪记录',records)
    if (records.length === 0) {
      return res.json({ 
        code: CODE_SUCCESS, 
        data: ['暂无情绪记录，无法生成分析'] 
      }); // 关键：使用 return
    }
    // res.json({records})
    const warnings = [];
    //  连续3次负面情绪
      if (records.filter(r => r.sentiment === -1).length >= 3) {
        warnings.push('连续3次负面情绪，建议与朋友交流');
      }
       //情绪平均值低于阈值
      if (records.reduce((sum, r) => sum + r.score, 0)/records.length < 0.3) {
        warnings.push('近期情绪低迷，试试冥想练习');
      }
      //情绪波动率过高
      const volatility=calculateVolatility(records.map(r=>r.score));
      if(volatility>=0.3){
        warnings.push('情绪波动较大，建议回顾心情日记分析原因');
      }
      //单一情绪占比过高
      const emotionStats=analyzeEmotionDistribution(records);
      if(emotionStats.dominantEmotion.ratio>0.6){
        warnings.push(`近期${emotionStats.dominantEmotion.name}情绪占比过高，建议多样化调节`);
      }
      console.log(warnings,volatility,emotionStats)
      return res.json({
        code: CODE_SUCCESS,
        data: warnings.length > 0 ? warnings : ['情绪状态稳定，继续保持哦！']
      });
     
  } catch (error) {
    // return res.status(500).json({ code: CODE_ERROR });
    next(boom.internal(error))
  }
}
//计算波动率
function calculateVolatility(scores){
  const mean = scores.reduce((a, b) => a + b) / scores.length;
  const variance = scores.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / scores.length;
  return Math.sqrt(variance);
}
//分析情绪分布
function analyzeEmotionDistribution(records){
  const emotionCount = {};
  const emotion = getEmotionCategory(records.sentiment, records.score);
  emotionCount[emotion] = (emotionCount[emotion] || 0) + 1;
  const total = records.length;
  const stats = Object.entries(emotionCount).map(([name, count]) => ({
    name,
    ratio: count / total
  }));
  const dominantEmotion = stats.sort((a, b) => b.ratio - a.ratio)[0];
  return { stats, dominantEmotion };
}
//情绪分类映射
function getEmotionCategory(sentiment, score){
  if (sentiment === -1) return score > 0.7 ? '重度负面' : '轻度负面';
  if (sentiment === 1) return score > 0.7 ? '高度积极' : '一般积极';
  return '中性';
}


async function getDiaryStats(req, res, next) {
 try {
    const { userId } = req.query;
    const endDate = new Date();
    // endDate.setHours(23, 59, 59, 999);
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - 6);
    // startDate.setHours(0, 0, 0, 0);
    // res.json({userId,startDate,endDate})
    const sql = ` SELECT 
    DATE_FORMAT(create_time, '%Y-%m-%d') as date,
    name,
    COUNT(*) as count,
    AVG(score) as avg_score,
    AVG(sentiment) as avg_sentiment
  FROM mood_records 
  WHERE user_id = ? 
    AND create_time >= ? 
    AND create_time <= ?
  GROUP BY DATE_FORMAT(create_time, '%Y-%m-%d'), name
  ORDER BY date ASC`;
    const records = await querySql(sql, [userId, startDate, endDate]);
    const stats = {
      publishDays: 0,
      totalPublish: 0,
      todayPublish: 0,
      diaryStats: [],
      emotionStats: {
        excellent: 0,
        good: 0,
        neutral: 0,
        bad: 0,
        anger: 0
      }
    };
    // 初始化七天的数据
    const dates = [];
    for (let i = 0; i < 7; i++) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      dates.push(date.toISOString().split('T')[0]);
    }
    // 按日期组织数据
    const dailyStats = {};
    dates.forEach(date => {
      dailyStats[date] = {
        date,
        count: 0,
        emotions: {},
        avgScore: 0,
        avgSentiment: 0
      };
    });
     // 填充数据
     records.forEach(record => {
      const date = record.date;
      if (dailyStats[date]) {
        dailyStats[date].count += record.count;
        dailyStats[date].emotions[record.name] = (dailyStats[date].emotions[record.name] || 0) + record.count;
        dailyStats[date].avgScore = record.avg_score;
        dailyStats[date].avgSentiment = record.avg_sentiment;
      }
    });
    // 计算统计数据
    stats.diaryStats = Object.values(dailyStats);
    stats.publishDays = stats.diaryStats.filter(day => day.count > 0).length;
    stats.totalPublish = stats.diaryStats.reduce((sum, day) => sum + day.count, 0);
    // stats.todayPublish = dailyStats[dates[dates.length - 1]].count;
    // 计算情绪分布
    records.forEach(record => {
      if (stats.emotionStats.hasOwnProperty(record.name)) {
        stats.emotionStats[record.name] += record.count;
      }
    });
    //  // 计算总发布次数
    //  stats.totalPublish = records.reduce((sum, record) => sum + record.count, 0);
    // // 查询发布天数
    // const daysQuery=`SELECT COUNT(DISTINCT DATE(create_time)) as days FROM mood_records WHERE user_id = ? AND create_time >= ? AND create_time <= ?`;
    // const daysResult = await querySql(daysQuery, [userId, startDate, endDate]);
    // stats.publishDays = daysResult[0].days;
    // // 查询今日发布次数
    const todayQuery=`SELECT COUNT(*) as count FROM mood_records WHERE user_id =? AND DATE(create_time) =CURDATE()`;
    const todayResult = await querySql(todayQuery, [userId]);
    stats.todayPublish = todayResult[0].count;
    res.json({
      code: CODE_SUCCESS,
      data: stats
    });
 } catch (error) {
    console.error('获取日记统计失败:', error);
    res.status(500).json({
      code: CODE_ERROR,
      msg: '服务器错误'
    });
  } 
}

module.exports = {
  getMoodList,
  deleteMood,
  addMoodRecord,
  getConsultants,
  advice,
  analyze,
  getDiaryStats
};
