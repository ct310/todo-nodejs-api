//波动率计算（废弃）
function analyzeMood(moodData){
    //7日波动率 标准差
    const latestData=moodData.slice(-7);
    const mean=latestData.reduce((a,b)=>a+b,0)/latestData.length
    const variance=latestData.reduce((a,b)=>a+(b-mean)**2,0)/latestData.length
    const volatility=Math.sqrt(variance).toFixed(2)

    //规则预警逻辑
    let alerts=[]
    if(volatility>=0.8){
        alerts.push({level:'red',message:"情绪波动较大，建议立即放松"})
    }else if(latestData.filter(v=>v<0).length>=3){
        alerts.push({level:'yellow',message:"检测到你有连续的负面情绪，推荐..."})
    }else{
        alerts.push({level:'green',message:"感觉你最近的情绪还不错，继续努力"})
    }

    return {volatility,alerts}
}
module.exports={
    analyzeMood
}