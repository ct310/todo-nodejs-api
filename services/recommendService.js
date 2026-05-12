const { CODE_SUCCESS, CODE_ERROR } = require("../utils/constant");
const { querySql } = require("../utils/index");
const {QuickSortStrategy,scoringAlogorithm} = require('../utils/recommendation');
// const scoring=new scoringAlogorithm();
const quickSortStrategy=new QuickSortStrategy();
//获取心灵文章列表
async function getSpiritualArticles(req, res) {
    try {
        // const userId = req.user.id; // 从JWT中获取用户ID
        // const {userId}=req.query;
        const sql = `SELECT * FROM  spiritual_articles ORDER BY created_at DESC`; 
        const articles=await querySql(sql);
        // console.log(articles);
        return articles
        // res.json({ code: CODE_SUCCESS, data: articles });
    } catch (error) {
        console.error('Error fetching spiritual articles:', error);
        res.status(500).json({ code: CODE_ERROR, msg: 'Internal server error' });
    }
}
//记录用户行为数据
async function recordUserBehavior(req, res) {
    const { userId, articleId, behaviorType, duration } = req.body;
    try {
        const sql= `INSERT INTO user_behaviors (id,user_id, article_id, behavior_type, duration) VALUES (UUID(),?, ?, ?, ?)`;
        querySql(sql, [userId, articleId, behaviorType, duration]);
        if(behaviorType==='view'){
            const updateSql=`UPDATE spiritual_articles SET views = views + 1 WHERE id = ?`;
            querySql(updateSql, [articleId]);
        }else if(behaviorType==='like'){
            const updateSql=`UPDATE spiritual_articles SET likes = likes + 1 WHERE id =?`;
            querySql(updateSql, [articleId]); 
        }else  if(behaviorType==='share'){
            const updateSql=`UPDATE spiritual_articles SET shares = shares + 1 WHERE id =?`;
            querySql(updateSql, [articleId]); 
        }else  if(behaviorType==='comment'){
            const updateSql=`UPDATE spiritual_articles SET commnets = comments + 1 WHERE id =?`;
            querySql(updateSql, [articleId]); 
        }
        res.json({ code: CODE_SUCCESS, message: 'Behavior recorded successfully' });
    }catch (error) {
        res.status(500).json({ code: CODE_ERROR, msg: 'Internal server error' });
    }
}

//获取用户行为数据
async function getUserBehaviors(req, res) {
    const { userId } = req.query; // 从JWT中获取用户ID
    try {
        if(!userId){
            return res.json({ code: CODE_ERROR, msg: 'userId is required' }); 
        }
        const sql = `SELECT * FROM user_behaviors WHERE user_id = ? ORDER BY created_at DESC LIMIT 10`;
        const behaviors=await querySql(sql, [userId]);
        console.log(`当前用户`,userId,'的行为',behaviors);
        return behaviors
        // res.json({ code: CODE_SUCCESS, data: behaviors });
    } catch (error) {
        console.error('Error fetching user behaviors:', error);
        res.status(500).json({ code: CODE_ERROR, msg: 'Internal server error' });
    }
}

//获取个性化推荐文章
async function getPersonalizedRecommendations(req, res) {
    
    const behaviors=await getUserBehaviors(req,res);
    const articles=await getSpiritualArticles(req,res);
    console.log(behaviors);
    let scoredArticles=articles.map(article=>({
        ...article,
        score:scoringAlogorithm.calculateArticleScore(article,behaviors)
        
    }))
    console.log(scoredArticles,articles);
    scoredArticles= quickSortStrategy.sortByScore(scoredArticles);
    res.json({ code: CODE_SUCCESS, data: scoredArticles });
}
//获取热门文章
async function getHotRecommendations(req, res) {
    try {
        const articles=await getSpiritualArticles(req,res);
        let scoredArticles=articles.map(article=>({
            ...article,
            score:scoringAlogorithm.calculatePopularScore(article)
        }))
        scoredArticles= quickSortStrategy.sortByScore(scoredArticles);
        res.json({ code: CODE_SUCCESS, data: scoredArticles });
    } catch (error) {
        console.error('Error fetching hot articles:', error);
        res.status(500).json({ code: CODE_ERROR, msg: 'Internal server error' });
    }
    
}
//获取文章详情
async function getArticleDetail(req, res) {
    const { articleId } = req.query; 
    try {
        if(!articleId){
            return res.json({ code: CODE_ERROR, msg: 'articleId is required' });
        } 
        const sql = `SELECT * FROM spiritual_articles WHERE id =?`;
        const article=await querySql(sql, [articleId]);
        res.json({ code: CODE_SUCCESS, data: article });
    }catch (error) {
        console.error('Error fetching article detail:', error);
        res.status(500).json({ code: CODE_ERROR, msg: 'Internal server error' });
    }
}
module.exports = {
    getPersonalizedRecommendations,
    getHotRecommendations,
    recordUserBehavior,
    getArticleDetail
}
