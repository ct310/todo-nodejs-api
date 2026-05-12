const schedule=require('node-schedule');
const { querySql } = require('./index');
//匿名处理
const animals=['海豚','鲸鱼','白鸽','蝴蝶','太阳'];
const adjective=['沉静的','勇敢的','温柔的','坚韧的'];

function generateTempIdentity(){
    const timestamp=Date.now().toString(36).slice(-4);
    const randomPart = Math.random().toString(36).substr(2, 4).toUpperCase();
    const randomName=`${adjective[Math.floor(Math.random()*adjective.length)]}${animals[Math.floor(Math.random()*animals.length)]}`;
    const tempId=`#${timestamp}${randomPart}`
    return {randomName,tempId}
}

function setUpSchedules(){
    schedule.scheduleJob('0.3 * * *',async()=>{
        try{
            await querySql(`DELETE FROM temp_identities WHERE create_at<DATE_SUB(NOW(),INTERVAL 7 DAY)`);
            console.log('已清理过期身份')
        }catch(err){
            console.error('清理任务失败',err)
        }
    })
}
module.exports={ 
    generateTempIdentity,
    setUpSchedules 
}