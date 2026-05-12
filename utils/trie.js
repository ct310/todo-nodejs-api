const {querySql}=require('./index');
const fs = require('fs');
const path = require('path');
const SUICIDE_KEYWORDS = ['自杀', '不想活了', '结束生命', '自尽', '割腕', '跳楼','想死'];
//基于字典树敏感词检测
class TrieNode{
    constructor(){
        this.children=new Map();//存储子节点（一个字符为一个节点）
        this.isEnd=false;//标记当前节点是否为某个敏感词的结尾
    }
}
class SensitiveFilter{
    constructor(){
        this.root=new TrieNode();//根节点
        this.loadWord();//加载敏感词库，并将每个词添加到Trie树种。
    }

    loadWord(){
        try {
            // const words=fs.readFileSync(path.resolve(__dirname, 'SensitiveLexicon.json'));
            const data = fs.readFileSync(path.resolve(__dirname, 'SensitiveLexicon.json'),
            'utf-8'
            );
            const words = JSON.parse(data);
            words.words.forEach(word => this.addWord(word));
        } catch (error) {
            throw new Error('敏感词库初始化失败');
        }

    }
    //负责将单个敏感词插入Trie树
    addWord(word){
        let node =this.root
        for(const char of word){            // 遍历敏感词的每个字符
            if(!node.children.has(char)){   // 如果当前字符不存在子节点
                node.children.set(char,new TrieNode());  //创建新节点
            }
            node=node.children.get(char);  //移动到子节点
        }
        node.isEnd=true;               //标记结尾
    }
    filter(text,replaceChar = '*'){
        let result=Array.from(text); // 字符串转为字符数组
        // console.log(result)
        const sensitiveWords = []; // 存储检测到的敏感词
        for(let i=0;i<result.length;i++){
            let node=this.root;
            let j=i;
            let currentWord = ''; 
            while(node.children.has(result[j])){ //当前字符在字典树中存在
                currentWord += result[j];        //记录当前匹配的字符
                node=node.children.get(result[j]);//移动到子节点
                j++;                               //检查下一个字符
                if(node.isEnd){                
                    console.log('测试这个if执行没')
                    const replacement = replaceChar.repeat(j - i).split('');
                    result.splice(i, j - i, ...replacement);  //替换敏感词为*
                    sensitiveWords.push(currentWord);
                    console.log(sensitiveWords,result)
                    break;
                }
            }
        }
         // 新增极端风险检测
         const hasSuicideRisk = SUICIDE_KEYWORDS.some(word => text.includes(word));
        return{
            filtered:result.join(''),
            hasSensitive: sensitiveWords.length > 0,
            sensitiveWords,
            hasSuicideRisk
        };
     
    }
}

module.exports=new SensitiveFilter()