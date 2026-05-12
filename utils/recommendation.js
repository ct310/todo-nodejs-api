//快速排序
class scoringAlogorithm{
    //计算文章得分
    static calculateArticleScore(article,userBehavior){
        let score=0;
        const weights={
            view:2,
            like:3,
            share:7,
            comment:5,
            duration:0.1,
        };
        userBehavior.forEach((behavior)=>{
            if(behavior.article_id===article.id){
                score+=weights[behavior.behavior_type];
                // console.log('score',score);
                if(behavior.duration){
                    // console.log('behavior.duration',behavior.duration);
                    score+=weights.duration*behavior.duration;
                }
            }
        });
    console.log(score);
         // 时间衰减因子
    const timeDecay = Math.exp(-0.1 * (Date.now() - new Date(article.created_at).getTime()) / (1000 * 60 * 60 * 24));
    return score * timeDecay;
    }
    //计算热门文章得分
    static calculatePopularScore(article){
        return article.likes * 3 + 
           article.comments * 5 + 
           article.shares * 8 + 
           article.views;
    }
    //计算标签相似的
    static calculateResonanceScor(articleTags,targetTags){
        return articleTags.filter(tag => targetTags.includes(tag)).length;
    }
}
class QuickSortStrategy {
    sort(items,left=0,right=items.length-1){
        if(left>=right) return;
        const pivot=this.partition(items,left,right);
        this.sort(items,left,pivot-1);
        this.sort(items,pivot+1,right);
    }
    partition(items,left,right){
        const pivot=items[right].score
        let i=left;
        for(let j=left;j<right;j++){
            if(items[j].score>=pivot){
                [items[i],items[j]]=[items[j],items[i]];
                i++;
            }
        }
        [items[i],items[right]]=[items[right],items[i]];
        return i;
    }
    sortByScore(items){
       const sortedArticles=[...items];
       this.sort(sortedArticles,0,sortedArticles.length - 1) 
       return sortedArticles;
    }

}

module.exports={scoringAlogorithm,QuickSortStrategy}