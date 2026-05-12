const axios = require('axios');
const Base64 = require('js-base64');
const md5 = require('md5');

//讯飞情绪分析
class SentimentService {
    constructor() {
      this.config = {
        APPID: '5a864e39', // 替换为真实值
        API_KEY: '0ed9a13f90fad512af07230d31655a0c', // 替换为真实值
        EMOTION_API: 'https://ltpapi.xfyun.cn/v2/sa'
      };
    }
    async analyze(text) {
        try {
          const X_CurTime = Math.floor(Date.now() / 1000);
          const X_Param = Base64.encode(JSON.stringify({ type: "dependent" }));
          const X_CheckSum = md5(this.config.API_KEY + X_CurTime + X_Param);

          const response = await axios.post(this.config.EMOTION_API, `text=${encodeURIComponent(text)}`, {
            headers: {
              'X-Appid': this.config.APPID,
              'X-CurTime': X_CurTime,
              'X-Param': X_Param,
              'X-CheckSum': X_CheckSum,
              'Content-Type': 'application/x-www-form-urlencoded'
            },
            timeout: 5000
          });
          return {
            score: response.data.data.score,
            sentiment: response.data.data.sentiment
            };
        } catch (err) {
          console.error('情感分析失败:', err);
          return { score: 0.5, sentiment: 0 }; // 降级处理
        }
    }
}

module.exports=new SentimentService()